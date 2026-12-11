/** Dados das telas novas (Agora, Pessoas, Atividade, números), pelo /app/* do assistente. Com DATABASE_URL_TESTE. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import * as repo from "../src/repo.js";
import { criarServidor } from "../src/server.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const TOKEN = "p".repeat(40);
const ANA = "5551911111111@s.whatsapp.net";

describe.skipIf(!URL_TESTE)("telas novas: /app/*", () => {
  let db: Db;
  let acoes: Record<string, string>[] = [];
  const app = () =>
    criarServidor({
      webhookToken: "w".repeat(20),
      aoEvento: async () => {},
      painel: { token: TOKEN, pagina: async () => "", acao: async (c) => void acoes.push(c), dados: { db, fuso: "America/Sao_Paulo" } },
    });
  const get = async (url: string, token = TOKEN) => (await app().inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } }));

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    acoes = [];
    await db.query("TRUNCATE contatos, mensagens, rascunhos, compromissos, vigias, acoes_agente RESTART IDENTITY CASCADE");
    await repo.garantirContato(db, ANA, { grupo: false, nomePush: "Ana" });
    await db.query("INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ('m1', $1, FALSE, 'texto', 'consegue me mandar o orçamento?', now() - interval '2 hours')", [ANA]);
    await db.query("UPDATE contatos SET espera_resposta = TRUE, situacao = 'pediu o orçamento', relacao = 'cliente', resumo = 'cliente da reforma' WHERE jid = $1", [ANA]);
  });

  it("sem o token, nada", async () => {
    expect((await get("/app/agora", "x".repeat(40))).statusCode).toBe(401);
  });

  it("Agora traz rascunho para aprovar e quem espera resposta", async () => {
    (await repo.criarRascunho(db, ANA, "Oi Ana, te mando hoje à tarde.", "teste")).id;
    const r = (await get("/app/agora")).json();
    expect(r.rascunhos[0]).toMatchObject({ nome: "Ana", texto: "Oi Ana, te mando hoje à tarde.", ultima_dele: "consegue me mandar o orçamento?" });
    expect(r.esperando[0]).toMatchObject({ nome: "Ana", situacao: "pediu o orçamento" });
  });

  it("Pessoas lista, abre a ficha e o dono corrige", async () => {
    expect((await get("/app/pessoas?filtro=clientes")).json()[0]).toMatchObject({ nome: "Ana", relacao: "cliente" });
    const s = app();
    const c = await s.inject({ method: "POST", url: `/app/pessoa/${ANA}`, headers: { authorization: `Bearer ${TOKEN}` }, payload: { tom: "formal", fatos: ["mora em Cuiabá", " "], importancia: "importante" } });
    expect(c.statusCode).toBe(200);
    const f = (await get(`/app/pessoa/${ANA}`)).json();
    expect(f).toMatchObject({ nome: "Ana", tom: "formal", fatos: ["mora em Cuiabá"], importancia: "importante", resumo: "cliente da reforma" });
  });

  it("Atividade diz por onde cada envio saiu; ação vai para o painel de sempre", async () => {
    const id = (await repo.criarRascunho(db, ANA, "Enviado pelo agente", "pelo Claude Code")).id;
    await db.query("UPDATE rascunhos SET status = 'enviado', decidido_em = now() WHERE id = $1", [id]);
    expect((await get("/app/atividade")).json().enviados[0]).toMatchObject({ nome: "Ana", caminho: "agente" });
    const r = await app().inject({ method: "POST", url: "/app/acao", headers: { authorization: `Bearer ${TOKEN}` }, payload: { acao: "enviar", id: "3" } });
    expect(r.json()).toEqual({ mensagem: "" });
    expect(acoes).toEqual([{ acao: "enviar", id: "3" }]);
    expect((await get("/app/numeros")).json()).toMatchObject({ mensagens: 1, pessoas: 1, esperando: 1 });
  });

  it("ação que falha volta 500 com erro em texto simples, sem o detalhe técnico", async () => {
    const s = criarServidor({
      webhookToken: "w".repeat(20),
      aoEvento: async () => {},
      painel: { token: TOKEN, pagina: async () => "", acao: async () => { throw new Error("pool esgotado"); }, dados: { db, fuso: "America/Sao_Paulo" } },
    });
    const r = await s.inject({ method: "POST", url: "/app/acao", headers: { authorization: `Bearer ${TOKEN}` }, payload: { acao: "enviar", id: "3" } });
    expect(r.statusCode).toBe(500);
    expect(r.json().erro).toBe("Não deu certo agora. Tente de novo em instantes.");
    expect(r.body).not.toContain("Error");
  });
});
