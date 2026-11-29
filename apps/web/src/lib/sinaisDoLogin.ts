/**
 * O que acontece no formulário de entrada, para o limão da tela reagir (ML-08).
 *
 * O formulário avisa e o lado da marca escuta; um não importa o outro. Assim o
 * formulário continua o mesmo no visual clássico, onde ninguém escuta.
 */

export type SinalDoLogin =
  /** e-mail e senha na tela */
  | "formulario"
  /** senha errada, código inválido, rede */
  | "erro"
  /** código do aparelho novo */
  | "aparelho"
  /** verificação em duas etapas */
  | "duasEtapas"
  /** deu certo (ou foi para o Google/Microsoft): o sistema está abrindo */
  | "entrando";

export const EVENTO_SINAL_DO_LOGIN = "kore:sinal-do-login";

export function avisarLogin(sinal: SinalDoLogin): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<SinalDoLogin>(EVENTO_SINAL_DO_LOGIN, { detail: sinal }));
}

/** Escuta os sinais; devolve a função que para de escutar. */
export function ouvirLogin(fn: (sinal: SinalDoLogin) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const ouvir = (e: Event) => fn((e as CustomEvent<SinalDoLogin>).detail);
  window.addEventListener(EVENTO_SINAL_DO_LOGIN, ouvir);
  return () => window.removeEventListener(EVENTO_SINAL_DO_LOGIN, ouvir);
}
