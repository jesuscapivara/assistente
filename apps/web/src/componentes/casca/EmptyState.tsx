import type { ElementType, ReactNode } from "react";
import { cn } from "ui";
import { LimaoTraco } from "@/componentes/marca/LimaoTraco";
import { MARCA } from "@/lib/marca";

/*
 * Copiado de ro7/vm/frontend/src/components/ui/EmptyState.tsx, só com as classes do
 * Kore: calmo, sem caixa tracejada (o vazio não é erro).
 */
export interface EmptyStateProps {
  /** Ícone num ladrilho (lucide ou `IconesKore`). Ignorado com `limao`. */
  icon?: ElementType;
  title: string;
  hint?: string;
  action?: ReactNode;
  className?: string;
  /**
   * Tela vazia de começo (nada existe ainda): a meia fatia do limão sendo desenhada no
   * lugar do ícone. Um por tela, só na vazia de página inteira.
   */
  limao?: boolean;
}

export function EmptyState({ icon: Icon, title, hint, action, className, limao = false }: EmptyStateProps) {
  return (
    <div className={cn("px-6 py-10 text-center", className)}>
      {/* O limão é a marca do KoreOS: outra marca (MARCA_KOREOS=0) fica com o ícone. */}
      {limao && MARCA.koreos ? (
        <span aria-hidden className="mx-auto mb-3 block w-fit text-[var(--marca-limao)]">
          <LimaoTraco forma="meia" tamanho={84} animacao="uma-vez" duracao={1.8} />
        </span>
      ) : Icon ? (
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-[14px] bg-[var(--surface-raised)] shadow-(--shadow-button-soft)">
          <Icon size={20} className="text-[var(--text-muted)]" aria-hidden />
        </span>
      ) : null}
      <p className="m-0 text-[15px] font-semibold text-[var(--text-strong)]">{title}</p>
      {hint ? <p className="mx-auto mt-1.5 mb-0 max-w-sm text-[13px] leading-relaxed text-[var(--text-muted)]">{hint}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
