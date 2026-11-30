/**
 * Chave própria da API Anthropic (29/11/2026). Quem está em CHAVE_PROPRIA_PERMITIDA pode colar a
 * chave dele em Ajustes: o processo dele passa a chamar a IA com ela, e o gasto é dele.
 *
 * Por isso ele sai das duas travas que existem para proteger o caixa da plataforma:
 * - a franquia de perguntas livres pelo WhatsApp (franquia.ts), com o desvio do que é complexo
 *   para o agente dele: com a própria chave, o Teo responde tudo ali mesmo, como no Completo;
 * - o teto diário de gasto com IA (teto_ia.ts).
 *
 * A chave fica cifrada no cofre (cofre.ts) na tabela `chaves_ia` (migrations-produto/040) e só sai
 * decifrada para o ambiente do processo da pessoa. Nunca vai para log nem para a tela: a tela
 * mostra os 4 últimos caracteres.
 */
import { cadastroPermitido } from "./auth.js";
import { limitesDo, type Limites, type PlanoDoUso } from "./franquia.js";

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
 * O limite de uso das perguntas do processo (franquia.ts). Fora do produto (assistente de um dono
 * só), nenhum. Com a chave própria, o gasto é da pessoa, e com o uso livre (instância sem cobrança,
 * TEO_USO_LIVRE, como o Fólio) a IA é da própria instância: nos dois, responde como no Completo (o
 * Teo responde tudo, "pensa com calma" no forte), sem limite que corte nem aviso de 80%.
 */
export function franquiaDoProcesso(o: {
  produto: boolean;
  plano: PlanoDoUso;
  chavePropria: boolean;
  usoLivre?: boolean;
  multiplicador?: number;
  pacote?: boolean;
}): { limites: Limites; desviar: boolean; pacote: boolean } | null {
  if (!o.produto) return null;
  if (o.chavePropria || o.usoLivre) return { limites: SEM_LIMITE, desviar: false, pacote: false };
  const pacote = o.plano !== "completo" && Boolean(o.pacote);
  return {
    limites: limitesDo(o.plano, o.multiplicador ?? 1, pacote),
    // Solo e Duo sem o pacote: tudo vai ao agente da pessoa. Com o pacote, o Teo responde até o limite.
    desviar: o.plano !== "completo" && !pacote,
    pacote,
  };
}

/** Uso sem teto: a porcentagem fica sempre em 0 (gasto / Infinity). */
export const SEM_LIMITE: Limites = { diaUsd: Number.POSITIVE_INFINITY, semanaUsd: Number.POSITIVE_INFINITY };

/**
 * Planos Solo e Duo sem chave própria: o cérebro é o agente da pessoa, e a IA nossa só faz o
 * fundo, no modelo leve e com a leitura em lote. Completo, assistente de um dono só e quem paga a
 * própria IA ficam no modelo de sempre.
 */
export function planoEnxutoDoProcesso(o: { produto: boolean; plano: PlanoDoUso; chavePropria: boolean }): boolean {
  return o.produto && o.plano !== "completo" && !o.chavePropria;
}

/** O teto diário de IA do processo (0 = sem teto). Com a chave própria, o gasto não é da plataforma. */
export function tetoDoProcesso(tetoUsd: number, chavePropria: boolean): number {
  return chavePropria ? 0 : tetoUsd;
}
