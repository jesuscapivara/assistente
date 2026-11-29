"use client";
/**
 * Chave própria da API Anthropic (apps/api/src/chave_propria.ts). Só aparece para quem está em
 * CHAVE_PROPRIA_PERMITIDA. A chave vai uma vez, para a API validar e guardar cifrada; daí em diante
 * a tela só sabe os 4 últimos caracteres.
 */
import { useState } from "react";
import { CheckCircle2, Infinity as SemLimite, KeyRound, Wallet } from "lucide-react";
import { Button, PasswordInput } from "ui";
import { Panel, PanelBody, PanelSubtitle, PanelTitle } from "@/componentes/casca/Panel";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { MARCA } from "@/lib/marca";

export interface DadosChave {
  permitida: boolean;
  final: string | null;
  desde: string | null;
}

export function ChaveAnthropic({ inicial }: { inicial: DadosChave }) {
  const [d, setD] = useState(inicial);
  const [chave, setChave] = useState("");
  const [ocupado, setOcupado] = useState<"salvar" | "remover" | null>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  if (!d.permitida) return null;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!chave.trim() || ocupado) return;
    setOcupado("salvar");
    setMsg(null);
    const r = await fetch("/api/teo/chave-ia", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chave: chave.trim() }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { erro?: string; final?: string } | null;
    setOcupado(null);
    if (!r?.ok || !j?.final) return setMsg({ tipo: "erro", texto: j?.erro ?? "Não deu certo agora. Tente de novo." });
    setChave("");
    setD({ ...d, final: j.final, desde: new Date().toISOString() });
    setMsg({ tipo: "ok", texto: "Chave conferida com a Anthropic e guardada. Já está em uso." });
  }

  async function remover() {
    if (ocupado) return;
    setOcupado("remover");
    setMsg(null);
    const r = await fetch("/api/teo/chave-ia", { method: "DELETE" }).catch(() => null);
    setOcupado(null);
    if (!r?.ok) return setMsg({ tipo: "erro", texto: "Não deu certo agora. Tente de novo." });
    setD({ ...d, final: null, desde: null });
    setMsg({ tipo: "ok", texto: "Chave removida." });
  }

  return (
    <Panel className="lg:col-span-2">
      <PanelBody>
        <div className="flex items-start gap-3">
          <LadrilhoIcone icone={KeyRound} tom="acento" tamanho="lg" />
          <div className="min-w-0 flex-1">
            <PanelTitle>Sua chave da Anthropic</PanelTitle>
            <PanelSubtitle>Use a sua própria chave da API do Claude. O {MARCA.nome} passa a pensar com ela.</PanelSubtitle>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-start gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2.5">
                <LadrilhoIcone icone={SemLimite} tom="ok" tamanho="sm" />
                <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                  <strong className="text-[var(--color-text-primary)]">Sem limite diário</strong> de perguntas pelo WhatsApp e sem teto de gasto.
                </p>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2.5">
                <LadrilhoIcone icone={Wallet} tom="info" tamanho="sm" />
                <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                  <strong className="text-[var(--color-text-primary)]">O gasto é seu</strong>, cobrado pela Anthropic na sua conta. Defina um limite lá.
                </p>
              </div>
            </div>

            <div className="mt-3">
              {d.final ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-primary)] bg-[var(--accent-soft)] px-3 py-2.5">
                  <p className="m-0 flex items-center gap-2 text-sm text-[var(--color-text-primary)]">
                    <CheckCircle2 aria-hidden className="size-4 text-[var(--accent-text)]" />
                    Em uso: chave terminada em <code className="font-[family-name:var(--font-data)]">••••{d.final}</code>
                  </p>
                  <Button variant="ghost" size="sm" loading={ocupado === "remover"} onClick={remover}>
                    Remover
                  </Button>
                </div>
              ) : (
                <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={salvar}>
                  <div className="min-w-0 flex-1">
                    <PasswordInput
                      label="Chave da API (sk-ant-…)"
                      autoComplete="off"
                      spellCheck={false}
                      value={chave}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setChave(e.target.value)}
                      helperText="Crie em console.anthropic.com › API Keys. Conferimos antes de guardar."
                      fullWidth
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm" loading={ocupado === "salvar"} disabled={!chave.trim()}>
                    Conferir e salvar
                  </Button>
                </form>
              )}
            </div>
            {msg ? (
              <div className="mt-2">
                <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>
              </div>
            ) : null}
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
