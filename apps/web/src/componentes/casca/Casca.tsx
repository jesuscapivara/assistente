"use client";

import { RegistrarIndicacao } from "@/componentes/indicacao/Registro";
import { AppMobileBottomNav } from "./AppMobileBottomNav";
import { CascaProvider } from "./CascaContext";
import type { UsuarioDaCasca } from "./MenuDaConta";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

/**
 * A casca do app logado: menu lateral (computador), barra de cima e barra inferior
 * (celular). Reduzida de ro7/vm/frontend/src/components/SidebarLayout.tsx: só a área
 * central rola; a barra de cima é fixa no celular e a de baixo fica fora da rolagem.
 * Saíram busca, notas, tour, banners de plano, SSE, impersonação e o mascote.
 *
 * Uso numa página de servidor, depois de `lerSessao()`:
 *   <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>…</Casca>
 */
export function Casca({
  usuario,
  titulo,
  children,
}: {
  usuario: UsuarioDaCasca;
  /** Título da barra de cima; sem ele, sai do caminho (`menu.ts`). */
  titulo?: string;
  children: React.ReactNode;
}) {
  return (
    <CascaProvider>
      {/* Indique e ganhe: o código do link do site vai para a conta nova (uma vez). */}
      <RegistrarIndicacao />
      <div className="flex h-dvh min-h-0 overflow-hidden bg-[var(--surface-canvas)] font-sans">
        {/* O atalho pula o menu, então vem antes dele (primeira parada do Tab) */}
        <a
          href="#conteudo-principal"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-[var(--surface-raised)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--text-strong)] focus:shadow-md focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        >
          Ir para o conteúdo
        </a>

        <Sidebar usuario={usuario} />

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Topbar usuario={usuario} titulo={titulo} />
          <main
            id="conteudo-principal"
            tabIndex={-1}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[var(--surface-canvas)] focus:outline-none max-md:pt-14"
          >
            <div className="min-w-0 p-3 max-md:overflow-x-hidden sm:p-5 md:px-5 md:pb-6 md:pt-1">{children}</div>
          </main>
          <AppMobileBottomNav />
        </div>
      </div>
    </CascaProvider>
  );
}
