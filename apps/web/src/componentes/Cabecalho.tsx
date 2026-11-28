import Link from "next/link";
import { BotaoSair } from "./BotaoSair";

/** Navegação das telas logadas. `atual` marca a página aberta. */
export function Cabecalho({ atual, painel }: { atual: "inicio" | "conexoes" | "ajustes"; painel?: string | null }) {
  const item = (ativo: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${ativo ? "bg-[var(--color-surface-hover)] font-medium text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`;
  return (
    <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-4">
        <span className="text-caption uppercase tracking-[.08em] text-[var(--color-text-secondary)]">KoreOS Teo</span>
        <nav className="flex gap-1">
          <Link href="/inicio" className={item(atual === "inicio")}>
            Início
          </Link>
          <Link href="/conexoes" className={item(atual === "conexoes")}>
            Conexões
          </Link>
          <Link href="/ajustes" className={item(atual === "ajustes")}>
            Ajustes
          </Link>
          {painel ? (
            // O painel é uma página da API, fora do app: link comum.
            <a href={painel} className={item(false)}>
              Painel
            </a>
          ) : null}
        </nav>
      </div>
      <BotaoSair />
    </header>
  );
}
