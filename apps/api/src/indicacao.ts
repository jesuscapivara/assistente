/**
 * Indique e ganhe (Lucas, 29/11/2026). Cada conta tem um código (`teo.koreos.pro/?i=CODIGO`).
 * - Quem entra pelo link, numa conta nova (até 7 dias), ganha 30 dias grátis: o acesso vale já e,
 *   se assinar, a primeira cobrança vence no fim desses dias (cobranca.ts, `teste_ate`).
 * - Quem indicou ganha 1 mês quando o indicado paga pela primeira vez (`cobranca.webhook` chama
 *   `recompensar`): a próxima cobrança anda 1 mês no Asaas; sem assinatura ativa (ou isento),
 *   30 dias a mais de acesso.
 * Ninguém indica a si mesmo, e cada pessoa só é indicada uma vez.
 */
import { randomInt } from "node:crypto";
import type { Db } from "./db.js";

export const DIAS_GRATIS_INDICADO = 30;
/** A indicação só vale para conta recém-criada: não dá para "se indicar" depois de meses. */
const CONTA_NOVA_DIAS = 7;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Código curto e legível: o começo do primeiro nome e 4 caracteres (sem 0/O nem 1/I). */
function gerarCodigo(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  const base = (primeiro.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z]/g, "").toUpperCase() || "TEO").slice(0, 6);
  let sufixo = "";
  for (let i = 0; i < 4; i++) sufixo += ALFABETO[randomInt(ALFABETO.length)];
  return `${base}${sufixo}`;
}

/** O código da pessoa (cria na primeira vez). */
export async function codigoDe(db: Db, usuarioId: string, nome: string): Promise<string> {
  const ja = await db.query<{ codigo: string }>("SELECT codigo FROM indicacao_codigos WHERE usuario_id = $1", [usuarioId]);
  if (ja.rows[0]) return ja.rows[0].codigo;
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const r = await db.query<{ codigo: string }>(
      `INSERT INTO indicacao_codigos (usuario_id, codigo) VALUES ($1, $2)
       ON CONFLICT (usuario_id) DO UPDATE SET codigo = indicacao_codigos.codigo RETURNING codigo`,
      [usuarioId, gerarCodigo(nome)],
    ).catch(() => null); // código repetido: tenta outro
    if (r?.rows[0]) return r.rows[0].codigo;
  }
  throw new Error("Não consegui criar o código de indicação.");
}

export type ResultadoIndicacao = { ok: true; dias: number } | { ok: false; motivo: string };

/** A conta nova entrou pelo link de alguém: registra e dá os dias grátis. */
export async function registrarIndicado(db: Db, indicadoId: string, codigo: string, agora = new Date()): Promise<ResultadoIndicacao> {
  const c = (await db.query<{ usuario_id: string }>("SELECT usuario_id FROM indicacao_codigos WHERE codigo = $1", [codigo.trim().toUpperCase()])).rows[0];
  if (!c) return { ok: false, motivo: "codigo_invalido" };
  if (c.usuario_id === indicadoId) return { ok: false, motivo: "propria_conta" };
  const u = (await db.query<{ criado: Date }>('SELECT "createdAt" AS criado FROM "user" WHERE id = $1', [indicadoId])).rows[0];
  if (!u || agora.getTime() - new Date(u.criado).getTime() > CONTA_NOVA_DIAS * 86400_000) return { ok: false, motivo: "conta_antiga" };
  const a = (await db.query<{ isento: boolean; primeiro_pagamento_em: Date | null }>("SELECT isento, primeiro_pagamento_em FROM assinaturas WHERE usuario_id = $1", [indicadoId])).rows[0];
  if (a?.isento || a?.primeiro_pagamento_em) return { ok: false, motivo: "ja_assinante" };
  const novo = await db.query("INSERT INTO indicacoes (indicado_id, indicador_id) VALUES ($1, $2) ON CONFLICT (indicado_id) DO NOTHING", [indicadoId, c.usuario_id]);
  if (!novo.rowCount) return { ok: false, motivo: "ja_indicado" };
  const ate = new Date(agora.getTime() + DIAS_GRATIS_INDICADO * 86400_000);
  await db.query(
    `INSERT INTO assinaturas (usuario_id, status, teste_ate) VALUES ($1, 'teste', $2)
     ON CONFLICT (usuario_id) DO UPDATE SET teste_ate = GREATEST(COALESCE(assinaturas.teste_ate, $2), $2),
       status = CASE WHEN assinaturas.status IN ('aguardando', 'teste') THEN 'teste' ELSE assinaturas.status END, atualizado_em = now()`,
    [indicadoId, ate],
  );
  return { ok: true, dias: DIAS_GRATIS_INDICADO };
}

/** O que o card de Ajustes mostra. */
export async function situacaoDaIndicacao(db: Db, usuarioId: string, nome: string, urlPublica: string) {
  const codigo = await codigoDe(db, usuarioId, nome);
  const r = await db.query<{ indicados: number; pagos: number }>(
    "SELECT count(*)::int AS indicados, count(*) FILTER (WHERE recompensado_em IS NOT NULL)::int AS pagos FROM indicacoes WHERE indicador_id = $1",
    [usuarioId],
  );
  const veio = await db.query("SELECT 1 FROM indicacoes WHERE indicado_id = $1", [usuarioId]);
  return {
    codigo,
    link: `${urlPublica.replace(/\/+$/, "")}/?i=${codigo}`,
    indicados: r.rows[0]?.indicados ?? 0,
    meses_ganhos: r.rows[0]?.pagos ?? 0,
    fui_indicado: Boolean(veio.rowCount),
    dias_gratis: DIAS_GRATIS_INDICADO,
  };
}

/**
 * O indicado pagou pela primeira vez: quem indicou ganha o mês (uma vez por indicado). Devolve o
 * indicador recompensado, ou null. `adiarCobranca` empurra a próxima cobrança no Asaas.
 */
export async function recompensar(
  db: Db,
  indicadoId: string,
  adiarCobranca: (indicadorId: string) => Promise<boolean>,
  agora = new Date(),
): Promise<string | null> {
  const r = await db.query<{ indicador_id: string }>(
    "UPDATE indicacoes SET recompensado_em = $2 WHERE indicado_id = $1 AND recompensado_em IS NULL RETURNING indicador_id",
    [indicadoId, agora],
  );
  const indicador = r.rows[0]?.indicador_id;
  if (!indicador) return null;
  const adiou = await adiarCobranca(indicador).catch(() => false);
  if (!adiou) {
    // Sem assinatura ativa (ou isento): 30 dias a mais de acesso.
    await db.query(
      `INSERT INTO assinaturas (usuario_id, status, teste_ate) VALUES ($1, 'teste', $2::timestamptz + interval '30 days')
       ON CONFLICT (usuario_id) DO UPDATE SET teste_ate = GREATEST(COALESCE(assinaturas.teste_ate, $2), $2) + interval '30 days', atualizado_em = now()`,
      [indicador, agora],
    );
  }
  return indicador;
}
