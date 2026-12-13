"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input, cn } from "ui";
import { Sparkles, Terminal } from "lucide-react";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import type { Agentes } from "@/lib/tipos";
import { PERMISSOES, rotuloDaPermissao, type Permissao } from "@/lib/permissoes";

const data = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }) : "nunca";

function Copiar({ texto, rotulo = "Copiar" }: { texto: string; rotulo?: string }) {
  const [feito, setFeito] = useState<"" | "ok" | "falhou">("");
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        // Sem permissão (ou fora de https) o navegador recusa: avisa para copiar à mão.
        const ok = await navigator.clipboard?.writeText(texto).then(() => true, () => false);
        setFeito(ok ? "ok" : "falhou");
        setTimeout(() => setFeito(""), ok ? 1500 : 4000);
      }}
    >
      {feito === "ok" ? "Copiado" : feito === "falhou" ? "Não copiou: selecione e copie à mão" : rotulo}
    </Button>
  );
}

type Qual = "claude" | "chatgpt" | "code" | "outro";

const AGENTES: { id: Qual; nome: string; visual: React.ReactNode }[] = [
  { id: "claude", nome: "Claude", visual: <LogoMarca marca="claude" tamanho="sm" /> },
  { id: "chatgpt", nome: "ChatGPT", visual: <LogoMarca marca="chatgpt" tamanho="sm" /> },
  { id: "code", nome: "Claude Code", visual: <LadrilhoIcone icone={Terminal} tom="neutro" tamanho="sm" /> },
  { id: "outro", nome: "Outro", visual: <LadrilhoIcone icone={Sparkles} tom="acento" tamanho="sm" /> },
];

/**
 * O agente de IA da pessoa (Claude, ChatGPT, Claude Code ou outro MCP): o passo a passo de
 * cada um, quem está ligado, revogar e a chave pessoal (em "Avançado", porque quase ninguém
 * precisa). A lista se atualiza sozinha: a autorização acontece na aba do agente, e a página
 * que usa este cartão roda o `AtualizarSozinho`, que traz o `inicial` novo.
 */
