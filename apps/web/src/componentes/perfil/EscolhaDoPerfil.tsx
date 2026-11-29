"use client";
/**
 * A profissão da pessoa (perfil, apps/api/src/perfis.ts): muda o que o assistente prioriza, o
 * vocabulário e os cuidados ao ler e escrever. Um card por perfil, com ícone; o escolhido fica
 * marcado com o acento. Some quando a instância tem PERFIL_FIXO (a API diz `fixo`).
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, DraftingCompass, Scale, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LadrilhoIcone } from "@/componentes/marca/Logos";

export interface DadosPerfil {
  perfil: string;
  escolhido: boolean;
  fixo: string | null;
  opcoes: { id: string; rotulo: string; descricao: string }[];
}

type Tom = "acento" | "ok" | "info" | "alerta" | "neutro";
const VISUAL: Record<string, { icone: LucideIcon; tom: Tom }> = {
  geral: { icone: Sparkles, tom: "neutro" },
  advogado: { icone: Scale, tom: "info" },
  arquiteto: { icone: DraftingCompass, tom: "ok" },
};

export function EscolhaDoPerfil({ inicial, compacto = false }: { inicial: DadosPerfil; compacto?: boolean }) {
  const router = useRouter();
  const [atual, setAtual] = useState(inicial.perfil);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  if (inicial.fixo) return null;

  async function escolher(id: string) {
    if (salvando) return;
    setSalvando(id);
    setMsg(null);
    const r = await fetch("/api/teo/perfil", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ perfil: id }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { erro?: string } | null;
    setSalvando(null);
    if (!r?.ok) return setMsg({ tipo: "erro", texto: j?.erro ?? "Não deu certo agora. Tente de novo." });
    setAtual(id);
    setMsg({ tipo: "ok", texto: "Pronto. Vale a partir da próxima leitura." });
    // No onboarding, o passo se marca sozinho e o próximo abre.
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className={cn("grid gap-2", compacto ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-3")}>
        {inicial.opcoes.map((o) => {
          const v = VISUAL[o.id] ?? VISUAL.geral;
          const ativo = atual === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={ativo}
              disabled={Boolean(salvando)}
              onClick={() => escolher(o.id)}
              className={cn(
                "relative flex flex-col items-start gap-2 rounded-xl border px-3 py-3 text-left transition-colors disabled:opacity-70",
                ativo
                  ? "border-[var(--color-primary)] bg-[var(--accent-soft)] ring-1 ring-[var(--color-primary)]"
                  : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]",
              )}
            >
              {ativo ? <CheckCircle2 aria-hidden className="absolute right-2.5 top-2.5 size-4 text-[var(--accent-text)]" /> : null}
              <LadrilhoIcone icone={v.icone} tom={v.tom} tamanho="sm" />
              <span className="text-sm font-medium text-[var(--color-text-primary)]">{salvando === o.id ? "Salvando…" : o.rotulo}</span>
              <span className="text-caption text-[var(--color-text-secondary)]">{o.descricao}</span>
            </button>
          );
        })}
      </div>
      {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}
    </div>
  );
}
