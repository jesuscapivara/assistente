"use client";

/**
 * "Como o Teo fala com você" (Lucas, 29/11/2026): o Teo conhece a pessoa e ela escolhe o tom e o
 * tamanho das respostas. Tudo visual: cada pergunta num card com ícone, as opções em ladrilhos e
 * um balão de prévia que muda na hora. Texto livre com ditado. Vai para o agente de IA dela pelo
 * MCP (instruções e `sobre_o_dono`, em apps/api/src/voz.ts).
 */
import { useEffect, useMemo, useState } from "react";
import {
  AlignLeft,
  Briefcase,
  CalendarClock,
  Heart,
  MessageCircleHeart,
  ShieldAlert,
  Smile,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button, cn } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { Ditado } from "./Ditado";
import { MARCA } from "@/lib/marca";

type Tom = "direto" | "amigavel" | "formal" | "descontraido";
type Tamanho = "curto" | "medio" | "detalhado";
type Emojis = "nenhum" | "poucos" | "avontade";
type Foco = "clientes" | "prazos" | "dinheiro" | "equipe" | "familia" | "golpes";

export interface Voz {
  apelido: string;
  trabalho: string;
  tom: Tom;
  tamanho: Tamanho;
  emojis: Emojis;
  foco: Foco[];
  sobre: string;
  atualizado_em?: string | null;
}

const TONS: { id: Tom; nome: string; texto: string; icone: LucideIcon }[] = [
  { id: "direto", nome: "Direto", texto: "Sem rodeio", icone: Zap },
  { id: "amigavel", nome: "Amigável", texto: "Próximo e gentil", icone: Smile },
  { id: "formal", nome: "Formal", texto: "Cuidadoso, sem gíria", icone: Briefcase },
  { id: "descontraido", nome: "Descontraído", texto: "Leve, com humor", icone: MessageCircleHeart },
];
const TAMANHOS: { id: Tamanho; nome: string; texto: string; barras: number }[] = [
  { id: "curto", nome: "Curtas", texto: "Só o essencial", barras: 1 },
  { id: "medio", nome: "Médias", texto: "Essencial e um pouco de contexto", barras: 2 },
  { id: "detalhado", nome: "Detalhadas", texto: "Com motivo e próximos passos", barras: 3 },
];
const EMOJIS: { id: Emojis; nome: string; figura: string }[] = [
  { id: "nenhum", nome: "Nenhum", figura: "🚫" },
  { id: "poucos", nome: "Poucos", figura: "🙂" },
  { id: "avontade", nome: "À vontade", figura: "🎉" },
];
const FOCOS: { id: Foco; nome: string; icone: LucideIcon; tom: "acento" | "ok" | "info" | "alerta" | "neutro" }[] = [
  { id: "clientes", nome: "Clientes", icone: Users, tom: "acento" },
  { id: "prazos", nome: "Prazos e reuniões", icone: CalendarClock, tom: "info" },
  { id: "dinheiro", nome: "Dinheiro e cobranças", icone: Wallet, tom: "ok" },
  { id: "equipe", nome: "Equipe", icone: UsersRound, tom: "neutro" },
  { id: "familia", nome: "Família", icone: Heart, tom: "alerta" },
  { id: "golpes", nome: "Golpes", icone: ShieldAlert, tom: "alerta" },
];
const TRABALHOS = ["Arquitetura", "Engenharia", "Advocacia", "Saúde", "Vendas", "Consultoria", "Autônomo"];

/** O que o Teo diria agora, com as escolhas atuais: a pessoa vê antes de salvar. */
function previa(v: Voz): string {
  const nome = v.apelido.trim() || "você";
  const e = (s: string) => (v.emojis === "nenhum" ? "" : s);
  const muitos = v.emojis === "avontade";
  const abre = {
    direto: "",
    amigavel: `Bom dia, ${nome}! ${e("☀️ ")}`,
    formal: `Bom dia, ${nome}. `,
    descontraido: `E aí, ${nome}! ${e("👋 ")}`,
  }[v.tom];
  const principal = {
    direto: "3 pessoas esperam resposta. Mais urgente: Ana, sobre o orçamento.",
    amigavel: "3 pessoas estão esperando você. A mais urgente é a Ana, sobre o orçamento.",
    formal: "Há 3 pessoas aguardando seu retorno. A mais urgente é a Ana, a respeito do orçamento.",
    descontraido: "Tem 3 pessoas te esperando. A Ana tá na frente da fila, por causa do orçamento.",
  }[v.tom];
  const meio = {
    direto: " Ela pediu o prazo ontem às 18h. Preparo a resposta?",
    amigavel: ` Ela perguntou o prazo ontem às 18h. Quer que eu prepare uma resposta?${muitos ? " ✍️" : ""}`,
    formal: " Ela solicitou o prazo ontem às 18h. Deseja que eu prepare uma resposta?",
    descontraido: ` Ela quer saber do prazo desde ontem às 18h. Escrevo pra você?${muitos ? " 😉" : ""}`,
  }[v.tom];
  const fim = ` Também chegou o e-mail do fornecedor confirmando a entrega na quinta${muitos ? " 📦" : ""}, e você tem reunião com o Bruno às 14h${muitos ? " 📅" : ""}.`;
  return abre + principal + (v.tamanho !== "curto" ? meio : "") + (v.tamanho === "detalhado" ? fim : "");
}

