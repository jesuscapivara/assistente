"use client";

import { useEffect } from "react";

/**
 * Força o tema claro enquanto a tela de entrada está aberta, também quando se chega a ela
 * por navegação do próprio app (o script do <head> só roda no carregamento). Ao sair,
 * devolve o tema que estava.
 */
export function SempreClaro() {
  useEffect(() => {
    const html = document.documentElement;
    const antes = html.getAttribute("data-theme");
    html.setAttribute("data-theme", "light");
    return () => {
      if (antes) html.setAttribute("data-theme", antes);
    };
  }, []);
  return null;
}
