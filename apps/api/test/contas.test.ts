/**
 * Várias contas (29/11/2026): a lista que o produto passa, o Google que junta as agendas e
 * devolve cada id à conta dele, e o Outlook lido direto entrando no caminho do e-mail
 * encaminhado (com DATABASE_URL_TESTE para a parte com banco).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { contaDoId, googleCombinado, idDaConta, lerContas } from "../src/contas.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import type { Microsoft } from "../src/ferramentas_microsoft.js";
import type { Evento, Google } from "../src/google.js";
import { doOutlook, lerOutlook } from "../src/outlook_entrada.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe("lista de contas", () => {
  it("lê o JSON do produto e, sem ele, fica com a conta única de antes", () => {
    const json = JSON.stringify([
      { conta: "a@x.com", refresh: "r1", escopos: ["s"] },
      { conta: "b@x.com", refresh: "r2", escopos: [] },
    ]);
    expect(lerContas(json).map((c) => c.conta)).toEqual(["a@x.com", "b@x.com"]);
    expect(lerContas(undefined, { refresh: "r0", escopos: ["e"] })).toEqual([{ conta: "", refresh: "r0", escopos: ["e"] }]);
    expect(lerContas("lixo", { refresh: "r0", escopos: [] })).toHaveLength(1);
    expect(lerContas(undefined)).toEqual([]);
  });

  it("o id da padrão fica igual; o das outras leva o número e volta certo", () => {
    expect(idDaConta(0, "abc")).toBe("abc");
    expect(idDaConta(2, "abc")).toBe("2~abc");
    expect(contaDoId("2~abc", 3)).toEqual({ indice: 2, id: "abc" });
    expect(contaDoId("abc", 3)).toEqual({ indice: 0, id: "abc" });
    // Número fora das contas que existem: é um id comum da padrão.
    expect(contaDoId("7~abc", 3)).toEqual({ indice: 0, id: "7~abc" });
  });
});

describe("Google com várias contas", () => {
  const ev = (id: string, h: number): Evento => ({
    id,
    titulo: id,
    inicio: new Date(`2026-12-01T${String(h).padStart(2, "0")}:00:00Z`),
    fim: new Date(`2026-12-01T${String(h + 1).padStart(2, "0")}:00:00Z`),
    diaInteiro: false,
    local: "",
    descricao: "",
    convidados: [],
  });
  const falso = (nome: string, eventos: Evento[], cancelados: string[]) =>
    ({
      eventos: async () => eventos,
      ocupado: async () => eventos.map((e) => ({ inicio: e.inicio, fim: e.fim })),
      cancelar: async (id: string) => void cancelados.push(`${nome}:${id}`),
      criarEvento: async () => `${nome}-novo`,
    }) as unknown as Google;

  it("junta as agendas em ordem, marca a conta e cancela na conta certa", async () => {
    const cancelados: string[] = [];
    const g = googleCombinado([
      { conta: "pessoal@gmail.com", g: falso("p", [ev("e1", 15)], cancelados) },
      { conta: "obra@empresa.com", g: falso("o", [ev("e2", 9)], cancelados) },
    ]);
    const eventos = await g.eventos(new Date(), new Date());
    expect(eventos.map((e) => [e.id, e.conta])).toEqual([
      ["1~e2", "obra@empresa.com"],
      ["e1", "pessoal@gmail.com"],
    ]);
    expect(await g.ocupado(new Date(), new Date())).toHaveLength(2);
    await g.cancelar("1~e2");
    await g.cancelar("e1");
    expect(cancelados).toEqual(["o:e2", "p:e1"]);
    expect(await g.criarEvento({ titulo: "x", inicio: new Date(), fim: new Date() })).toBe("p-novo");
  });

  it("uma conta só passa direto", () => {
    const g = falso("p", [], []);
    expect(googleCombinado([{ conta: "a", g }])).toBe(g);
  });
});

describe("Outlook lido direto", () => {
  it("converte a mensagem do Graph no e-mail do Teo, com a caixa de origem", () => {
    const e = doOutlook(
      {
        id: "AAMk1",
        internetMessageId: "<m2@x>",
        subject: "RE: Proposta",
        receivedDateTime: "2026-11-29T12:00:00Z",
        from: { emailAddress: { name: "Ana", address: "ana@cliente.com" } },
        toRecipients: [{ emailAddress: { address: "lucas@outlook.com" } }],
        body: { content: "Aprovada" },
        internetMessageHeaders: [{ name: "In-Reply-To", value: "<m1@x>" }],
      },
      "Lucas@Outlook.com",
    );
    expect(e).toMatchObject({ id: "ms:AAMk1", de: "Ana <ana@cliente.com>", emResposta: "<m1@x>", messageId: "<m2@x>", caixa: "lucas@outlook.com" });
  });
});

describe.skipIf(!URL_TESTE)("Outlook entrando na caixa do assistente", () => {
  let db: Db;
  let avisos: string[] = [];
  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    avisos = [];
    await db.query("TRUNCATE contatos, vigias, alertas, emails_recebidos RESTART IDENTITY CASCADE");
  });

  it("lê cada conta com e-mail, avisa pessoa importante, não repete e uma conta com erro não para a outra", async () => {
    await db.query(
      `INSERT INTO contatos (jid, nome, importancia, emails) VALUES ('5511999999999@s.whatsapp.net', 'Ana', 'importante', ARRAY['ana@cliente.com'])`,
    );
    const caminhos: string[] = [];
    const ms = (valor: unknown[]) =>
      ({
        api: async (c: string) => {
          caminhos.push(c);
          return { value: valor };
        },
      }) as unknown as Microsoft;
    const quebrada = { api: async () => Promise.reject(new Error("401")) } as unknown as Microsoft;
    const msg = {
      id: "AAMk1",
      subject: "Orçamento",
      receivedDateTime: new Date().toISOString(),
      from: { emailAddress: { name: "Ana", address: "ana@cliente.com" } },
      body: { content: "Segue" },
    };
    const contas = [
      { conta: "quebrada@outlook.com", escopos: ["Mail.Read"], ms: quebrada },
      { conta: "lucas@outlook.com", escopos: ["Mail.ReadWrite"], ms: ms([msg]) },
      { conta: "sem-email@outlook.com", escopos: ["Calendars.Read"], ms: ms([msg]) },
    ];
    const deps = { db, avisar: async (t: string) => void avisos.push(t) };
    expect(await lerOutlook(deps, contas)).toBe(1);
    expect(await lerOutlook(deps, contas)).toBe(0);
    expect(caminhos.every((c) => c.startsWith("/me/mailFolders/inbox/messages?"))).toBe(true);
    expect(avisos.filter((a) => a.includes("*Ana* mandou e-mail"))).toHaveLength(1);
    const caixa = await db.query("SELECT caixa FROM emails_recebidos");
    expect(caixa.rows).toEqual([{ caixa: "lucas@outlook.com" }]);
  });
});

describe("várias contas: sem repetir e sem lista parcial (01/12/2026)", () => {
  const ev = (id: string, chave?: string): Evento => ({ id, titulo: id, inicio: new Date("2026-12-01T13:00:00Z"), fim: new Date("2026-12-01T14:00:00Z"), diaInteiro: false, local: "", descricao: "", convidados: [], chave });
  const g = (eventos: () => Promise<Evento[]>) => ({ eventos }) as unknown as Google;

  it("a agenda da empresa compartilhada com a pessoal aparece uma vez", async () => {
    const c = googleCombinado([
      { conta: "pessoal", g: g(async () => [ev("ag:empresa:1", "u1|1")]) },
      { conta: "empresa", g: g(async () => [ev("1", "u1|1"), ev("2", "u2|1")]) },
    ]);
    expect((await c.eventos(new Date(), new Date())).map((e) => e.id)).toEqual(["ag:empresa:1", "1~2"]);
  });

  it("uma conta fora é erro, não lista parcial", async () => {
    const c = googleCombinado([
      { conta: "a", g: g(async () => [ev("1")]) },
      { conta: "b", g: g(async () => Promise.reject(new Error("fetch failed"))) },
    ]);
    await expect(c.eventos(new Date(), new Date())).rejects.toThrow("fetch failed");
  });
});
