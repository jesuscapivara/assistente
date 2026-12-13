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
  // O Asaas falso: `criar` decide o POST de assinatura; `primeira` é o status da 1ª cobrança;
  // `naReferencia` é o que a busca pela referência acha.
  let criar: "ok" | "recusa" | "sem_resposta" = "ok";
  let primeira = "PENDING";
  // Status da cobrança avulsa da diferença de uma troca (cartão aprovado = CONFIRMED; Pix = PENDING).
  let ajuste = "CONFIRMED";
  let ajustesPagos: { id: string; status: string; billingType: string; value: number }[] = [];
  // Id da próxima assinatura criada (o checkout cria a nova antes de apagar a antiga).
  let novaAssinatura = "sub_1";
  const refundados = new Set<string>();
  let naReferencia: { id: string; status: string; externalReference: string; value?: number; cycle?: string; billingType?: string }[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    const corpo = init?.body ? JSON.parse(String(init.body)) : null;
    const u = String(url);
    pedidos.push({ metodo: String(init?.method), url: u, corpo });
    if (u.endsWith("/customers")) return Response.json({ id: "cus_1" });
    if (u.endsWith("/subscriptions") && init?.method === "POST") {
      if (criar === "recusa") return Response.json({ errors: [{ description: "Transação não autorizada" }] }, { status: 400 });
      if (criar === "sem_resposta") throw new TypeError("fetch failed");
      return Response.json({ id: novaAssinatura });
    }
    if (u.includes("/subscriptions?customer=")) return Response.json({ data: naReferencia });
    if (u.includes("/payments?limit=100")) return Response.json({ data: pagas });
    if (u.includes("/payments?limit=20"))
      return Response.json({
        data: [{ id: "pay_1", status: primeira, value: 39, dueDate: "2026-11-29", invoiceUrl: "https://asaas.exemplo/i/1", bankSlipUrl: "https://asaas.exemplo/b/1" }],
      });
    if (u.endsWith("/pixQrCode")) return Response.json({ encodedImage: "QR", payload: "PIXCOPIA" });
    if (u.endsWith("/identificationField")) return Response.json({ identificationField: "23790.00000" });
    if (u.endsWith("/payments") && init?.method === "POST") return Response.json({ id: "pay_aj", status: ajuste, invoiceUrl: "https://asaas.exemplo/i/aj" });
    if (u.includes("externalReference=teo-ajuste")) return Response.json({ data: ajustesPagos });
    // Estorno: no cartão sai na hora (REFUNDED); no Pix fica esperando (como no sandbox).
    const estorno = /\/payments\/([^/?]+)\/refund$/.exec(u);
    if (estorno && init?.method === "POST") {
      refundados.add(estorno[1]);
      return Response.json({});
    }
    const umaCobranca = /\/payments\/([^/?]+)$/.exec(u);
    if (umaCobranca && (!init?.method || init.method === "GET")) {
      const c = [...pagas, ...ajustesPagos].find((x) => x.id === umaCobranca[1]);
      if (c) return Response.json({ ...c, status: refundados.has(c.id) && c.billingType === "CREDIT_CARD" ? "REFUNDED" : c.status });
    }
    return Response.json({});
  }) as unknown as typeof fetch;
  const pix = { forma: "PIX" as const, documento: "123.456.789-09" };
  const cartao = {
    forma: "CREDIT_CARD" as const,
    documento: "12345678909",
    cartao: { nome: "ANA SILVA", numero: "4111111111111111", mes: "12", ano: "30", cvv: "123" },
    titular: { cep: "78000-000", numero: "100", celular: "(65) 99999-1234" },
  };
  const ana = { id: "u1", nome: "Ana", email: "ana@x.com" };
  const cobranca = (ligada = true) =>
    criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada, fetcher });
  const pagar = (c: ReturnType<typeof cobranca>, id: string) =>
    c.webhook({ id, event: "PAYMENT_CONFIRMED", payment: { id: `pay_${id}`, subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });
  /** As cobranças de `pagas` e `ajustesPagos` como aplicadas pelo Teo (o reembolso parte desse registro). */
  const aplicadas = async () => {
    for (const x of [...pagas, ...ajustesPagos]) await db.query("INSERT INTO pagamentos_aplicados (pagamento_id, usuario_id) VALUES ($1, 'u1') ON CONFLICT DO NOTHING", [x.id]);
  };

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    pedidos = [];
    pagas = [];
    criar = "ok";
    primeira = "PENDING";
    ajuste = "CONFIRMED";
    ajustesPagos = [];
    novaAssinatura = "sub_1";
    refundados.clear();
    naReferencia = [];
    await db.query(`TRUNCATE "user" CASCADE`);
    await db.query("TRUNCATE asaas_eventos, estornos, pagamentos_aplicados, garantias_usadas, promocoes, cupons_reservas, cupons, cupons_usados, direitos_conta");
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u1', 'Ana', 'ana@x.com', true)`);
  });

  it("sem teste grátis: sem acesso até pagar; a cobrança vence hoje e o webhook libera", async () => {
    const c = cobranca();
    expect(await c.situacao("u1")).toMatchObject({ acesso: false, status: "aguardando", garantia_ate: null });
    expect(await c.assinar(ana, pix)).toMatchObject({ ok: true, forma: "PIX", situacao: "aguardando", pix: { imagem: "QR", copiaECola: "PIXCOPIA" } });
    const assinatura = pedidos.find((p) => p.url.endsWith("/subscriptions"))!.corpo;
    expect(assinatura).toMatchObject({ customer: "cus_1", billingType: "PIX", value: 39, cycle: "MONTHLY", externalReference: "teo|u1|solo|mensal" });
    expect(assinatura.nextDueDate).toBe(new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10));

    expect(await pagar(c, "evt_1")).toMatchObject({ usuario: "u1", acesso: true });
    expect(await pagar(c, "evt_1")).toBeNull(); // repetido
    const s = await c.situacao("u1");
    expect(s.status).toBe("ativa");
    expect(new Date(s.pago_ate!).toISOString().slice(0, 10)).toBe("2027-01-12");
    expect(s.garantia_ate).not.toBeNull();
  });

  it("cancelar na garantia corta o acesso e estorna cartão e Pix; boleto fica para a devolução manual", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_2");
    pagas = [
      { id: "pay_cartao", status: "CONFIRMED", billingType: "CREDIT_CARD", value: 39 },
      { id: "pay_boleto", status: "RECEIVED", billingType: "BOLETO", value: 39 },
      { id: "pay_futura", status: "PENDING", billingType: "UNDEFINED", value: 39 },
    ];
    await aplicadas();
    const r = await c.cancelar("u1", undefined, { reembolso: true });
    expect(r).toEqual({ garantia: true, estornadas: ["pay_cartao"], manual: [{ id: "pay_boleto", valor: 39 }] });
    expect(pedidos.some((p) => p.metodo === "DELETE" && p.url.endsWith("/subscriptions/sub_1"))).toBe(true);
    expect(pedidos.some((p) => p.url.endsWith("/payments/pay_cartao/refund"))).toBe(true);
    expect(await c.temAcesso("u1")).toBe(false);
  });

  it("fora da garantia, cancelar só encerra a renovação e o acesso segue até o fim do período", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_3");
    await db.query("UPDATE assinaturas SET primeiro_pagamento_em = now() - interval '10 days', garantia_desde = now() - interval '10 days', pago_ate = now() + interval '20 days' WHERE usuario_id = 'u1'");
    pagas = [{ id: "pay_cartao", status: "CONFIRMED", billingType: "CREDIT_CARD", value: 39 }];
    expect(await c.cancelar("u1", undefined, { reembolso: true })).toEqual({ garantia: false, estornadas: [], manual: [] });
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
    expect(await c.temAcesso("u1")).toBe(true);
  });

  it("checkout: o mesmo Pix é reaproveitado e trocar para boleto troca a assinatura", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await c.assinar(ana, { forma: "PIX" });
    expect(pedidos.filter((p) => p.metodo === "POST" && p.url.endsWith("/subscriptions"))).toHaveLength(1);
    expect(await c.situacao("u1")).toMatchObject({ tem_documento: true, forma: "PIX" });
    novaAssinatura = "sub_2";
    const boleto = await c.assinar(ana, { forma: "BOLETO" });
    expect(boleto).toMatchObject({ ok: true, boleto: { linhaDigitavel: "23790.00000", pdf: "https://asaas.exemplo/b/1" } });
    expect(pedidos.some((p) => p.metodo === "DELETE" && p.url.endsWith("/subscriptions/sub_1"))).toBe(true);
  });

  it("checkout no cartão: recusado diz o motivo; aprovado não guarda o cartão, só o titular", async () => {
    const c = cobranca();
    criar = "recusa";
    expect(await c.assinar(ana, cartao)).toMatchObject({ ok: false, status: 422, code: "CARTAO_RECUSADO", message: "Cartão não aprovado: Transação não autorizada" });
    criar = "ok";
    primeira = "CONFIRMED";
    expect(await c.assinar(ana, cartao)).toMatchObject({ ok: true, forma: "CREDIT_CARD", situacao: "pago" });
    const enviado = pedidos.filter((p) => p.metodo === "POST" && p.url.endsWith("/subscriptions")).at(-1)!.corpo;
    expect(enviado.creditCard).toMatchObject({ number: "4111111111111111", expiryYear: "2030", ccv: "123" });
    expect(enviado.creditCardHolderInfo).toMatchObject({ postalCode: "78000000", mobilePhone: "65999991234", cpfCnpj: "12345678909" });
    const linha = (await db.query("SELECT row_to_json(a)::text AS t FROM assinaturas a WHERE usuario_id = 'u1'")).rows[0].t as string;
    expect(linha).not.toContain("4111");
    expect(linha).not.toContain("ANA SILVA");
    expect(await c.situacao("u1")).toMatchObject({ titular_salvo: { cep: "78000000", numero: "100", celular: "65999991234" } });
  });

  it("checkout no cartão confere os dados antes de ir ao Asaas", async () => {
    const r = await cobranca().assinar(ana, { ...cartao, titular: { cep: "78000-000", numero: "100", celular: "6533334444" } });
    expect(r).toMatchObject({ ok: false, code: "TITULAR_INVALIDO" });
    expect(pedidos.some((p) => p.url.endsWith("/subscriptions"))).toBe(false);
  });

  it("checkout sem resposta do Asaas: não cria outra; a próxima tentativa acha a assinatura pela referência", async () => {
    const c = cobranca();
    criar = "sem_resposta";
    expect(await c.assinar(ana, pix)).toMatchObject({ ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO" });
    naReferencia = [{ id: "sub_1", status: "ACTIVE", externalReference: "teo|u1", value: 39, cycle: "MONTHLY", billingType: "PIX" }];
    criar = "ok";
    expect(await c.assinar(ana, pix)).toMatchObject({ ok: true, pix: { copiaECola: "PIXCOPIA" } });
    expect(pedidos.filter((p) => p.metodo === "POST" && p.url.endsWith("/subscriptions"))).toHaveLength(1);
  });

  it("checkout: um por vez, e quem já paga não assina de novo", async () => {
    const c = cobranca();
    await c.situacao("u1");
    await db.query("UPDATE assinaturas SET checkout_ate = now() + interval '1 minute' WHERE usuario_id = 'u1'");
    expect(await c.assinar(ana, pix)).toMatchObject({ ok: false, code: "CHECKOUT_EM_ANDAMENTO" });
    await db.query("UPDATE assinaturas SET checkout_ate = NULL, status = 'ativa', pago_ate = now() + interval '20 days' WHERE usuario_id = 'u1'");
    expect(await c.assinar(ana, pix)).toMatchObject({ ok: false, code: "JA_ASSINANTE" });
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
    // Sem o e-mail confirmado, não é isento (qualquer um se cadastraria com um endereço do domínio)...
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u3', 'Caio', 'caio@convidado.com', false)`);
    expect(await c.situacao("u3")).toMatchObject({ isento: false });
    // ...e passa a ser quando confirma.
    await db.query(`UPDATE "user" SET "emailVerified" = true WHERE id = 'u3'`);
    expect(await c.situacao("u3")).toMatchObject({ isento: true, acesso: true });
  });

  it("turma com vagas (TEO_VAGAS): testers contam, a equipe não; cheia, o checkout recusa e a conta fica na lista de espera", async () => {
    const comVagas = (vagas: number) =>
      criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada: true, fetcher, vagas, vagasFora: [" Equipe@X.com "] });
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u2', 'Bia', 'bia@x.com', true), ('u3', 'Caio', 'caio@x.com', true), ('u4', 'Equipe', 'equipe@x.com', true)`);
    // Bia paga e Caio é tester isento: os dois ocupam vaga. A conta da equipe (vagasFora) não.
    await db.query(`INSERT INTO assinaturas (usuario_id, isento, status) VALUES ('u2', false, 'ativa'), ('u3', true, 'ativa'), ('u4', true, 'ativa')`);
    expect(await comVagas(2).vagasRestantes()).toBe(0);
    expect(await comVagas(2).assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" })).toMatchObject({ ok: false, code: "TURMA_CHEIA" });
    expect(pedidos.some((p) => p.url.endsWith("/subscriptions"))).toBe(false);
    // Com vaga, assina; e quem tem Pix em aberto já ocupa a vaga dele.
    expect(await comVagas(3).assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" })).toMatchObject({ ok: true });
    expect(await comVagas(3).vagasRestantes()).toBe(0);
    // Sem limite configurado, não conta nada.
    expect(await cobranca().vagasRestantes()).toBeNull();
  });

  it("painel do admin: cada conta com a situação, e o resumo com pagantes e receita", async () => {
    const c = cobranca();
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u2', 'Bia', 'bia@x.com', true), ('u3', 'Caio', 'caio@x.com', true)`);
    await c.assinar(ana, pix);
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

  it("planos: Completo anual sai por 10 mensais e libera um ano; troca vai ao Asaas", async () => {
    const c = cobranca();
    expect(await c.assinar(ana, { ...pix, plano: "completo", ciclo: "anual" })).toMatchObject({ ok: true });
    const criada = pedidos.find((p) => p.url.endsWith("/subscriptions") && p.metodo === "POST")!.corpo;
    expect(criada).toMatchObject({ value: 1970, cycle: "YEARLY", description: "KoreOS Teo Completo, assinatura anual" });
    await pagar(c, "evt_anual");
    const s = await c.situacao("u1");
    expect(s).toMatchObject({ acesso: true, plano: "completo", ciclo: "anual", preco_centavos: 197000 });
    expect(new Date(s.pago_ate!).toISOString().slice(0, 10)).toBe("2027-12-12");
    expect(s.planos.find((p) => p.id === "solo")).toMatchObject({ mensal_centavos: 3900, anual_centavos: 39000 });

    pedidos = [];
    expect(await c.trocarPlano("u1", "solo", "mensal")).toMatchObject({ ok: true, plano: "solo", ciclo: "mensal", cobrado_centavos: 0 });
    const atualizou = pedidos.filter((p) => p.metodo === "POST" && /\/subscriptions\/sub_1$/.test(p.url) && p.corpo?.value).at(-1);
    expect(atualizou).toMatchObject({ corpo: { value: 39, cycle: "MONTHLY", updatePendingPayments: true } });
    expect((await c.painel()).resumo).toMatchObject({ receita_mensal_centavos: 3900, por_plano: { solo: 1, duo: 0, completo: 0 } });
  });

  it("pacote Teo responde no WhatsApp: soma R$ 29 na assinatura, sai no Completo", async () => {
    const c = cobranca();
    expect(await c.ligarPacote("u1", true)).toMatchObject({ ok: false, code: "SEM_ASSINATURA" });
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_pacote");
    pedidos = [];
    expect(await c.ligarPacote("u1", true)).toMatchObject({ ok: true, pacote_ia: true });
    expect(pedidos.at(-1)).toMatchObject({ metodo: "POST", corpo: { value: 68, updatePendingPayments: true } });
    expect(await c.situacao("u1")).toMatchObject({ plano: "solo", pacote_ia: true, preco_centavos: 6800, pacote: { mensal_centavos: 2900, anual_centavos: 29000 } });
    expect((await c.painel()).resumo).toMatchObject({ receita_mensal_centavos: 6800, com_pacote: 1 });
    // No Completo o pacote já vem incluído: sai da conta e do valor.
    expect(await c.trocarPlano("u1", "completo", "mensal")).toMatchObject({ ok: true });
    expect(pedidos.at(-1)!.corpo).toMatchObject({ value: 197 });
    expect(await c.situacao("u1")).toMatchObject({ pacote_ia: false, preco_centavos: 19700 });
    expect(await c.ligarPacote("u1", true)).toMatchObject({ ok: false, code: "JA_INCLUIDO" });
  });

  it("número extra de WhatsApp: soma R$ 29 por número, cobra o proporcional e entra na receita (F7)", async () => {
    const c = cobranca();
    expect(await c.mudarNumerosExtras("u1", 1)).toMatchObject({ ok: false, code: "SEM_ASSINATURA" });
    expect(await c.mudarNumerosExtras("u1", 9)).toMatchObject({ ok: false, code: "QUANTIDADE" });
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_extra");
    pedidos = [];
    expect(await c.mudarNumerosExtras("u1", 1)).toMatchObject({ ok: true, numeros_extras: 1 });
    const atualizou = pedidos.filter((x) => x.metodo === "POST" && /\/subscriptions\/sub_1$/.test(x.url) && x.corpo?.value).at(-1);
    expect(atualizou?.corpo).toMatchObject({ value: 68, description: expect.stringContaining("1 número extra") });
    expect(await c.situacao("u1")).toMatchObject({ numeros_extras: 1, preco_centavos: 6800, numero_extra: { mensal_centavos: 2900, anual_centavos: 29000 } });
    expect((await c.painel()).resumo).toMatchObject({ receita_mensal_centavos: 6800 });
    // Com o pacote, os dois somam; trocar de plano mantém os extras.
    expect(await c.ligarPacote("u1", true)).toMatchObject({ ok: true, pacote_ia: true });
    expect(pedidos.filter((x) => x.corpo?.value).at(-1)!.corpo).toMatchObject({ value: 97 });
    expect(await c.trocarPlano("u1", "completo", "mensal")).toMatchObject({ ok: true });
    expect(pedidos.filter((x) => x.corpo?.value).at(-1)!.corpo).toMatchObject({ value: 226 });
    expect(await c.situacao("u1")).toMatchObject({ plano: "completo", numeros_extras: 1, preco_centavos: 22600 });
    // Diminuir não devolve: só o valor da renovação cai.
    expect(await c.mudarNumerosExtras("u1", 0)).toMatchObject({ ok: true, numeros_extras: 0, cobrado_centavos: 0 });
    expect(await c.situacao("u1")).toMatchObject({ numeros_extras: 0, preco_centavos: 19700 });
  });

  it("número extra no isento entra na hora, sem cobrança", async () => {
    const c = cobranca();
    // A linha da assinatura nasce na primeira leitura.
    await c.situacao("u1");
    await db.query("UPDATE assinaturas SET isento = TRUE WHERE usuario_id = 'u1'");
    pedidos = [];
    expect(await c.mudarNumerosExtras("u1", 2)).toMatchObject({ ok: true, numeros_extras: 2, cobrado_centavos: 0 });
    expect(pedidos).toHaveLength(0);
    expect((await db.query("SELECT numeros_extras FROM assinaturas WHERE usuario_id = 'u1'")).rows[0].numeros_extras).toBe(2);
  });

  it("troca de plano: isento troca sem cobrança; quem não assina vai ao checkout", async () => {
    const c = cobranca();
    expect(await c.trocarPlano("u1", "completo", "mensal")).toMatchObject({ ok: false, code: "SEM_ASSINATURA" });
    await db.query("UPDATE assinaturas SET isento = TRUE WHERE usuario_id = 'u1'");
    pedidos = [];
    expect(await c.trocarPlano("u1", "completo", "mensal")).toMatchObject({ ok: true, plano: "completo" });
    expect(pedidos).toHaveLength(0);
    // O Duo está à venda (F9, 09/12/2026).
    expect(await c.trocarPlano("u1", "duo", "mensal")).toMatchObject({ ok: true, plano: "duo" });
  });

  it("com a cobrança desligada (beta) ou isento, sempre tem acesso", async () => {
    expect(await cobranca(false).temAcesso("u1")).toBe(true);
    await cobranca().situacao("u1");
    await db.query("UPDATE assinaturas SET isento = TRUE WHERE usuario_id = 'u1'");
    expect(await cobranca(true).temAcesso("u1")).toBe(true);
  });
  it("o aviso de exclusão de uma assinatura antiga não cancela a nova, e o pagamento dela libera", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    expect(await c.webhook({ id: "evt_del", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_velha", externalReference: "teo|u1" } })).toBeNull();
    expect((await c.situacao("u1")).status).not.toBe("cancelada");
    expect(await pagar(c, "evt_pago")).toMatchObject({ usuario: "u1", acesso: true });
  });

  it("evento que falha ao aplicar perde a marca, para o reenvio do Asaas tratar de novo", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await expect(c.webhook({ id: "evt_ruim", event: "PAYMENT_CONFIRMED", payment: { subscription: "sub_1", externalReference: "teo|u1", dueDate: "data-ruim" } })).rejects.toThrow();
    expect((await db.query("SELECT 1 FROM asaas_eventos WHERE id = 'evt_ruim'")).rowCount).toBe(0);
  });

  it("o cancelamento que o Asaas recusa não marca cancelada", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_c");
    const original = globalThis.fetch;
    const c2 = criarCobranca({
      db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada: true,
      fetcher: (async (url: string, init?: RequestInit) => (init?.method === "DELETE" ? Response.json({}, { status: 500 }) : fetcher(url, init))) as unknown as typeof fetch,
    });
    await expect(c2.cancelar("u1")).rejects.toThrow();
    expect((await c.situacao("u1")).status).toBe("ativa");
    void original;
  });
  it("trocar de plano vale na hora e cobra só a diferença proporcional; descer não cobra", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_troca");
    // Meio do período pago: falta metade.
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '15 days' WHERE usuario_id = 'u1'");
    pedidos = [];
    const r = await c.trocarPlano("u1", "completo", "mensal");
    expect(r).toMatchObject({ ok: true, plano: "completo" });
    const avulsa = pedidos.find((p) => p.url.endsWith("/payments") && p.metodo === "POST")!.corpo;
    expect(avulsa.externalReference).toBe("teo|u1".replace("teo|", "teo-ajuste|"));
    // (197 − 39) × ~metade = ~R$ 79
    expect(avulsa.value).toBeGreaterThan(74);
    expect(avulsa.value).toBeLessThan(84);
    expect((await c.situacao("u1")).plano).toBe("completo");
    // Descer: nada é cobrado agora.
    pedidos = [];
    expect(await c.trocarPlano("u1", "solo", "mensal")).toMatchObject({ ok: true, cobrado_centavos: 0 });
    expect(pedidos.some((p) => p.url.endsWith("/payments") && p.metodo === "POST")).toBe(false);
  });

  it("o plano escolhido no checkout só vale depois do pagamento para quem já tem acesso", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_p1");
    // Atrasado, mas na tolerância: gera o checkout do Completo e ainda não paga.
    await db.query("UPDATE assinaturas SET status = 'atrasada', assinatura_id = NULL, pago_ate = now() - interval '1 day' WHERE usuario_id = 'u1'");
    await c.assinar(ana, { ...pix, plano: "completo", ciclo: "mensal" });
    expect((await c.situacao("u1")).plano).toBe("solo");
    expect(await pagar(c, "evt_p2")).toMatchObject({ acesso: true, planoMudou: true });
    expect((await c.situacao("u1")).plano).toBe("completo");
  });
  it("diferença em Pix: a troca fica pendente até o webhook confirmar a fatura; vencida, cai", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_px");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '15 days' WHERE usuario_id = 'u1'");
    ajuste = "PENDING";
    const r = await c.trocarPlano("u1", "completo", "mensal");
    expect(r).toMatchObject({ ok: true, plano: "solo", pendente: true, fatura_url: "https://asaas.exemplo/i/aj" });
    expect((await c.situacao("u1")).plano).toBe("solo");
    // A fatura venceu sem pagar: a troca cai.
    expect(await c.webhook({ id: "evt_aj_v", event: "PAYMENT_OVERDUE", payment: { id: "pay_aj", externalReference: "teo-ajuste|u1" } })).toBeNull();
    // Vencida não derruba (boleto compensa depois); apagada, sim.
    expect(await c.webhook({ id: "evt_aj_d", event: "PAYMENT_DELETED", payment: { id: "pay_aj", externalReference: "teo-ajuste|u1" } })).toMatchObject({ usuario: "u1" });
    expect((await db.query("SELECT troca_pendente FROM assinaturas WHERE usuario_id = 'u1'")).rows[0].troca_pendente).toBeNull();
    // De novo, e agora paga: o webhook aplica.
    await c.trocarPlano("u1", "completo", "mensal");
    expect(await c.webhook({ id: "evt_aj_p", event: "PAYMENT_CONFIRMED", payment: { id: "pay_aj", externalReference: "teo-ajuste|u1" } })).toMatchObject({ planoMudou: true });
    expect((await c.situacao("u1")).plano).toBe("completo");
  });

  it("anual para mensal: o crédito vira tempo no preço novo, não o ano inteiro", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "anual" });
    await pagar(c, "evt_an");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '364 days' WHERE usuario_id = 'u1'");
    expect(await c.trocarPlano("u1", "completo", "mensal")).toMatchObject({ ok: true, plano: "completo", cobrado_centavos: 0 });
    const ate = new Date((await c.situacao("u1")).pago_ate!);
    const meses = (ate.getTime() - Date.now()) / (30.4 * 86400_000);
    // R$ 390 de crédito ÷ R$ 197 por mês ≈ 2 meses.
    expect(meses).toBeGreaterThan(1.8);
    expect(meses).toBeLessThan(2.2);
  });

  it("cancelar na garantia estorna também a diferença paga de uma troca", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_g");
    pagas = [{ id: "pay_m", status: "RECEIVED", billingType: "PIX", value: 39 }];
    ajustesPagos = [{ id: "pay_aj", status: "CONFIRMED", billingType: "CREDIT_CARD", value: 50 }];
    await aplicadas();
    const r = await c.cancelar("u1", undefined, { reembolso: true });
    expect(r.estornadas.sort()).toEqual(["pay_aj", "pay_m"]);
  });

  it("evento de conta excluída é ignorado (sem 500); estorno tira um ciclo; chargeback encerra", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_e");
    const antes = new Date((await c.situacao("u1")).pago_ate!).getTime();
    await c.webhook({ id: "evt_estorno", event: "PAYMENT_REFUNDED", payment: { id: "pay_evt_e", subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });
    const depois = new Date((await c.situacao("u1")).pago_ate!).getTime();
    expect(Math.round((antes - depois) / 86400_000)).toBeGreaterThanOrEqual(28);
    expect(await c.webhook({ id: "evt_cb", event: "PAYMENT_CHARGEBACK_REQUESTED", payment: { id: "pay_2", subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } })).toMatchObject({ acesso: false });
    expect((await c.situacao("u1")).status).toBe("cancelada");
    expect(await c.webhook({ id: "evt_fantasma", event: "PAYMENT_RECEIVED", payment: { subscription: "sub_x", externalReference: "teo|nao_existe", dueDate: "2026-12-12" } })).toBeNull();
  });
  it("crédito por dia: com 10 meses pagos, subir para o Completo cobra os 10 meses de diferença", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_10m");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '304 days' WHERE usuario_id = 'u1'");
    expect((await c.previaDaTroca("u1", "completo", "mensal"))!.diferenca_centavos).toBeGreaterThan(98000);
  });

  it("diferença paga sem troca à espera não é estornada sozinha: vai para a equipe conferir", async () => {
    const alertas: string[] = [];
    const c = criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true, fetcher, alertar: async (t) => void alertas.push(t) });
    await c.assinar(ana, pix);
    await pagar(c, "evt_o1");
    pedidos = [];
    expect(await c.webhook({ id: "evt_orfa", event: "PAYMENT_RECEIVED", payment: { id: "pay_x", value: 20, externalReference: "teo-ajuste|u1" } })).toBeNull();
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
    expect(alertas.join()).toMatch(/pay_x/);
  });

  it("cancelar duas vezes na garantia não devolve em dobro, e cada devolução fica registrada", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_dc");
    pagas = [{ id: "pay_m", status: "RECEIVED", billingType: "BOLETO", value: 39 }];
    await aplicadas();
    const r1 = await c.cancelar("u1", "ana@x.com", { reembolso: true });
    expect(r1.manual).toEqual([{ id: "pay_m", valor: 39 }]);
    expect(await c.cancelar("u1", "ana@x.com", { reembolso: true })).toEqual({ garantia: false, estornadas: [], manual: [] });
    expect((await db.query("SELECT situacao FROM estornos WHERE pagamento_id = 'pay_m'")).rows[0].situacao).toBe("manual");
    expect((await c.situacao("u1")).plano).toBe("solo");
  });

  it("conciliação: pagamento que o webhook perdeu libera; 2 dias úteis de atraso encerram a assinatura", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await db.query("UPDATE assinaturas SET atualizado_em = now() - interval '1 hour' WHERE usuario_id = 'u1'");
    const original = fetcher;
    const c2 = criarCobranca({
      db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true,
      fetcher: (async (url: string, init?: RequestInit) =>
        String(url).includes("payments?status=RECEIVED")
          ? Response.json({ data: [{ id: "pay_perdido", dueDate: "2026-11-29" }] })
          : String(url).includes("payments?status=OVERDUE")
            ? Response.json({ data: [{ id: "pay_vencida", dueDate: "2026-11-02" }] })
            : original(url, init)) as unknown as typeof fetch,
    });
    expect(await c2.conciliar()).toEqual(["u1"]);
    expect(await c.situacao("u1")).toMatchObject({ acesso: true, status: "ativa" });
    // A cobrança venceu há semanas: sai.
    await db.query("UPDATE assinaturas SET status = 'atrasada', pago_ate = now() - interval '20 days' WHERE usuario_id = 'u1'");
    await c2.conciliar();
    expect(await c.situacao("u1")).toMatchObject({ status: "cancelada", acesso: false });
  });
  it("na garantia, quem não pede o reembolso só cancela e usa até o fim do período", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_sr");
    pagas = [{ id: "pay_m", status: "RECEIVED", billingType: "PIX", value: 39 }];
    pedidos = [];
    expect(await c.cancelar("u1", "ana@x.com")).toEqual({ garantia: false, estornadas: [], manual: [] });
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
    expect(await c.situacao("u1")).toMatchObject({ status: "cancelada", acesso: true });
  });
  it("reembolso depois de \"só cancelar\", dentro dos 7 dias, e uma vez só", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_sc");
    await c.cancelar("u1", "ana@x.com");
    pagas = [{ id: "pay_m", status: "RECEIVED", billingType: "PIX", value: 39 }];
    // Os pagamentos agora vêm por cliente e referência (de qualquer assinatura).
    const orig = fetcher;
    const c2 = criarCobranca({
      db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true,
      fetcher: (async (url: string, init?: RequestInit) =>
        String(url).includes("externalReference=teo%7Cu1") ? Response.json({ data: pagas }) : orig(url, init)) as unknown as typeof fetch,
    });
    await aplicadas();
    const r = await c2.cancelar("u1", "ana@x.com", { reembolso: true });
    expect(r).toMatchObject({ garantia: true, estornadas: ["pay_m"] });
    expect(await c2.cancelar("u1", "ana@x.com", { reembolso: true })).toEqual({ garantia: false, estornadas: [], manual: [] });
  });

  it("pagamento de uma assinatura já substituída não estende nada e não é estornado sozinho", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_at");
    pedidos = [];
    expect(await c.webhook({ id: "evt_velha", event: "PAYMENT_RECEIVED", payment: { id: "pay_velha", value: 39, subscription: "sub_velha", externalReference: "teo|u1", dueDate: "2026-12-12" } })).toBeNull();
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
  });

  it("troca no cartão: o aviso do pagamento já aplicado não estorna nem desfaz a troca", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_tc");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '15 days' WHERE usuario_id = 'u1'");
    ajuste = "CONFIRMED";
    expect(await c.trocarPlano("u1", "completo", "mensal")).toMatchObject({ ok: true, plano: "completo", pendente: false });
    pedidos = [];
    for (const [id, ev] of [["evt_aj_c", "PAYMENT_CONFIRMED"], ["evt_aj_r", "PAYMENT_RECEIVED"]])
      await c.webhook({ id, event: ev, payment: { id: "pay_aj", value: 50, externalReference: "teo-ajuste|u1" } });
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
    expect((await c.situacao("u1")).plano).toBe("completo");
  });

  it("cartão: o RECEIVED que chega 32 dias depois de quem cancelou não estorna", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_rc");
    await db.query("UPDATE assinaturas SET garantia_desde = now() - interval '20 days' WHERE usuario_id = 'u1'");
    await c.cancelar("u1", "ana@x.com");
    pedidos = [];
    const alertas: string[] = [];
    const c2 = criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true, fetcher, alertar: async (t) => void alertas.push(t) });
    await c2.webhook({ id: "evt_rc_tarde", event: "PAYMENT_RECEIVED", payment: { id: "pay_evt_rc", value: 39, subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });
    expect(pedidos.some((p) => p.url.includes("/refund"))).toBe(false);
    expect(alertas).toEqual([]);
  });

  it("diferença de troca paga depois de o período virar não vale e não é estornada sozinha", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_v1");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '2 days' WHERE usuario_id = 'u1'");
    ajuste = "PENDING";
    await c.trocarPlano("u1", "completo", "mensal");
    // A renovação cai antes de a diferença ser paga.
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '32 days' WHERE usuario_id = 'u1'");
    pedidos = [];
    expect(await c.webhook({ id: "evt_aj_tarde", event: "PAYMENT_RECEIVED", payment: { id: "pay_aj", value: 6.57, externalReference: "teo-ajuste|u1" } })).toBeNull();
    expect(pedidos.some((p) => p.url.endsWith("/payments/pay_aj/refund"))).toBe(false); // nunca estorna sozinho: vai para a equipe conferir
    expect((await c.situacao("u1")).plano).toBe("solo");
  });

  it("quem cancelou não tem a tolerância de 2 dias: usa até o fim do período", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_tol");
    await db.query("UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, pago_ate = now() - interval '1 hour' WHERE usuario_id = 'u1'");
    expect(await c.temAcesso("u1")).toBe(false);
  });
  it("garantia: não renasce na renovação e fica guardada no CPF (excluir e recriar não dá outra)", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_g1");
    expect((await c.situacao("u1")).garantia_ate).not.toBeNull();
    await c.cancelar("u1", "ana@x.com", { reembolso: true });
    // Volta: a assinatura nova (sub_1 de novo no Asaas falso) já foi avaliada; e o CPF já usou a garantia.
    await db.query("UPDATE assinaturas SET garantia_desde = now() - interval '40 days', garantia_assinatura = 'sub_velha' WHERE usuario_id = 'u1'");
    await c.assinar(ana, pix);
    await c.webhook({ id: "evt_g2", event: "PAYMENT_CONFIRMED", payment: { id: "pay_g2", subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });
    expect((await c.situacao("u1")).pode_reembolsar).toBe(false);
  });

  it("diferença pequena: cobra o mínimo do Asaas para a forma (R$ 10 no Pix; não sai de graça)", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_min");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '1 day' WHERE usuario_id = 'u1'");
    expect(await c.previaDaTroca("u1", "solo", "mensal", true)).toMatchObject({ diferenca_centavos: 1000 });
  });
  it("período: vai até a cobrança pendente seguinte, nunca até o nextDueDate (dois meses à frente)", async () => {
    const orig = fetcher;
    const c = criarCobranca({
      db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true,
      fetcher: (async (url: string, init?: RequestInit) => {
        const u = String(url);
        if (u.endsWith("/subscriptions/sub_1") && init?.method === "GET") return Response.json({ id: "sub_1", nextDueDate: "2027-02-12" });
        if (u.includes("/subscriptions/sub_1/payments?status=PENDING")) return Response.json({ data: [{ id: "pay_prox", dueDate: "2027-01-12" }] });
        return orig(url, init);
      }) as unknown as typeof fetch,
    });
    await c.assinar(ana, pix);
    await c.webhook({ id: "evt_p", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });
    expect(new Date((await c.situacao("u1")).pago_ate!).toISOString().slice(0, 10)).toBe("2027-01-12");
  });

  it("chargeback de quem \"só cancelou\" corta o acesso e avisa", async () => {
    const alertas: string[] = [];
    const c = criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true, fetcher, alertar: async (t) => void alertas.push(t) });
    await c.assinar(ana, pix);
    await pagar(c, "evt_cbc");
    await db.query("UPDATE assinaturas SET garantia_desde = now() - interval '20 days' WHERE usuario_id = 'u1'");
    await c.cancelar("u1", "ana@x.com");
    expect(await c.temAcesso("u1")).toBe(true);
    await c.webhook({ id: "evt_cb2", event: "PAYMENT_CHARGEBACK_REQUESTED", payment: { id: "pay_1", value: 39, subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12" } });
    expect(await c.temAcesso("u1")).toBe(false);
    expect(alertas.join()).toMatch(/chargeback/);
  });

  it("checkout repetido com a cobrança de hoje já paga (aviso atrasado) não cobra de novo", async () => {
    const orig = fetcher;
    const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    const c = criarCobranca({
      db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", testeDias: 0, garantiaDias: 7, ligada: true,
      fetcher: (async (url: string, init?: RequestInit) => {
        const u = String(url);
        if (u.includes("/payments?status=RECEIVED")) return Response.json({ data: [{ id: "pay_1", status: "RECEIVED", value: 39, dueDate: hoje }] });
        if (u.includes("/payments?status=PENDING")) return Response.json({ data: [{ id: "pay_prox", status: "PENDING", value: 39, dueDate: "2027-01-12" }] });
        return orig(url, init);
      }) as unknown as typeof fetch,
    });
    await c.assinar(ana, pix);
    pedidos = [];
    expect(await c.assinar(ana, cartao)).toMatchObject({ ok: true, situacao: "pago" });
    expect(pedidos.some((p) => p.metodo === "DELETE" || (p.metodo === "POST" && p.url.endsWith("/subscriptions")))).toBe(false);
  });
  it("estorno de Pix que fica esperando autorização não conta como feito: a_estornar, e a equipe é lembrada", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_pxe");
    pagas = [{ id: "pay_pix", status: "RECEIVED", billingType: "PIX", value: 39 }];
    await aplicadas();
    await c.cancelar("u1", "ana@x.com", { reembolso: true });
    expect((await db.query("SELECT situacao FROM estornos WHERE pagamento_id = 'pay_pix'")).rows[0].situacao).toBe("a_estornar");
    // O aviso de que o estorno saiu marca a linha.
    await c.webhook({ id: "evt_ref_pix", event: "PAYMENT_REFUNDED", payment: { id: "pay_pix", value: 39, subscription: "sub_1", externalReference: "teo|u1" } });
    expect((await db.query("SELECT situacao FROM estornos WHERE pagamento_id = 'pay_pix'")).rows[0].situacao).toBe("estornado");
  });

  it("desfazer a troca mensal→anual depois de o mês antigo vencer não deixa o ano de graça", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_ma");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '15 days' WHERE usuario_id = 'u1'");
    ajuste = "CONFIRMED";
    expect(await c.trocarPlano("u1", "solo", "anual")).toMatchObject({ ok: true, ciclo: "anual" });
    // O mês antigo já passou quando a diferença é estornada pelo painel.
    await db.query("UPDATE assinaturas SET ultima_troca = jsonb_set(ultima_troca, '{de,pago_ate}', to_jsonb((now() - interval '1 day')::text)) WHERE usuario_id = 'u1'");
    await c.webhook({ id: "evt_ref_aj", event: "PAYMENT_REFUNDED", payment: { id: "pay_aj", value: 351, externalReference: "teo-ajuste|u1" } });
    const s = await c.situacao("u1");
    expect(s.ciclo).toBe("mensal");
    expect(new Date(s.pago_ate!).getTime()).toBeLessThan(Date.now() + 3600_000);
  });

  it("reembolso na garantia devolve também o pagamento de antes de \"só cancelar\" e voltar", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    await pagar(c, "evt_v1");
    pagas = [{ id: "pay_evt_v1", status: "RECEIVED", billingType: "CREDIT_CARD", value: 39 }];
    await c.cancelar("u1", "ana@x.com");
    await c.assinar(ana, pix);
    await pagar(c, "evt_v2");
    pagas = [...pagas, { id: "pay_evt_v2", status: "RECEIVED", billingType: "CREDIT_CARD", value: 39 }];
    const r = await c.cancelar("u1", "ana@x.com", { reembolso: true });
    expect(r.estornadas.sort()).toEqual(["pay_evt_v1", "pay_evt_v2"]);
  });

  it("admin muda o ciclo sem cobrar: vale na renovação, não na hora", async () => {
    const c = cobranca();
    await c.assinar(ana, { ...pix, plano: "solo", ciclo: "mensal" });
    await pagar(c, "evt_adm");
    await db.query("UPDATE assinaturas SET pago_ate = now() + interval '15 days' WHERE usuario_id = 'u1'");
    expect(await c.trocarPlano("u1", "solo", "anual", { cobrar: false })).toMatchObject({ ok: true, ciclo: "mensal", pendente: true });
    const l = (await db.query("SELECT ciclo, ciclo_pedido, plano_pedido_desde FROM assinaturas WHERE usuario_id = 'u1'")).rows[0];
    expect(l).toMatchObject({ ciclo: "mensal", ciclo_pedido: "anual" });
    expect(l.plano_pedido_desde).not.toBeNull();
  });
  it("sétima auditoria: cartão recusado não deixa o plano pedido; pagar o Pix do Solo dá o Solo", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    criar = "recusa";
    expect(await c.assinar(ana, { ...cartao, plano: "completo", ciclo: "anual" })).toMatchObject({ ok: false, code: "CARTAO_RECUSADO" });
    await c.webhook({ id: "evt_s1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_s1", subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12", value: 39 } });
    expect(await c.situacao("u1")).toMatchObject({ plano: "solo", ciclo: "mensal" });
  });

  it("sétima auditoria: checkout sem resposta guarda o plano à parte; o webhook que adota a assinatura aplica esse plano", async () => {
    const c = cobranca();
    criar = "sem_resposta";
    expect(await c.assinar(ana, { ...pix, plano: "completo", ciclo: "anual" })).toMatchObject({ ok: false, code: "ASAAS_SEM_CONFIRMACAO" });
    expect((await db.query("SELECT plano_pedido FROM assinaturas WHERE usuario_id = 'u1'")).rows[0].plano_pedido).toBeNull();
    // Com desconto, o valor não diz o plano: R$ 39 no Completo anual continua Completo anual.
    await c.webhook({ id: "evt_s2", event: "PAYMENT_CONFIRMED", payment: { id: "pay_s2", subscription: "sub_1", externalReference: "teo|u1", dueDate: "2026-12-12", value: 39 } });
    expect(await c.situacao("u1")).toMatchObject({ plano: "completo", ciclo: "anual" });
  });

  it("sétima auditoria: disputa de chargeback ganha devolve o acesso", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    const pg = { id: "pay_cb", subscription: "sub_1", externalReference: "teo|u1", dueDate: hoje, value: 39 };
    await c.webhook({ id: "evt_c1", event: "PAYMENT_CONFIRMED", payment: pg });
    await c.webhook({ id: "evt_c2", event: "PAYMENT_CHARGEBACK_REQUESTED", payment: pg });
    expect(await c.temAcesso("u1")).toBe(false);
    await c.webhook({ id: "evt_c3", event: "PAYMENT_CHARGEBACK_DISPUTE", payment: pg });
    await c.webhook({ id: "evt_c4", event: "PAYMENT_AWAITING_CHARGEBACK_REVERSAL", payment: pg });
    expect(await c.temAcesso("u1")).toBe(true);
  });
  it("preços do admin: a promoção baixa o valor, o cupom desconta por cima e o plano vem da referência", async () => {
    const c = cobranca();
    await db.query("INSERT INTO promocoes (plano, ativo, mensal_centavos) VALUES ('completo', true, 9900)");
    await db.query("INSERT INTO cupons (codigo, tipo, valor, duracao) VALUES ('METADE', 'percentual', 50, 'primeira')");
    expect(await c.assinar(ana, { ...pix, plano: "completo", ciclo: "mensal", cupom: "metade" })).toMatchObject({ ok: true });
    const corpo = pedidos.find((p) => p.metodo === "POST" && p.url.endsWith("/subscriptions"))!.corpo;
    expect(corpo).toMatchObject({ value: 49.5, externalReference: "teo|u1|completo|mensal" });
    // R$ 49,50 no Completo: o plano é o da referência, nunca o do valor.
    await c.webhook({ id: "evt_p1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_p1", subscription: "sub_1", externalReference: "teo|u1|completo|mensal", dueDate: "2026-12-12", value: 49.5 } });
    expect(await c.situacao("u1")).toMatchObject({ plano: "completo" });
    // Só a 1ª cobrança tinha desconto: a assinatura volta ao valor cheio (com a promoção) e o uso conta.
    expect(pedidos.some((p) => p.metodo === "POST" && p.url.endsWith("/subscriptions/sub_1") && p.corpo?.value === 99)).toBe(true);
    expect((await db.query("SELECT usos FROM cupons WHERE codigo = 'METADE'")).rows[0].usos).toBe(1);
    // A mesma pessoa não usa de novo.
    expect(await c.conferirCupom("u1", "METADE", "completo", "mensal", "PIX")).toMatchObject({ ok: false, code: "CUPOM_JA_USADO" });
  });

  it("cupom: vencido, de outro plano e esgotado não passam; o mínimo do Asaas segura o valor", async () => {
    const c = cobranca();
    await db.query("INSERT INTO cupons (codigo, tipo, valor, valido_ate) VALUES ('VELHO', 'valor', 1000, now() - interval '1 day')");
    await db.query("INSERT INTO cupons (codigo, tipo, valor, planos) VALUES ('SOCOMPLETO', 'percentual', 10, '{completo}')");
    await db.query("INSERT INTO cupons (codigo, tipo, valor, limite_usos, usos) VALUES ('ACABOU', 'percentual', 10, 1, 1)");
    await db.query("INSERT INTO cupons (codigo, tipo, valor) VALUES ('QUASETUDO', 'percentual', 99)");
    expect(await c.conferirCupom("u1", "VELHO", "solo", "mensal", "PIX")).toMatchObject({ ok: false, code: "CUPOM_VENCIDO" });
    expect(await c.conferirCupom("u1", "SOCOMPLETO", "solo", "mensal", "PIX")).toMatchObject({ ok: false, code: "CUPOM_OUTRO_PLANO" });
    expect(await c.conferirCupom("u1", "ACABOU", "solo", "mensal", "PIX")).toMatchObject({ ok: false, code: "CUPOM_ESGOTADO" });
    expect(await c.conferirCupom("u1", "QUASETUDO", "solo", "mensal", "PIX")).toMatchObject({ ok: true, valor_centavos: 1000 });
    expect(await c.conferirCupom("u1", "QUASETUDO", "solo", "mensal", "CREDIT_CARD")).toMatchObject({ ok: true, valor_centavos: 500 });
  });

  it("direitos: o plano libera os recursos e o ajuste do admin liga, desliga e muda o limite", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    expect((await c.direitos("u1")).recursos).toEqual([]);
    const d = await c.ajustarDireitos("u1", { recursos: { teo_responde: true }, limites: { iaDiaUsd: 1 } }, "cortesia", "teste");
    expect(d.recursos).toContain("teo_responde");
    expect(d.limites).toMatchObject({ iaDiaUsd: 1, iaSemanaUsd: 0.2 });
    expect((await c.situacao("u1")).recursos).toContain("teo_responde");
  });
  it("oitava auditoria: o admin muda o ciclo, a referência vai junto e pagar o anual dá o ano", async () => {
    const c = cobranca();
    await c.assinar(ana, pix);
    const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    await c.webhook({ id: "evt_a1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_a1", subscription: "sub_1", externalReference: "teo|u1|solo|mensal", dueDate: hoje, value: 39 } });
    expect(await c.trocarPlano("u1", "solo", "anual", { cobrar: false })).toMatchObject({ ok: true, pendente: true });
    expect(pedidos.some((p) => p.metodo === "POST" && p.url.endsWith("/subscriptions/sub_1") && p.corpo?.externalReference === "teo|u1|solo|anual" && p.corpo?.value === 390)).toBe(true);
    // A renovação anual paga adiantada: um ano de acesso, não um mês.
    const venc = new Date(Date.now() + 20 * 86400_000).toISOString().slice(0, 10);
    await c.webhook({ id: "evt_a2", event: "PAYMENT_CONFIRMED", payment: { id: "pay_a2", subscription: "sub_1", externalReference: "teo|u1|solo|anual", dueDate: venc, value: 390 } });
    const s = await c.situacao("u1");
    expect(new Date(s.pago_ate!).getTime()).toBeGreaterThan(Date.now() + 300 * 86400_000);
  });

  it("oitava auditoria: o desconto do cupom não vira crédito numa troca", async () => {
    const c = cobranca();
    await db.query("INSERT INTO cupons (codigo, tipo, valor, duracao) VALUES ('NOVENTA', 'percentual', 90, 'primeira')");
    await c.assinar(ana, { ...pix, plano: "completo", ciclo: "anual", cupom: "NOVENTA" });
    const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    await c.webhook({ id: "evt_n1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_n1", subscription: "sub_1", externalReference: "teo|u1|completo|anual", dueDate: hoje, value: 197 } });
    const p = await c.previaDaTroca("u1", "solo", "mensal");
    // R$ 197 pagos viram ~5 meses de Solo, não ~3 anos.
    expect(new Date(p!.vale_ate!).getTime()).toBeLessThan(Date.now() + 170 * 86400_000);
  });

  it("auditoria: com conferirNoAsaas, o webhook vale o que o Asaas diz, não o corpo", async () => {
    await db.query("DELETE FROM asaas_eventos");
    const c = criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada: true, fetcher, conferirNoAsaas: true });
    // Pagamento que o Asaas não conhece (evento forjado): nada é aplicado.
    expect(await c.webhook({ id: "evt_forjado", event: "PAYMENT_CONFIRMED", payment: { id: "pay_inexistente", subscription: "sub_1", externalReference: "teo|u1" } })).toBeNull();
    // O Asaas conhece, mas ainda pendente: "confirmado" no corpo não basta.
    pagas = [{ id: "pay_pendente", status: "PENDING", billingType: "PIX", value: 39 }];
    expect(await c.webhook({ id: "evt_pendente", event: "PAYMENT_CONFIRMED", payment: { id: "pay_pendente", subscription: "sub_1", externalReference: "teo|u1" } })).toBeNull();
    pagas = [];
  });
});
