"use client";

/**
 * "O Teo conhece as suas pessoas" (planos Solo e Duo; Lucas, 29/11/2026). Parte 1: a pessoa escolhe
 * até 3 conversas (um cliente, um amigo e um familiar; ao menos uma, qualquer) e o Teo estuda essas
 * por conta dele, mostrando o que entendeu. Parte 2: o agente de IA dela estuda o resto pelo MCP,
 * com o pedido pronto para abrir no Claude ou no ChatGPT, ou copiar.
 */
import { useEffect, useState } from "react";
import { Briefcase, Check, Copy, Heart, Search, Smile, Sparkles, X, type LucideIcon } from "lucide-react";
import { Button } from "ui";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import { RaioX } from "./RaioX";

type Papel = "cliente" | "amigo" | "familia";

export interface Estudo {
  escolhidas: { papel: Papel; jid: string; nome: string; resumo: string; tom: string; estudada: boolean }[];
  conversas: number;
  estudadas: number;
  pelo_agente: number;
  retrato: boolean;
  prompt: string;
}

interface Pessoa {
  jid: string;
  nome: string;
}

const PAPEIS: { papel: Papel; titulo: string; dica: string; Icone: LucideIcon; tom: "info" | "ok" | "alerta" }[] = [
  { papel: "cliente", titulo: "Um cliente", dica: "alguém com quem você trabalha", Icone: Briefcase, tom: "info" },
  { papel: "amigo", titulo: "Um amigo", dica: "para o Teo ver o seu jeito informal", Icone: Smile, tom: "ok" },
  { papel: "familia", titulo: "Alguém da família", dica: "como você fala com quem é de casa", Icone: Heart, tom: "alerta" },
];

function Escolher({
  p,
  escolhida,
  sugestoes,
  usados,
  onEscolher,
}: {
  p: (typeof PAPEIS)[number];
  escolhida: Pessoa | null;
  sugestoes: Pessoa[];
  usados: Set<string>;
  onEscolher: (x: Pessoa | null) => void;
}) {
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Pessoa[]>([]);
  useEffect(() => {
    const t = busca.trim();
    if (t.length < 2) return setAchados([]);
    const id = setTimeout(async () => {
      const r = await fetch(`/api/teo/app/pessoas?busca=${encodeURIComponent(t)}&limite=6`, { cache: "no-store" }).catch(() => null);
      setAchados(r?.ok ? ((await r.json()) as Pessoa[]) : []);
    }, 250);
    return () => clearTimeout(id);
  }, [busca]);
  const lista = (busca.trim().length >= 2 ? achados : sugestoes).filter((x) => !usados.has(x.jid)).slice(0, 5);

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3">
      <div className="flex items-start gap-2.5">
        <LadrilhoIcone icone={p.Icone} tom={p.tom} tamanho="sm" />
        <div className="min-w-0">
          <p className="m-0 text-sm font-medium text-[var(--color-text-primary)]">
            {p.titulo}
          </p>
          <p className="m-0 text-caption text-[var(--color-text-secondary)]">{p.dica}</p>
        </div>
      </div>
      {escolhida ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-surface-hover)] px-3 py-2">
          <span className="truncate text-sm font-medium text-[var(--color-text-primary)]">{escolhida.nome}</span>
          <button type="button" aria-label={`Trocar ${p.titulo.toLowerCase()}`} className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]" onClick={() => onEscolher(null)}>
            <X size={15} />
          </button>
        </div>
      ) : (
        <>
          <label className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] px-3 py-1.5 focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-primary)]/40">
            <Search size={14} className="text-[var(--color-text-tertiary)]" aria-hidden />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Procurar pelo nome"
              aria-label="Procurar conversa pelo nome"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--color-text-tertiary)]"
            />
          </label>
          <div className="flex flex-col gap-1">
            {lista.map((x) => (
              <button
                key={x.jid}
                type="button"
                onClick={() => onEscolher(x)}
                className="truncate rounded-lg px-2 py-1.5 text-left text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                {x.nome}
              </button>
            ))}
            {!lista.length ? <p className="m-0 px-2 text-caption text-[var(--color-text-tertiary)]">Ninguém com esse nome.</p> : null}
          </div>
        </>
      )}
    </div>
  );
}

