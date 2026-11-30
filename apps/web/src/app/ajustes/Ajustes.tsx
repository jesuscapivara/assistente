"use client";

import { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input } from "ui";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { MARCA } from "@/lib/marca";
import { LadrilhoIcone } from "@/componentes/marca/Logos";

export interface DadosAjustes {
  vigias: { id: number; nome: string | null; email_assunto: string; motivo: string; origem: string; criado_em: string; expira_em: string; email_conversa: string | null }[];
  importantes: { jid: string; nome: string; importancia: string }[];
  pastas: { padrao?: "drive" | "onedrive"; drive?: string; onedrive?: string; local?: string; automatico?: boolean };
  webhook: string | null;
  acoes: { ferramenta: string; resumo: string; permissao: string; ok: boolean; criado_em: string }[];
}

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** O selo mostra o que a pessoa escolheu, não o nome interno do nível. */
const NIVEL: Record<string, string> = { importante: "importante", silenciar: "silenciada" };

async function postar(caminho: string, corpo: unknown) {
  const r = await fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).catch(() => null);
  return { ok: Boolean(r?.ok), j: ((await r?.json().catch(() => null)) ?? {}) as Record<string, unknown> };
}

export function Ajustes({ inicial }: { inicial: DadosAjustes }) {
  const [d, setD] = useState(inicial);
  const recarregar = async () => {
    const r = await fetch("/api/teo/ajustes", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setD(await r.json());
  };

  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 [&>*]:min-w-0">
      <Vigias d={d} recarregar={recarregar} />
      <Importantes d={d} recarregar={recarregar} />
      {/* Pastas e webhook quase ninguém mexe: ficam recolhidos para não assustar quem é leigo. */}
      <details className="group rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] lg:col-span-2" open={Boolean(d.webhook)}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 items-center gap-3">
            <LadrilhoIcone icone={SlidersHorizontal} tom="neutro" tamanho="sm" />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[var(--color-text-primary)]">Avançado</span>
              <span className="block text-caption text-[var(--color-text-secondary)]">Pastas dos arquivos e webhook para automação. Não precisa mexer.</span>
            </span>
          </span>
          <ChevronDown size={16} aria-hidden className="shrink-0 text-[var(--color-text-tertiary)] transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-1 items-start gap-3 px-4 pb-4 lg:grid-cols-2 [&>*]:min-w-0">
          <PastasDeArquivo d={d} />
          <Webhook atual={d.webhook} recarregar={recarregar} />
        </div>
      </details>
    </div>
  );
}

function Vigias({ d, recarregar }: { d: DadosAjustes; recarregar: () => Promise<void> }) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Esperando resposta</CardTitle>
          <CardSubtitle>Conversas e e-mails que o {MARCA.nome} vigia: você recebe o aviso quando responderem. Todo envio fica vigiado 48 h.</CardSubtitle>
        </div>
        <Badge>{d.vigias.length}</Badge>
      </CardHeader>
      <CardBody>
        {d.vigias.length ? (
          <div className="flex flex-col gap-2">
            {d.vigias.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-[var(--color-text-primary)]">
                    {v.email_conversa ? `📧 ${v.email_assunto}` : v.nome}
                    {v.motivo ? <span className="text-[var(--color-text-secondary)]"> · {v.motivo}</span> : null}
                  </p>
                  <p className="text-caption text-[var(--color-text-secondary)]">
                    desde {quando(v.criado_em)} · até {quando(v.expira_em)}
                    {v.origem === "envio" ? " · depois de um envio" : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await postar("/api/teo/ajustes/vigia/parar", { id: v.id });
                    await recarregar();
                  }}
                >
                  Parar
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">Nada vigiado agora. Peça ao seu agente: “me avisa quando Fulano responder”.</p>
        )}
      </CardBody>
    </Card>
  );
}

