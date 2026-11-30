/**
 * Roteiro contra o SANDBOX do Asaas (api-sandbox.asaas.com), não contra um Asaas falso: confirma o que
 * os testes de cobrança só supõem (agenda das cobranças, token do cartão, troca, cancelamento, estorno).
 *
 * Só roda com a chave em apps/api/.env.sandbox (ASAAS_SANDBOX_KEY=...) e DATABASE_URL_TESTE. A chave é
 * lida aqui e nunca é impressa. Os webhooks não chegam a uma máquina local: o roteiro lê a cobrança no
 * Asaas e entrega ao `webhook` o mesmo corpo que o Asaas mandaria (e também testa a conciliação).
 *
 * Grava o que observou em apps/api/test/sandbox_relatorio.md (sem a chave nem dados pessoais).
 *   cd apps/api && DATABASE_URL_TESTE=... npx vitest run test/sandbox_asaas.test.ts --no-file-parallelism
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarCobranca } from "../src/cobranca.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const ARQ_CHAVE = fileURLToPath(new URL("../.env.sandbox", import.meta.url));
const CHAVE = existsSync(ARQ_CHAVE) ? /ASAAS_SANDBOX_KEY=(.+)/.exec(readFileSync(ARQ_CHAVE, "utf-8"))?.[1]?.trim() : undefined;
const API = "https://api-sandbox.asaas.com/v3";
const RELATORIO = fileURLToPath(new URL("./sandbox_relatorio.md", import.meta.url));

const notas: string[] = [];
const anotar = (titulo: string, dado: unknown) => notas.push(`### ${titulo}\n\`\`\`\n${typeof dado === "string" ? dado : JSON.stringify(dado, null, 1)}\n\`\`\``);

/** CPF válido (gerado), para o sandbox aceitar o cliente. */
function cpf(): string {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (base: number[]) => {
    const s = base.reduce((acc, d, i) => acc + d * (base.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n));
  n.push(dv(n));
  return n.join("");
}

async function asaas<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { access_token: CHAVE!, "Content-Type": "application/json", "User-Agent": "KoreOS-Teo-sandbox" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j as T;
}

/** O que o Asaas mandaria no webhook desta cobrança (lida do próprio Asaas). */
async function evento(pagamentoId: string, tipo: string) {
  const payment = await asaas<Record<string, unknown>>("GET", `/payments/${pagamentoId}`);
  return { id: `sbx_${tipo}_${pagamentoId}_${Date.now()}`, event: tipo, payment };
}

const resumoCobranca = (p: Record<string, unknown>) => ({
  status: p.status,
  value: p.value,
  dueDate: p.dueDate,
  billingType: p.billingType,
  temToken: Boolean((p.creditCard as { creditCardToken?: string } | undefined)?.creditCardToken),
});

describe.skipIf(!URL_TESTE || !CHAVE)("sandbox do Asaas (de verdade)", () => {
  let db: Db;
  const alertas: string[] = [];
  const cobranca = () =>
    criarCobranca({ db, apiKey: CHAVE, apiUrl: API, testeDias: 0, garantiaDias: 7, ligada: true, alertar: async (t) => void alertas.push(t) });
  const usuario = async (id: string) => {
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $2, $3, true) ON CONFLICT DO NOTHING`, [id, `Teste ${id}`, `${id}@example.com`]);
    return { id, nome: `Teste ${id}`, email: `${id}@example.com` };
  };
  const cartaoOk = { nome: "TESTE SANDBOX", numero: "4539656048392220", mes: "12", ano: "30", cvv: "123" };
  const cartaoRecusa = { nome: "TESTE SANDBOX", numero: "4916561358240741", mes: "12", ano: "30", cvv: "123" };
  const titular = { cep: "01310-100", numero: "100", celular: "(11) 99999-8888" };

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => {
    writeFileSync(RELATORIO, `# Sandbox do Asaas: o que foi observado (${new Date().toISOString()})\n\n${notas.join("\n\n")}\n\n### Alertas à equipe\n\`\`\`\n${alertas.join("\n") || "(nenhum)"}\n\`\`\`\n`);
    await db?.end();
  });

  it("Pix: assinar, pagar no sandbox, webhook libera; agenda da assinatura depois do pagamento", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const u = await usuario("pix1");
    const r = await c.assinar(u, { forma: "PIX", documento: cpf(), plano: "solo", ciclo: "mensal" });
    anotar("Pix: checkout", { ok: r.ok, code: (r as { code?: string }).code, message: (r as { message?: string }).message, situacao: (r as { situacao?: string }).situacao, valor: (r as { valor?: number }).valor, vencimento: (r as { vencimento?: string }).vencimento, temQr: Boolean((r as { pix?: { copiaECola?: string } }).pix?.copiaECola) });
    expect(r.ok).toBe(true);
    const sub = (await db.query<{ assinatura_id: string }>("SELECT assinatura_id FROM assinaturas WHERE usuario_id = 'pix1'")).rows[0].assinatura_id;
    const antes = await asaas<{ data: Record<string, unknown>[] }>("GET", `/subscriptions/${sub}/payments`);
    anotar("Pix: cobranças da assinatura antes de pagar", antes.data.map(resumoCobranca));
    const primeira = antes.data[0];
    const conf = await asaas<Record<string, unknown>>("POST", `/sandbox/payment/${primeira.id}/confirm`);
    anotar("Pix: status depois do confirm do sandbox", resumoCobranca(conf));
    const w = await c.webhook(await evento(String(primeira.id), conf.status === "CONFIRMED" ? "PAYMENT_CONFIRMED" : "PAYMENT_RECEIVED"));
    anotar("Pix: resultado do webhook", w);
    const s = await c.situacao("pix1");
    anotar("Pix: situação no Teo", { acesso: s.acesso, status: s.status, pago_ate: s.pago_ate, garantia_ate: s.garantia_ate });
    const assinatura = await asaas<Record<string, unknown>>("GET", `/subscriptions/${sub}`);
    const depois = await asaas<{ data: Record<string, unknown>[] }>("GET", `/subscriptions/${sub}/payments`);
    anotar("Pix: AGENDA depois do pagamento (nextDueDate x cobranças)", { nextDueDate: assinatura.nextDueDate, cobrancas: depois.data.map(resumoCobranca) });
    expect(s.acesso).toBe(true);
    expect(s.status).toBe("ativa");
  });

  it("Cartão: aprovado na hora, token salvo? e o cartão recusado", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const u = await usuario("car1");
    const r = await c.assinar(u, { forma: "CREDIT_CARD", documento: cpf(), plano: "solo", ciclo: "mensal", cartao: cartaoOk, titular, remoteIp: "177.0.0.1" });
    anotar("Cartão: checkout", { ok: r.ok, situacao: (r as { situacao?: string }).situacao, code: (r as { code?: string }).code, message: (r as { message?: string }).message });
    expect(r.ok).toBe(true);
    const sub = (await db.query<{ assinatura_id: string }>("SELECT assinatura_id FROM assinaturas WHERE usuario_id = 'car1'")).rows[0].assinatura_id;
    const pg = await asaas<{ data: Record<string, unknown>[] }>("GET", `/subscriptions/${sub}/payments`);
    anotar("Cartão: cobranças (o token do cartão vem na listagem?)", pg.data.map(resumoCobranca));
    const paga = pg.data.find((x) => x.status === "CONFIRMED" || x.status === "RECEIVED");
    if (paga) anotar("Cartão: webhook", await c.webhook(await evento(String(paga.id), "PAYMENT_CONFIRMED")));
    expect((await c.situacao("car1")).acesso).toBe(true);

    const u2 = await usuario("car2");
    const r2 = await c.assinar(u2, { forma: "CREDIT_CARD", documento: cpf(), plano: "solo", ciclo: "mensal", cartao: cartaoRecusa, titular, remoteIp: "177.0.0.1" });
    anotar("Cartão recusado", { ok: r2.ok, code: (r2 as { code?: string }).code, message: (r2 as { message?: string }).message });
  });

  it("Troca no cartão (Solo → Completo): cobra a diferença no cartão salvo, aplica, e o aviso não desfaz", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const antes = await asaas<Record<string, unknown>>("GET", `/subscriptions/${(await db.query<{ assinatura_id: string }>("SELECT assinatura_id FROM assinaturas WHERE usuario_id = 'car1'")).rows[0].assinatura_id}`);
    const prev = await c.previaDaTroca("car1", "completo", "mensal");
    const r = await c.trocarPlano("car1", "completo", "mensal", { remoteIp: "177.0.0.1" });
    anotar("Troca no cartão: prévia e resultado", { prev, r });
    const aj = await asaas<{ data: Record<string, unknown>[] }>("GET", `/payments?customer=${encodeURIComponent(String(antes.customer))}&externalReference=${encodeURIComponent("teo-ajuste|car1")}`);
    anotar("Troca no cartão: cobrança avulsa da diferença", aj.data.map(resumoCobranca));
    for (const p of aj.data) await c.webhook(await evento(String(p.id), "PAYMENT_CONFIRMED"));
    const depois = await asaas<Record<string, unknown>>("GET", `/subscriptions/${antes.id}`);
    const s = await c.situacao("car1");
    anotar("Troca no cartão: assinatura no Asaas e plano no Teo", { valorAntes: antes.value, valorDepois: depois.value, nextDueDate: depois.nextDueDate, plano: s.plano });
    expect(s.plano).toBe("completo");
  });

  it("Troca em Pix: fica pendente, paga no sandbox, o webhook aplica", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const r = await c.trocarPlano("pix1", "completo", "mensal");
    anotar("Troca em Pix: resultado", r);
    const t = (await db.query<{ troca_pendente: { pagamento_id: string } | null }>("SELECT troca_pendente FROM assinaturas WHERE usuario_id = 'pix1'")).rows[0].troca_pendente;
    if (t?.pagamento_id) {
      await asaas("POST", `/sandbox/payment/${t.pagamento_id}/confirm`);
      anotar("Troca em Pix: webhook da diferença", await c.webhook(await evento(t.pagamento_id, "PAYMENT_RECEIVED")));
    }
    anotar("Troca em Pix: plano no Teo", (await c.situacao("pix1")).plano);
  });

  it("Mês grátis da indicação: a pendente e o nextDueDate andam um mês cada", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const sub = (await db.query<{ assinatura_id: string }>("SELECT assinatura_id FROM assinaturas WHERE usuario_id = 'pix1'")).rows[0].assinatura_id;
    const antes = { assinatura: await asaas<Record<string, unknown>>("GET", `/subscriptions/${sub}`), pend: await asaas<{ data: Record<string, unknown>[] }>("GET", `/subscriptions/${sub}/payments?status=PENDING`) };
    let erro: string | null = null;
    const ok = await c.adiarProximaCobranca("pix1").catch((e) => ((erro = String(e).slice(0, 300)), false));
    const depois = { assinatura: await asaas<Record<string, unknown>>("GET", `/subscriptions/${sub}`), pend: await asaas<{ data: Record<string, unknown>[] }>("GET", `/subscriptions/${sub}/payments?status=PENDING`) };
    anotar("Mês grátis: antes e depois", {
      ok,
      erro,
      antes: { nextDueDate: antes.assinatura.nextDueDate, pendentes: antes.pend.data.map((x) => x.dueDate) },
      depois: { nextDueDate: depois.assinatura.nextDueDate, pendentes: depois.pend.data.map((x) => x.dueDate) },
    });
  });

  it("Cancelar sem reembolso (cartão): a assinatura sai do Asaas e o acesso segue", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const sub = (await db.query<{ assinatura_id: string }>("SELECT assinatura_id FROM assinaturas WHERE usuario_id = 'car1'")).rows[0].assinatura_id;
    const r = await c.cancelar("car1", "car1@example.com");
    const noAsaas = await asaas<Record<string, unknown>>("GET", `/subscriptions/${sub}`).catch((e) => ({ erro: String(e).slice(0, 200) }));
    const s = await c.situacao("car1");
    anotar("Cancelar sem reembolso", { r, assinaturaNoAsaas: { deleted: (noAsaas as { deleted?: boolean }).deleted, status: (noAsaas as { status?: string }).status }, acesso: s.acesso, status: s.status });
    expect(s.acesso).toBe(true);
  });

  it("Reembolso na garantia (Pix): estorna e corta o acesso", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const r = await c.cancelar("pix1", "pix1@example.com", { reembolso: true });
    const est = (await db.query("SELECT pagamento_id, situacao, valor FROM estornos WHERE usuario_id = 'pix1'")).rows;
    for (const e of est) {
      const p = await asaas<Record<string, unknown>>("GET", `/payments/${e.pagamento_id}`).catch(() => null);
      e.statusNoAsaas = p?.status;
    }
    anotar("Reembolso na garantia", { r, estornos: est, acesso: (await c.situacao("pix1")).acesso });
  });

  it("Conciliação: um pagamento sem webhook é aplicado sozinho", { timeout: 120_000 }, async () => {
    const c = cobranca();
    const u = await usuario("con1");
    await c.assinar(u, { forma: "PIX", documento: cpf(), plano: "solo", ciclo: "mensal" });
    const sub = (await db.query<{ assinatura_id: string }>("SELECT assinatura_id FROM assinaturas WHERE usuario_id = 'con1'")).rows[0].assinatura_id;
    const pg = await asaas<{ data: Record<string, unknown>[] }>("GET", `/subscriptions/${sub}/payments`);
    await asaas("POST", `/sandbox/payment/${pg.data[0].id}/confirm`);
    await db.query("UPDATE assinaturas SET atualizado_em = now() - interval '1 hour' WHERE usuario_id = 'con1'");
    const mudaram = await c.conciliar();
    anotar("Conciliação", { mudaram, situacao: await c.situacao("con1").then((s) => ({ acesso: s.acesso, status: s.status })) });
  });
});
