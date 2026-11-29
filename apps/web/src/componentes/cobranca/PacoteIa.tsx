"use client";

/**
 * O pacote "Teo responde no WhatsApp" (Solo e Duo; apps/api/src/planos.ts): o Teo responde as
 * perguntas no grupo na hora, com 1/3 do uso do Completo, em vez de abrir o Claude ou o ChatGPT.
 * Liga e desliga aqui; quem paga tem o valor novo a partir da próxima cobrança.
 */
import { useState } from "react";
import { Check, MessageSquareText } from "lucide-react";
import { Button } from "ui";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { reais } from "@/lib/planosTeo";

export function PacoteIa({
  ativo,
  ciclo,
  mensalCentavos,
  anualCentavos,
  isento,
  onMudou,
}: {
  ativo: boolean;
  ciclo: "mensal" | "anual";
  mensalCentavos: number;
  anualCentavos: number;
  isento: boolean;
  onMudou: (texto: string) => void;
}) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const preco = ciclo === "anual" ? `+${reais(anualCentavos)}/ano` : `+${reais(mensalCentavos)}/mês`;

  const mudar = async () => {
    setSalvando(true);
    setErro("");
    const r = await fetch("/api/teo/assinatura/pacote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo: !ativo }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { message?: string; cobrado_centavos?: number; fatura_url?: string | null } | null;
    setSalvando(false);
    if (!r?.ok) return setErro(j?.message ?? "Não deu certo agora. Tente de novo em instantes.");
    const cobrado = j?.cobrado_centavos ?? 0;
    onMudou(
      !ativo
        ? isento || !cobrado
          ? "✅ Pacote ligado: o Teo já responde no grupo."
          : j?.fatura_url
            ? `✅ Pacote ligado: o Teo já responde no grupo. Falta pagar o proporcional de ${reais(cobrado)}: ${j.fatura_url}`
            : `✅ Pacote ligado: o Teo já responde no grupo. O proporcional de ${reais(cobrado)} foi cobrado no seu cartão.`
        : "Pacote desligado: os seus pedidos no grupo voltam a abrir o seu agente de IA.",
    );
  };

  return (
    <div className={`flex flex-col gap-3 rounded-[var(--radius-lg)] border-2 p-4 ${ativo ? "border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}>
      <div className="flex items-start gap-3">
        <LadrilhoIcone icone={MessageSquareText} tom="acento" tamanho="lg" />
        <div className="min-w-0 flex-1">
          <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-[var(--color-text-primary)]">
            Teo responde no WhatsApp
            <span className="text-caption font-normal text-[var(--color-text-secondary)]">{isento ? "cortesia" : preco}</span>
            {ativo ? <span className="rounded-full bg-[var(--state-ok-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--state-ok-text)]">Ligado</span> : null}
          </p>
          <p className="m-0 text-caption text-[var(--color-text-secondary)]">Pergunte no grupo do Teo e ele responde na hora, sem abrir o Claude ou o ChatGPT.</p>
        </div>
      </div>
      <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-3">
        {["Respostas na hora, no grupo", "Uso em %, 1/3 do Completo", "Passou do uso? Abre o seu agente"].map((i) => (
          <li key={i} className="flex items-start gap-1.5 text-caption text-[var(--color-text-secondary)]">
            <Check size={13} className="mt-0.5 shrink-0 text-[var(--accent-text)]" aria-hidden /> {i}
          </li>
        ))}
      </ul>
      {erro ? <p className="m-0 text-caption text-[var(--state-bad-text)]">{erro}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant={ativo ? "secondary" : "primary"} size="sm" loading={salvando} onClick={() => void mudar()}>
          {ativo ? "Desligar o pacote" : "Ligar o pacote"}
        </Button>
        {!isento && !ativo ? <span className="text-caption text-[var(--color-text-tertiary)]">Liga na hora. Hoje você paga só o proporcional ao que falta do período.</span> : null}
      </div>
    </div>
  );
}
