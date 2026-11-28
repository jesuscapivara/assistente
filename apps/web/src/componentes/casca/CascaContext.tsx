"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Copiado de ro7/vm/frontend/src/components/casca/CascaContext.tsx, sem mudança.

/**
 * O que a casca precisa saber da página (S3-02, S3-03).
 *
 * No Kore, o título vive no cabeçalho da página (`PageHeader`), e a barra de
 * cima mostra só a migalha. Mas as telas ganham o `PageHeader` uma a uma, na
 * fase de cada módulo: até lá, a barra continua mostrando o título, senão a
 * tela ficaria sem nenhum. O `PageHeader` avisa que existe; a barra decide.
 */
type Casca = {
  cabecalhoNaPagina: boolean;
  setCabecalhoNaPagina: (v: boolean) => void;
};

const CascaContext = createContext<Casca | null>(null);

export function CascaProvider({ children }: { children: ReactNode }) {
  const [cabecalhoNaPagina, setCabecalhoNaPagina] = useState(false);
  return (
    <CascaContext.Provider value={{ cabecalhoNaPagina, setCabecalhoNaPagina }}>{children}</CascaContext.Provider>
  );
}

/** A barra de cima pergunta: a página tem o próprio cabeçalho? */
export function useCabecalhoNaPagina(): boolean {
  return useContext(CascaContext)?.cabecalhoNaPagina ?? false;
}

/** O `PageHeader` chama isto: enquanto montado, a página tem cabeçalho. */
export function useRegistrarCabecalho() {
  const ctx = useContext(CascaContext);
  const set = ctx?.setCabecalhoNaPagina;
  useEffect(() => {
    if (!set) return undefined;
    set(true);
    return () => set(false);
  }, [set]);
}
