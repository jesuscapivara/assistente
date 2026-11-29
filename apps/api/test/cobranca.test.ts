/**
 * Cobrança do Teo pelo Asaas (falso): sem teste grátis, liberação pelo webhook, evento
 * repetido, evento do KoreOS ignorado e a garantia de 7 dias (estorno do cartão e do Pix,
 * boleto para devolução manual). Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarCobranca, soDigitos } from "../src/cobranca.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe("documento", () => {
  it("aceita CPF e CNPJ, só os dígitos", () => {
    expect(soDigitos("123.456.789-09")).toBe("12345678909");
    expect(soDigitos("12.345.678/0001-90")).toBe("12345678000190");
    expect(soDigitos("123")).toBeNull();
  });
});

describe.skipIf(!URL_TESTE)("cobrança", () => {
  let db: Db;
  let pedidos: { metodo: string; url: string; corpo: any }[] = [];
  let pagas: { id: string; status: string; billingType: string; value: number }[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    const corpo = init?.body ? JSON.parse(String(init.body)) : null;
    pedidos.push({ metodo: String(init?.method), url: String(url), corpo });
    if (String(url).endsWith("/customers")) return Response.json({ id: "cus_1" });
    if (String(url).endsWith("/subscriptions")) return Response.json({ id: "sub_1" });
    if (String(url).includes("/payments?limit=100")) return Response.json({ data: pagas });
    if (String(url).includes("/payments?limit=1")) return Response.json({ data: [{ invoiceUrl: "https://asaas.exemplo/i/1" }] });
    return Response.json({});
  }) as unknown as typeof fetch;
  const cobranca = (ligada = true) =>
    criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada, fetcher });
  const pagar = (c: ReturnType<typeof cobranca>, id: string) =>
    c.webhook({ id, event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    pedidos = [];
    pagas = [];
    await db.query(`TRUNCATE "user" CASCADE`);
    await db.query("TRUNCATE asaas_eventos");
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u1', 'Ana', 'ana@x.com', true)`);
  });

  it("sem teste grátis: sem acesso até pagar; a cobrança vence hoje e o webhook libera", async () => {
    const c = cobranca();
    expect(await c.situacao("u1")).toMatchObject({ acesso: false, status: "aguardando", garantia_ate: null });
    expect(await c.assinar({ id: "u1", nome: "Ana", email: "ana@x.com" }, "123.456.789-09")).toBe("https://asaas.exemplo/i/1");
    const assinatura = pedidos.find((p) => p.url.endsWith("/subscriptions"))!.corpo;
    expect(assinatura).toMatchObject({ customer: "cus_1", billingType: "UNDEFINED", value: 39, cycle: "MONTHLY", externalReference: "teo|u1" });
    expect(assinatura.nextDueDate).toBe(new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10));

    expect(await pagar(c, "evt_1")).toEqual({ usuario: "u1", acesso: true });
    expect(await pagar(c, "evt_1")).toBeNull(); // repetido
    const s = await c.situacao("u1");
    expect(s.status).toBe("ativa");
    expect(new Date(s.pago_ate!).toISOString().slice(0, 10)).toBe("2027-01-12");
    expect(s.garantia_ate).not.toBeNull();
  });

  it("cancelar na garantia corta o acesso e estorna cartão e Pix; boleto fica para a devolução manual", async () => {
    const c = cobranca();
    await c.assinar({ id: "u1", nome: "Ana", email: "ana@x.com" }, "12345678909");
    await pagar(c, "evt_2");
    pagas = [
      { id: "pay_cartao", status: "CONFIRMED", billingType: "CREDIT_CARD", value: 39 },
      { id: "pay_boleto", status: "RECEIVED", billingType: "BOLETO", value: 39 },
      { id: "pay_futura", status: "PENDING", billingType: "UNDEFINED", value: 39 },
    ];
    const r = await c.cancelar("u1");
    expect(r).toEqual({ garantia: true, estornadas: ["pay_cartao"], manual: [{ id: "pay_boleto", valor: 39 }] });
    expect(pedidos.some((p) => p.metodo === "DELETE" && p.url.endsWith("/subscriptions/sub_1"))).toBe(true);
    expect(pedidos.some((p) => p.url.endsWith("/payments/pay_cartao/refund"))).toBe(true);
    expect(await c.temAcesso("u1")).toBe(false);
  });

  it("fora da garantia, cancelar só encerra a renovação e o acesso segue até o fim do período", async () => {
    const c = cobranca();
    await c.assinar({ id: "u1", nome: "Ana", email: "ana@x.com" }, "12345678909");
    await pagar(c, "evt_3");
    await db.query("UPDATE assinaturas SET primeiro_pagamento_em = now() - interval '10 days', pago_ate = now() + interval '20 days' WHERE usuario_id = 'u1'");
    pagas = [{ id: "pay_cartao", status: "CONFIRMED", billingType: "CREDIT_CARD", value: 39 }];
    expect(await c.cancelar("u1")).toEqual({ garantia: false, estornadas: [], manual: [] });
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
    expect(await c.temAcesso("u1")).toBe(true);
  });

  it("evento do KoreOS (sem a referência do Teo) é ignorado", async () => {
    expect(await cobranca().webhook({ id: "evt_k", event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_x", externalReference: "org123|pro|mensal", dueDate: "2026-12-01" } })).toBeNull();
  });

  it("convidado do beta (lista, com e-mail ou @domínio) nasce isento; os outros pagam", async () => {
    const c = criarCobranca({
      db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada: true, fetcher,
      convidados: ["@convidado.com"],
    });
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u2', 'Bia', 'Bia@Convidado.com', true)`);
    expect(await c.situacao("u2")).toMatchObject({ acesso: true, isento: true, status: "ativa" });
    expect(await c.situacao("u1")).toMatchObject({ acesso: false, isento: false, status: "aguardando" });
  });

  it("painel do admin: cada conta com a situação, e o resumo com pagantes e receita", async () => {
    const c = cobranca();
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u2', 'Bia', 'bia@x.com', true), ('u3', 'Caio', 'caio@x.com', true)`);
    await c.assinar({ id: "u1", nome: "Ana", email: "ana@x.com" }, "123.456.789-09");
    await pagar(c, "evt_p");
    await c.situacao("u2");
    await db.query("UPDATE assinaturas SET isento = TRUE WHERE usuario_id = 'u2'");
    const p = await c.painel();
    expect(p.resumo).toMatchObject({ contas: 3, pagantes: 1, isentos: 1, aguardando: 1, receita_mensal_centavos: 3900, em_garantia: 1 });
    const porId = Object.fromEntries(p.contas.map((x) => [x.id, x]));
    expect(porId.u1).toMatchObject({ situacao: "ativa", acesso: true, assinatura_id: "sub_1", whatsapp: "sem_assistente" });
    expect(porId.u2).toMatchObject({ situacao: "isento", acesso: true });
    expect(porId.u3).toMatchObject({ situacao: "sem_assinatura", acesso: false });
  });

  it("com a cobrança desligada (beta) ou isento, sempre tem acesso", async () => {
    expect(await cobranca(false).temAcesso("u1")).toBe(true);
    await cobranca().situacao("u1");
    await db.query("UPDATE assinaturas SET isento = TRUE WHERE usuario_id = 'u1'");
    expect(await cobranca(true).temAcesso("u1")).toBe(true);
  });
});
