"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "ui";
import { itemAtivo, MENU } from "./menu";

/**
 * Barra inferior do celular (abaixo de `md`). Reduzida de
 * ro7/vm/frontend/src/components/AppMobileBottomNav.tsx: os quatro itens do menu, sem
 * a folha "Mais" (a conta fica no avatar da barra de cima). A aparência flutuante é a
 * do `.app-bottom-nav` do Kore (kore.css); a grade, daqui.
 */
export function AppMobileBottomNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Navegação principal" className="app-bottom-nav grid shrink-0 grid-cols-5 md:hidden">
      {MENU.map((item) => {
        const ativo = itemAtivo(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={ativo ? "page" : undefined}
            className={cn(
              "app-bottom-nav-item inline-flex min-h-[44px] touch-manipulation flex-col items-center justify-center gap-1 px-1.5 py-2 no-underline active:opacity-90",
              ativo && "is-active",
            )}
          >
            <Icon size={18} />
            <span className="leading-tight">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
