/**
 * Envio agendado pelo dono (pedido do Lucas, 06/12/2026): "ok 12 amanhã 7h" no chat, ou
 * `agendar_envio` no MCP. É o ok dele, só que adiado: na hora marcada o rascunho sai por
 * `executarEnvio` sem `auto`, com as mesmas travas do ok (reserva no banco, anti-disparo, teto
 * por hora). Fica em `rascunhos.envio_dono_em`, separado do `enviar_em` da autonomia, para que
 * nenhuma regra de um afrouxe a do outro: o envio automático nunca chega a grupo, o do dono sim.
 *
 * Cancela o agendamento: `desagenda 12`, `descarta 12`, `ajusta 12` (o texto mudou, ele aprova de
 * novo), `pausa` e um `ok 12` antes da hora (sai na hora).
 */
import type { Db } from "./db.js";
import { instanteNoFuso } from "./pauta.js";
import * as repo from "./repo.js";

/** Até quando dá para agendar: depois disso o rascunho tende a ficar velho. */
export const DIAS_MAX_AGENDAMENTO = 30;

const DIAS_SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

function semAcento(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Data (AAAA-MM-DD) e dia da semana de um instante, no fuso do dono. */
function diaNoFuso(d: Date, fuso: string): { iso: string; semana: number; ano: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const semana = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { iso: `${p.year}-${p.month}-${p.day}`, semana, ano: Number(p.year) };
}

function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Lê "amanhã 7h", "às 19h30", "07/12 7:00", "segunda 8h", "hoje 15h". Sem dia: hoje, ou amanhã
 * se a hora já passou. Devolve null quando não entende (o comando então não é de agendamento).
 */
export function lerHorario(texto: string, agora: Date, fuso: string): Date | null {
  const t = semAcento(texto).replace(/\s+/g, " ").trim();
  const m = /^(?:(hoje|amanha|depois de amanha|domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?|(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?)?\s*(?:as|a)?\s*(\d{1,2})(?:h|:)(\d{2})?h?$/.exec(t);
  if (!m) return null;
  const hora = Number(m[5]);
  const minuto = Number(m[6] ?? 0);
  if (hora > 23 || minuto > 59) return null;
  const hoje = diaNoFuso(agora, fuso);
  let dia: string;
  if (m[2]) {
    const ano = m[4] ? (m[4].length === 2 ? 2000 + Number(m[4]) : Number(m[4])) : hoje.ano;
    dia = `${ano}-${m[3].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    // "05/01" em dezembro é o ano que vem.
    if (!m[4] && dia < hoje.iso) dia = `${ano + 1}${dia.slice(4)}`;
  } else if (m[1] === "amanha") dia = somarDias(hoje.iso, 1);
  else if (m[1] === "depois de amanha") dia = somarDias(hoje.iso, 2);
  else if (m[1] && m[1] !== "hoje") {
    const alvo = DIAS_SEMANA.indexOf(m[1]);
    dia = somarDias(hoje.iso, (alvo - hoje.semana + 7) % 7 || 7);
  } else dia = hoje.iso;
  const quando = instanteNoFuso(`${dia} ${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`, fuso);
  if (!quando) return null;
  // Sem dia dito e a hora já passou: é amanhã ("ok 12 7h" às 22h).
  if (!m[1] && !m[2] && quando.getTime() <= agora.getTime()) return new Date(quando.getTime() + 86_400_000);
  return quando;
}

/** "seg 07/12 às 07:00", no fuso do dono. */
export function quandoPorExtenso(d: Date, fuso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${String(p.weekday).replace(".", "")} ${p.day}/${p.month} às ${p.hour}:${p.minute}`;
}

/** Por que não dá para agendar nesse horário, ou null se dá. */
export function horarioInvalido(quando: Date, agora: Date): string | null {
  if (quando.getTime() <= agora.getTime() + 60_000) return "esse horário já passou";
  if (quando.getTime() > agora.getTime() + DIAS_MAX_AGENDAMENTO * 86_400_000) return `dá para agendar até ${DIAS_MAX_AGENDAMENTO} dias à frente`;
  return null;
}

/** Marca o horário, se o rascunho ainda espera. */
export async function agendarEnvioDoDono(db: Pick<Db, "query">, id: number, quando: Date): Promise<boolean> {
  const r = await db.query("UPDATE rascunhos SET envio_dono_em = $2 WHERE id = $1 AND status = 'aguardando'", [id, quando]);
  return (r.rowCount ?? 0) > 0;
}

export async function desagendarEnvioDoDono(db: Pick<Db, "query">, id: number): Promise<boolean> {
  const r = await db.query("UPDATE rascunhos SET envio_dono_em = NULL WHERE id = $1 AND status = 'aguardando' AND envio_dono_em IS NOT NULL", [id]);
  return (r.rowCount ?? 0) > 0;
}

export async function envioAgendadoDoDono(db: Pick<Db, "query">, id: number): Promise<Date | null> {
  const r = await db.query<{ envio_dono_em: Date | null }>("SELECT envio_dono_em FROM rascunhos WHERE id = $1 AND status = 'aguardando'", [id]);
  return r.rows[0]?.envio_dono_em ?? null;
}

/** Os agendados que ainda esperam a hora, para a lista do dono. */
export async function agendadosDoDono(db: Pick<Db, "query">): Promise<Array<{ id: number; codigo: number; chat_jid: string; envio_dono_em: Date; nome: string }>> {
  const r = await db.query<{ id: number; codigo: number; chat_jid: string; envio_dono_em: Date; nome: string }>(
    `SELECT r.id, r.codigo, r.chat_jid, r.envio_dono_em, ${repo.NOME_SQL} AS nome
     FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid
     WHERE r.status = 'aguardando' AND r.envio_dono_em IS NOT NULL ORDER BY r.envio_dono_em`,
  );
  return r.rows;
}

export async function rascunhosDoDonoParaEnviar(db: Pick<Db, "query">, agora: Date): Promise<repo.Rascunho[]> {
  const r = await db.query<repo.Rascunho>(
    `SELECT id, codigo, chat_jid, texto, pedido, status FROM rascunhos
     WHERE status = 'aguardando' AND envio_dono_em IS NOT NULL AND envio_dono_em <= $1 ORDER BY envio_dono_em`,
    [agora],
  );
  return r.rows;
}
