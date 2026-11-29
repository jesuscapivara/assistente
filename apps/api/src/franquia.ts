/**
 * Perguntas livres pelo WhatsApp nos planos Solo e Duo (Lucas, 29/11/2026; roadmap em
 * docs/planos/ROADMAP-PLANOS-E-CANAL.md). O cérebro desses planos é o agente da pessoa (Claude,
 * ChatGPT) pelo MCP; no grupo do Teo, o modelo leve responde o rápido, com uma franquia por dia.
 * O que pede mais (pesquisa, texto longo, muitos passos) e o que passa da franquia vai para o
 * agente dela por um link que abre a conversa já com a pergunta escrita. No plano Completo não
 * há franquia nem desvio: o Teo resolve ali mesmo.
 */
import { gravarEstado, lerEstado, type Db } from "./db.js";
import { MARCA } from "./marca.js";

export const PERGUNTAS_POR_DIA_PADRAO = 15;

/** Como o agente leve sinaliza que o pedido é do agente da pessoa (ver `INSTRUCAO_DESVIO`). */
export const MARCA_AGENTE = "AGENTE:";

export const INSTRUCAO_DESVIO =
  `Você é o atendimento rápido. Se o pedido exigir pesquisa extensa, escrever texto longo (proposta, contrato, relatório, e-mail elaborado), analisar muitas conversas de uma vez ou planejar vários passos, não tente: responda só "${MARCA_AGENTE} " seguido do pedido reescrito numa frase clara, e nada mais. Perguntas rápidas sobre conversas, pendências, agenda e pessoas você responde normalmente.`;

/** A data de hoje no fuso do dono (AAAA-MM-DD), para a franquia virar à meia-noite dele. */
function hoje(fuso: string, agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/**
 * Conta uma pergunta de hoje e diz se ainda cabe. Quem passou não chama o modelo: vai direto
 * para o agente dela.
 */
export async function contarPergunta(db: Db, fuso: string, porDia: number, agora = new Date()): Promise<{ cabe: boolean; feitas: number }> {
  const chave = `perguntas:${hoje(fuso, agora)}`;
  const feitas = Number((await lerEstado(db, chave)) ?? "0") || 0;
  if (feitas >= porDia) return { cabe: false, feitas };
  await gravarEstado(db, chave, String(feitas + 1));
  return { cabe: true, feitas: feitas + 1 };
}

/** Links que abrem o Claude e o ChatGPT já com a pergunta, pedindo para usar o Teo. */
export function linksDoAgente(pergunta: string): { claude: string; chatgpt: string } {
  const q = encodeURIComponent(`Use o ${MARCA.nome}: ${pergunta.trim()}`.slice(0, 1500));
  return { claude: `https://claude.ai/new?q=${q}`, chatgpt: `https://chatgpt.com/?q=${q}` };
}

/** A mensagem que leva o pedido ao agente da pessoa. */
export function mensagemDoAgente(pergunta: string, motivo: "complexo" | "franquia", porDia: number): string {
  const l = linksDoAgente(pergunta);
  const abertura =
    motivo === "complexo"
      ? `Essa é melhor no seu agente de IA: ele tem o raciocínio mais forte e o ${MARCA.nome} à mão. Toque para abrir já com a pergunta:`
      : `Por hoje acabaram as ${porDia} perguntas por aqui (renova à meia-noite). Continue no seu agente, já com a pergunta:`;
  return `${abertura}\n\n• Claude: ${l.claude}\n• ChatGPT: ${l.chatgpt}`;
}

/** Se o agente leve devolveu o desvio, a pergunta reescrita; senão null. */
export function pedidoDesviado(resposta: string): string | null {
  const t = resposta.trim();
  return t.startsWith(MARCA_AGENTE) ? t.slice(MARCA_AGENTE.length).trim() || null : null;
}
