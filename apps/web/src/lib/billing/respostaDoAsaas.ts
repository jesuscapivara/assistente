// Como a tela lê a resposta do checkout e da troca de plano pelo Asaas (auditoria de 16/11/2026,
// A-03, A-09, A-10, A-11, A-13). O código do backend decide o que a pessoa vê; o texto fica aqui,
// curto e sem código técnico.

/** Envio sem resposta: rede do navegador caiu ou o limite de tempo venceu. */
export const STATUS_SEM_RESPOSTA = 0;

/** Limite de espera do envio. Passa das chamadas do backend ao Asaas (15 s cada, algumas em sequência). */
export const LIMITE_DO_ENVIO_MS = 60_000;

export const TEXTO_SEM_CONFIRMACAO =
  "Não conseguimos confirmar o pagamento. Ele pode ter sido processado. Aguarde um instante e confira.";
export const TEXTO_EM_ANDAMENTO = "Já existe um pagamento em andamento. Aguarde um instante e confira.";
export const TEXTO_TROCA_JA_PAGA = "A troca de plano que você pediu antes já foi paga e está valendo. O plano atual já aparece atualizado.";
export const TEXTO_CUPOM_JA_USADO = "Este cupom já foi usado por esta organização e não vale de novo.";
export const TEXTO_CUPOM_ESGOTADO = "Este cupom esgotou: já foi usado o máximo de vezes.";
export const TEXTO_RESERVA_SEM_CUPOM =
  "Não foi possível gerar a cobrança com o cupom agora. Tente de novo em instantes.";
export const TEXTO_RESERVA_SEM_PARCELAS =
  "Não foi possível gerar o parcelamento agora. Tente de novo em instantes ou pague à vista.";
// Stripe recusada porque a org paga (ou está contratando) pelo Asaas: o pagamento segue aqui.
export const TEXTO_GATEWAY_ASAAS = "Já existe um pagamento em andamento aqui no KoreOS. Aguarde um instante e confira a sua assinatura.";
export const TEXTO_OFERTA_GATEWAY_ASAAS = "O plano negociado desta organização é ajustado pela equipe da KoreOS. Fale com o suporte.";

export type LeituraDaResposta =
  /** Cobrança criada (ou retomada): mostra o Pix, o boleto ou o cartão aprovado. */
  | { tipo: "ok" }
  /** Só o backend dizendo que nada foi criado no Asaas: a reserva (Stripe) pode abrir. */
  | { tipo: "falhou" }
  /** O Asaas pode ter cobrado: nada de Stripe; a pessoa confere. */
  | { tipo: "sem_confirmacao" }
  /** Outro envio da mesma org ainda corre: nada de Stripe; a pessoa confere. */
  | { tipo: "em_andamento" }
  /** Troca anterior já paga: é sucesso. */
  | { tipo: "ja_paga" }
  /** Cupom recusado na hora de cobrar: tira o cupom e diz por quê. */
  | { tipo: "cupom"; mensagem: string }
  /** Recusa com motivo (cartão, dados): fica na tela. */
  | { tipo: "erro"; mensagem: string };

/** Texto de um cupom recusado pelo código do backend, ou null quando o código não é de cupom. */
export function textoDoCupom(codigo: string, mensagem?: string | null): string | null {
  if (codigo === "CUPOM_JA_USADO") return TEXTO_CUPOM_JA_USADO;
  if (codigo === "CUPOM_ESGOTADO") return TEXTO_CUPOM_ESGOTADO;
  if (codigo.startsWith("CUPOM_")) return mensagem || "Este cupom não vale para esta contratação.";
  return null;
}

/**
 * Lê status e corpo do POST do checkout (ou da troca). Regra do A-03: a Stripe só abre com
 * `ASAAS_FALHOU` explícito do backend, que garante que nada foi criado. Sem resposta (status 0,
 * limite de tempo), 5xx sem código ou `ASAAS_SEM_CONFIRMACAO`: o cartão pode já ter passado.
 */
export function lerRespostaDoAsaas(status: number, data: Record<string, unknown> | null | undefined): LeituraDaResposta {
  if (status === 200) return { tipo: "ok" };
  const codigo = String(data?.code || "");
  const mensagem = typeof data?.message === "string" && data.message.trim() ? data.message : null;
  if (codigo === "ASAAS_FALHOU") return { tipo: "falhou" };
  if (codigo === "ASAAS_SEM_CONFIRMACAO" || status === STATUS_SEM_RESPOSTA || status >= 500) return { tipo: "sem_confirmacao" };
  if (codigo === "CHECKOUT_EM_ANDAMENTO" || codigo === "TROCA_EM_ANDAMENTO") return { tipo: "em_andamento" };
  if (codigo === "TROCA_JA_PAGA") return { tipo: "ja_paga" };
  const doCupom = textoDoCupom(codigo, mensagem);
  if (doCupom) return { tipo: "cupom", mensagem: doCupom };
  if (codigo === "GATEWAY_ASAAS") return { tipo: "erro", mensagem: TEXTO_GATEWAY_ASAAS };
  return { tipo: "erro", mensagem: mensagem || "Confira os dados e tente de novo." };
}

/**
 * POST com limite de tempo que nunca rejeita: sem resposta (rede caída, limite vencido) devolve
 * status 0, que a tela lê como "não confirmado" e nunca como "Asaas fora do ar".
 */
export async function postarComLimite(
  url: string,
  init: RequestInit,
  limiteMs: number = LIMITE_DO_ENVIO_MS,
): Promise<{ status: number; data: Record<string, unknown> }> {
  const ctrl = new AbortController();
  const limite = setTimeout(() => ctrl.abort(), limiteMs);
  try {
    const res = await fetch(url, { ...init, method: "POST", signal: ctrl.signal });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, data: data && typeof data === "object" ? data : {} };
  } catch {
    return { status: STATUS_SEM_RESPOSTA, data: {} };
  } finally {
    clearTimeout(limite);
  }
}
