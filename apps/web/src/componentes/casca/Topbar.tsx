"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCabecalhoNaPagina } from "./CascaContext";
import { Avatar, MenuDaConta, type UsuarioDaCasca } from "./MenuDaConta";
import { tituloDaPagina } from "./menu";
import { ThemeToggle } from "./ThemeToggle";
import { SeletorDePerfil } from "@/componentes/perfis/SeletorDePerfil";

/**
 * Barra de cima. Reduzida de ro7/vm/frontend/src/components/Topbar.tsx: o título da
 * página (vira migalha quando a página tem o próprio `PageHeader`), o alternador de
 * tema e, no celular, o menu da conta. No celular ela é fixa no topo; no computador
 * fica no fluxo, ao lado do menu. Saíram busca, notas, horas, caixa de entrada,
 * notificações e o mascote.
 */
export function Topbar({ usuario, titulo }: { usuario: UsuarioDaCasca; titulo?: string }) {
  const pathname = usePathname() ?? "";
  const pageTitle = titulo ?? tituloDaPagina(pathname);
  const migalha = useCabecalhoNaPagina();
  const [contaAberta, setContaAberta] = useState(false);
  const contaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contaAberta) return undefined;
    const fechar = (e: MouseEvent) => {
      if (contaRef.current && !contaRef.current.contains(e.target as Node)) setContaAberta(false);
    };
    document.addEventListener("mousedown", fechar);
    return () => document.removeEventListener("mousedown", fechar);
  }, [contaAberta]);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 bg-[var(--surface-canvas)] px-4 max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-[100] md:relative md:gap-3 md:px-5">
      {migalha ? (
        <nav aria-label="Você está em" className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
          <span className="truncate">{pageTitle}</span>
        </nav>
      ) : (
        <h1 className="m-0 min-w-0 flex-1 truncate text-left text-[20px] font-normal leading-tight tracking-[-0.01em] text-[var(--text-strong)] [font-family:var(--font-display)]">
          {pageTitle}
        </h1>
      )}

      <div className="flex shrink-0 items-center gap-1">
        {/* Multi WhatsApp: de qual número é a tela (só com dois ou mais ligados). */}
        <SeletorDePerfil />
        <ThemeToggle />
        <div className="relative md:hidden" ref={contaRef}>
          <button
            type="button"
            onClick={() => setContaAberta((a) => !a)}
            aria-expanded={contaAberta}
            aria-haspopup="menu"
            aria-label="Menu da conta"
            className="grid h-11 w-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <Avatar nome={usuario.nome} className="h-9 w-9" />
          </button>
          {contaAberta ? (
            <div className="absolute right-0 top-full z-[200] mt-2 w-[min(calc(100vw-2rem),16rem)]">
              <MenuDaConta usuario={usuario} mostrarQuem />
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
