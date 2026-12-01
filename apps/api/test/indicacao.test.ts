/**
 * Indique e ganhe: código por conta, 30 dias grátis para o indicado (conta nova, uma vez, não a
 * própria), primeira cobrança no fim desses dias, e o mês de quem indicou quando o indicado paga.
 * Asaas falso. Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarCobranca, TrocaEmAndamento } from "../src/cobranca.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { codigoDe, recompensar, recompensarVencidas, registrarIndicado, registrarNumero, situacaoDaIndicacao } from "../src/indicacao.js";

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
    if (String(url).includes("/payments?limit=20")) return Response.json({ data: [{ id: "pay_1", status: "PENDING", value: 39, dueDate: "2026-12-29" }] });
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
    await db.query("TRUNCATE numeros_whatsapp, garantias_usadas");
    // Quem indica é cliente: pagou e tem o WhatsApp comprovado.
    await db.query("INSERT INTO assinaturas (usuario_id, status, primeiro_pagamento_em, pago_ate) VALUES ('a', 'ativa', now() - interval '40 days', now() + interval '20 days')");
    await db.query("INSERT INTO numeros_whatsapp (numero, usuario_id) VALUES ('556591110000', 'a')");
  });

  it("quem indica precisa ser cliente: conta sem pagamento não gera dias grátis", async () => {
    const codigo = await codigoDe(db, "c", "Caio");
    expect(await registrarIndicado(db, "b", codigo)).toEqual({ ok: false, motivo: "indicador_sem_assinatura" });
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
    // O vencimento é o dia em São Paulo.
    const daqui30 = new Date(Date.now() + 30 * 86400_000 - 3 * 3600_000).toISOString().slice(0, 10);
    expect(criada.nextDueDate).toBe(daqui30);
  });

  it("o mês de quem indicou só sai depois da garantia do indicado (uma vez); sem assinatura, 30 dias de acesso", async () => {
    const codigo = await codigoDe(db, "a", "Ana");
    await registrarIndicado(db, "b", codigo);
    // Ana assina e está ativa.
    await db.query(
      `INSERT INTO assinaturas (usuario_id, status, assinatura_id, pago_ate, primeiro_pagamento_em) VALUES ('a', 'ativa', 'sub_a', now() + interval '10 days', now() - interval '20 days')
       ON CONFLICT (usuario_id) DO UPDATE SET status = 'ativa', assinatura_id = 'sub_a', pago_ate = now() + interval '10 days'`,
    );
    await db.query("UPDATE assinaturas SET assinatura_id = 'sub_b' WHERE usuario_id = 'b'");
    const c = cobranca();
    const pagar = (id: string) => c.webhook({ id, event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_b", externalReference: "teo|b", dueDate: "2026-12-29" } });
    const adiar = (id: string) => c.adiarProximaCobranca(id);
    // O indicado tem WhatsApp próprio (sem isso, conta "laranja" não rende o mês).
    await db.query("INSERT INTO numeros_whatsapp (numero, usuario_id) VALUES ('5565988880000', 'b') ON CONFLICT DO NOTHING");
    pedidos = [];
    await pagar("e1");
    // Pagou, mas ainda está na garantia: nada para quem indicou (quem paga e pede o estorno não rende o mês).
    expect(await recompensarVencidas(db, 7, adiar)).toEqual([]);
    expect(pedidos.some((p) => p.url.endsWith("/subscriptions/sub_a") && p.metodo === "POST")).toBe(false);
    // Passou a garantia, ainda assinando: o mês sai.
    await db.query("UPDATE assinaturas SET primeiro_pagamento_em = now() - interval '8 days' WHERE usuario_id = 'b'");
    expect(await recompensarVencidas(db, 7, adiar)).toEqual([{ indicado: "b", indicador: "a" }]);
    expect(pedidos.find((p) => p.url.endsWith("/subscriptions/sub_a") && p.metodo === "POST")?.corpo).toEqual({ nextDueDate: "2027-01-10" });
    expect((await situacaoDaIndicacao(db, "a", "Ana", "https://t")).meses_ganhos).toBe(1);
    // Só uma vez.
    pedidos = [];
    expect(await recompensarVencidas(db, 7, adiar)).toEqual([]);
    expect(pedidos.some((p) => p.url.endsWith("/subscriptions/sub_a"))).toBe(false);

    // Quem indicou, cancelou e ainda tem período pago ganha 30 dias de acesso a mais.
    await db.query("UPDATE indicacoes SET recompensado_em = NULL");
    await db.query("UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, pago_ate = now() + interval '2 days' WHERE usuario_id = 'a'");
    await recompensar(db, "b", (id) => c.adiarProximaCobranca(id));
    const ta = (await db.query("SELECT teste_ate FROM assinaturas WHERE usuario_id = 'a'")).rows[0].teste_ate;
    expect(new Date(ta).getTime()).toBeGreaterThan(Date.now() + 25 * 86400_000);
    // Quem indicou e recebeu tudo de volta (sem período pago) não ganha o mês.
    await db.query("UPDATE indicacoes SET recompensado_em = NULL");
    await db.query("UPDATE assinaturas SET pago_ate = now() - interval '4 days', teste_ate = NULL WHERE usuario_id = 'a'");
    await recompensar(db, "b", (id) => c.adiarProximaCobranca(id));
    expect(await c.situacao("a")).toMatchObject({ acesso: false });
  });
  it("um WhatsApp, uma conta: número de outra conta não conecta; número que já passou pelo Teo não ganha a indicação", async () => {
    await db.query(
      `INSERT INTO assistentes (id, user_id, nome, numero, esquema, senha_db, token_instancia, webhook_token, instancia, porta, estado)
       VALUES ('as0a', 'a', 'Ana', '5565999990001', 'a_000000000a0a', 'x', 'x', 'x', 'teo-as0a', 4999, 'conectado')`,
    );
    expect(await registrarNumero(db, "b", "5565999990001")).toEqual({ ok: false, motivo: "outra_conta" });
    expect(await registrarNumero(db, "a", "5565999990001")).toMatchObject({ ok: true });
    // Sem o 9º dígito é o mesmo WhatsApp.
    expect(await registrarNumero(db, "b", "556599990001")).toEqual({ ok: false, motivo: "outra_conta" });
    // Número de uma conta que já foi excluída: conecta, mas a indicação desta conta cai.
    await db.query("INSERT INTO numeros_whatsapp (numero, usuario_id) VALUES ('556599990002', 'conta_excluida')");
    await registrarIndicado(db, "b", await codigoDe(db, "a", "Ana"));
    expect(await registrarNumero(db, "b", "5565999990002")).toEqual({ ok: true, semIndicacao: true });
    expect((await db.query("SELECT 1 FROM indicacoes WHERE indicado_id = 'b'")).rowCount).toBe(0);
    expect((await db.query<{ teste_ate: Date | null }>("SELECT teste_ate FROM assinaturas WHERE usuario_id = 'b'")).rows[0]?.teste_ate).toBeNull();
  });
  it("trava ocupada na hora do mês da indicação: a vez volta e a próxima rodada tenta", async () => {
    await registrarIndicado(db, "b", await codigoDe(db, "a", "Ana"));
    await db.query("UPDATE assinaturas SET status = 'ativa', primeiro_pagamento_em = now() - interval '8 days', pago_ate = now() + interval '20 days' WHERE usuario_id = 'b'");
    await db.query("INSERT INTO numeros_whatsapp (numero, usuario_id) VALUES ('556588880000', 'b') ON CONFLICT DO NOTHING");
    expect(await recompensarVencidas(db, 7, async () => { throw new TrocaEmAndamento(); })).toEqual([]);
    expect((await db.query("SELECT recompensado_em FROM indicacoes WHERE indicado_id = 'b'")).rows[0].recompensado_em).toBeNull();
  });
});
