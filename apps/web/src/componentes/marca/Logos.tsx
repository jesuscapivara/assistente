/**
 * Ladrilhos de logo e de ícone (Lucas, 29/11/2026: "tudo precisa ser muito visual... ícone,
 * figura, card, bonitinho, colorido"). Marca de terceiro vai na cor dela, como ícone de app: é o
 * que a pessoa reconhece no celular. O que é do Teo (avisos, e-mail, agente) usa os tokens do Kore.
 */
import type { LucideIcon } from "lucide-react";
import { cn } from "ui";
import { MARCAS, type Marca } from "./marcas";

type Tamanho = "sm" | "md" | "lg";
const LADO: Record<Tamanho, string> = { sm: "size-8 rounded-[10px]", md: "size-11 rounded-[13px]", lg: "size-14 rounded-2xl" };
const GLIFO: Record<Tamanho, number> = { sm: 16, md: 22, lg: 28 };

/** Logo da marca em ladrilho colorido. */
export function LogoMarca({ marca, tamanho = "md", className }: { marca: Marca | "microsoft" | "chatgpt"; tamanho?: Tamanho; className?: string }) {
  const lado = GLIFO[tamanho];
  if (marca === "microsoft") {
    // Os quatro quadrados da Microsoft, num ladrilho claro.
    const q = lado / 2 - 1;
    return (
      <span role="img" aria-label="Microsoft" className={cn("grid shrink-0 place-items-center border border-[var(--color-border)] bg-white", LADO[tamanho], className)}>
        <svg width={lado} height={lado} viewBox={`0 0 ${lado} ${lado}`} aria-hidden>
          <rect x="0" y="0" width={q} height={q} fill="#F25022" />
          <rect x={q + 2} y="0" width={q} height={q} fill="#7FBA00" />
          <rect x="0" y={q + 2} width={q} height={q} fill="#00A4EF" />
          <rect x={q + 2} y={q + 2} width={q} height={q} fill="#FFB900" />
        </svg>
      </span>
    );
  }
  if (marca === "chatgpt") {
    // Sem o desenho da marca à mão: ladrilho preto com o "balão" da conversa.
    return (
      <span role="img" aria-label="ChatGPT" className={cn("grid shrink-0 place-items-center bg-[#0b0b0b] text-white", LADO[tamanho], className)}>
        <svg width={lado} height={lado} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3.5c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1 0-2-.1-2.9-.4L5 19l.9-3.4C4.4 14.3 3.5 12.5 3.5 10.5c0-3.9 3.8-7 8.5-7z" />
          <path d="M8.5 10.5h7M8.5 13h4" />
        </svg>
      </span>
    );
  }
  const m = MARCAS[marca];
  // O Google tem várias cores; no ladrilho branco o "G" vai na cor principal dele.
  const claro = marca === "google" || marca === "agenda" || marca === "drive" || marca === "gmail";
  return (
    <span
      role="img"
      aria-label={m.titulo}
      className={cn("grid shrink-0 place-items-center", claro ? "border border-[var(--color-border)] bg-white" : "", LADO[tamanho], className)}
      style={claro ? undefined : { background: m.cor }}
    >
      <svg width={lado} height={lado} viewBox="0 0 24 24" aria-hidden fill={claro ? m.cor : "#fff"}>
        <path d={m.path} />
      </svg>
    </span>
  );
}

type Tom = "acento" | "ok" | "info" | "alerta" | "neutro";
const TOM: Record<Tom, string> = {
  acento: "bg-[var(--accent-soft)] text-[var(--accent-text)]",
  ok: "bg-[var(--state-ok-soft)] text-[var(--state-ok-text)]",
  info: "bg-[var(--state-info-soft)] text-[var(--state-info-text)]",
  alerta: "bg-[var(--state-warn-soft)] text-[var(--state-warn-text)]",
  neutro: "bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)]",
};

/** Ícone do Teo em ladrilho com a cor do tom (tokens do Kore). */
export function LadrilhoIcone({ icone: Icone, tom = "acento", tamanho = "md", className }: { icone: LucideIcon; tom?: Tom; tamanho?: Tamanho; className?: string }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center", TOM[tom], LADO[tamanho], className)}>
      <Icone size={GLIFO[tamanho]} strokeWidth={1.75} />
    </span>
  );
}