function Pergunta(p: { n: number; icone: LucideIcon; tom: "acento" | "ok" | "info" | "alerta" | "neutro"; titulo: string; dica?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
      <div className="mb-3 flex items-start gap-3">
        <LadrilhoIcone icone={p.icone} tom={p.tom} />
        <div className="min-w-0">
          <p className="m-0 text-caption uppercase tracking-[.08em] text-[var(--color-text-tertiary)]">Pergunta {p.n}</p>
          <h3 className="m-0 text-base font-medium text-[var(--color-text-primary)]">{p.titulo}</h3>
          {p.dica ? <p className="m-0 text-sm text-[var(--color-text-secondary)]">{p.dica}</p> : null}
        </div>
      </div>
      {p.children}
    </section>
  );
}

function Opcao(p: { ativo: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={p.ativo}
      onClick={p.onClick}
      className={cn(
        "flex flex-col items-start gap-1.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
        p.ativo
          ? "border-[var(--color-primary)] bg-[var(--accent-soft)] text-[var(--color-text-primary)] ring-1 ring-[var(--color-primary)]"
          : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]",
        p.className,
      )}
    >
      {p.children}
    </button>
  );
}

const juntar = (atual: string, novo: string) => (atual.trim() ? `${atual.trim()} ${novo}` : novo);

