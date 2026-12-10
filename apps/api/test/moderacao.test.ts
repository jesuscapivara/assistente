/**
 * Moderador dos grupos, fase 1 (modo observação). As regras rodam sem banco; o fluxo (isenções,
 * ocorrência única, aviso, avaliação) roda com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { lerComando } from "../src/controle.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { avaliarOcorrencia, esquecerAdmins, moderarGrupo, moderarMensagem, motivosDeSuspeita, relatorioDaModeracao } from "../src/moderacao.js";
import { comLetra, perfilDoAmbiente, semLetra } from "../src/perfil.js";
import * as repo from "../src/repo.js";

describe("motivosDeSuspeita", () => {
  it("convite de grupo, wa.me, link de fora e telefone são suspeitos sozinhos", () => {
    expect(motivosDeSuspeita("Entra no nosso grupo https://chat.whatsapp.com/AbCdEf123")).toContain("convite para outro grupo");
    expect(motivosDeSuspeita("fala comigo wa.me/5511999998888")).toContain("link para chamar no WhatsApp");
    expect(motivosDeSuspeita("Conheçam o sistemaxyz.com.br para escritórios")).toEqual(["link de fora (sistemaxyz.com.br)"]);
    expect(motivosDeSuspeita("Me liga (11) 98765-4321")).toContain("telefone para contato");
  });

  it("link do próprio KoreOS não é de fora", () => {
    expect(motivosDeSuspeita("Fiz o diagnóstico: https://koreos.pro/diagnostico")).toEqual([]);
    expect(motivosDeSuspeita("entra em app.koreos.pro")).toEqual([]);
  });

  it("uma frase de venda sozinha não basta; duas juntas sim", () => {
    expect(motivosDeSuspeita("Alguém conseguiu desconto no CAU este ano?")).toEqual([]);
    expect(motivosDeSuspeita("Teste grátis por 30 dias, chama no privado!")).toEqual(["frases de propaganda"]);
  });

  it("conversa normal do grupo passa", () => {
    expect(motivosDeSuspeita("Como vocês cobram projeto de interiores? Por m² ou fechado?")).toEqual([]);
    expect(motivosDeSuspeita("Obrigado pela live de ontem, ajudou demais")).toEqual([]);
    expect(motivosDeSuspeita("Em 2026 fechei 12 projetos")).toEqual([]);
  });
});

describe("comandos", () => {
  it("lê modera, solta moderação, spam, não era e moderação", () => {
    expect(lerComando("modera KoreOS Comunidade")).toEqual({ tipo: "moderar", nome: "KoreOS Comunidade", sim: true });
    expect(lerComando("solta moderação KoreOS Comunidade")).toEqual({ tipo: "moderar", nome: "KoreOS Comunidade", sim: false });
    expect(lerComando("spam 12")).toEqual({ tipo: "avaliarSpam", id: 12, avaliacao: "spam" });
    expect(lerComando("não era 12")).toEqual({ tipo: "avaliarSpam", id: 12, avaliacao: "nao_era" });
    expect(lerComando("nao era spam #3")).toEqual({ tipo: "avaliarSpam", id: 3, avaliacao: "nao_era" });
    expect(lerComando("moderação")).toEqual({ tipo: "moderacao" });
  });

  it("com dois números, o aviso e a avaliação levam a letra", () => {
    const p = perfilDoAmbiente({ TEO_PERFIL_LETRA: "P", TEO_PERFIL_NOME: "Pessoal", TEO_PERFIS: 2 });
    expect(comLetra("Possível spam (#3)\n`spam 3` · `não era 3`", p)).toBe("Possível spam (#P3)\n`spam P3` · `não era P3`");
    expect(semLetra("spam P3", p)).toEqual({ texto: "spam 3" });
    expect(semLetra("não era P3", p)).toEqual({ texto: "não era 3" });
  });

  it("o acompanhamento continua com o solta de sempre", () => {
    expect(lerComando("solta Obra do Largo")).toEqual({ tipo: "acompanhar", nome: "Obra do Largo", sim: false });
  });
});

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const GRUPO = "120363000000000010@g.us";
const ADMIN = "5565911110000@s.whatsapp.net";
const CLIENTE = "5565922220000@s.whatsapp.net";
const ESTRANHO = "5511933330000@s.whatsapp.net";

describe.skipIf(!URL_TESTE)("moderarMensagem", () => {
  let db: Db;
  let avisos: string[];
  let n = 0;
  const deps = () => ({
    db,
    avisar: async (t: string) => void avisos.push(t),
    infoDoGrupo: async () => ({
      jid: GRUPO,
      nome: "Comunidade",
      descricao: "",
      comunidade: false,
      daComunidade: null,
      soAdminsEscrevem: false,
      soAdminsEditam: true,
      soAdminsAdicionam: true,
      aprovarEntrada: true,
      participantes: [{ jid: ADMIN, admin: true, dono: false }],
    }),
  });
  const grupo = async () => (await db.query<repo.Contato>("SELECT * FROM contatos WHERE jid = $1", [GRUPO])).rows[0];
  const gravar = async (autor: string, texto: string) => {
    const id = `m${++n}`;
    await db.query("INSERT INTO mensagens (id, chat_jid, remetente_jid, remetente_nome, de_mim, tipo, texto, enviada_em) VALUES ($1, $2, $3, 'Fulano', false, 'texto', $4, now())", [
      id,
      GRUPO,
      autor,
      texto,
    ]);
    return { id, texto, remetenteJid: autor, remetenteNome: "Fulano" };
  };

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    avisos = [];
    esquecerAdmins();
    await db.query("TRUNCATE contatos, mensagens RESTART IDENTITY CASCADE");
    await db.query("INSERT INTO contatos (jid, nome, grupo) VALUES ($1, 'KoreOS Comunidade', true)", [GRUPO]);
    await moderarGrupo(db, GRUPO, true);
  });

  it("propaganda de estranho vira ocorrência e aviso, uma vez só", async () => {
    const m = await gravar(ESTRANHO, "Conheçam o gestorxyz.com.br, teste grátis!");
    const id = await moderarMensagem(deps(), await grupo(), m);
    expect(id).toBe(1);
    expect(await moderarMensagem(deps(), await grupo(), m)).toBeNull();
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain("Possível spam");
    expect(avisos[0]).toContain("não apaguei nada");
    expect(avisos[0]).toContain("`spam 1` · `não era 1`");
  });

  it("admin, quem conversa com o dono e veterano nunca são suspeitos", async () => {
    expect(await moderarMensagem(deps(), await grupo(), await gravar(ADMIN, "Live hoje: wa.me/5565911110000"))).toBeNull();

    await db.query("INSERT INTO contatos (jid, nome, grupo) VALUES ($1, 'Cliente', false)", [CLIENTE]);
    await db.query("INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ('p1', $1, false, 'texto', 'oi', now())", [CLIENTE]);
    expect(await moderarMensagem(deps(), await grupo(), await gravar(CLIENTE, "Olha esse artigo: revistaarq.com.br/precos"))).toBeNull();

    for (let i = 0; i < 3; i++) await gravar(ESTRANHO, `pergunta ${i}`);
    expect(await moderarMensagem(deps(), await grupo(), await gravar(ESTRANHO, "Uso o planilhax.com pra isso"))).toBeNull();
    expect(avisos).toHaveLength(0);
  });

  it("grupo sem moderação não avisa", async () => {
    await moderarGrupo(db, GRUPO, false);
    expect(await moderarMensagem(deps(), await grupo(), await gravar(ESTRANHO, "https://chat.whatsapp.com/xyz"))).toBeNull();
    expect(avisos).toHaveLength(0);
  });

  it("a avaliação do dono entra na conta", async () => {
    await moderarMensagem(deps(), await grupo(), await gravar(ESTRANHO, "https://chat.whatsapp.com/xyz"));
    expect(await avaliarOcorrencia(db, 1, "spam")).toContain("era spam");
    expect(await avaliarOcorrencia(db, 99, "spam")).toContain("Não achei");
    const r = await relatorioDaModeracao(db);
    expect(r.moderados).toEqual(["KoreOS Comunidade"]);
    expect(r).toMatchObject({ spam: 1, naoEra: 0, semAvaliacao: 0 });
  });
});
