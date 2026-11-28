"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Menu lateral recolhido (trilho de ícones que abre no hover) ou fixo aberto.
 * Copiado de ro7/vm/frontend/src/design/useMenuKore.ts; lá a escolha vai também para
 * a API (`UserSettings.menuFixo`), aqui fica só no localStorage do aparelho.
 */
const CHAVE = "teo-menu-fixo";

function lerLocal(): boolean {
  try {
    return window.localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

function gravarLocal(fixo: boolean) {
  try {
    window.localStorage.setItem(CHAVE, fixo ? "1" : "0");
  } catch {
    /* modo privado: vale só até recarregar */
  }
}

export function useMenuKore() {
  const [fixo, setFixo] = useState(false);

  useEffect(() => {
    setFixo(lerLocal());
  }, []);

  const alternar = useCallback(() => {
    setFixo((atual) => {
      const proximo = !atual;
      gravarLocal(proximo);
      return proximo;
    });
  }, []);

  return { fixo, alternar };
}