export function VozDoTeo({ nomeSugerido = "", aoSalvar, compacto = false }: { nomeSugerido?: string; aoSalvar?: () => void; compacto?: boolean }) {
  const [v, setV] = useState<Voz | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  // Separa "carregando" de "falhou": sem isso, a API fora do ar deixava a tela em "Carregando…" para sempre.
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    setFalhou(false);
    fetch("/api/teo/voz", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Voz | null) => (j ? setV({ ...j, apelido: j.apelido || nomeSugerido }) : setFalhou(true)))
      .catch(() => setFalhou(true));
  }, [nomeSugerido, tentativa]);

  const texto = useMemo(() => (v ? previa(v) : ""), [v]);
  if (!v)
    return falhou ? (
      <div className="flex flex-wrap items-center gap-3">
        <p className="m-0 text-sm text-[var(--color-text-secondary)]">Não consegui carregar agora.</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => setTentativa((n) => n + 1)}>
          Tentar de novo
        </Button>
      </div>
    ) : (
      <p className="text-sm text-[var(--color-text-secondary)]">Carregando…</p>
    );
  const muda = (parcial: Partial<Voz>) => {
    setMsg(null);
    setV((x) => (x ? { ...x, ...parcial } : x));
  };

  async function salvar() {
    setSalvando(true);
    const r = await fetch("/api/teo/voz", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) }).catch(() => null);
    setSalvando(false);
    if (!r?.ok) return setMsg({ tipo: "erro", texto: "Não deu para salvar agora. Tente de novo." });
    setMsg({ tipo: "ok", texto: "Pronto. O Teo passa a falar assim com você na próxima conversa." });
    aoSalvar?.();
  }

  return (
    // Compacto (dentro do passo a passo, numa coluna estreita): a prévia e o Salvar vêm no fim.
    <div className={cn("grid grid-cols-1 items-start gap-4", !compacto && "lg:grid-cols-[minmax(0,1fr)_320px]")}>
      <div className="flex flex-col gap-3">
        <Pergunta n={1} icone={UserRound} tom="acento" titulo={`Como o ${MARCA.nome} te chama?`}>
          <input
            value={v.apelido}
            onChange={(e) => muda({ apelido: e.target.value })}
            maxLength={40}
            placeholder="Seu nome ou apelido"
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)]"
          />
        </Pergunta>

        <Pergunta n={2} icone={Briefcase} tom="info" titulo="O que você faz?" dica="Toque numa opção ou escreva do seu jeito.">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {TRABALHOS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => muda({ trabalho: t })}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm",
                  v.trabalho === t ? "border-[var(--color-primary)] bg-[var(--accent-soft)] text-[var(--color-text-primary)]" : "border-[var(--color-border)] text-[var(--color-text-secondary)]",
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            value={v.trabalho}
            onChange={(e) => muda({ trabalho: e.target.value })}
            maxLength={160}
            placeholder="Ex.: engenheiro civil, cuido de obras em Cuiabá"
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)]"
          />
        </Pergunta>

        <Pergunta n={3} icone={Smile} tom="alerta" titulo="Qual tom você prefere?">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TONS.map((t) => (
              <Opcao key={t.id} ativo={v.tom === t.id} onClick={() => muda({ tom: t.id })}>
                <t.icone size={20} aria-hidden className="text-[var(--accent-text)]" />
                <span className="font-medium text-[var(--color-text-primary)]">{t.nome}</span>
                <span className="text-caption">{t.texto}</span>
              </Opcao>
            ))}
          </div>
        </Pergunta>

        <Pergunta n={4} icone={AlignLeft} tom="ok" titulo="Respostas de que tamanho?">
          <div className="grid grid-cols-3 gap-2">
            {TAMANHOS.map((t) => (
              <Opcao key={t.id} ativo={v.tamanho === t.id} onClick={() => muda({ tamanho: t.id })}>
                <span aria-hidden className="flex w-full flex-col gap-1">
                  {Array.from({ length: t.barras }).map((_, i) => (
                    <span key={i} className={cn("h-1.5 rounded-full bg-[var(--accent)]", i === t.barras - 1 ? "w-2/3" : "w-full")} />
                  ))}
                </span>
                <span className="font-medium text-[var(--color-text-primary)]">{t.nome}</span>
                <span className="text-caption">{t.texto}</span>
              </Opcao>
            ))}
          </div>
        </Pergunta>

        <Pergunta n={5} icone={MessageCircleHeart} tom="acento" titulo="E os emojis?">
          <div className="grid grid-cols-3 gap-2">
            {EMOJIS.map((t) => (
              <Opcao key={t.id} ativo={v.emojis === t.id} onClick={() => muda({ emojis: t.id })} className="items-center text-center">
                <span aria-hidden className="text-2xl leading-none">
                  {t.figura}
                </span>
                <span className="font-medium text-[var(--color-text-primary)]">{t.nome}</span>
              </Opcao>
            ))}
          </div>
        </Pergunta>

        <Pergunta n={6} icone={ShieldAlert} tom="info" titulo="O que mais importa para você?" dica={`Pode marcar vários. O ${MARCA.nome} prioriza isso ao resumir e ao avisar.`}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FOCOS.map((f) => {
              const ativo = v.foco.includes(f.id);
              return (
                <Opcao key={f.id} ativo={ativo} onClick={() => muda({ foco: ativo ? v.foco.filter((x) => x !== f.id) : [...v.foco, f.id] })} className="flex-row items-center gap-2">
                  <LadrilhoIcone icone={f.icone} tom={f.tom} tamanho="sm" />
                  <span className="font-medium text-[var(--color-text-primary)]">{f.nome}</span>
                </Opcao>
              );
            })}
          </div>
        </Pergunta>

        <Pergunta n={7} icone={MessageCircleHeart} tom="ok" titulo="Conte mais sobre você" dica="Rotina, quem são as pessoas importantes, como gosta de trabalhar. Escreva ou fale.">
          <div className="flex flex-col gap-2">
            <textarea
              value={v.sobre}
              onChange={(e) => muda({ sobre: e.target.value })}
              maxLength={2000}
              rows={4}
              placeholder="Ex.: Começo o dia às 7h, visito obra de manhã e respondo cliente à tarde. Minha sócia é a Carla."
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)]"
            />
            <span className="self-end text-caption text-[var(--color-text-tertiary)]">{v.sobre.length}/2000</span>
            <Ditado aoFalar={(t) => setV((x) => (x ? { ...x, sobre: juntar(x.sobre, t).slice(0, 2000) } : x))} />
          </div>
        </Pergunta>
      </div>

      <aside className={cn("flex flex-col gap-3", !compacto && "lg:sticky lg:top-4")}>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
          <p className="m-0 mb-2 text-caption uppercase tracking-[.08em] text-[var(--color-text-tertiary)]">Prévia</p>
          <div className="flex items-end gap-2">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--color-on-primary,#0b0b0b)]">
              T
            </span>
            <p className="m-0 rounded-2xl rounded-bl-sm bg-[var(--accent-soft)] px-3 py-2 text-sm leading-relaxed text-[var(--color-text-primary)]">{texto}</p>
          </div>
          <p className="m-0 mt-2 text-caption text-[var(--color-text-tertiary)]">É assim que o Teo vai responder quando você perguntar o que precisa de você.</p>
        </div>
        {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}
        <Button variant="primary" loading={salvando} onClick={salvar}>
          Salvar
        </Button>
      </aside>
    </div>
  );
}
