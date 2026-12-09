"use client";

/**
 * Os três planos em cards, com a chave mensal/anual (2 meses grátis no anual). Clicar escolhe;
 * plano indisponível na API fica "em breve" e não pode ser escolhido. Usado na tela de assinar e na troca de plano.
 */
import { Check, Sparkles, User, Users, type LucideIcon } from "lucide-react";
import { precoNoCard, TEXTO_DO_PLANO, type Ciclo, type IdPlano, type PlanoDoCatalogo } from "@/lib/planosTeo";

const VISUAL: Record<IdPlano, { Icone: LucideIcon; fundo: string; tinta: string }> = {
  solo: { Icone: User, fundo: "var(--state-info-soft)", tinta: "var(--state-info-text)" },
  duo: { Icone: Users, fundo: "var(--state-warn-soft)", tinta: "var(--state-warn-text)" },
  completo: { Icone: Sparkles, fundo: "var(--accent-soft)", tinta: "var(--accent-text)" },
};

export interface Escolha {
  plano: IdPlano;
  ciclo: Ciclo;
}

export function EscolherPlano({
  planos,
  escolha,
  onEscolher,
  atual,
}: {
  planos: PlanoDoCatalogo[];
  escolha: Escolha;
  onEscolher: (e: Escolha) => void;
  /** O plano que a pessoa já tem (ganha o selo "Seu plano"). */
  atual?: Escolha | null;
}) {
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Forma de pagar" className="inline-flex gap-1 rounded-full border border-[var(--color-border)] p-1">
        {(["mensal", "anual"] as const).map((c) => {
          const ativo = escolha.ciclo === c;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => onEscolher({ ...escolha, ciclo: c })}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                ativo ? "bg-[var(--color-text-primary)] text-[var(--color-surface)]" : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
              }`}
            >
              {c === "mensal" ? "Mensal" : "Anual"}
              {c === "anual" ? (
                <span className="rounded-full bg-[var(--state-ok-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--state-ok-text)]">2 meses grátis</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div role="radiogroup" aria-label="Plano" className="grid gap-3 md:grid-cols-3">
        {planos.map((p) => {
          const v = VISUAL[p.id];
          const t = TEXTO_DO_PLANO[p.id];
          const preco = precoNoCard(p, escolha.ciclo);
          const marcado = escolha.plano === p.id;
          const eAtual = atual?.plano === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={marcado}
              disabled={!p.disponivel}
              onClick={() => onEscolher({ ...escolha, plano: p.id })}
              className={`relative flex flex-col gap-3 rounded-[var(--radius-lg)] border-2 p-4 text-left transition-all ${
                marcado ? "border-[var(--color-primary)] shadow-sm" : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]"
              } ${p.disponivel ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: v.fundo, color: v.tinta }}>
                  <v.Icone size={20} aria-hidden />
                </span>
                {!p.disponivel ? (
                  <span className="rounded-full bg-[var(--state-warn-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--state-warn-text)]">Em breve</span>
                ) : eAtual ? (
                  <span className="rounded-full bg-[var(--state-ok-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--state-ok-text)]">Seu plano</span>
                ) : marcado ? (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--color-primary)] text-white">
                    <Check size={14} aria-hidden />
                  </span>
                ) : null}
              </div>
              <div>
                <p className="m-0 text-xs text-[var(--color-text-tertiary)]">{t.paraQuem}</p>
                <p className="m-0 text-lg font-semibold text-[var(--color-text-primary)]">{p.nome}</p>
                <p className="m-0 mt-1 flex flex-wrap items-baseline gap-x-1">
                  {preco.riscado ? <span className="text-sm text-[var(--color-text-tertiary)] line-through">{preco.riscado}</span> : null}
                  <span className="text-2xl font-light tracking-tight text-[var(--color-text-primary)]">{preco.grande}</span>
                  <span className="text-xs text-[var(--color-text-tertiary)]">{preco.pequeno}</span>
                  {preco.rotulo ? (
                    <span className="rounded-full bg-[var(--state-ok-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--state-ok-text)]">🏷️ {preco.rotulo}</span>
                  ) : null}
                </p>
              </div>
              <ul className="m-0 list-none space-y-1.5 p-0">
                {t.itens.map((i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px] leading-snug text-[var(--color-text-secondary)]">
                    <Check size={14} className="mt-0.5 shrink-0" style={{ color: v.tinta }} aria-hidden />
                    {i}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}
