"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "ui";
import { itemAtivo, type ItemDoMenu } from "./menu";

/**
 * Item do menu lateral. Copiado de ro7/vm/frontend/src/components/SidebarNavItem.tsx,
 * só com as classes do Kore (o Teo não tem o visual clássico) e sem badge nem tour.
 * O ícone fica no mesmo lugar no trilho e aberto; o rótulo some no trilho pelo CSS
 * `.kore-menu-rotulo` (kore.css).
 */
export function SidebarNavItem({ item, onClick }: { item: ItemDoMenu; onClick?: () => void }) {
  const pathname = usePathname() ?? "";
  const ativo = itemAtivo(pathname, item);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={ativo ? "page" : undefined}
      className={cn(
        "flex h-[38px] min-h-[38px] items-center gap-3 whitespace-nowrap rounded-[11px] px-[11px] text-[14px] transition-colors duration-[150ms]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
        ativo
          ? "bg-[var(--surface-raised)] font-medium text-[var(--text-strong)] shadow-(--shadow-chip) [&>svg]:text-[var(--text-strong)]"
          : "text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]",
      )}
    >
      <Icon size={18} className="shrink-0" />
      <span className="kore-menu-rotulo flex-1">{item.label}</span>
    </Link>
  );
}
