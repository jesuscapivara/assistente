"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "ui";
import { KORE_SIMBOLO } from "@/componentes/marca/KoreBrandLogo";
import { IconeFixar, IconeSoltar } from "@/componentes/marca/IconesKore";
import { Avatar, MenuDaConta, type UsuarioDaCasca } from "./MenuDaConta";
import { MENU } from "./menu";
import { SidebarNavItem } from "./SidebarNavItem";
import { useMenuKore } from "./useMenuKore";

/**
 * Menu lateral do computador (a partir de `md`). Reduzido de
 * ro7/vm/frontend/src/components/Sidebar.tsx: trilho de 64px que abre por cima no
 * hover ou no foco do teclado, ou fixo aberto (248px) pela escolha da pessoa. A
 * largura e a abertura são do CSS `[data-kore-menu]` em kore.css. Saíram organização,
 * RBAC, grupos, Academy, trial, versão e cookies.
 */
export function Sidebar({ usuario }: { usuario: UsuarioDaCasca }) {
  const { fixo, alternar } = useMenuKore();
  const [contaAberta, setContaAberta] = useState(false);
  const contaRef = useRef<HTMLDivElement>(null);
  const ROTULO = "kore-menu-rotulo";

  useEffect(() => {
    if (!contaAberta) return undefined;
    const fechar = (e: MouseEvent) => {
      if (contaRef.current && !contaRef.current.contains(e.target as Node)) setContaAberta(false);
    };
    document.addEventListener("click", fechar);
    return () => document.removeEventListener("click", fechar);
  }, [contaAberta]);

  return (
    <aside
      data-kore-menu={fixo ? "aberto" : "recolhido"}
      // Fora do trilho (mouse saiu), o menu da conta fecha junto com o menu.
      onMouseLeave={() => setContaAberta(false)}
      className={cn(
        "relative z-50 hidden h-full shrink-0 md:flex md:flex-col",
        "transition-[width] duration-[var(--dur-base)] ease-[var(--ease-out)]",
        fixo ? "w-[248px]" : "w-16",
      )}
    >
      <div className="kore-menu">
        {/* Cabeçalho: o selo do Teo e o alfinete de fixar */}
        <div className="flex items-center gap-1 px-3 pb-1 pt-3">
          <Link
            href="/inicio"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-[4px] py-1.5 transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-white shadow-(--shadow-button-soft)">
              <Image src={KORE_SIMBOLO} alt="KoreOS Teo" width={72} height={72} className="h-full w-full object-contain" />
            </span>
            <span className={cn("min-w-0 flex-1 truncate text-sm font-semibold leading-tight text-[var(--text-strong)]", ROTULO)}>
              KoreOS Teo
            </span>
          </Link>
          <button
            type="button"
            onClick={alternar}
            aria-pressed={fixo}
            aria-label={fixo ? "Recolher o menu" : "Fixar o menu aberto"}
            title={fixo ? "Recolher o menu" : "Fixar o menu aberto"}
            className={cn(
              "grid h-7 w-7 shrink-0 place-items-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
              fixo && "text-[var(--accent-text)]",
              ROTULO,
            )}
          >
            {fixo ? <IconeSoltar size={15} /> : <IconeFixar size={15} />}
          </button>
        </div>

        <nav aria-label="Navegação principal" className="flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-3 py-3">
          {MENU.map((item) => (
            <SidebarNavItem key={item.href} item={item} />
          ))}
        </nav>

        {/* Rodapé: quem está logado, e o "Sair" ao tocar */}
        <div ref={contaRef} className="border-t border-[var(--line-subtle)] px-3 py-3">
          {contaAberta ? (
            <div className={cn("mb-2", ROTULO)}>
              <MenuDaConta usuario={usuario} />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setContaAberta((a) => !a)}
            aria-expanded={contaAberta}
            aria-haspopup="menu"
            className="flex w-full items-center gap-3 rounded-[12px] px-[7px] py-2 text-left transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <Avatar nome={usuario.nome} />
            <span className={cn("min-w-0 flex-1", ROTULO)}>
              <span className="block truncate text-sm font-medium text-[var(--text-strong)]">{usuario.nome}</span>
              <span className="block truncate text-xs text-[var(--text-muted)]">{usuario.email}</span>
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
