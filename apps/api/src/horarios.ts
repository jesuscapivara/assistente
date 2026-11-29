import type { Microsoft } from "./ferramentas_microsoft.js";
import type { Google } from "./google.js";

/**
 * Horários livres para propor reunião (pesquisa de mercado, item 5): junta o ocupado do
 * Google e do Microsoft e devolve janelas no horário de trabalho, no fuso do dono. Só
 * dados, sem modelo: quem escolhe e escreve a proposta é o agente.
 */

export interface Intervalo {
  inicio: Date;
  fim: Date;
}

/** Diferença do fuso para UTC, em ms, naquele instante (positivo a leste). */
function deslocamento(instante: number, fuso: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(instante))
      .map((x) => [x.type, x.value]),
  );
  const local = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return local - instante;
}

/** O instante de "dia às hora:minuto" no fuso do dono. */
export function instanteLocal(ano: number, mes: number, dia: number, hora: number, minuto: number, fuso: string): Date {
  const palpite = Date.UTC(ano, mes - 1, dia, hora, minuto);
  return new Date(palpite - deslocamento(palpite, fuso));
}

/**
 * Janelas livres de pelo menos `duracaoMin`, de segunda a sexta (ou todo dia, com
 * `fimDeSemana`), entre `inicioHora` e `fimHora`, começando em hora cheia ou meia.
 */
export function janelasLivres(
  ocupado: Intervalo[],
  o: { de: Date; dias: number; duracaoMin: number; inicioHora: number; fimHora: number; fuso: string; fimDeSemana?: boolean; maximo?: number },
): Intervalo[] {
  const passo = 30 * 60_000;
  const dur = o.duracaoMin * 60_000;
  const saida: Intervalo[] = [];
  const hojeLocal = new Date(o.de.getTime() + deslocamento(o.de.getTime(), o.fuso));
  for (let d = 0; d < o.dias && saida.length < (o.maximo ?? 12); d++) {
    const base = new Date(Date.UTC(hojeLocal.getUTCFullYear(), hojeLocal.getUTCMonth(), hojeLocal.getUTCDate() + d));
    const semana = base.getUTCDay();
    if (!o.fimDeSemana && (semana === 0 || semana === 6)) continue;
    const abre = instanteLocal(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), o.inicioHora, 0, o.fuso).getTime();
    const fecha = instanteLocal(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), o.fimHora, 0, o.fuso).getTime();
    // Não propõe o que já passou nem o que começa daqui a menos de 1 hora.
    let t = Math.max(abre, Math.ceil((o.de.getTime() + 3600_000) / passo) * passo);
    while (t + dur <= fecha && saida.length < (o.maximo ?? 12)) {
      const fim = t + dur;
      const choca = ocupado.find((x) => x.inicio.getTime() < fim && x.fim.getTime() > t);
      if (choca) {
        t = Math.ceil(choca.fim.getTime() / passo) * passo;
        continue;
      }
      saida.push({ inicio: new Date(t), fim: new Date(fim) });
      // Uma proposta por manhã e outra por tarde basta: o agente pede mais se precisar.
      t = fim + 2 * 3600_000;
    }
  }
  return saida;
}

/**
 * As faixas livres de verdade, dia a dia (o complemento do ocupado dentro do horário), só as
 * que cabem `duracaoMin`. Diferente de `janelasLivres`, que dá uma amostra para propor: aqui o
 * agente vê o dia como ele é, sem concluir que está lotado só porque a amostra é curta.
 */
export function faixasLivres(
  ocupado: Intervalo[],
  o: { de: Date; dias: number; duracaoMin: number; inicioHora: number; fimHora: number; fuso: string; fimDeSemana?: boolean },
): { dia: Date; fimDeSemana: boolean; faixas: Intervalo[] }[] {
  const dur = o.duracaoMin * 60_000;
  const hojeLocal = new Date(o.de.getTime() + deslocamento(o.de.getTime(), o.fuso));
  const ordenado = [...ocupado].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  const saida: { dia: Date; fimDeSemana: boolean; faixas: Intervalo[] }[] = [];
  for (let d = 0; d < o.dias; d++) {
    const base = new Date(Date.UTC(hojeLocal.getUTCFullYear(), hojeLocal.getUTCMonth(), hojeLocal.getUTCDate() + d));
    const semana = base.getUTCDay();
    const fds = semana === 0 || semana === 6;
    const abre = instanteLocal(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), o.inicioHora, 0, o.fuso).getTime();
    const fecha = instanteLocal(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), o.fimHora, 0, o.fuso).getTime();
    if (fds && !o.fimDeSemana) {
      saida.push({ dia: new Date(abre), fimDeSemana: true, faixas: [] });
      continue;
    }
    let t = Math.max(abre, o.de.getTime());
    const faixas: Intervalo[] = [];
    for (const x of ordenado) {
      const i = x.inicio.getTime();
      const f = x.fim.getTime();
      if (f <= t || i >= fecha) continue;
      if (i > t && i - t >= dur) faixas.push({ inicio: new Date(t), fim: new Date(Math.min(i, fecha)) });
      t = Math.max(t, f);
      if (t >= fecha) break;
    }
    if (fecha - t >= dur) faixas.push({ inicio: new Date(t), fim: new Date(fecha) });
    saida.push({ dia: new Date(abre), fimDeSemana: fds, faixas });
  }
  return saida;
}

/**
 * O ocupado de todas as agendas: o Google (que já junta as contas, `contas.ts`) e cada conta
 * Microsoft. Aceita uma conta só, como antes.
 */
export async function ocupadoNasAgendas(de: Date, ate: Date, g?: Google, contasMs?: Microsoft | Microsoft[]): Promise<Intervalo[]> {
  const lista: Intervalo[] = [];
  if (g) for (const x of await g.ocupado(de, ate).catch(() => [])) lista.push({ inicio: new Date(x.inicio), fim: new Date(x.fim) });
  for (const ms of Array.isArray(contasMs) ? contasMs : contasMs ? [contasMs] : []) {
    const q = new URLSearchParams({ startDateTime: de.toISOString(), endDateTime: ate.toISOString(), $select: "start,end,showAs,isAllDay", $top: "200" });
    const r = await ms
      .api<{ value?: { start: { dateTime: string }; end: { dateTime: string }; showAs?: string; isAllDay?: boolean }[] }>(`/me/calendarView?${q}`, {
        headers: { Prefer: 'outlook.timezone="UTC"' },
      })
      .catch(() => ({ value: [] }));
    for (const e of r.value ?? []) {
      if (e.showAs === "free" || e.isAllDay) continue;
      lista.push({ inicio: new Date(`${e.start.dateTime}Z`), fim: new Date(`${e.end.dateTime}Z`) });
    }
  }
  return lista;
}
