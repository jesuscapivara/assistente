"use client";

import { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import type { Agentes } from "@/lib/tipos";
import { PERMISSOES, rotuloDaPermissao, type Permissao } from "@/lib/permissoes";

const data = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "nunca";

function Copiar({ texto }: { texto: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(texto);
        setFeito(true);
        setTimeout(() => setFeito(false), 1500);
      }}
    >
      {feito ? "Copiado" : "Copiar"}
    </Button>
  );
}

/** Claude, Claude Code e outros agentes MCP: como ligar, quem está ligado, revogar, chave. */
export function ConexaoAgentes({ inicial, habilitado }: { inicial: Agentes; habilitado: boolean }) {
  const [agentes, setAgentes] = useState(inicial);
  const [rotulo, setRotulo] = useState("");
  const [permissao, setPermissao] = useState<Permissao>("enviar");
  const [chave, setChave] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const comando = `claude mcp add --transport http teo ${agentes.endereco}`;

  async function recarregar() {
    const r = await fetch("/api/teo/agentes", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setAgentes(await r.json());
  }

  async function revogar(id: string) {
    await fetch("/api/teo/agentes/revogar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    await recarregar();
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

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Seu agente de IA (obrigatório)</CardTitle>
          <CardSubtitle>
            O Teo é a memória e as mãos; o cérebro é o seu agente: Claude, ChatGPT, Gemini ou qualquer um compatível com MCP, no seu próprio
            plano. É por ele que você conversa com o Teo, pergunta e pede. Nada sai sem o seu sim.
          </CardSubtitle>
        </div>
        {agentes.conexoes.length ? (
          <Badge variant="success">{agentes.conexoes.length} ligado{agentes.conexoes.length > 1 ? "s" : ""}</Badge>
        ) : (
          <Badge variant="warning">Falta ligar</Badge>
        )}
      </CardHeader>
      <CardBody>
        {!habilitado ? (
          <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">Endereço do servidor</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{agentes.endereco}</code>
                <Copiar texto={agentes.endereco} />
              </div>
              <ul className="list-disc pl-5 text-sm text-[var(--color-text-secondary)]">
                <li>
                  <strong>claude.ai</strong> (web e celular): Configurações › Conectores › Adicionar conector personalizado, cole o endereço e
                  autorize nesta conta.
                </li>
                <li>
                  <strong>Claude Code</strong>: rode o comando abaixo e, no Claude Code, <code>/mcp</code> para autorizar.
                </li>
                <li>
                  <strong>ChatGPT, Gemini e outros</strong>: em qualquer app ou cliente que aceite servidor MCP remoto, cole o endereço e
                  autorize nesta conta. Se ele pedir um cabeçalho <code>Authorization</code> em vez de autorização pelo navegador, use uma
                  chave pessoal (abaixo).
                </li>
              </ul>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{comando}</code>
                <Copiar texto={comando} />
              </div>
            </div>

            {agentes.conexoes.length ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Ligados agora</p>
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
                    <Button variant="ghost" size="sm" onClick={() => revogar(c.id)}>
                      Revogar
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}

            <form onSubmit={criarChave} className="flex flex-col gap-2" noValidate>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">Chave pessoal</p>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Para scripts e agentes que usam o cabeçalho <code>Authorization: Bearer</code> em vez de autorização pelo navegador.
              </p>
              {chave ? (
                <div className="flex flex-col gap-2">
                  <Aviso tipo="ok">Copie agora: ela não aparece de novo.</Aviso>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{chave}</code>
                    <Copiar texto={chave} />
                  </div>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <div className="flex-1">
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
          </div>
        )}
      </CardBody>
    </Card>
  );
}
