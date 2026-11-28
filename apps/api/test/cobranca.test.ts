/**
 * Cobrança do Teo pelo Asaas (falso): assinar, liberar pelo webhook, repetir evento,
 * ignorar o que é do KoreOS e cortar no fim do teste. Com DATABASE_URL_TESTE.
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
  const fetcher = (async (url: string, init?: RequestInit) => {
    const corpo = init?.body ? JSON.parse(String(init.body)) : null;
    pedidos.push({ metodo: String(init?.method), url: String(url), corpo });
    if (String(url).endsWith("/customers")) return Response.json({ id: "cus_1" });
    if (String(url).endsWith("/subscriptions")) return Response.json({ id: "sub_1" });
    if (String(url).includes("/payments")) return Response.json({ data: [{ invoiceUrl: "https://asaas.exemplo/i/1" }] });
    return Response.json({});
  }) as unknown as typeof fetch;
  const cobranca = (ligada = true) => criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 14, ligada, fetcher });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    pedidos = [];
    await db.query(`TRUNCATE "user" CASCADE`);
    await db.query("TRUNCATE asaas_eventos");
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u1', 'Ana', 'ana@x.com', true)`);
  });

  it("começa no teste, assina com a primeira cobrança no fim do teste, e o webhook libera", async () => {
    const c = cobranca();
    const s = await c.situacao("u1");
    expect(s).toMatchObject({ acesso: true, status: "teste", isento: false });
    expect(await c.assinar({ id: "u1", nome: "Ana", email: "ana@x.com" }, "123.456.789-09")).toBe("https://asaas.exemplo/i/1");
    const assinatura = pedidos.find((p) => p.url.endsWith("/subscriptions"))!.corpo;
    expect(assinatura).toMatchObject({ customer: "cus_1", billingType: "UNDEFINED", value: 39, cycle: "MONTHLY", externalReference: "teo|u1" });
    expect(assinatura.nextDueDate).toBe(new Date(s.teste_ate!).toISOString().slice(0, 10));

    // Fim do teste sem pagar: sem acesso.
    await db.query("UPDATE assinaturas SET teste_ate = now() - interval '1 day' WHERE usuario_id = 'u1'");
    expect(await c.temAcesso("u1")).toBe(false);
    expect(await c.semAcesso()).toEqual(["u1"]);

    const evento = { id: "evt_1", event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } };
    expect(await c.webhook(evento)).toEqual({ usuario: "u1", acesso: true });
    expect(await c.webhook(evento)).toBeNull(); // repetido
    const depois = await c.situacao("u1");
    expect(depois.status).toBe("ativa");
    expect(new Date(depois.pago_ate!).toISOString().slice(0, 10)).toBe("2027-01-12");
  });

  it("evento do KoreOS (sem a referência do Teo) é ignorado", async () => {
    expect(await cobranca().webhook({ id: "evt_k", event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_x", externalReference: "org123|pro|mensal", dueDate: "2026-12-01" } })).toBeNull();
  });

  it("com a cobrança desligada (beta) ou isento, sempre tem acesso", async () => {
    await cobranca().situacao("u1");
    await db.query("UPDATE assinaturas SET teste_ate = now() - interval '1 day' WHERE usuario_id = 'u1'");
    expect(await cobranca(false).temAcesso("u1")).toBe(true);
    await db.query("UPDATE assinaturas SET isento = TRUE WHERE usuario_id = 'u1'");
    expect(await cobranca(true).temAcesso("u1")).toBe(true);
  });
});
