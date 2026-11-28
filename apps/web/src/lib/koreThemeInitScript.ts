/**
 * Script inline de tema, rodado no <head> antes da pintura (sem piscar o claro no
 * escuro). Reduzido de ro7/vm/frontend/src/lib/koreThemeInitScript.ts: no Teo não há
 * paleta de escritório, portal nem rota forçada no claro; só o `data-theme` e o
 * `data-visual="kore"` (que o <html> já traz do servidor).
 *
 * A escolha fica em `localStorage["teo-tema"]`: "light", "dark" ou "system" (ausente
 * vale "system", que segue o aparelho).
 */
export const CHAVE_TEMA = "teo-tema";

export const KORE_THEME_INIT_SCRIPT = `(function(){
  try{
    var t=localStorage.getItem("${CHAVE_TEMA}");
    var escuro=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme",escuro?"dark":"light");
  }catch(e){document.documentElement.setAttribute("data-theme","light");}
  document.documentElement.setAttribute("data-visual","kore");
})();`;
