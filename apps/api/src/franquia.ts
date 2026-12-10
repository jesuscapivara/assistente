/**
 * Uso das perguntas livres pelo WhatsApp (grupo do Teo), medido como no Claude: pelo custo real
 * de cada resposta, em duas janelas (o dia, que vira à meia-noite do dono, e os últimos 7 dias),
 * mostrado em porcentagem. Lucas, 29/11/2026: "algo como % igual é o uso do Claude... talvez
 * por token seja melhor". Conta só a conversa (funções `agente*` da tabela `consumo`); a leitura
 * de fundo não entra. Planos e roadmap em docs/planos/ROADMAP-PLANOS-E-CANAL.md.
 *
 * Solo e Duo: o cérebro é o agente da pessoa (Claude, ChatGPT) pelo MCP; toda pergunta livre vai
 * para ele por um link que já abre com ela, sem modelo nosso. Completo: o Teo responde tudo,
 * até o limite; passou, avisa quando volta.
 */
import { direitosDe, LIMITES_COM_PACOTE, LIMITES_DO_PLANO, type Direitos } from "./planos.js";
import { custoDe } from "./consumo.js";
import { gravarEstado, lerEstado, type Db } from "./db.js";

export type PlanoDoUso = "solo" | "duo" | "completo";

/** Teto em dólares por janela. A pessoa nunca vê o valor, só a porcentagem. */
export interface Limites {
  diaUsd: number;
  semanaUsd: number;
}

/** Os tetos vêm dos direitos do plano (planos.ts: LIMITES_DO_PLANO e o ajuste da conta). */
export const LIMITES: Record<PlanoDoUso, Limites> = {
  solo: { diaUsd: LIMITES_DO_PLANO.solo.iaDiaUsd, semanaUsd: LIMITES_DO_PLANO.solo.iaSemanaUsd },
  duo: { diaUsd: LIMITES_DO_PLANO.duo.iaDiaUsd, semanaUsd: LIMITES_DO_PLANO.duo.iaSemanaUsd },
  completo: { diaUsd: LIMITES_DO_PLANO.completo.iaDiaUsd, semanaUsd: LIMITES_DO_PLANO.completo.iaSemanaUsd },
};

/** Pacote "Teo responde no WhatsApp" (Solo e Duo, planos.ts): 1/3 do uso do Completo. */
export const LIMITES_DO_PACOTE: Limites = { diaUsd: LIMITES_COM_PACOTE.iaDiaUsd, semanaUsd: LIMITES_COM_PACOTE.iaSemanaUsd };

export function limitesDo(plano: PlanoDoUso, multiplicador = 1, pacote = false): Limites {
  return limitesDosDireitos(direitosDe(plano, pacote), multiplicador);
}

/** Os tetos de uma conta pelos direitos dela (plano, pacote e ajuste do admin). */
export function limitesDosDireitos(d: Direitos, multiplicador = 1): Limites {
  return { diaUsd: d.limites.iaDiaUsd * multiplicador, semanaUsd: d.limites.iaSemanaUsd * multiplicador };
}

/** Meia-noite (do fuso do dono) do dia de `agora`, como instante. */
function inicioDoDia(fuso: string, agora: Date): Date {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(agora)
      .map((x) => [x.type, x.value]),
  );
  const relogioAgora = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  const deslocamento = relogioAgora - Math.floor(agora.getTime() / 1000) * 1000;
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day) - deslocamento);
}

export async function gastoDesde(db: Pick<Db, "query">, desde: Date): Promise<{ usd: number; primeira: Date | null }> {
  const r = await db.query<{ modelo: string; entrada: string; saida: string; cache_leitura: string; cache_escrita: string; primeira: Date }>(
    `SELECT modelo, sum(entrada) AS entrada, sum(saida) AS saida, sum(cache_leitura) AS cache_leitura,
            sum(cache_escrita) AS cache_escrita, min(criado_em) AS primeira
       FROM consumo WHERE funcao LIKE 'agente%' AND criado_em >= $1 GROUP BY modelo`,
    [desde],
  );
  let usd = 0;
  let primeira: Date | null = null;
  for (const l of r.rows) {
    usd += custoDe({ modelo: l.modelo, entrada: Number(l.entrada), saida: Number(l.saida), cacheLeitura: Number(l.cache_leitura), cacheEscrita: Number(l.cache_escrita) });
    const p = new Date(l.primeira);
    if (!primeira || p < primeira) primeira = p;
  }
  return { usd, primeira };
}

export interface SituacaoDoUso {
  /** 0 a 100 (pode passar de 100 na última resposta). */
  pct_dia: number;
  pct_semana: number;
  renova_dia: Date;
  /** Quando a conversa mais antiga sai da janela de 7 dias; null se a semana está vazia. */
  renova_semana: Date | null;
  esgotado: "dia" | "semana" | null;
}

/**
 * `fora`: o gasto dos outros números da conta desde a data (Multi WhatsApp F6). A franquia é da
 * conta: a pergunta feita pelo número da empresa sai do mesmo saldo do pessoal.
 */
export async function situacaoDoUso(db: Db, fuso: string, limites: Limites, agora = new Date(), fora?: (desde: Date) => Promise<number>): Promise<SituacaoDoUso> {
  const hoje = inicioDoDia(fuso, agora);
  const semanaDesde = new Date(agora.getTime() - 7 * 86400_000);
  const somar = async (desde: Date) => {
    const [meu, deles] = await Promise.all([gastoDesde(db, desde), fora ? fora(desde).catch(() => 0) : Promise.resolve(0)]);
    return { usd: meu.usd + deles, primeira: meu.primeira };
  };
  const [dia, semana] = await Promise.all([somar(hoje), somar(semanaDesde)]);
  // Limite 0 (o admin desligou o uso): 100% desde a primeira pergunta (0/0 dava NaN e deixava passar).
  const pct = (usd: number, teto: number) => (teto > 0 ? Math.round((usd / teto) * 100) : 100);
  const pct_dia = pct(dia.usd, limites.diaUsd);
  const pct_semana = pct(semana.usd, limites.semanaUsd);
  return {
    pct_dia,
    pct_semana,
    renova_dia: new Date(hoje.getTime() + 86400_000),
    renova_semana: semana.primeira ? new Date(semana.primeira.getTime() + 7 * 86400_000) : null,
    esgotado: pct_semana >= 100 ? "semana" : pct_dia >= 100 ? "dia" : null,
  };
}

