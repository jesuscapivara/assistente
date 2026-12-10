import type { Db } from "./db.js";

/**
 * Trava contra disparo em massa (pedido do Lucas, 28/11/2026): "o que a gente não pode
 * aceitar é disparo em massa, mesmo que o usuário peça". O Teo é assistente de conversa,
 * não ferramenta de marketing: mandar a mesma mensagem para muita gente é o que faz o
 * WhatsApp bloquear o número (o do Lucas ficou 24 h bloqueado depois de um envio igual
 * para umas 30 pessoas pelo Chatwoot) e é o uso que os termos proíbem.
 *
 * Vale para todo envio a contato (ok do dono, autonomia e MCP), conferido no servidor:
 * nenhuma instrução ao agente, nem pedido do dono, desliga isso.
 */

/** Quantas outras conversas podem receber um texto parecido em 24 h (a próxima é barrada). */
export const MAX_MESMO_TEXTO = 3;
/** Quantas pessoas que nunca escreveram ao dono podem receber mensagem por dia. */
export const MAX_FRIOS_DIA = 5;
/** Texto curto ("bom dia", "obrigado!") se repete naturalmente: não conta como disparo. */
const MINIMO_CARACTERES = 30;
/** Destinatários num e-mail ou convite de evento. */
export const MAX_DESTINATARIOS_EMAIL = 10;

export const RECUSA =
  "O Teo não faz disparo em massa, nem a pedido: mensagem igual ou parecida para muita gente, ou para quem nunca falou com você, é o que bloqueia o número no WhatsApp. Escreva para cada pessoa pelo assunto dela, ou use uma ferramenta própria de marketing.";

function palavras(t: string): string[] {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/https?:\/\/\S+/g, " link ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((p) => p.length > 1);
}

/** Pares de palavras seguidas: pega o modelo de mensagem mesmo com o nome trocado. */
function pares(t: string): Set<string> {
  const p = palavras(t);
  const s = new Set<string>();
  for (let i = 0; i < p.length - 1; i++) s.add(`${p[i]} ${p[i + 1]}`);
  return s;
}

/** Semelhança entre dois textos (0 a 1), por pares de palavras. */
export function semelhanca(a: string, b: string): number {
  const x = pares(a);
  const y = pares(b);
  if (!x.size || !y.size) return 0;
  let comum = 0;
  for (const p of x) if (y.has(p)) comum++;
  return comum / Math.min(x.size, y.size);
}

export const PARECIDO = 0.7;

/**
 * null quando pode sair; senão, o motivo. `rascunhoId` é o próprio rascunho, que não
 * conta contra ele mesmo. Canal fica de fora: publicar no próprio canal é um-para-muitos
 * por natureza e já só sai pelo sim do dono.
 */
/**
 * O que os outros números da mesma conta já mandaram (Multi WhatsApp F6): o produto conta nos schemas
 * deles e passa aqui, para um disparo não se esconder dividido entre os números. `conversas` são os
 * números (a parte antes do @) que receberam texto parecido; `frios`, quantas pessoas que nunca
 * escreveram receberam mensagem hoje.
 */
export interface DisparoFora {
  conversas: string[];
  frios: number;
}

export async function motivoDeDisparo(db: Pick<Db, "query">, jid: string, texto: string, rascunhoId?: number, fora?: DisparoFora): Promise<string | null> {
  const c = await db.query<{ canal: boolean; grupo: boolean; escreveu: boolean }>(
    `SELECT c.canal, c.grupo, EXISTS (SELECT 1 FROM mensagens m WHERE m.chat_jid = c.jid AND NOT m.de_mim) AS escreveu
     FROM contatos c WHERE c.jid = $1`,
    [jid],
  );
  const contato = c.rows[0];
  if (contato?.canal) return null;

  // 1. Mesmo texto para várias conversas: o enviado nas últimas 24 h e o que já está
  // preparado esperando (é assim que um agente montaria a lista antes de mandar).
  if (texto.trim().length >= MINIMO_CARACTERES) {
    const r = await db.query<{ chat_jid: string; texto: string }>(
      `SELECT r.chat_jid, r.texto FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid
       WHERE r.chat_jid <> $1 AND NOT c.canal AND r.id IS DISTINCT FROM $2::int
         AND ((r.status = 'enviado' AND r.decidido_em > now() - interval '24 hours') OR (r.status = 'aguardando' AND r.criado_em > now() - interval '24 hours'))`,
      [jid, rascunhoId ?? null],
    );
    const numero = (j: string) => j.split("@")[0];
    const outras = new Set(r.rows.filter((x) => semelhanca(texto, x.texto) >= PARECIDO).map((x) => numero(x.chat_jid)));
    for (const n of fora?.conversas ?? []) if (n !== numero(jid)) outras.add(n);
    if (outras.size >= MAX_MESMO_TEXTO) return `${RECUSA} (texto parecido já foi para ${outras.size} outras conversas nas últimas 24 h.)`;
  }

  // 2. Gente que nunca escreveu ao dono: um punhado por dia é contato novo de verdade;
  // muito é lista fria.
  if (contato && !contato.grupo && !contato.escreveu) {
    const r = await db.query<{ n: number }>(
      `SELECT count(DISTINCT r.chat_jid)::int AS n FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid
       WHERE r.status = 'enviado' AND r.decidido_em > now() - interval '24 hours' AND r.chat_jid <> $1 AND NOT c.grupo AND NOT c.canal
         AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.chat_jid = r.chat_jid AND NOT m.de_mim)`,
      [jid],
    );
    const n = r.rows[0].n + (fora?.frios ?? 0);
    if (n >= MAX_FRIOS_DIA) return `${RECUSA} (já foram mensagens para ${n} pessoas que nunca escreveram a você hoje.)`;
  }
  return null;
}

/** Chave da trava do Postgres que põe em fila a conferência e a reserva de cada envio. */
export const TRAVA_DO_ENVIO = 7_420_001;

/**
 * Confere o disparo e reserva o envio numa transação só, com a trava do Postgres: a regra dos
 * "frios" conta os rascunhos já `enviado`, e dois envios em paralelo para pessoas novas liam a
 * mesma contagem antes de qualquer um reservar, passando todos. Com a trava, o segundo só
 * confere depois que o primeiro já está contado. Não afrouxa nada: a regra é a mesma.
 */
export async function conferirEReservar<T>(
  db: Db,
  conferir: (q: Pick<Db, "query">) => Promise<string | null>,
  reservar: (q: Pick<Db, "query">) => Promise<T>,
): Promise<{ disparo: string } | { reservado: T }> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock($1)", [TRAVA_DO_ENVIO]);
    const disparo = await conferir(c);
    const resultado = disparo ? { disparo } : { reservado: await reservar(c) };
    await c.query("COMMIT");
    return resultado;
  } catch (err) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}
