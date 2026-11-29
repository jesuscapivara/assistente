/**
 * Indique e ganhe: código por conta, 30 dias grátis para o indicado (conta nova, uma vez, não a
 * própria), primeira cobrança no fim desses dias, e o mês de quem indicou quando o indicado paga.
 * Asaas falso. Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarCobranca } from "../src/cobranca.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { codigoDe, recompensar, registrarIndicado, situacaoDaIndicacao } from "../src/indicacao.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("indique e ganhe", () => {
  let db: Db;
  let pedidos: { metodo: string; url: string; corpo: any }[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    const corpo = init?.body ? JSON.parse(String(init.body)) : null;
    pedidos.push({ metodo: String(init?.method), url: String(url), corpo });
    if (String(url).endsWith("/customers")) return Response.json({ id: "cus_1" });
    if (String(url).endsWith("/subscriptions") && init?.method === "POST") return Response.json({ id: "sub_b" });
    if (String(url).endsWith("/subscriptions/sub_a") && init?.method === "GET") return Response.json({ id: "sub_a", nextDueDate: "2026-12-10" });
    if (String(url).includes("/payments?limit=1")) return Response.json({ data: [{ id: "pay_1", status: "PENDING", value: 39, dueDate: "2026-12-29" }] });
    if (String(url).endsWith("/pixQrCode")) return Response.json({ encodedImage: "QR", payload: "PIX" });
    return Response.json({});
  }) as unknown as typeof fetch;
  const cobranca = () =>
    criarCobranca({
      db,
      apiKey: "k",
      apiUrl: "https://asaas.exemplo/v3",
      testeDias: 0,
      garantiaDias: 7,
      ligada: true,
      fetcher,
      aoPrimeiroPagamento: async (u) => void (await recompensar(db, u, (id) => cobranca().adiarProximaCobranca(id))),
    });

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
    await db.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt") VALUES
         ('a', 'Ana Souza', 'ana@x.com', true, now() - interval '60 days'),
         ('b', 'Bruno', 'bruno@x.com', true, now() - interval '1 day'),
         ('c', 'Caio', 'caio@x.com', true, now() - interval '30 days')`,
    );
  });

  it("código estável, legível e começando pelo nome", async () => {
    const c1 = await codigoDe(db, "a", "Ana Souza");
    expect(c1).toMatch(/^ANA[A-HJ-NP-Z2-9]{4}$/);
    expect(await codigoDe(db, "a", "Ana Souza")).toBe(c1);
    const s = await situacaoDaIndicacao(db, "a", "Ana Souza", "https://teo.koreos.pro/");
    expect(s).toMatchObject({ codigo: c1, link: `https://teo.koreos.pro/?i=${c1}`, indicados: 0, meses_ganhos: 0, dias_gratis: 30 });
  });

  it("indicado ganha 30 dias: uma vez, conta nova, não a própria; a 1ª cobrança vence no fim deles", async () => {
    const codigo = await codigoDe(db, "a", "Ana");
    expect(await registrarIndicado(db, "a", codigo)).toEqual({ ok: false, motivo: "propria_conta" });
    expect(await registrarIndicado(db, "c", codigo)).toEqual({ ok: false, motivo: "conta_antiga" });
    expect(await registrarIndicado(db, "b", "NAOEXISTE")).toEqual({ ok: false, motivo: "codigo_invalido" });
    expect(await registrarIndicado(db, "b", codigo.toLowerCase())).toEqual({ ok: true, dias: 30 });
    expect(await registrarIndicado(db, "b", codigo)).toEqual({ ok: false, motivo: "ja_indicado" });

    const c = cobranca();
    expect(await c.situacao("b")).toMatchObject({ acesso: true, status: "teste" });
    await c.assinar({ id: "b", nome: "Bruno", email: "bruno@x.com" }, { forma: "PIX", documento: "12345678909", plano: "solo", ciclo: "mensal" });
    const criada = pedidos.find((p) => p.url.endsWith("/subscriptions") && p.metodo === "POST")!.corpo;
    const daqui30 = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
    expect(criada.nextDueDate).toBe(daqui30);
  });

  it("o indicado paga a 1ª vez: quem indicou ganha o mês (uma vez); sem assinatura, 30 dias de acesso", async () => {
    const codigo = await codigoDe(db, "a", "Ana");
    await registrarIndicado(db, "b", codigo);
    // Ana assina e está ativa.
    await db.query(
      `INSERT INTO assinaturas (usuario_id, status, assinatura_id, pago_ate, primeiro_pagamento_em) VALUES ('a', 'ativa', 'sub_a', now() + interval '10 days', now() - interval '20 days')`,
    );
    await db.query("UPDATE assinaturas SET assinatura_id = 'sub_b' WHERE usuario_id = 'b'");
    const c = cobranca();
    const pagar = (id: string) => c.webhook({ id, event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_b", externalReference: "teo|b", dueDate: "2026-12-29" } });
    pedidos = [];
    await pagar("e1");
    expect(pedidos.find((p) => p.url.endsWith("/subscriptions/sub_a") && p.metodo === "POST")?.corpo).toEqual({ nextDueDate: "2027-01-10", updatePendingPayments: true });
    expect((await situacaoDaIndicacao(db, "a", "Ana", "https://t")).meses_ganhos).toBe(1);
    // Segundo pagamento do indicado não dá outro mês.
    pedidos = [];
    await pagar("e2");
    expect(pedidos.some((p) => p.url.endsWith("/subscriptions/sub_a"))).toBe(false);

    // Quem indicou sem assinatura ativa ganha 30 dias de acesso.
    await db.query("UPDATE indicacoes SET recompensado_em = NULL");
    await db.query("DELETE FROM assinaturas WHERE usuario_id = 'a'");
    await recompensar(db, "b", (id) => c.adiarProximaCobranca(id));
    expect(await c.situacao("a")).toMatchObject({ acesso: true });
  });
});