export function EstudoDoTeo({ inicial, agenteLigado }: { inicial: Estudo; agenteLigado: boolean }) {
  const [estudo, setEstudo] = useState(inicial);
  const [refazendo, setRefazendo] = useState(!inicial.escolhidas.some((e) => e.estudada));
  const [escolha, setEscolha] = useState<Partial<Record<Papel, Pessoa>>>({});
  const [sugestoes, setSugestoes] = useState<Pessoa[]>([]);
  const [estudando, setEstudando] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState<"" | "ok" | "falhou">("");

  useEffect(() => {
    if (!refazendo) return;
    void (async () => {
      const r = await fetch("/api/teo/app/pessoas?limite=12", { cache: "no-store" }).catch(() => null);
      if (r?.ok) setSugestoes((await r.json()) as Pessoa[]);
    })();
  }, [refazendo]);

  const usados = new Set(Object.values(escolha).map((x) => x!.jid));
  const estudar = async () => {
    setEstudando(true);
    setErro("");
    const escolhas = PAPEIS.filter((p) => escolha[p.papel]).map((p) => ({ papel: p.papel, jid: escolha[p.papel]!.jid }));
    const r = await fetch("/api/teo/app/estudo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ escolhas }) }).catch(
      () => null,
    );
    const j = (await r?.json().catch(() => null)) as (Estudo & { erro?: string }) | null;
    setEstudando(false);
    if (!r?.ok || !j || j.erro) return setErro(j?.erro ?? "Não deu para estudar agora. Tente de novo em instantes.");
    setEstudo(j);
    setRefazendo(false);
  };

  const q = encodeURIComponent(estudo.prompt);
  const falta = Math.max(0, estudo.conversas - estudo.estudadas);
  const pct = estudo.conversas ? Math.round((estudo.estudadas / estudo.conversas) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <p className="m-0 text-sm text-[var(--color-text-secondary)]">
          <strong className="text-[var(--color-text-primary)]">1. Escolha ao menos uma conversa (até 3).</strong> O Teo lê essas para aprender quem é quem e o
          seu jeito de escrever com cada tipo de pessoa. Usa o Teo só para a vida pessoal? Pule o cliente.
        </p>
        {refazendo ? (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              {PAPEIS.map((p) => (
                <Escolher
                  key={p.papel}
                  p={p}
                  escolhida={escolha[p.papel] ?? null}
                  sugestoes={sugestoes}
                  usados={usados}
                  onEscolher={(x) => setEscolha((e) => ({ ...e, [p.papel]: x ?? undefined }))}
                />
              ))}
            </div>
            {erro ? <p className="m-0 text-sm text-[var(--state-bad-text)]">{erro}</p> : null}
            <div>
              <Button type="button" variant="primary" disabled={!Object.values(escolha).some(Boolean) || estudando} onClick={() => void estudar()}>
                <Sparkles size={15} aria-hidden /> {estudando ? "Estudando… (leva uns segundos)" : "Estudar estas conversas"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              {estudo.escolhidas.map((e) => {
                const p = PAPEIS.find((x) => x.papel === e.papel)!;
                return (
                  <div key={e.jid} className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3">
                    <div className="flex items-center gap-2.5">
                      <LadrilhoIcone icone={p.Icone} tom={p.tom} tamanho="sm" />
                      <div className="min-w-0">
                        <p className="m-0 truncate text-sm font-medium text-[var(--color-text-primary)]">{e.nome}</p>
                        <p className="m-0 text-caption text-[var(--color-text-tertiary)]">{p.titulo.replace(/^Um |^Alguém da /, "").replace(/^a /, "")}</p>
                      </div>
                      {e.estudada ? <Check size={16} className="ml-auto shrink-0 text-[var(--state-ok-text)]" aria-label="estudada" /> : null}
                    </div>
                    {e.resumo ? <p className="m-0 text-caption text-[var(--color-text-secondary)]">{e.resumo}</p> : null}
                    {e.tom ? (
                      <p className="m-0 text-caption text-[var(--color-text-secondary)]">
                        <strong className="text-[var(--color-text-primary)]">Como você fala:</strong> {e.tom}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div>
              <Button type="button" variant="secondary" size="sm" onClick={() => (setEscolha({}), setRefazendo(true))}>
                Escolher outras
              </Button>
            </div>
          </>
        )}
      </section>

      {!refazendo ? <RaioX /> : null}

      <section className="flex flex-col gap-3 rounded-[var(--radius-lg)] bg-[var(--color-surface-hover)] p-4">
        <p className="m-0 text-sm text-[var(--color-text-secondary)]">
          <strong className="text-[var(--color-text-primary)]">2. O seu agente estuda o resto.</strong> O Claude ou o ChatGPT lê as outras conversas pelo Teo e
          grava a ficha de cada pessoa, na sua assinatura. Faça agora e, de vez em quando, de novo.
        </p>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium text-[var(--color-text-primary)]">
              {estudo.estudadas} de {estudo.conversas} conversas estudadas
            </span>
            <span className="tabular-nums text-[var(--color-text-tertiary)]">{pct}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--color-surface)]">
            <div className="h-full rounded-full bg-[var(--color-primary)] transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="m-0 text-caption text-[var(--color-text-tertiary)]">
            {falta ? `Faltam ${falta}.` : "Todas estudadas."} {estudo.pelo_agente ? `${estudo.pelo_agente} pelo seu agente.` : ""}
          </p>
        </div>
        {!agenteLigado ? (
          <p className="m-0 text-sm text-[var(--state-warn-text)]">Ligue o seu agente de IA no passo anterior antes de pedir o estudo.</p>
        ) : null}
        <pre className="m-0 whitespace-pre-wrap rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
          {estudo.prompt}
        </pre>
        <div className="flex flex-wrap gap-2">
          <a
            href={`https://claude.ai/new?q=${q}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
          >
            <LogoMarca marca="claude" tamanho="sm" /> Abrir no Claude
          </a>
          <a
            href={`https://chatgpt.com/?q=${q}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
          >
            <LogoMarca marca="chatgpt" tamanho="sm" /> Abrir no ChatGPT
          </a>
          <button
            type="button"
            onClick={async () => {
              // Sem permissão (ou fora de https) o navegador recusa: avisa em vez de fingir que copiou.
              const ok = await navigator.clipboard?.writeText(estudo.prompt).then(() => true, () => false);
              setCopiado(ok ? "ok" : "falhou");
              setTimeout(() => setCopiado(""), ok ? 2000 : 4000);
            }}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            {copiado === "ok" ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}{" "}
            {copiado === "ok" ? "Copiado" : copiado === "falhou" ? "Não copiou: use o botão de abrir ou copie à mão" : "Copiar o pedido"}
          </button>
        </div>
      </section>
    </div>
  );
}
