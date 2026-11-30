/**
 * E-mail por encaminhamento (28/11/2026): o Teo sem Gmail. As regras puras e a entrada do
 * produto com um Resend falso; a caixa do assistente contra um Postgres de verdade, com
 * DATABASE_URL_TESTE (sem ela, essa parte pula).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { assuntoBase, comCaixaEncaminhada, receberEmail, temGmail, type EmailRecebido } from "../src/caixa_email.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { caixaDeOrigem, confirmacaoDoGmail, locaisCitados, tratarEmailRecebido } from "../src/entrada_email.js";
import type { Google } from "../src/google.js";
import { vigiarEmail } from "../src/vigia.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const DOMINIO = "mail.koreos.pro";

describe("regras do e-mail encaminhado", () => {
  it("sabe se a conexão tem Gmail", () => {
    expect(temGmail(["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.freebusy", "https://www.googleapis.com/auth/drive.file"])).toBe(false);
    expect(temGmail(["https://www.googleapis.com/auth/gmail.modify"])).toBe(true);
  });

  it("tira Re:, RES:, Fwd: e ENC: do assunto", () => {
    expect(assuntoBase("RE: Res: Proposta da obra")).toBe("proposta da obra");
    expect(assuntoBase("Fwd:  ENC: Proposta  da obra")).toBe("proposta da obra");
  });

  it("acha o endereço nosso em qualquer canto, e só no formato gerado", () => {
    const h = { "X-Forwarded-To": "eabcdefghjkmn@mail.koreos.pro", To: "lucas@gmail.com" };
    expect(locaisCitados([["lucas@gmail.com"], h], DOMINIO)).toEqual(["eabcdefghjkmn"]);
    expect(locaisCitados(["teo@mail.koreos.pro", "eabc@mail.koreos.pro"], DOMINIO)).toEqual([]);
  });

  it("acha a caixa que encaminhou nos cabeçalhos", () => {
    expect(caixaDeOrigem({ "x-forwarded-for": "Lucas@Gmail.com eabcdefghjkmn@mail.koreos.pro" }, DOMINIO)).toBe("lucas@gmail.com");
    expect(caixaDeOrigem({ "Delivered-To": "eabcdefghjkmn@mail.koreos.pro", "X-Original-To": "obra@empresa.com.br" }, DOMINIO)).toBe("obra@empresa.com.br");
    expect(caixaDeOrigem({}, DOMINIO)).toBe("");
  });

  it("reconhece a confirmação de encaminhamento do Gmail", () => {
    const c = confirmacaoDoGmail(
      "Equipe do Gmail <forwarding-noreply@google.com>",
      "(#123456789) Confirmação de encaminhamento do Gmail",
      "Clique: https://mail-settings.google.com/mail/vf-abc123 para confirmar",
    );
    expect(c?.codigo).toBe("123456789");
    expect(c?.link).toMatch(/^https:\/\/mail-settings\.google\.com\/mail\/vf-/);
    expect(confirmacaoDoGmail("cliente@x.com", "Proposta 123456789", "")).toBeNull();
    // O Gmail de hoje só manda o link; o número do link de ajuda não é código.
    const soLink = confirmacaoDoGmail(
      "forwarding-noreply@google.com",
      "(Confirmação de encaminhamento do Gmail: receber e-mail de x@gmail.com",
      "https://mail-settings.google.com/mail/vf-%5BABC%5D-XYZ\nhttp://support.google.com/mail/bin/answer.py?answer=184973.",
    );
    expect(soLink).toEqual({ codigo: "", link: "https://mail-settings.google.com/mail/vf-%5BABC%5D-XYZ" });
  });
});

describe("entrada do produto", () => {
  const resend = (corpo: object) => (async () => new Response(JSON.stringify(corpo), { status: 200 })) as unknown as typeof fetch;
  const db = (ids: string[]) => ({ query: async () => ({ rows: ids.map((id) => ({ id })), rowCount: ids.length }) }) as unknown as Db;

  it("entrega o e-mail ao assistente dono do endereço, com o conteúdo vindo da API", async () => {
    const entregues: { id: string; assunto: string; texto: string }[] = [];
    const n = await tratarEmailRecebido(
      {
        db: db(["a1"]),
        dominio: DOMINIO,
        resendKey: "re_x",
        entregar: async (id, e) => void entregues.push({ id, assunto: e.assunto, texto: e.texto }),
        avisar: async () => {},
        fetcher: resend({
          from: "Cliente <cliente@x.com>",
          to: ["lucas@gmail.com"],
          subject: "Proposta",
          html: "<p>Segue a <b>proposta</b></p>",
          headers: { "x-forwarded-to": "eabcdefghjkmn@mail.koreos.pro", "in-reply-to": "<m1@x>" },
          message_id: "<m2@x>",
        }),
      },
      { type: "email.received", data: { email_id: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" } },
    );
    expect(n).toBe(1);
    expect(entregues[0]).toMatchObject({ id: "a1", assunto: "Proposta" });
    expect(entregues[0].texto).toContain("Segue a proposta");
  });

  it("ignora outros eventos e e-mail de outro domínio", async () => {
    const base = { db: db(["a1"]), dominio: DOMINIO, resendKey: "re_x", entregar: async () => {}, avisar: async () => {} };
    expect(await tratarEmailRecebido({ ...base, fetcher: resend({}) }, { type: "email.sent", data: { email_id: "4ef9a417-02e9" } })).toBe(0);
    expect(
      await tratarEmailRecebido({ ...base, fetcher: resend({ to: ["contato@rossetti.eng.br"] }) }, { type: "email.received", data: { email_id: "4ef9a417-02e9" } }),
    ).toBe(0);
  });

  it("a confirmação do Gmail vira aviso, não e-mail na caixa", async () => {
    const avisos: string[] = [];
    let entregou = false;
    await tratarEmailRecebido(
      {
        db: db(["a1"]),
        dominio: DOMINIO,
        resendKey: "re_x",
        entregar: async () => void (entregou = true),
        avisar: async (_id, t) => void avisos.push(t),
        fetcher: resend({ from: "forwarding-noreply@google.com", to: ["eabcdefghjkmn@mail.koreos.pro"], subject: "(#987654321) Confirmação", text: "" }),
      },
      { type: "email.received", data: { email_id: "4ef9a417-02e9" } },
    );
    expect(entregou).toBe(false);
    expect(avisos[0]).toContain("987654321");
  });
});

describe.skipIf(!URL_TESTE)("caixa encaminhada do assistente", () => {
  let db: Db;
  let avisos: string[] = [];
  const email = (o: Partial<EmailRecebido> = {}): EmailRecebido => ({
    id: `r${Math.random()}`,
    de: "Ana <ana@cliente.com>",
    para: "lucas@gmail.com",
    assunto: "Orçamento",
    data: new Date(),
    texto: "Bom dia, segue o orçamento revisado.",
    messageId: "",
    emResposta: "",
    referencias: "",
    ...o,
  });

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
  const deps = () => ({ db, avisar: async (t: string) => void avisos.push(t) });

  it("guarda uma vez e busca no estilo do Gmail", async () => {
    const e = email({ id: "x1" });
    expect(await receberEmail(deps(), e)).toBe(true);
    expect(await receberEmail(deps(), e)).toBe(false);
    const g = comCaixaEncaminhada({} as Google, db);
    expect((await g.emails("newer_than:2d in:inbox orçamento", 5)).map((x) => x.id)).toEqual(["x1"]);
    expect(await g.emails("from:(fulano@x.com)", 5)).toEqual([]);
    expect(await g.emails("in:sent newer_than:3d", 5)).toEqual([]);
    expect((await g.email("x1")).assunto).toBe("Orçamento");
    await expect(g.enviarEmail({ para: "a@b.com", assunto: "x", corpo: "y" })).rejects.toThrow(/conector do Gmail/);
  });

  it("avisa pessoa importante e resposta a e-mail vigiado pelo assunto", async () => {
    await db.query(
      `INSERT INTO contatos (jid, nome, importancia, emails) VALUES ('5511999999999@s.whatsapp.net', 'Ana', 'importante', ARRAY['ana@cliente.com'])`,
    );
    await vigiarEmail(db, { conversa: "assunto:proposta da reforma", mensagens: 0, assunto: "Proposta da reforma", horas: 48 });
    await receberEmail(deps(), email({ assunto: "RE: Proposta da reforma", texto: "Aprovada!" }));
    expect(avisos.some((a) => a.startsWith("📧 Resposta no e-mail \"Proposta da reforma\""))).toBe(true);
    expect(avisos.some((a) => a.includes("*Ana* mandou e-mail"))).toBe(true);
    const aberto = await db.query("SELECT 1 FROM vigias WHERE respondido_em IS NULL");
    expect(aberto.rowCount).toBe(0);
  });
});
