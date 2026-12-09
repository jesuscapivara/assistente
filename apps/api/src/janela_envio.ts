/**
 * Horário de silêncio por perfil (Multi WhatsApp F3, 09/12/2026). Com dois números, o da
 * empresa costuma ter expediente (8h às 18h, dias úteis) e o pessoal não. A janela fica no
 * schema do assistente (`janela_envio`, migration 023) e vale para tudo que sai sozinho:
 * autonomia (nível 2 e 3) e conversa delegada. Ela só estreita a regra fixa: nada automático
 * sai entre 21h e 8h, seja qual for a janela gravada.
 *
 * O ok do dono (na hora ou agendado) não passa por aqui: é ele mandando.
 */
import type { Db } from "./db.js";

export interface JanelaEnvio {
  /** Primeira hora em que pode sair (8 a 20). */
  hora_inicio: number;
  /** Hora em que para (9 a 21): sai até hora_fim - 1, 59 min. */
  hora_fim: number;
  /** Dias permitidos: 0 = domingo … 6 = sábado. */
  dias: number[];
}

export const JANELA_PADRAO: JanelaEnvio = { hora_inicio: 8, hora_fim: 21, dias: [0, 1, 2, 3, 4, 5, 6] };

const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/**
 * Condição SQL "o instante $agora, no fuso $fuso, está dentro da janela do perfil". Sem linha,
 * vale a padrão (a regra fixa das 8h às 21h já é conferida à parte, no mesmo UPDATE).
 */
export function condicaoDaJanela(agora: string, fuso: string): string {
  const local = `(${agora}::timestamptz AT TIME ZONE ${fuso}::text)`;
  return `NOT EXISTS (SELECT 1 FROM janela_envio j WHERE
           extract(hour FROM ${local}) < j.hora_inicio OR extract(hour FROM ${local}) >= j.hora_fim
           OR NOT (extract(dow FROM ${local})::smallint = ANY (j.dias)))`;
}

