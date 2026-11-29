"use client";

/**
 * "Uso do Teo": quanto do uso de perguntas no grupo do Teo já foi, em %, no dia e na semana, como
 * a barra de uso do Claude. Medido pelo custo real de cada resposta (apps/api/src/franquia.ts);
 * a pessoa só vê a porcentagem. Atualiza sozinho a cada minuto.
 */
import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { Panel, PanelBody, PanelSubtitle, PanelTitle } from "@/componentes/casca";

interface Uso {
  plano: "solo" | "duo" | "completo";
  pacote_ia?: boolean;
  pct_dia: number;
  pct_semana: number;
  renova_dia: string | null;
  renova_semana: string | null;
  esgotado: "dia" | "semana" | null;
}

const FUSO = "America/Sao_Paulo";

function quando(iso: string | null, dia: boolean): string {
  if (!iso) return dia ? "volta à meia-noite" : "a semana está livre";
  if (dia) return "volta à meia-noite";
  const d = new Date(iso);
  const semana = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "short" }).format(d).replace(".", "");
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return `libera ${semana}, às ${hora}`;
}

function Barra({ rotulo, pct, nota }: { rotulo: string; pct: number; nota: string }) {
  const p = Math.max(0, Math.min(100, pct));
  const cor = pct >= 100 ? "var(--state-bad, #c0392b)" : pct >= 80 ? "var(--state-warn, #d68a00)" : "var(--color-primary)";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-[var(--color-text-primary)]">{rotulo}</span>
        <span className="text-sm tabular-nums text-[var(--color-text-secondary)]">{p}% usado</span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-[var(--color-surface-hover)]"
        role="progressbar"
        aria-label={rotulo}
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full transition-all" style={{ width: `${p}%`, background: cor }} />
      </div>
      <p className="m-0 text-xs text-[var(--color-text-tertiary)]">{nota}</p>
    </div>
  );
}

export function UsoDoTeo() {
  const [uso, setUso] = useState<Uso | null>(null);
  useEffect(() => {
    let vivo = true;
    const ler = async () => {
      const r = await fetch("/api/teo/uso", { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? ((await r.json().catch(() => null)) as Uso | null) : null;
      if (vivo && j) setUso(j);
    };
    void ler();
    const t = setInterval(ler, 60_000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);
  if (!uso) return null;

  // Solo e Duo: as perguntas vão ao agente da pessoa; não há uso nosso para medir.
  if (uso.plano !== "completo" && !uso.pacote_ia) {
    return (
      <Panel>
        <PanelBody>
          <div className="flex items-start gap-3">
            <LadrilhoIcone icone={Gauge} tom="acento" tamanho="lg" />
            <div className="min-w-0 flex-1">
              <PanelTitle>Perguntas no grupo</PanelTitle>
              <PanelSubtitle>
                No seu plano, quem responde é o seu Claude ou ChatGPT. Pergunte no grupo do Teo e ele abre o seu agente já com a pergunta. Sem
                limite de uso por aqui. Quer o Teo respondendo direto no WhatsApp? Ligue o pacote Teo responde no WhatsApp na sua assinatura, aqui embaixo.
              </PanelSubtitle>
            </div>
          </div>
        </PanelBody>
      </Panel>
    );
  }
  return (
    <Panel>
      <PanelBody className="space-y-4">
        <div className="flex items-start gap-3">
          <LadrilhoIcone icone={Gauge} tom="acento" tamanho="lg" />
          <div className="min-w-0 flex-1">
            <PanelTitle>Uso do Teo</PanelTitle>
            <PanelSubtitle>
              Quanto já foi das perguntas que você faz ao Teo no grupo. Os avisos e a leitura das suas conversas não gastam.
            </PanelSubtitle>
          </div>
        </div>
        <Barra rotulo="Hoje" pct={uso.pct_dia} nota={quando(uso.renova_dia, true)} />
        <Barra rotulo="Últimos 7 dias" pct={uso.pct_semana} nota={quando(uso.renova_semana, false)} />
        <p className="m-0 rounded-xl bg-[var(--color-surface-hover)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
          {uso.plano === "completo"
            ? "Perguntas rápidas gastam pouco; pedir que o Teo “pense com calma” usa o modelo mais forte e gasta bem mais."
            : "Pacote Teo responde no WhatsApp. Passou do uso, a pergunta abre o seu Claude ou ChatGPT, como antes."}
        </p>
      </PanelBody>
    </Panel>
  );
}
