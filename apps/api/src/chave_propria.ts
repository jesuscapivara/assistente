/**
 * Chave própria da API Anthropic (29/11/2026). Quem está em CHAVE_PROPRIA_PERMITIDA pode colar a
 * chave dele em Ajustes: o processo dele passa a chamar a IA com ela, e o gasto é dele.
 *
 * Por isso ele sai das duas travas que existem para proteger o caixa da plataforma:
 * - a franquia de perguntas livres pelo WhatsApp (franquia.ts), com o desvio do que é complexo
 *   para o agente dele: com a própria chave, o Teo responde tudo ali mesmo, como no Completo;
 * - o teto diário de gasto com IA (teto_ia.ts).
 *
 * A chave fica cifrada no cofre (cofre.ts) na tabela `chaves_ia` (migrations-produto/030) e só sai
 * decifrada para o ambiente do processo da pessoa. Nunca vai para log nem para a tela: a tela
 * mostra os 4 últimos caracteres.
 */
import { cadastroPermitido } from "./auth.js";

/** CHAVE_PROPRIA_PERMITIDA: e-mails ou @dominio separados por vírgula (como CADASTRO_PERMITIDO); `*` = todos. */
export function listaDePermitidos(texto: string | undefined): string[] {
  return String(texto ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function chavePropriaPermitida(email: unknown, lista: string[]): boolean {
  if (!String(email ?? "").includes("@")) return false;
  return lista.includes("*") || cadastroPermitido(email, lista);
}

/** Formato das chaves da API Anthropic (sk-ant-…). Não prova que vale: isso é `validarChaveAnthropic`. */
export function formatoDeChave(chave: string): boolean {
  return /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(chave);
}

/** Os 4 últimos caracteres, que a tela mostra. */
export function finalDaChave(chave: string): string {
  return chave.slice(-4);
}

/**
 * Confere a chave com a chamada mais barata da API: listar um modelo (não gera tokens, não custa).
 * A chave vai só no cabeçalho, para a Anthropic; a mensagem de erro nunca a repete.
 */
export async function validarChaveAnthropic(
  chave: string,
  fetchImpl: typeof fetch = fetch,
  base = "https://api.anthropic.com",
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  if (!formatoDeChave(chave)) return { ok: false, motivo: "Essa não parece uma chave da API Anthropic (começa com sk-ant-)." };
  const r = await fetchImpl(`${base}/v1/models?limit=1`, {
    headers: { "x-api-key": chave, "anthropic-version": "2023-06-01" },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!r) return { ok: false, motivo: "Não consegui falar com a Anthropic agora. Tente de novo em instantes." };
  if (r.ok) return { ok: true };
  if (r.status === 401 || r.status === 403) return { ok: false, motivo: "A Anthropic recusou essa chave. Confira se ela está ativa e foi copiada inteira." };
  return { ok: false, motivo: `A Anthropic respondeu ${r.status}. Tente de novo em instantes.` };
}

/**
 * A franquia de perguntas do processo: Solo e Duo no produto têm; plano Completo, assistente de
 * um dono só e quem paga a própria IA não.
 */
export function franquiaDoProcesso(o: { produto: boolean; plano: string; chavePropria: boolean; porDia: number }): { porDia: number } | null {
  if (!o.produto || o.plano === "completo" || o.chavePropria) return null;
  return { porDia: o.porDia };
}

/** O teto diário de IA do processo (0 = sem teto). Com a chave própria, o gasto não é da plataforma. */
export function tetoDoProcesso(tetoUsd: number, chavePropria: boolean): number {
  return chavePropria ? 0 : tetoUsd;
}