/** Valida o que veio da tela ou do comando. Devolve a janela limpa ou o motivo da recusa. */
export function validarJanela(j: Partial<Record<keyof JanelaEnvio, unknown>>): JanelaEnvio | string {
  const inicio = Number(j.hora_inicio);
  const fim = Number(j.hora_fim);
  if (!Number.isInteger(inicio) || !Number.isInteger(fim)) return "horas inválidas";
  if (inicio < 8 || fim > 21) return "nada automático sai antes das 8h nem depois das 21h";
  if (inicio >= fim) return "a hora de início precisa ser antes da hora de fim";
  const dias = Array.isArray(j.dias) ? [...new Set(j.dias.map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b) : [];
  if (!dias.length) return "escolha ao menos um dia";
  return { hora_inicio: inicio, hora_fim: fim, dias };
}

export async function lerJanela(db: Pick<Db, "query">): Promise<JanelaEnvio> {
  const r = await db
    .query<JanelaEnvio>("SELECT hora_inicio, hora_fim, dias FROM janela_envio LIMIT 1")
    .catch(() => ({ rows: [] as JanelaEnvio[] }));
  const j = r.rows[0];
  return j ? { hora_inicio: Number(j.hora_inicio), hora_fim: Number(j.hora_fim), dias: j.dias.map(Number) } : { ...JANELA_PADRAO };
}

export async function gravarJanela(db: Pick<Db, "query">, j: JanelaEnvio): Promise<void> {
  await db.query(
    `INSERT INTO janela_envio (id, hora_inicio, hora_fim, dias) VALUES (TRUE, $1, $2, $3::smallint[])
     ON CONFLICT (id) DO UPDATE SET hora_inicio = $1, hora_fim = $2, dias = $3::smallint[], atualizado_em = now()`,
    [j.hora_inicio, j.hora_fim, j.dias],
  );
}

/** Hora e dia da semana no fuso do dono. */
function horaEDia(d: Date, fuso: string): { hora: number; dia: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, hour: "2-digit", hourCycle: "h23", weekday: "short" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return { hora: Number(p.hour), dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}

/** A conferência em memória (a do banco, no UPDATE, é a que vale): regra fixa ∩ janela do perfil. */
export function dentroDaJanela(d: Date, fuso: string, j: JanelaEnvio = JANELA_PADRAO): boolean {
  const { hora, dia } = horaEDia(d, fuso);
  return hora >= 8 && hora < 21 && hora >= j.hora_inicio && hora < j.hora_fim && j.dias.includes(dia);
}

/** "das 8h às 18h, seg a sex" para avisos e para a tela. */
export function janelaEmTexto(j: JanelaEnvio): string {
  const dias = j.dias.length === 7 ? "todos os dias" : seguidos(j.dias) ? `${DIAS_CURTOS[j.dias[0]]} a ${DIAS_CURTOS[j.dias[j.dias.length - 1]]}` : j.dias.map((d) => DIAS_CURTOS[d]).join(", ");
  return `das ${j.hora_inicio}h às ${j.hora_fim}h, ${dias}`;
}

function seguidos(dias: number[]): boolean {
  return dias.length > 2 && dias.every((d, i) => i === 0 || d === dias[i - 1] + 1);
}

// ─── Avisos ao dono no horário de silêncio (F4) ─────────────────────────────────

/** O dono escreveu ao Teo há pouco: a resposta é dele, sai mesmo no silêncio. */
const CONVERSA_RECENTE_MIN = 10;
/** Teto do resumo da manhã: o resto fica para o próximo (o aviso do WhatsApp corta em 4000). */
const TAMANHO_DO_RESUMO = 3500;

/**
 * Segura o aviso se este número tem horário de silêncio gravado, está fora dele e o dono não
 * falou com o Teo nos últimos minutos. Sem janela gravada, nada muda (o padrão não segura aviso).
 */
export async function segurarAviso(db: Pick<Db, "query">, texto: string, refs: string, agora: Date, fuso: string): Promise<boolean> {
  const r = await db.query<JanelaEnvio>("SELECT hora_inicio, hora_fim, dias FROM janela_envio LIMIT 1").catch(() => ({ rows: [] as JanelaEnvio[] }));
  const j = r.rows[0];
  if (!j || dentroDaJanela(agora, fuso, { hora_inicio: Number(j.hora_inicio), hora_fim: Number(j.hora_fim), dias: j.dias.map(Number) })) return false;
  const falou = await db.query("SELECT 1 FROM dialogo WHERE autor = 'dono' AND criado_em > now() - make_interval(mins => $1) LIMIT 1", [CONVERSA_RECENTE_MIN]);
  if (falou.rowCount) return false;
  await db.query("INSERT INTO avisos_segurados (texto, refs) VALUES ($1, $2)", [texto, refs]);
  return true;
}

/**
 * Dentro do horário de novo: junta os avisos que esperaram num texto só e os apaga. Null: nada a
 * entregar (ainda em silêncio, ou nenhum aviso esperando).
 */
export async function soltarAvisos(db: Pick<Db, "query">, agora: Date, fuso: string): Promise<string | null> {
  const j = await lerJanela(db);
  if (!dentroDaJanela(agora, fuso, j)) return null;
  const r = await db.query<{ id: number; texto: string }>("SELECT id, texto FROM avisos_segurados ORDER BY id");
  if (!r.rows.length) return null;
  const partes: string[] = [];
  const ids: number[] = [];
  let tamanho = 0;
  for (const a of r.rows) {
    if (ids.length && tamanho + a.texto.length > TAMANHO_DO_RESUMO) break;
    partes.push(a.texto);
    ids.push(a.id);
    tamanho += a.texto.length;
  }
  await db.query("DELETE FROM avisos_segurados WHERE id = ANY($1::int[])", [ids]);
  const resto = r.rows.length - ids.length;
  return `🌙 *Enquanto este número estava em silêncio* (${ids.length} ${ids.length === 1 ? "aviso" : "avisos"}${resto ? `, mais ${resto} no próximo` : ""}):\n\n${partes.join("\n\n—\n\n")}`;
}