export function ConexaoAgentes({ inicial, habilitado, completo = false }: { inicial: Agentes; habilitado: boolean; completo?: boolean }) {
  const [agentes, setAgentes] = useState(inicial);
  const [qual, setQual] = useState<Qual>("claude");
  const [rotulo, setRotulo] = useState("");
  const [permissao, setPermissao] = useState<Permissao>("enviar");
  const [chave, setChave] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const comando = `claude mcp add --transport http teo ${agentes.endereco}`;

  // A página trouxe o estado novo (o agente autorizou em outra aba): vale o do servidor.
  useEffect(() => setAgentes(inicial), [inicial]);

  async function recarregar() {
    const r = await fetch("/api/teo/agentes", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setAgentes(await r.json());
  }

  const [revogando, setRevogando] = useState("");
  const [erroRevogar, setErroRevogar] = useState("");

  async function revogar(id: string, nome: string) {
    if (!window.confirm(`Desligar ${nome} do Teo? Ele deixa de ver e de mexer no seu Teo até você ligar de novo.`)) return;
    setErroRevogar("");
    setRevogando(id);
    try {
      const r = await fetch("/api/teo/agentes/revogar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => null);
      if (!r?.ok) setErroRevogar("Não consegui desligar agora. Tente de novo em instantes.");
      await recarregar();
    } finally {
      setRevogando("");
    }
  }

  async function criarChave(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const r = await fetch("/api/teo/agentes/chave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotulo, permissao }),
    }).catch(() => null);
    setEnviando(false);
    const j = (await r?.json().catch(() => null)) as { chave?: string; erro?: string } | null;
    if (!r?.ok || !j?.chave) return setErro(j?.erro ?? "Não deu certo agora.");
    setChave(j.chave);
    setRotulo("");
    await recarregar();
  }

  const endereco = (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{agentes.endereco}</code>
      <Copiar texto={agentes.endereco} rotulo="Copiar endereço" />
    </div>
  );

  const passos: Record<Qual, React.ReactNode[]> = {
    claude: [
      <>
        Abra o{" "}
        <a className="underline" href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer">
          Claude › Configurações › Conectores
        </a>{" "}
        (na web; depois vale no celular também).
      </>,
      <>Clique em “Adicionar conector personalizado”, dê o nome “Teo” e cole o endereço acima.</>,
      <>Clique em Conectar e autorize com esta mesma conta do Teo.</>,
    ],
    // Caminho oficial da OpenAI desde 2026 (developers.openai.com/plugins/deploy/connect-chatgpt): a página
    // de Plugins do ChatGPT, não mais Configurações › Modo desenvolvedor › Criar (era o que travava as pessoas).
    chatgpt: [
      <>
        Abra os{" "}
        <a className="underline" href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">
          Plugins do ChatGPT
        </a>{" "}
        (no computador), clique no “+” e em “Add custom MCP server”.
      </>,
      <>Dê o nome “Teo”, cole o endereço acima, escolha OAuth, confirme o aviso e clique em “Create as a plugin”.</>,
      <>Instale, autorize com esta mesma conta do Teo e, numa conversa nova, digite @ e escolha o Teo.</>,
      <>
        Não apareceu “Add custom MCP server”? Em Configurações › Apps e conectores › Avançado, ligue o Modo desenvolvedor e tente de novo.
        Conta de empresa: o administrador precisa liberar.
      </>,
    ],
    code: [
      <>No terminal, rode o comando abaixo.</>,
      <>
        No Claude Code, digite <code>/mcp</code>, escolha “teo” e autorize com esta mesma conta do Teo.
      </>,
    ],
    outro: [
      <>No app ou cliente do seu agente, procure “servidor MCP remoto” (ou “conector personalizado”) e cole o endereço acima.</>,
      <>Autorize com esta mesma conta do Teo quando o navegador abrir.</>,
      <>Se ele pedir um cabeçalho Authorization em vez de abrir o navegador, crie uma chave pessoal em Avançado, aqui embaixo.</>,
    ],
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 items-start gap-3">
          <LadrilhoIcone icone={Sparkles} tom="acento" tamanho="lg" />
          <div className="min-w-0">
          <CardTitle>Seu agente de IA</CardTitle>
          <CardSubtitle>
            {completo
              ? "Opcional no Completo: o Teo já responde no grupo dele. Ligue o Claude ou o ChatGPT se quiser conversar com o Teo por lá também. Nada sai sem o seu sim."
              : "O Teo é a memória e as mãos; o cérebro é o seu agente, no plano que você já tem. É nele que você conversa com o Teo. Nada sai sem o seu sim."}
          </CardSubtitle>
          </div>
        </div>
        {agentes.conexoes.length ? (
          <Badge variant="success">{agentes.conexoes.length} ligado{agentes.conexoes.length > 1 ? "s" : ""}</Badge>
        ) : completo ? (
          <Badge>Opcional</Badge>
        ) : (
          <Badge variant="warning">Falta ligar</Badge>
        )}
      </CardHeader>
      <CardBody>
        {!habilitado ? (
          <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {erroRevogar ? <Aviso tipo="erro">{erroRevogar}</Aviso> : null}
            {agentes.conexoes.length ? (
              <div className="flex flex-col gap-2">
                {agentes.conexoes.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-[var(--color-text-primary)]">
                        {c.rotulo} {c.chave ? <span className="text-[var(--color-text-secondary)]">· chave pessoal</span> : null}
                      </p>
                      <p className="text-caption text-[var(--color-text-secondary)]">
                        {rotuloDaPermissao(c.permissao)} · desde {data(c.criado_em)} · último uso {data(c.usado_em)}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" loading={revogando === c.id} onClick={() => void revogar(c.id, c.rotulo)}>
                      Revogar
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm text-[var(--color-text-secondary)]">
                <span className="relative flex size-2.5 shrink-0">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--color-primary)] opacity-60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-[var(--color-primary)]" />
                </span>
                Esperando o seu agente se conectar. Esta tela muda sozinha quando ele autorizar.
              </p>
            )}

            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">{agentes.conexoes.length ? "Ligar outro agente" : "Qual você usa?"}</p>
              <div role="tablist" className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {AGENTES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="tab"
                    aria-selected={qual === a.id}
                    onClick={() => setQual(a.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors",
                      qual === a.id
                        ? "border-[var(--color-primary)] bg-[var(--color-surface)] font-medium text-[var(--color-text-primary)] ring-1 ring-[var(--color-primary)]"
                        : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]",
                    )}
                  >
                    {a.visual}
                    {a.nome}
                  </button>
                ))}
              </div>
              {endereco}
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[var(--color-text-secondary)]">
                {passos[qual].map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ol>
              {qual === "code" ? (
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{comando}</code>
                  <Copiar texto={comando} rotulo="Copiar comando" />
                </div>
              ) : null}
            </div>

            <details className="rounded-lg border border-[var(--color-border)] px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium text-[var(--color-text-primary)]">Avançado: chave pessoal</summary>
              <form onSubmit={criarChave} className="mt-2 flex flex-col gap-2" noValidate>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Para scripts e agentes que usam o cabeçalho <code>Authorization: Bearer</code> em vez de autorização pelo navegador.
                </p>
                {chave ? (
                  <div className="flex flex-col gap-2">
                    <Aviso tipo="ok">Copie agora: ela não aparece de novo.</Aviso>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 truncate rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{chave}</code>
                      <Copiar texto={chave} />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-40 flex-1">
                      <Input label="Para que é" placeholder="Meu notebook" value={rotulo} onChange={(e) => setRotulo(e.target.value)} fullWidth />
                    </div>
                    <label className="flex flex-col gap-1 text-sm text-[var(--color-text-primary)]">
                      Pode
                      <select
                        value={permissao}
                        onChange={(e) => setPermissao(e.target.value as Permissao)}
                        className="h-10 rounded-lg border border-[var(--color-border)] bg-transparent px-2 text-sm"
                      >
                        {PERMISSOES.map((p) => (
                          <option key={p.valor} value={p.valor}>
                            {p.titulo}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button type="submit" variant="secondary" loading={enviando}>
                      Criar chave
                    </Button>
                  </div>
                )}
                {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
              </form>
            </details>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