function Importantes({ d, recarregar }: { d: DadosAjustes; recarregar: () => Promise<void> }) {
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<{ jid: string; nome: string; importancia: string }[]>([]);
  async function procurar(t: string) {
    setBusca(t);
    if (t.trim().length < 2) return setAchados([]);
    const r = await fetch(`/api/teo/ajustes/contatos?busca=${encodeURIComponent(t)}`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setAchados(await r.json());
  }
  async function marcar(jid: string, nivel: string) {
    await postar("/api/teo/ajustes/importancia", { jid, nivel });
    setBusca("");
    setAchados([]);
    await recarregar();
  }
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Pessoas importantes</CardTitle>
          <CardSubtitle>
            Importante: avisa a qualquer mensagem (WhatsApp e e-mail) e quando ela espera você há mais de 3 h. Silenciada: fica fora dos avisos de
            urgência.
          </CardSubtitle>
        </div>
      </CardHeader>
      <CardBody>
        <div className="flex flex-col gap-2">
          {d.importantes.map((p) => (
            <div key={p.jid} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2">
              <p className="text-sm text-[var(--color-text-primary)]">
                {p.nome} <Badge variant={p.importancia === "importante" ? "success" : "neutral"}>{NIVEL[p.importancia] ?? p.importancia}</Badge>
              </p>
              <Button variant="ghost" size="sm" onClick={() => marcar(p.jid, "normal")}>
                Tirar
              </Button>
            </div>
          ))}
          <Input label="Adicionar" placeholder="Nome do contato" value={busca} onChange={(e) => procurar(e.target.value)} fullWidth />
          {achados.map((c) => (
            <div key={c.jid} className="flex items-center justify-between gap-3 px-1">
              <span className="text-sm">{c.nome}</span>
              <span className="flex gap-1">
                <Button size="sm" onClick={() => marcar(c.jid, "importante")}>
                  Importante
                </Button>
                <Button size="sm" variant="ghost" onClick={() => marcar(c.jid, "silenciar")}>
                  Silenciar
                </Button>
              </span>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

function PastasDeArquivo({ d }: { d: DadosAjustes }) {
  const [p, setP] = useState(d.pastas);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  async function salvar() {
    const { ok, j } = await postar("/api/teo/ajustes/pastas", p);
    setMsg(ok ? { tipo: "ok", texto: "Salvo." } : { tipo: "erro", texto: String(j.erro ?? "Não deu certo.") });
  }
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Arquivos</CardTitle>
          <CardSubtitle>
            Onde o agente salva os arquivos das conversas. Use {"{contato}"}, {"{tipo}"}, {"{ano}"} e {"{mes}"} na pasta. Nada fica guardado no {MARCA.nome}.
          </CardSubtitle>
        </div>
      </CardHeader>
      <CardBody>
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm">
            Destino padrão
            <select
              value={p.padrao ?? ""}
              onChange={(e) => setP({ ...p, padrao: (e.target.value || undefined) as DadosAjustes["pastas"]["padrao"] })}
              className="h-9 rounded-lg border border-[var(--color-border)] bg-transparent px-2"
            >
              <option value="">—</option>
              <option value="drive">Google Drive</option>
              <option value="onedrive">OneDrive</option>
            </select>
          </label>
          <Input label="Pasta no Google Drive" placeholder={`${MARCA.nome}/{contato}`} value={p.drive ?? ""} onChange={(e) => setP({ ...p, drive: e.target.value })} fullWidth />
          <Input label="Pasta no OneDrive" placeholder={`${MARCA.nome}/{contato}`} value={p.onedrive ?? ""} onChange={(e) => setP({ ...p, onedrive: e.target.value })} fullWidth />
          <Input
            label="Pasta no computador (para o agente que roda nele)"
            placeholder={`C:\\Users\\voce\\Documentos\\${MARCA.nome}`}
            value={p.local ?? ""}
            onChange={(e) => setP({ ...p, local: e.target.value })}
            fullWidth
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(p.automatico)} onChange={(e) => setP({ ...p, automatico: e.target.checked })} />
            Salvar sozinho, no destino padrão, todo arquivo que chegar nas conversas
          </label>
          {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}
          <div>
            <Button size="sm" onClick={salvar}>
              Salvar
            </Button>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

function Webhook({ atual, recarregar }: { atual: string | null; recarregar: () => Promise<void> }) {
  const [url, setUrl] = useState(atual ?? "");
  const [segredo, setSegredo] = useState("");
  const [erro, setErro] = useState("");
  async function salvar(valor: string) {
    setErro("");
    const { ok, j } = await postar("/api/teo/ajustes/webhook", { url: valor });
    if (!ok) return setErro(String(j.erro ?? "Não deu certo."));
    setSegredo(String(j.segredo ?? ""));
    await recarregar();
  }
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Webhook</CardTitle>
          <CardSubtitle>
            Para automação (n8n, Make, um robô seu): o {MARCA.nome} manda cada aviso para este endereço, assinado no cabeçalho X-Teo-Assinatura. Só https
            público. O texto das mensagens vai junto.
          </CardSubtitle>
        </div>
        {atual ? <Badge variant="success">Ligado</Badge> : null}
      </CardHeader>
      <CardBody>
        <div className="flex flex-col gap-2">
          <Input label="Endereço" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} fullWidth />
          {segredo ? <Aviso tipo="ok">Segredo da assinatura (copie agora, não aparece de novo): {segredo}</Aviso> : null}
          {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => salvar(url)}>
              Salvar
            </Button>
            {atual ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  setUrl("");
                  setSegredo("");
                  await salvar("");
                }}
              >
                Desligar
              </Button>
            ) : null}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

