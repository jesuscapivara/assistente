/**
 * Identidade do perfil dentro do processo (Multi WhatsApp F3, 09/12/2026). Cada número da conta é
 * um processo; com dois ou mais, os ids que o dono vê (rascunho, compromisso, regra) ganham a letra
 * do perfil ("ok E12"), porque o grupo 🤖 Teo e o Telegram são da conta e um "ok 12" sozinho
 * poderia sair pelo número errado. Com um perfil só, nada muda: os ids continuam sem letra.
 *
 * A letra é colocada na saída (`avisar`) e tirada na entrada (`comando`, reação), num ponto só de
 * cada lado: o resto do código segue com números. Id com a letra de outro perfil nunca é executado
 * aqui; o produto (F4) roteia ao processo certo antes de chegar.
 */

export interface Perfil {
  letra: string;
  nome: string;
  /** A conta tem mais de um número ligado: os ids levam letra. */
  multi: boolean;
}

export function perfilDoAmbiente(env: { TEO_PERFIL_LETRA?: string; TEO_PERFIL_NOME?: string; TEO_PERFIS?: number }): Perfil {
  const letra = /^[A-Z]$/.test(env.TEO_PERFIL_LETRA ?? "") ? env.TEO_PERFIL_LETRA! : "P";
  return { letra, nome: env.TEO_PERFIL_NOME || "Pessoal", multi: (env.TEO_PERFIS ?? 1) >= 2 };
}

/** Palavras de comando que levam id logo depois (controle.ts, `lerComando`). */
// spam e não era: as avaliações do moderador (moderacao.ts), que também levam a letra do número.
const VERBOS = "ok|envia|enviar|manda|descarta|descartar|cancela|veta|ajusta|ajustar|desagenda|desagendar|confirma|feito|ignora|esquece|errado|spam|n[aã]o era(?: spam)?";
// Borda por letra, não \b: no itálico "_veta 7 · …_" o "_" conta como letra para o \b.
const NO_TEXTO = new RegExp(`(#|(?<![\\p{L}\\d])(?:${VERBOS})\\s+#?)(\\d+)\\b`, "giu");

/**
 * Põe a letra do perfil nos ids do aviso ao dono ("#12" → "#E12", "`ok 12`" → "`ok E12`"). O verbo
 * só ganha letra dentro das dicas que o Teo escreve (entre crases ou em itálico): no meio de uma
 * mensagem citada, "manda 3 orçamentos" é fala de terceiro e fica como está.
 */
export function comLetra(texto: string, p: Perfil): string {
  if (!p.multi) return texto;
  const letra = (trecho: string) => trecho.replace(NO_TEXTO, (_, antes: string, n: string) => `${antes}${p.letra}${n}`);
  return texto
    .replace(/(`[^`\n]+`|(?<![\p{L}\d])_[^_\n]+_(?![\p{L}\d]))/gu, letra)
    .replace(/#(\d+)\b/g, `#${p.letra}$1`);
}

const COM_LETRA = new RegExp(`(#|(?<![\\p{L}\\d])(?:${VERBOS})\\s+#?)([A-Za-z])(\\d+)\\b`, "giu");

/**
 * Tira a letra dos ids que o dono escreveu (ou do aviso em que reagiu). Se algum id é de outro
 * perfil, devolve `outra` com a letra: quem chamou não executa nada.
 */
export function semLetra(texto: string, p: Perfil): { texto: string } | { outra: string } {
  let outra: string | null = null;
  const limpo = texto.replace(COM_LETRA, (todo: string, antes: string, letra: string, n: string) => {
    if (letra.toUpperCase() !== p.letra) {
      outra ??= letra.toUpperCase();
      return todo;
    }
    return `${antes}${n}`;
  });
  return outra ? { outra } : { texto: limpo };
}

/**
 * Com dois ou mais perfis, um id sem letra é ambíguo: "ok 12" pode ser de qualquer número. Devolve
 * o id sem letra que o dono escreveu num comando, para quem chamou perguntar em vez de executar.
 */
export function idSemLetra(texto: string, p: Perfil): string | null {
  if (!p.multi) return null;
  const m = new RegExp(`^(?:${VERBOS})\\s+#?(\\d+)\\b`, "iu").exec(texto.trim());
  return m ? m[1] : null;
}
