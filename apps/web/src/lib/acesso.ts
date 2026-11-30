import "server-only";
import { lerApi } from "./sessao";

/** O que as telas precisam saber da assinatura (campos de `cobranca.situacao` na API). */
export interface AcessoDaAssinatura {
  acesso: boolean;
  cobranca_ligada: boolean;
  plano?: string;
  status?: string;
}

export const lerAssinatura = () => lerApi<AcessoDaAssinatura>("/api/teo/assinatura");

/**
 * Sem pagamento, o assistente da pessoa fica parado e as rotas do app não respondem. Sem esta
 * conferência a tela dizia "recarregue em instantes" para sempre, a quem só precisava assinar.
 */
export function precisaAssinar(a: AcessoDaAssinatura | null): boolean {
  return Boolean(a && a.cobranca_ligada && !a.acesso);
}
