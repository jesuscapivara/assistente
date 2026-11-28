"use client";

import { cn } from "ui";
import { BotaoSair } from "@/componentes/BotaoSair";
import { IconeSair } from "@/componentes/marca/IconesKore";
import { iniciais } from "./menu";

export type UsuarioDaCasca = { nome: string; email: string };

/** O círculo com as iniciais, no rodapé do menu e na barra de cima do celular. */
export function Avatar({ nome, className }: { nome: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-text)]",
        className,
      )}
    >
      {iniciais(nome)}
    </span>
  );
}

/**
 * O que abre ao tocar na conta (no KoreOS, `UserAccountMenuContent`). No Teo é só
 * quem está logado e "Sair"; o resto da conta fica em Ajustes.
 */
export function MenuDaConta({ usuario, mostrarQuem = false }: { usuario: UsuarioDaCasca; mostrarQuem?: boolean }) {
  return (
    <div role="menu" className="flex flex-col gap-1 rounded-[14px] bg-[var(--surface-raised)] p-1.5 shadow-(--shadow-dialog)">
      {mostrarQuem ? (
        <div className="px-2.5 py-2">
          <p className="m-0 truncate text-sm font-medium text-[var(--text-strong)]">{usuario.nome}</p>
          <p className="m-0 truncate text-xs text-[var(--text-muted)]">{usuario.email}</p>
        </div>
      ) : null}
      <BotaoSair className="w-full justify-start gap-2.5">
        <IconeSair size={16} />
        Sair
      </BotaoSair>
    </div>
  );
}
