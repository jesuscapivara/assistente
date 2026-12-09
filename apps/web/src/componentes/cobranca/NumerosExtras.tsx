"use client";

/**
 * Números extras de WhatsApp (Multi WhatsApp F7/F8; apps/api/src/planos.ts, NUMERO_EXTRA): cada um
 * soma um WhatsApp ao limite do plano. Como o pacote: quem paga vê antes quanto custa hoje (o
 * proporcional ao que falta do período) e confirma; no cartão entra na hora, em fatura quando ela for
 * paga. Tirar não devolve, e a API recusa se ficariam números ligados demais.
 */
import { useState } from "react";
import { Check, Minus, Plus, Smartphone } from "lucide-react";
import { Button } from "ui";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { reais } from "@/lib/planosTeo";

export function NumerosExtras({
  atuais,
  plano,
  ciclo,
  mensalCentavos,
  anualCentavos,
  maximo,
  incluidos,
  isento,
  onMudou,
}: {
  atuais: number;
  plano: string;
  ciclo: "mensal" | "anual";
  mensalCentavos: number;
  anualCentavos: number;
  maximo: number;
  /** Quantos números o plano já dá (Solo 1; Duo e Completo 2). */
  incluidos: number;
  isento: boolean;
  onMudou: (texto: string) => void;
}) {
  const [quantos, setQuantos] = useState(atuais);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const unidade = ciclo === "anual" ? `${reais(anualCentavos)}/ano` : `${reais(mensalCentavos)}/mês`;
  const mudou = quantos !== atuais;

  const salvar = async () => {
    setSalvando(true);
    setErro("");
    // Quem paga vê o valor de hoje e confirma antes (os termos: o valor cobrado é o exibido antes).
    if (quantos > atuais && !isento) {
      const p = await fetch(`/api/teo/assinatura/previa?plano=${plano}&ciclo=${ciclo}&extras=${quantos}`, { cache: "no-store" }).catch(() => null);
      const j = (await p?.json().catch(() => null)) as { diferenca_centavos?: number } | null;
      if (!p?.ok) {
        setSalvando(false);
        return setErro("Não consegui calcular o valor agora. Tente de novo em instantes.");
      }
      const hoje = j?.diferenca_centavos ?? 0;
      const mais = quantos - atuais;
      const ok = window.confirm(
        `${mais === 1 ? "Adicionar 1 número" : `Adicionar ${mais} números`}? ${hoje > 0 ? `Hoje você paga ${reais(hoje)} (o proporcional ao que falta do período) e` : "Hoje não há cobrança e,"} a partir da próxima cobrança, +${unidade} por número.`,
      );
      if (!ok) return setSalvando(false);
    }
    const r = await fetch("/api/teo/assinatura/numero-extra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantos }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { message?: string; cobrado_centavos?: number; fatura_url?: string | null; pendente?: boolean } | null;
    setSalvando(false);
    if (!r?.ok) return setErro(j?.message ?? "Não deu certo agora. Tente de novo em instantes.");
    const cobrado = j?.cobrado_centavos ?? 0;
    onMudou(
      quantos > atuais
        ? j?.pendente
          ? `⏳ Falta pagar o proporcional de ${reais(cobrado)}: o número entra assim que o pagamento cair. Pague aqui: ${j.fatura_url ?? "na sua fatura"}`
          : `✅ Pronto: a conta agora tem ${incluidos + quantos} números de WhatsApp. Conecte o novo em Conectar.${cobrado ? ` O proporcional de ${reais(cobrado)} foi cobrado no seu cartão.` : ""}`
        : `Feito: a conta fica com ${incluidos + quantos} ${incluidos + quantos === 1 ? "número" : "números"} de WhatsApp a partir de agora.`,
    );
  };

  return (
    <div className={`flex flex-col gap-3 rounded-[var(--radius-lg)] border-2 p-4 ${atuais ? "border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}>
      <div className="flex items-start gap-3">
        <LadrilhoIcone icone={Smartphone} tom="info" tamanho="lg" />
        <div className="min-w-0 flex-1">
          <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-[var(--color-text-primary)]">
            Mais um WhatsApp
            <span className="text-caption font-normal text-[var(--color-text-secondary)]">{isento ? "cortesia" : `+${unidade} cada`}</span>
            {atuais ? (
              <span className="rounded-full bg-[var(--state-ok-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--state-ok-text)]">
                {atuais} {atuais === 1 ? "extra" : "extras"}
              </span>
            ) : null}
          </p>
          <p className="m-0 text-caption text-[var(--color-text-secondary)]">
            O pessoal e o da empresa no mesmo Teo, cada um com a sua cor. O seu plano já tem {incluidos} {incluidos === 1 ? "número" : "números"}.
          </p>
        </div>
      </div>
      <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-3">
        {["Avisos e comandos num lugar só", "Cada número com a sua memória", "O agente vê os dois numa conexão"].map((i) => (
          <li key={i} className="flex items-start gap-1.5 text-caption text-[var(--color-text-secondary)]">
            <Check size={13} className="mt-0.5 shrink-0 text-[var(--accent-text)]" aria-hidden /> {i}
          </li>
        ))}
      </ul>
      {erro ? <p className="m-0 text-caption text-[var(--state-bad-text)]">{erro}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border border-[var(--color-border)] p-0.5" role="group" aria-label="Números extras">
          <button
            type="button"
            aria-label="Um a menos"
            disabled={quantos <= 0 || salvando}
            onClick={() => setQuantos((q) => Math.max(0, q - 1))}
            className="grid h-8 w-8 place-items-center rounded-full text-[var(--color-text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40"
          >
            <Minus size={14} />
          </button>
          <span className="min-w-[4.5rem] text-center text-sm font-medium text-[var(--color-text-primary)]" aria-live="polite">
            {quantos} {quantos === 1 ? "extra" : "extras"}
          </span>
          <button
            type="button"
            aria-label="Um a mais"
            disabled={quantos >= maximo || salvando}
            onClick={() => setQuantos((q) => Math.min(maximo, q + 1))}
            className="grid h-8 w-8 place-items-center rounded-full text-[var(--color-text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40"
          >
            <Plus size={14} />
          </button>
        </div>
        <Button type="button" variant={quantos > atuais ? "primary" : "secondary"} size="sm" loading={salvando} disabled={!mudou} onClick={() => void salvar()}>
          {!mudou ? "Escolha quantos" : quantos > atuais ? "Adicionar" : "Tirar"}
        </Button>
        <span className="text-caption text-[var(--color-text-tertiary)]">
          {isento ? "Entra na hora." : quantos < atuais ? "Tirar não devolve: o valor cai na próxima cobrança." : "Entra na hora. Hoje você paga só o proporcional."}
        </span>
      </div>
    </div>
  );
}
