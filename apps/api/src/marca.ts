/**
 * Marca da instância (white-label por configuração, 29/11/2026). A mesma base de código serve o
 * KoreOS Teo e instâncias de outra marca (o Fólio, de um escritório de advocacia), cada uma na
 * sua VM: o que muda é o `.env`. Sem nenhuma variável, tudo fica como o Teo de sempre.
 *
 * O produto (`produto.ts`) e cada processo de assistente (`index.ts`) leem daqui: as variáveis
 * MARCA_* passam aos processos pela lista de herdadas em `assistentes.ts`.
 *
 * Nomes internos (rotas /api/teo, cabeçalhos X-Teo-*, cookie `teo.`) não mudam: são contrato
 * com o web, com webhooks já ligados e com sessões abertas.
 */

export interface Marca {
  /** Como o assistente é chamado no dia a dia ("o Teo"). Masculino: os textos dizem "o"/"do". */
  nome: string;
  /** Nome por extenso ("KoreOS Teo"): título, e-mail, OAuth, cobrança. */
  nomeCompleto: string;
  /** Começo do nome do grupo no WhatsApp ("✨ Teo KoreOS"), seguido de " · Nome". */
  grupo: string;
  /** Nome no perfil do número da frota ("Teo · KoreOS"). */
  /** Nome do perfil dos números da frota; null = não mexer (chip dividido com outra instância). */
  perfilFrota: string | null;
  /** Cor principal (e-mail e o que mais desenhar fora do web). */
  cor: string;
  /** Mostra integrações, links e menções ao KoreOS. */
  koreos: boolean;
  /** Tem site público (landing, termos, privacidade, reembolso, FAQ). */
  site: boolean;
  /** Identificador técnico em ASCII ("koreos-teo"): nome do servidor MCP. */
  slug: string;
  /** Para o User-Agent das chamadas de saída ("KoreOS-Teo"). */
  agente: string;
}

const ascii = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

function ligado(v: string | undefined, padrao: boolean): boolean {
  const t = String(v ?? "").trim();
  if (!t) return padrao;
  return !/^(0|nao|não|false|off)$/i.test(t);
}

export function lerMarca(env: Record<string, string | undefined> = process.env): Marca {
  const v = (k: string, padrao: string) => (env[k]?.trim() ? env[k]!.trim() : padrao);
  const nome = v("MARCA_NOME", "Teo");
  const nomeCompleto = v("MARCA_NOME_COMPLETO", "KoreOS Teo");
  const base = ascii(nomeCompleto).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "assistente";
  return {
    nome,
    nomeCompleto,
    grupo: v("MARCA_GRUPO", "✨ Teo KoreOS"),
    // "-" = não mexe no nome do perfil (chip dividido com outra instância, como o Fólio com o Teo).
    perfilFrota: v("MARCA_PERFIL_FROTA", "Teo · KoreOS") === "-" ? null : v("MARCA_PERFIL_FROTA", "Teo · KoreOS"),
    cor: v("MARCA_COR", "#5e7a18"),
    koreos: ligado(env.MARCA_KOREOS, true),
    site: ligado(env.MARCA_SITE, true),
    slug: base.toLowerCase(),
    agente: base,
  };
}

export const MARCA: Marca = lerMarca();

/** O nome do grupo sem o emoji do começo ("✨ Teo KoreOS" → "Teo KoreOS"): nome do contato. */
export function grupoSemEmoji(m: Pick<Marca, "grupo"> = MARCA): string {
  return m.grupo.replace(/^[^\p{L}\p{N}]+/u, "").trim() || m.grupo;
}
