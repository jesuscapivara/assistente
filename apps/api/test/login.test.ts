/**
 * Login do KoreOS Teo (F1): regras puras (senha, beta fechado, token fora do log) e o
 * fluxo inteiro pela rota /api/auth contra um Postgres de verdade (DATABASE_URL_TESTE):
 * cadastro barrado e permitido, cookie só do host, sessão, recuperação de senha que
 * derruba as sessões e origem de fora recusada.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cadastroPermitido, conferirSenha, criarAuth, mascararEmail, type Email } from "../src/auth.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { criarServidor, ocultarToken } from "../src/server.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const PUBLICA = "https://teo.koreos.pro";
const SENHA = "Senha-forte-1";

describe("regras do login", () => {
  it("senha segue a política do KoreOS", () => {
    expect(conferirSenha("curta1!")).toMatch(/mínimo 8/);
    expect(conferirSenha("semmaiuscula1!")).toMatch(/maiúscula/);
    expect(conferirSenha("SEMMINUSCULA1!")).toMatch(/minúscula/);
    expect(conferirSenha("SemNumero!!")).toMatch(/número/);
    expect(conferirSenha("SemEspecial12")).toMatch(/especial/);
    expect(conferirSenha(SENHA)).toBeNull();
  });

  it("beta fechado: só e-mail ou domínio da lista; lista vazia não deixa ninguém", () => {
    const lista = ["ana@exemplo.com", "@escritorio.com.br"];
    expect(cadastroPermitido("Ana@Exemplo.com", lista)).toBe(true);
    expect(cadastroPermitido("joao@escritorio.com.br", lista)).toBe(true);
    expect(cadastroPermitido("joao@outro.com", lista)).toBe(false);
    expect(cadastroPermitido("x@escritorio.com.br.evil.com", lista)).toBe(false);
    expect(cadastroPermitido("ana@exemplo.com", [])).toBe(false);
    expect(cadastroPermitido("", lista)).toBe(false);
  });

  it("o token de redefinir senha não vai para o log", () => {
    expect(ocultarToken("/api/auth/reset-password/abc123?callbackURL=%2Fx")).toBe("/api/auth/reset-password/***?callbackURL=%2Fx");
    expect(ocultarToken("/redefinir-senha?token=abc123&x=1")).toBe("/redefinir-senha?token=***&x=1");
    expect(ocultarToken("/api/auth/get-session")).toBe("/api/auth/get-session");
    expect(mascararEmail("lucas@exemplo.com")).toBe("lu***@exemplo.com");
  });
});

describe.skipIf(!URL_TESTE)("login com banco", () => {
  let db: Db;
  const emails: Email[] = [];
  let app: ReturnType<typeof criarServidor>;

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
    const auth = criarAuth({
      db,
      segredo: "s3gr3do-de-teste-com-32-caracteres-ou-mais",
      urlPublica: PUBLICA,
      cadastroPermitido: ["lucas@exemplo.com"],
      enviarEmail: async (e) => {
        emails.push(e);
      },
    });
    app = criarServidor({ webhookToken: "w".repeat(20), aoEvento: async () => {}, auth: { handler: auth.handler, urlPublica: PUBLICA } });
  });

  afterAll(async () => {
    await app?.close();
    await db?.end();
  });

  const post = (url: string, corpo: object, extra: Record<string, string> = {}) =>
    app.inject({ method: "POST", url, headers: { "content-type": "application/json", origin: PUBLICA, ...extra }, payload: corpo });

  /** `nome=valor` dos Set-Cookie, para mandar de volta como Cookie. */
  const cookieDe = (r: { headers: Record<string, unknown> }) =>
    ([] as string[])
      .concat((r.headers["set-cookie"] as string | string[]) ?? [])
      .map((c) => c.split(";")[0])
      .join("; ");

  it("barra o cadastro de quem não está na lista do beta", async () => {
    const r = await post("/api/auth/sign-up/email", { email: "intruso@exemplo.com", password: SENHA, name: "Intruso" });
    expect(r.statusCode).toBe(403);
    expect(r.json().message).toMatch(/beta fechado/);
  });

  it("com a cobrança ligada, o cadastro é aberto (o acesso fica com a assinatura)", async () => {
    const aberto = criarAuth({
      db,
      segredo: "s3gr3do-de-teste-com-32-caracteres-ou-mais",
      urlPublica: PUBLICA,
      cadastroPermitido: ["lucas@exemplo.com"],
      cadastroAberto: true,
      enviarEmail: async () => {},
    });
    const outro = criarServidor({ webhookToken: "w".repeat(20), aoEvento: async () => {}, auth: { handler: aberto.handler, urlPublica: PUBLICA } });
    try {
      const r = await outro.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: { "content-type": "application/json", origin: PUBLICA },
        payload: { email: "cliente@pagante.com", password: SENHA, name: "Cliente" },
      });
      expect(r.statusCode).toBe(200);
    } finally {
      await outro.close();
    }
  });

  it("recusa senha fraca mesmo para quem pode se cadastrar", async () => {
    const r = await post("/api/auth/sign-up/email", { email: "lucas@exemplo.com", password: "fraca123", name: "Lucas" });
    expect(r.statusCode).toBe(400);
  });

  it("cadastra, entra e lê a sessão com cookie só do host e prefixo teo", async () => {
    const cad = await post("/api/auth/sign-up/email", { email: "lucas@exemplo.com", password: SENHA, name: "Lucas Rossetti" });
    expect(cad.statusCode).toBe(200);

    const entrar = await post("/api/auth/sign-in/email", { email: "lucas@exemplo.com", password: SENHA });
    expect(entrar.statusCode).toBe(200);
    const setCookies = ([] as string[]).concat((entrar.headers["set-cookie"] as string | string[]) ?? []);
    const sessao = setCookies.find((c) => c.includes("session_token"));
    expect(sessao).toBeDefined();
    expect(sessao).toMatch(/^__Secure-teo\.session_token=/);
    // Sem Domain: o cookie não vale para o resto de *.koreos.pro.
    expect(sessao!.toLowerCase()).not.toContain("domain=");
    expect(sessao!.toLowerCase()).toContain("httponly");

    const r = await app.inject({ method: "GET", url: "/api/auth/get-session", headers: { cookie: cookieDe(entrar) } });
    expect(r.statusCode).toBe(200);
    expect(r.json().user.email).toBe("lucas@exemplo.com");
  });

  it("outra origem não usa o cookie de quem está logado (CSRF)", async () => {
    // O Better Auth confere a origem quando há cookie, que é o que um site de fora
    // aproveitaria. Mesmo um vizinho do apex (outro *.koreos.pro) fica de fora.
    const entrar = await post("/api/auth/sign-in/email", { email: "lucas@exemplo.com", password: SENHA });
    const cookie = cookieDe(entrar);
    const r = await post("/api/auth/sign-out", {}, { origin: "https://mal.koreos.pro", cookie });
    expect(r.statusCode).toBe(403);
    const ok = await post("/api/auth/sign-out", {}, { cookie });
    expect(ok.statusCode).toBe(200);
  });

  it("recuperar a senha manda o link por e-mail e derruba as sessões abertas", async () => {
    const antes = await post("/api/auth/sign-in/email", { email: "lucas@exemplo.com", password: SENHA });
    const cookieAntigo = cookieDe(antes);

    const pedido = await post("/api/auth/request-password-reset", { email: "lucas@exemplo.com", redirectTo: `${PUBLICA}/redefinir-senha` });
    expect(pedido.statusCode).toBe(200);
    const email = emails.at(-1)!;
    expect(email.para).toBe("lucas@exemplo.com");
    const link = email.texto.match(/https:\/\/\S+/)![0];
    expect(new URL(link).origin).toBe(PUBLICA);

    // O link passa pela API, que redireciona para a tela com o token na consulta.
    const ida = await app.inject({ method: "GET", url: new URL(link).pathname + new URL(link).search });
    expect(ida.statusCode).toBe(302);
    const token = new URL(String(ida.headers.location)).searchParams.get("token");
    expect(token).toBeTruthy();

    const nova = "Outra-senha-2";
    const troca = await post("/api/auth/reset-password", { newPassword: nova, token });
    expect(troca.statusCode).toBe(200);

    const velha = await app.inject({ method: "GET", url: "/api/auth/get-session", headers: { cookie: cookieAntigo } });
    expect(velha.json()).toBeNull();

    const entrarDeNovo = await post("/api/auth/sign-in/email", { email: "lucas@exemplo.com", password: nova });
    expect(entrarDeNovo.statusCode).toBe(200);
  });

  it("pedir recuperação para e-mail que não existe não denuncia nada e não envia", async () => {
    const n = emails.length;
    const r = await post("/api/auth/request-password-reset", { email: "ninguem@exemplo.com", redirectTo: `${PUBLICA}/redefinir-senha` });
    expect(r.statusCode).toBe(200);
    expect(emails.length).toBe(n);
  });
});
