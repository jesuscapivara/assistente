"use client";

/**
 * Indique e ganhe (apps/api/src/indicacao.ts): o card de Ajustes com o link de quem indica, para
 * copiar ou mandar pelo WhatsApp, e os números (o registro do código fica em Registro.tsx).
 */
import { useEffect, useState } from "react";
import { Check, Copy, Gift, Users } from "lucide-react";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import { Panel, PanelBody, PanelSubtitle, PanelTitle } from "@/componentes/casca";

interface Situacao {
  codigo: string;
  link: string;
  indicados: number;
  meses_ganhos: number;
  dias_gratis: number;
}

export function IndiqueEGanhe() {
  const [s, setS] = useState<Situacao | null>(null);
  const [copiado, setCopiado] = useState<"" | "ok" | "falhou">("");
  useEffect(() => {
    void (async () => {
      const r = await fetch("/api/teo/indicacao", { cache: "no-store" }).catch(() => null);
      if (r?.ok) setS((await r.json()) as Situacao);
    })();
  }, []);
  if (!s) return null;

  const convite = `Uso o Teo para não esquecer ninguém no WhatsApp: ele avisa quem está esperando resposta e organiza tudo. Entrando por este link você ganha ${s.dias_gratis} dias grátis: ${s.link}`;
  return (
    <Panel>
      <PanelBody className="space-y-4">
        <div className="flex items-start gap-3">
          <LadrilhoIcone icone={Gift} tom="ok" tamanho="lg" />
          <div className="min-w-0 flex-1">
            <PanelTitle>Indique e ganhe</PanelTitle>
            <PanelSubtitle>
              Quem entrar pelo seu link ganha {s.dias_gratis} dias grátis. Quando a pessoa pagar pela primeira vez, você ganha 1 mês.
            </PanelSubtitle>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-hover)] px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-mono text-sm text-[var(--color-text-primary)]">{s.link.replace(/^https?:\/\//, "")}</span>
          <button
            type="button"
            onClick={async () => {
              // Sem permissão (ou fora de https) o navegador recusa: avisa em vez de fingir que copiou.
              const ok = await navigator.clipboard?.writeText(s.link).then(() => true, () => false);
              setCopiado(ok ? "ok" : "falhou");
              setTimeout(() => setCopiado(""), ok ? 2000 : 4000);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            {copiado === "ok" ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}{" "}
            {copiado === "ok" ? "Copiado" : copiado === "falhou" ? "Não copiou: copie à mão" : "Copiar"}
          </button>
        </div>

        <a
          href={`https://wa.me/?text=${encodeURIComponent(convite)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-4 py-2.5 text-sm font-medium text-[var(--color-on-primary,#0b0b0b)] sm:w-auto"
        >
          <LogoMarca marca="whatsapp" tamanho="sm" /> Mandar pelo WhatsApp
        </a>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--color-border)] p-3">
            <LadrilhoIcone icone={Users} tom="info" tamanho="sm" />
            <span>
              <span className="block text-2xl leading-none font-light text-[var(--color-text-primary)]">{s.indicados}</span>
              <span className="text-caption text-[var(--color-text-secondary)]">{s.indicados === 1 ? "pessoa indicada" : "pessoas indicadas"}</span>
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--color-border)] p-3">
            <LadrilhoIcone icone={Gift} tom="ok" tamanho="sm" />
            <span>
              <span className="block text-2xl leading-none font-light text-[var(--color-text-primary)]">{s.meses_ganhos}</span>
              <span className="text-caption text-[var(--color-text-secondary)]">{s.meses_ganhos === 1 ? "mês ganho" : "meses ganhos"}</span>
            </span>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
