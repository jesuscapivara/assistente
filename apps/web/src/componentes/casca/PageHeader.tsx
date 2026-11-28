"use client";

import type { ReactNode } from "react";
import { cn } from "ui";
import { useRegistrarCabecalho } from "./CascaContext";

/*
 * Copiado de ro7/vm/frontend/src/components/ui/PageHeader.tsx, só com as classes do
 * Kore. Enquanto ele está na tela, a barra de cima mostra só a migalha.
 */
type PageHeaderProps = {
  /** Título da página (vira o `h1`). */
  titulo: ReactNode;
  /** Linha em mono acima do título (contexto curto). */
  sobretitulo?: ReactNode;
  /** Uma frase sob o título, quando a página precisa se explicar. */
  descricao?: ReactNode;
  /** Ações da página, à direita: no máximo uma `primary`. */
  acoes?: ReactNode;
  /** Abas logo abaixo. */
  abas?: ReactNode;
  className?: string;
};

export function PageHeader({ titulo, sobretitulo, descricao, acoes, abas, className }: PageHeaderProps) {
  useRegistrarCabecalho();
  return (
    <header className={cn("mb-5 space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-1">
          {sobretitulo ? (
            <p className="m-0 truncate text-[11.5px] text-[var(--text-muted)] [font-family:var(--font-data)]">{sobretitulo}</p>
          ) : null}
          <h1 className="m-0 text-[32px] font-light leading-[1.1] tracking-[-0.02em] text-[var(--text-strong)] [font-family:var(--font-display)] [text-wrap:balance]">
            {titulo}
          </h1>
          {descricao ? <p className="m-0 max-w-[65ch] pt-1 text-[13.5px] text-[var(--text-muted)]">{descricao}</p> : null}
        </div>
        {/* Sem `max-w-full`, no celular as ações passavam da tela */}
        {acoes ? <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{acoes}</div> : null}
      </div>
      {abas ? <div className="min-w-0">{abas}</div> : null}
    </header>
  );
}

export default PageHeader;
