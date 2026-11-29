/**
 * Script inline de tema, rodado no <head> antes da pintura (sem piscar o claro no
 * escuro). Reduzido de ro7/vm/frontend/src/lib/koreThemeInitScript.ts. Como no KoreOS, a
 * landing e as telas de entrada ficam sempre no claro: quem vem da landing clara não cai
 * numa tela preta (QA de 28/11/2026). O resto segue a escolha da pessoa.
 *
 * A escolha fica em `localStorage["teo-tema"]`: "light", "dark" ou "system" (ausente
 * vale "system", que segue o aparelho).
 */
export const CHAVE_TEMA = "teo-tema";

/** Rotas sempre no claro: a landing, as telas de entrada e as páginas legais. */
export const ROTAS_CLARAS = /^\/(entrar|cadastro|esqueci-senha|redefinir-senha|conectar-agente|termos|privacidade|reembolso)?\/?$/;

export const KORE_THEME_INIT_SCRIPT = `(function(){
  try{
    var t=localStorage.getItem("${CHAVE_TEMA}");
    var escuro=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
    if(${ROTAS_CLARAS}.test(location.pathname))escuro=false;
    document.documentElement.setAttribute("data-theme",escuro?"dark":"light");
  }catch(e){document.documentElement.setAttribute("data-theme","light");}
  document.documentElement.setAttribute("data-visual","kore");
})();`;
