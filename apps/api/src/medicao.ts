/**
 * Medição própria do site (lançamento, 30/11/2026). O site manda "visita", "cta" (clicou para criar a
 * conta) e "cadastro" com a origem da visita (UTM ou o site de onde veio); a assinatura sai do banco
 * (primeiro pagamento em `assinaturas`), sem mexer na cobrança. O relatório junta tudo por origem para
 * saber se os R$ 240 de anúncio, o LinkedIn ou a indicação trazem gente que paga.
 *
 * Nada de dado pessoal: o visitante é um número aleatório do navegador e a referência guarda só o
 * domínio. A rota é pública, então tudo é cortado no tamanho e um visitante tem teto por dia.
 */
import type { Db } from "./db.js";

export const EVENTOS = ["visita", "cta", "cadastro"] as const;
export type Evento = (typeof EVENTOS)[number];

/** Um navegador que manda mais que isso num dia é robô ou abuso: o resto é ignorado. */
const TETO_POR_DIA = 300;

export type EntradaMedicao = {
  visitante?: unknown;
  evento?: unknown;
  caminho?: unknown;
  origem?: unknown;
  meio?: unknown;
  campanha?: unknown;
  conteudo?: unknown;
  referencia?: unknown;
};

function texto(v: unknown, max = 80): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/[\u0000-\u001f]/g, "").slice(0, max);
  return t || null;
}

/** Só o domínio de onde a pessoa veio (o caminho completo pode levar dado pessoal na URL). */
export function dominioDe(v: unknown): string | null {
  const t = texto(v, 300);
  if (!t) return null;
  try {
    return new URL(t.includes("://") ? t : `https://${t}`).hostname.replace(/^www\./, "").slice(0, 80) || null;
  } catch {
    return null;
  }
}

/** Grava um evento do site. Devolve false quando a entrada não vale (o site não precisa saber o motivo). */
export async function registrarEvento(db: Db, e: EntradaMedicao, usuarioId: string | null): Promise<boolean> {
  const visitante = texto(e.visitante, 40);
  const evento = texto(e.evento, 20) as Evento | null;
  if (!visitante || !/^[A-Za-z0-9-]{8,40}$/.test(visitante) || !evento || !EVENTOS.includes(evento)) return false;
  const hoje = await db.query<{ n: string }>(
    "SELECT count(*) AS n FROM medicao WHERE visitante = $1 AND criado_em > now() - interval '1 day'",
    [visitante],
  );
  if (Number(hoje.rows[0]?.n ?? 0) >= TETO_POR_DIA) return false;
  // A conta só vai no cadastro, e uma vez: as outras visitas continuam anônimas.
  const conta = evento === "cadastro" ? usuarioId : null;
  if (evento === "cadastro") {
    if (!conta) return false;
    const ja = await db.query("SELECT 1 FROM medicao WHERE evento = 'cadastro' AND usuario_id = $1", [conta]);
    if (ja.rowCount) return false;
  }
  const caminho = texto(e.caminho, 120)?.split(/[?#]/)[0] ?? null;
  await db.query(
    `INSERT INTO medicao (visitante, evento, caminho, origem, meio, campanha, conteudo, referencia, usuario_id)
     VALUES ($1, $2, $3, lower($4), lower($5), $6, $7, $8, $9)`,
    [visitante, evento, caminho, texto(e.origem), texto(e.meio), texto(e.campanha), texto(e.conteudo), dominioDe(e.referencia), conta],
  );
  return true;
}

export type LinhaFunil = {
  origem: string;
  campanha: string | null;
  visitantes: number;
  cliques: number;
  cadastros: number;
  assinaturas: number;
};

/**
 * O funil dos últimos `dias`, por origem e campanha. A origem de cada visitante é a do primeiro evento
 * dele no período que tem origem (sem UTM nem referência, "direto"). Assinatura = conta que veio do
 * site e já fez o primeiro pagamento (isento não conta).
 */
export async function funil(db: Db, dias = 30): Promise<{ dias: number; total: Omit<LinhaFunil, "origem" | "campanha">; linhas: LinhaFunil[] }> {
  const d = Math.min(Math.max(Math.trunc(dias) || 30, 1), 365);
  const r = await db.query<{ origem: string; campanha: string | null; visitantes: string; cliques: string; cadastros: string; assinaturas: string }>(
    `WITH periodo AS (
       SELECT * FROM medicao WHERE criado_em > now() - make_interval(days => $1)
     ), quem AS (
       SELECT DISTINCT ON (visitante) visitante,
              COALESCE(origem, CASE WHEN referencia IS NOT NULL THEN referencia END, 'direto') AS origem,
              campanha
         FROM periodo
        ORDER BY visitante, (origem IS NULL AND referencia IS NULL), criado_em
     )
     SELECT q.origem, q.campanha,
            count(DISTINCT p.visitante) FILTER (WHERE p.evento = 'visita') AS visitantes,
            count(DISTINCT p.visitante) FILTER (WHERE p.evento = 'cta') AS cliques,
            count(DISTINCT p.usuario_id) FILTER (WHERE p.evento = 'cadastro') AS cadastros,
            count(DISTINCT a.usuario_id) AS assinaturas
       FROM periodo p
       JOIN quem q USING (visitante)
       LEFT JOIN assinaturas a ON p.evento = 'cadastro' AND a.usuario_id = p.usuario_id
                              AND a.primeiro_pagamento_em IS NOT NULL AND NOT a.isento
      GROUP BY q.origem, q.campanha
      ORDER BY visitantes DESC, cadastros DESC`,
    [d],
  );
  const linhas = r.rows.map((l) => ({
    origem: l.origem,
    campanha: l.campanha,
    visitantes: Number(l.visitantes),
    cliques: Number(l.cliques),
    cadastros: Number(l.cadastros),
    assinaturas: Number(l.assinaturas),
  }));
  const total = linhas.reduce(
    (t, l) => ({ visitantes: t.visitantes + l.visitantes, cliques: t.cliques + l.cliques, cadastros: t.cadastros + l.cadastros, assinaturas: t.assinaturas + l.assinaturas }),
    { visitantes: 0, cliques: 0, cadastros: 0, assinaturas: 0 },
  );
  return { dias: d, total, linhas };
}
