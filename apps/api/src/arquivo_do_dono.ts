/**
 * Arquivo que o dono manda no chat de controle (grupo do Teo, chat consigo mesmo): o Teo lê e
 * responde na hora, em vez de guardar calado (Lucas, 29/11/2026: "precisa ser proativo; se for
 * ics, lê e pergunta se quer lançar na agenda").
 *
 * O convite (.ics) é lido sem modelo e fica pendente por 30 min: o "sim" seguinte lança na agenda
 * do dono, sem convidados (lançar não convida ninguém). O texto do convite vem de terceiros:
 * nunca vira comando nem prompt de agente, só os campos do evento.
 */
import { gravarEstado, lerEstado, type Db } from "./db.js";

export interface EventoIcs {
  titulo: string;
  inicio: Date;
  fim: Date;
  diaInteiro: boolean;
  local: string | null;
}

/** Desdobra as linhas (RFC 5545: linha que começa com espaço continua a anterior). */
function linhas(ics: string): string[] {
  return ics.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function desescapar(v: string): string {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

/** Diferença entre o relógio do fuso e o UTC naquele instante, em ms. */
function deslocamento(utc: number, fuso: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(utc))
      .map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - utc;
}

/** "20261201T150000" no fuso dado (ou UTC com Z). */
function data(valor: string, fuso: string): { d: Date; diaInteiro: boolean } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(valor.trim());
  if (!m) return null;
  const [, a, me, di, h, mi, s, z] = m;
  const relogio = Date.UTC(+a, +me - 1, +di, h ? +h : 0, mi ? +mi : 0, s ? +s : 0);
  if (z) return { d: new Date(relogio), diaInteiro: false };
  let fusoValido = "America/Sao_Paulo";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: fuso });
    fusoValido = fuso;
  } catch {
    /* TZID que o Intl não conhece (nome do Outlook): fica o fuso do dono */
  }
  // Duas passadas acertam a virada do horário de verão.
  let utc = relogio - deslocamento(relogio, fusoValido);
  utc = relogio - deslocamento(utc, fusoValido);
  return { d: new Date(utc), diaInteiro: !h };
}

/** Os eventos de um .ics, no máximo 5 (convite costuma ter um). */
export function lerIcs(ics: string, fusoDoDono: string): EventoIcs[] {
  const eventos: EventoIcs[] = [];
  let atual: Record<string, { valor: string; tz: string | null }> | null = null;
  for (const l of linhas(ics)) {
    if (/^BEGIN:VEVENT/i.test(l)) atual = {};
    else if (/^END:VEVENT/i.test(l) && atual) {
      const ini = atual.DTSTART ? data(atual.DTSTART.valor, atual.DTSTART.tz ?? fusoDoDono) : null;
      if (ini) {
        const fimLido = atual.DTEND ? data(atual.DTEND.valor, atual.DTEND.tz ?? fusoDoDono) : null;
        const fim = fimLido && fimLido.d > ini.d ? fimLido.d : new Date(ini.d.getTime() + (ini.diaInteiro ? 86_400_000 : 3_600_000));
        eventos.push({
          titulo: desescapar(atual.SUMMARY?.valor ?? "").slice(0, 200) || "Compromisso",
          inicio: ini.d,
          fim,
          diaInteiro: ini.diaInteiro,
          local: atual.LOCATION ? desescapar(atual.LOCATION.valor).slice(0, 200) || null : null,
        });
      }
      atual = null;
      if (eventos.length >= 5) break;
    } else if (atual) {
      const m = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/i.exec(l);
      if (!m) continue;
      const nome = m[1].toUpperCase();
      if (!["SUMMARY", "DTSTART", "DTEND", "LOCATION"].includes(nome)) continue;
      const tz = /;TZID=("?)([^;:"]+)\1/i.exec(m[2])?.[2] ?? null;
      atual[nome] = { valor: m[3], tz };
    }
  }
  return eventos;
}

export function ehIcs(nome: string, mime: string | null): boolean {
  return /\.ics$/i.test(nome) || /text\/calendar/i.test(mime ?? "");
}

/** Como o evento aparece para o dono: "📅 *Reunião* · ter, 01/12, 15:00 às 16:00 · 📍 Sala 2". */
export function eventoEmTexto(e: EventoIcs, fuso: string): string {
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, weekday: "short", day: "2-digit", month: "2-digit" }).format(e.inicio).replace(".", "");
  const hora = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit" }).format(d);
  const quando = e.diaInteiro ? `${dia}, o dia todo` : `${dia}, ${hora(e.inicio)} às ${hora(e.fim)}`;
  return `📅 *${e.titulo}*\n🗓️ ${quando}${e.local ? `\n📍 ${e.local}` : ""}`;
}

const CHAVE = "ics_pendente";
const VALIDADE_MS = 30 * 60_000;

export async function guardarPendente(db: Db, eventos: EventoIcs[], agora = Date.now()): Promise<void> {
  await gravarEstado(db, CHAVE, JSON.stringify({ ate: agora + VALIDADE_MS, eventos }));
}

/** Os eventos esperando o "sim", se ainda valem. */
export async function lerPendente(db: Db, agora = Date.now()): Promise<EventoIcs[] | null> {
  const bruto = await lerEstado(db, CHAVE);
  if (!bruto) return null;
  try {
    const p = JSON.parse(bruto) as { ate: number; eventos: Array<Omit<EventoIcs, "inicio" | "fim"> & { inicio: string; fim: string }> };
    if (p.ate < agora || !p.eventos?.length) return null;
    return p.eventos.map((e) => ({ ...e, inicio: new Date(e.inicio), fim: new Date(e.fim) }));
  } catch {
    return null;
  }
}

export async function limparPendente(db: Db): Promise<void> {
  await gravarEstado(db, CHAVE, "");
}

/**
 * "sim", "pode lançar", "lança"... — só o que é claramente resposta ao convite. "ok", "pode",
 * "isso" e "claro" ficaram de fora: o convite fica pendente 30 min, e nesse tempo um "ok" pensado
 * para o rascunho (que é o comando de enviar) ia parar na agenda.
 */
export function ehSim(texto: string): boolean {
  const t = texto.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[!.👍✅\s]+$/u, "").trim();
  return /^(sim|lanca|lancar|pode lancar|lanca ai|lanca sim|pode colocar|coloca na agenda|bota na agenda|pode por na agenda|poe na agenda|sim,? (pode|lanca|pode lancar|por favor))$/.test(t);
}

export function ehNao(texto: string): boolean {
  const t = texto.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[!.]+$/, "").trim();
  return /^(nao|n|deixa|nao precisa|esquece|nao,? obrigad[oa])$/.test(t);
}
