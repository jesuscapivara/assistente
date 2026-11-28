"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "ui";
import { CHAVE_TEMA } from "@/lib/koreThemeInitScript";
import { IconeLua, IconeSistema, IconeSol } from "@/componentes/marca/IconesKore";

/*
 * Copiado de ro7/vm/frontend/src/components/ui/ThemeToggle.tsx. Lá o estado vem do
 * DarkModeContext; aqui é o `useTema` abaixo, que grava em localStorage e põe o
 * `data-theme` no <html> (o mesmo atributo que o script de antes da pintura põe).
 */
export type Tema = "light" | "system" | "dark";

function aplicar(tema: Tema) {
  const escuro = tema === "dark" || (tema === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", escuro ? "dark" : "light");
}

function lerTema(): Tema {
  try {
    const t = window.localStorage.getItem(CHAVE_TEMA);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

export function useTema() {
  // "system" no servidor e no primeiro quadro; a escolha real entra depois de montar
  // (o <html> já está certo desde o script, isto é só o estado do botão).
  const [tema, setTemaEstado] = useState<Tema>("system");
  useEffect(() => setTemaEstado(lerTema()), []);

  // No "sistema", acompanha a troca do aparelho com a página aberta.
  useEffect(() => {
    if (tema !== "system") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const ouvir = () => aplicar("system");
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, [tema]);

  const setTema = useCallback((t: Tema) => {
    setTemaEstado(t);
    try {
      if (t === "system") window.localStorage.removeItem(CHAVE_TEMA);
      else window.localStorage.setItem(CHAVE_TEMA, t);
    } catch {
      /* modo privado: vale só nesta aba */
    }
    aplicar(t);
  }, []);

  return { tema, setTema };
}

const ICON_SIZE = 16;

const OPTIONS = [
  { value: "light" as const, icon: IconeSol, label: "Claro" },
  { value: "system" as const, icon: IconeSistema, label: "Sistema" },
  { value: "dark" as const, icon: IconeLua, label: "Escuro" },
];

const THEME_CYCLE = ["light", "system", "dark"] as const;

export function ThemeToggle() {
  const { tema, setTema } = useTema();
  const activeOption = OPTIONS.find((o) => o.value === tema) ?? OPTIONS[1];
  const ActiveIcon = activeOption.icon;

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(tema);
    setTema(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  return (
    <>
      {/* Celular: um botão só, que alterna */}
      <button
        type="button"
        onClick={cycleTheme}
        title={activeOption.label}
        aria-label={`Tema: ${activeOption.label}. Toque para alternar.`}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--surface-raised)] text-[var(--text-strong)] shadow-(--shadow-button-soft) transition-colors md:hidden"
      >
        <ActiveIcon size={ICON_SIZE} />
      </button>

      <div
        className="hidden shrink-0 rounded-[var(--radius-control)] border border-[var(--line-subtle)] bg-[var(--surface-sunken)] p-[3px] shadow-(--shadow-track) md:inline-flex"
        role="radiogroup"
        aria-label="Selecionar tema"
      >
        {OPTIONS.map(({ value, icon: Icon, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setTema(value)}
            title={label}
            aria-label={label}
            aria-checked={tema === value}
            role="radio"
            className={cn(
              "inline-flex items-center justify-center rounded-[var(--radius-control)] px-2 py-1 transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
              tema === value
                ? "bg-[var(--surface-raised)] text-[var(--text-strong)] shadow-(--shadow-chip)"
                : "text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]",
            )}
          >
            <Icon size={ICON_SIZE} />
          </button>
        ))}
      </div>
    </>
  );
}
