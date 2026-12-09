/**
 * Multi WhatsApp F5 (09/12/2026): toda rota que aceita perfil passa por `assistenteDoPerfil`. Sobe o
 * produto de verdade num processo à parte, contra o Postgres de teste, cria duas contas e chama cada
 * rota da conta A com o perfil da conta B: tem de dar 404 em todas (como um perfil que não existe).
 * Com DATABASE_URL_TESTE; sem ela, pula.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarAssistente, criarPerfil, tokenMcpDe } from "../src/assistentes.js";
import { juntarRespostas } from "../src/perfis_juntar.js";
import { criarCofre } from "../src/cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const SEGREDO = "segredo-de-teste-do-produto-com-mais-de-32-caracteres";
const PORTA = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORTA}`;
const SENHA = "Senha-Forte-de-Teste-2026!";

describe.skipIf(!URL_TESTE)("rotas por perfil: perfil de outra conta é 404", () => {
  let db: Db;
  let produto: ChildProcess;
  let cookieA = "";
  let perfilDeB = "";
  let principalDeA = "";

  const cookieDe = (r: Response) =>
    r.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");

  async function entrar(email: string, nome: string): Promise<string> {
    const r = await fetch(`${BASE}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({ email, password: SENHA, name: nome }),
    });
    expect(r.status).toBe(200);
    return cookieDe(r);
  }

  const chamar = (metodo: string, caminho: string, corpo?: object) =>
    fetch(`${BASE}${caminho}`, {
      method: metodo,
      headers: { cookie: cookieA, origin: BASE, ...(corpo ? { "content-type": "application/json" } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    const velhos = await db.query<{ rolname: string }>("SELECT rolname FROM pg_roles WHERE rolname ~ '^a_[0-9a-f]{12}$'");
    for (const { rolname } of velhos.rows) {
      await db.query(`DROP SCHEMA IF EXISTS ${rolname} CASCADE`);
      await db.query(`DROP ROLE ${rolname}`);
    }
    await migrar(db, pastaMigracoesProduto);
    const entrada = fileURLToPath(new URL("../src/produto.ts", import.meta.url));
    produto = spawn(process.execPath, ["--import", "tsx", entrada], {
      env: {
        ...process.env,
        DATABASE_URL: URL_TESTE!,
        BETTER_AUTH_SECRET: SEGREDO,
        URL_PUBLICA: BASE,
        PORT: String(PORTA),
        CADASTRO_PERMITIDO: "a@teste.com,b@teste.com",
        EVOLUTION_API_URL: "",
      },
      stdio: "ignore",
    });
    for (let i = 0; i < 120; i++) {
      if (await fetch(`${BASE}/api/teo/catalogo`).then((r) => r.ok).catch(() => false)) break;
      await new Promise((ok) => setTimeout(ok, 500));
    }
    cookieA = await entrar("a@teste.com", "Ana");
    await entrar("b@teste.com", "Bruno");
    const ids = await db.query<{ id: string; email: string }>(`SELECT id, email FROM "user"`);
    const idDe = (e: string) => ids.rows.find((x) => x.email === e)!.id;
    const cofre = criarCofre(SEGREDO);
    const a = await criarAssistente(db, cofre, idDe("a@teste.com"), "Ana");
    principalDeA = a.id;
    const b = await criarAssistente(db, cofre, idDe("b@teste.com"), "Bruno");
    await db.query("UPDATE assistentes SET estado = 'conectado', numero = '5565911110000' WHERE id = $1", [a.id]);
    await db.query("UPDATE assistentes SET estado = 'conectado', numero = '5565922220000' WHERE id = $1", [b.id]);
    perfilDeB = (await criarPerfil(db, cofre, idDe("b@teste.com"), { nome: "Empresa", limite: 2 })).id;
  }, 90_000);

  afterAll(async () => {
    produto?.kill("SIGTERM");
    await db?.end();
  });

  it("a conta A vê os próprios perfis", async () => {
    const r = await chamar("GET", "/api/teo/assistente");
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.perfis.map((p: { id: string }) => p.id)).toEqual([principalDeA]);
    expect(j.perfil).toBe(principalDeA);
  });

  const rotas: Array<[string, string, object?]> = [
    ["GET", "/api/teo/assistente"],
    ["GET", "/api/teo/ajustes"],
    ["GET", "/api/teo/voz"],
    ["PUT", "/api/teo/voz", { tom: "direto" }],
    ["GET", "/api/teo/uso"],
    ["GET", "/api/teo/ajustes/contatos?busca=ana"],
    ["POST", "/api/teo/ajustes/importancia", { jid: "x@s.whatsapp.net", nivel: "importante" }],
    ["POST", "/api/teo/ajustes/vigia/parar", { id: 1 }],
    ["POST", "/api/teo/ajustes/pastas", { automatico: false }],
    ["POST", "/api/teo/ajustes/webhook", { url: "" }],
    ["GET", "/api/teo/ajustes/silencio"],
    ["PUT", "/api/teo/ajustes/silencio", { hora_inicio: 8, hora_fim: 18, dias: [1] }],
    ["GET", "/api/teo/conexoes"],
    ["POST", "/api/teo/conexoes/google/desligar", {}],
    ["POST", "/api/teo/conexoes/google/padrao", { conta: "x@y.com" }],
    ["POST", "/api/teo/conexoes/koreos", { token: "" }],
    ["GET", "/api/teo/email-entrada"],
    ["GET", "/api/teo/app/agora"],
    ["POST", "/api/teo/app/acao", { acao: "pausa" }],
    ["POST", "/api/teo/assistente/desconectar", { perfil: "B" }],
    ["DELETE", "/api/teo/perfis/B", { confirmacao: "EXCLUIR" }],
  ];

  for (const [metodo, caminho, corpo] of rotas) {
    it(`${metodo} ${caminho.split("?")[0]} com o perfil de outra conta`, async () => {
      const comPerfil = caminho.includes("/perfis/B") ? caminho.replace("B", perfilDeB) : `${caminho}${caminho.includes("?") ? "&" : "?"}perfil=${perfilDeB}`;
      const corpoComPerfil = corpo && "perfil" in corpo ? { ...corpo, perfil: perfilDeB } : corpo;
      const r = await chamar(metodo, comPerfil, corpoComPerfil);
      expect(r.status, `${metodo} ${caminho}`).toBe(404);
    });
  }

  it("contraprova: as mesmas rotas com o perfil da própria conta não dão 404", async () => {
    for (const caminho of ["/api/teo/voz", "/api/teo/ajustes/silencio", "/api/teo/conexoes", "/api/teo/assistente", "/api/teo/uso", "/api/teo/email-entrada"]) {
      const r = await chamar("GET", `${caminho}?perfil=${principalDeA}`);
      expect(r.status, caminho).toBe(200);
    }
  });

  it("também pelo cabeçalho do site, e o cookie velho cai no principal sem erro", async () => {
    const r = await fetch(`${BASE}/api/teo/ajustes`, { headers: { cookie: cookieA, "x-teo-perfil": perfilDeB } });
    expect(r.status).toBe(404);
    const velho = await fetch(`${BASE}/api/teo/assistente`, { headers: { cookie: `${cookieA}; teo.perfil=${perfilDeB}` } });
    expect(velho.status).toBe(200);
    expect((await velho.json()).perfil).toBe(principalDeA);
  });

  it("o mesmo WhatsApp em dois perfis: sai o conectado por último, nunca o que já estava em uso", async () => {
    const cofre = criarCofre(SEGREDO);
    const userA = (await db.query<{ user_id: string }>("SELECT user_id FROM assistentes WHERE id = $1", [principalDeA])).rows[0].user_id;
    const novo = await criarPerfil(db, cofre, userA, { nome: "Empresa", limite: 2 });
    await db.query("UPDATE assistentes SET conectado_em = now() - interval '30 days' WHERE id = $1", [principalDeA]);
    await db.query("UPDATE assistentes SET estado = 'conectado', numero = '5565911110000', conectado_em = now() WHERE id = $1", [novo.id]);
    // O principal (o antigo) sobe de novo e confere o número: quem sai é o novo.
    const r = await fetch(`${BASE}/interno/numero-real/${principalDeA}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${tokenMcpDe(cofre, principalDeA)}` },
      body: JSON.stringify({ numero: "5565911110000" }),
    });
    expect(r.status).toBe(200);
    const estados = await db.query<{ id: string; estado: string }>("SELECT id, estado FROM assistentes WHERE id IN ($1, $2)", [principalDeA, novo.id]);
    const de = (id: string) => estados.rows.find((x) => x.id === id)?.estado;
    expect(de(principalDeA)).toBe("conectado");
    expect(de(novo.id)).toBe("parado");
    await db.query("DELETE FROM assistentes WHERE id = $1", [novo.id]);
  });

  it("criar número além do plano devolve a oferta (402)", async () => {
    const r = await chamar("POST", "/api/teo/perfis", { nome: "Empresa" });
    expect(r.status).toBe(402);
    expect((await r.json()).codigo).toBe("LIMITE");
  });
});

describe("telas no modo todos", () => {
  const m = (letra: string) => ({ perfil: letra.toLowerCase(), perfil_nome: letra === "P" ? "Pessoal" : "Empresa", perfil_letra: letra, perfil_cor: "perfil-1" });
  it("listas se juntam com a marca do número, contagens se somam, o resto vem do principal", () => {
    const j = juntarRespostas([
      { marca: m("P"), corpo: { rascunhos: [{ id: 1 }], pausada: false, total: 2, titulo: "p" } },
      { marca: m("E"), corpo: { rascunhos: [{ id: 1 }, { id: 2 }], pausada: true, total: 3, titulo: "e" } },
    ]) as Record<string, any>;
    expect(j.rascunhos.map((r: any) => `${r.perfil_letra}${r.id}`)).toEqual(["P1", "E1", "E2"]);
    expect(j.total).toBe(5);
    expect(j.pausada).toBe(true);
    expect(j.titulo).toBe("p");
    expect(juntarRespostas([{ marca: m("P"), corpo: [{ a: 1 }] }, { marca: m("E"), corpo: [{ a: 2 }] }])).toHaveLength(2);
  });
});