/** "à meia-noite" ou "na quinta, 03/12, às 14:20". */
export function quandoVolta(s: SituacaoDoUso, fuso: string): string {
  if (s.esgotado !== "semana" || !s.renova_semana) return "à meia-noite";
  const d = s.renova_semana;
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, weekday: "long" }).format(d);
  const data = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, day: "2-digit", month: "2-digit" }).format(d);
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return `${/^(sábado|domingo)/.test(dia) ? "no" : "na"} ${dia}, ${data}, às ${hora}`;
}

/** Acabou o uso do Completo: avisa quando volta. Os avisos e lembretes seguem. */
export function mensagemDeUsoEsgotado(s: SituacaoDoUso, fuso: string): string {
  const qual = s.esgotado === "semana" ? "da semana" : "de hoje";
  return `🔋 Acabou o seu uso ${qual}. Volta ${quandoVolta(s, fuso)}. Os avisos e lembretes continuam chegando normalmente.`;
}

/**
 * Aviso de 80%, uma vez por janela: a resposta que cruzou a marca ganha a linha no fim.
 * Devolve o texto a acrescentar ("" se não cabe aviso).
 */
export async function avisoDeOitenta(db: Db, s: SituacaoDoUso, fuso: string): Promise<string> {
  const qual = s.pct_semana >= 80 ? "semana" : s.pct_dia >= 80 ? "dia" : null;
  if (!qual || s.esgotado) return "";
  const janela = qual === "semana" ? `semana:${s.renova_semana?.toISOString().slice(0, 10) ?? ""}` : `dia:${s.renova_dia.toISOString().slice(0, 10)}`;
  const chave = `uso80:${janela}`;
  if (await lerEstado(db, chave)) return "";
  await gravarEstado(db, chave, "1");
  const pct = qual === "semana" ? s.pct_semana : s.pct_dia;
  return `\n\n⚠️ Você já usou ${Math.min(pct, 99)}% do seu uso ${qual === "semana" ? "da semana" : "de hoje"}. Volta ${quandoVolta({ ...s, esgotado: qual }, fuso)}.`;
}

/** Como o agente leve sinaliza que o pedido é do agente da pessoa (ver `INSTRUCAO_DESVIO`). */
export const MARCA_AGENTE = "AGENTE:";

export const INSTRUCAO_DESVIO =
  `Você é o atendimento rápido. Se o pedido exigir pesquisa extensa, escrever texto longo (proposta, contrato, relatório, e-mail elaborado), analisar muitas conversas de uma vez ou planejar vários passos, não tente: responda só "${MARCA_AGENTE} " seguido do pedido reescrito numa frase clara, e nada mais. Perguntas rápidas sobre conversas, pendências, agenda e pessoas você responde normalmente.`;

/** Links que abrem o Claude e o ChatGPT já com a pergunta, pedindo para usar o Teo. */
export function linksDoAgente(pergunta: string): { claude: string; chatgpt: string } {
  const q = encodeURIComponent(`Use o Teo: ${pergunta.trim()}`.slice(0, 1500));
  return { claude: `https://claude.ai/new?q=${q}`, chatgpt: `https://chatgpt.com/?q=${q}` };
}

/** Solo e Duo: a mensagem que leva o pedido ao agente da pessoa. */
export function mensagemDoAgente(pergunta: string, motivo: "plano" | "complexo" | "franquia", quando = "à meia-noite"): string {
  const l = linksDoAgente(pergunta);
  const abertura =
    motivo === "plano"
      ? "Quem responde isso é o seu agente de IA, com o Teo à mão. Toque para abrir já com a pergunta:"
      : motivo === "complexo"
        ? "Essa é melhor no seu agente de IA: ele tem o raciocínio mais forte e o Teo à mão. Toque para abrir já com a pergunta:"
        : `🔋 Acabou o seu uso por aqui (volta ${quando}). Continue no seu agente, já com o pedido:`;
  return `${abertura}\n\n• Claude: ${l.claude}\n• ChatGPT: ${l.chatgpt}`;
}

/**
 * Solo e Duo sem o pacote: o link do agente ganha, uma vez por dia, o convite para o Teo responder
 * ali mesmo (pacote "Teo responde no WhatsApp"). Devolve o texto a acrescentar ("" se já convidou).
 */
export async function conviteDoPacote(db: Db, fuso: string, agora = new Date()): Promise<string> {
  const chave = `convite_pacote:${inicioDoDia(fuso, agora).toISOString().slice(0, 10)}`;
  if (await lerEstado(db, chave)) return "";
  await gravarEstado(db, chave, "1");
  return "\n\n💡 Quer que eu responda aqui mesmo, sem abrir o seu agente? Ative o pacote *Teo responde no WhatsApp* em Ajustes, no site do Teo.";
}

/** Se o agente leve devolveu o desvio, a pergunta reescrita; senão null. */
export function pedidoDesviado(resposta: string): string | null {
  const t = resposta.trim();
  return t.startsWith(MARCA_AGENTE) ? t.slice(MARCA_AGENTE.length).trim() || null : null;
}
