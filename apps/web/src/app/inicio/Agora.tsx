"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Input } from "ui";
import { EmptyState, Panel, PanelBody } from "@/componentes/casca";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { agir, haQuanto, horario, pedacosWhatsapp, type DadosAgora } from "@/lib/app";
import { MARCA } from "@/lib/marca";

/** Abre a conversa no WhatsApp do próprio aparelho (número do jid). */
const noWhatsapp = (jid: string) => `https://wa.me/${jid.split("@")[0]}`;

/**
 * A tela "Agora": só o que precisa do dono, em cartões, cada um resolvido em um toque. É
 * onde a notificação de aviso leva. Sem linha do tempo, gráfico ou lista longa.
 */
export function Agora({ d }: { d: DadosAgora }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  async function fazer(chave: string, campos: Record<string, string | number | undefined>, sucesso: string) {
    setOcupado(chave);
    setMsg(null);
    const r = await agir(campos);
    setOcupado("");
    setMsg(r.ok ? { tipo: "ok", texto: r.mensagem && !r.mensagem.startsWith("Feito.") ? r.mensagem : sucesso } : { tipo: "erro", texto: r.mensagem });
    router.refresh();
  }

  const nada = !d.rascunhos.length && !d.esperando.length && !d.compromissos.length && !d.respostas.length;

  return (
    <div className="flex flex-col gap-6">
      {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}
      {d.pausada ? (
        <Aviso tipo="erro">
          A autonomia está pausada: nada sai sozinho.{" "}
          <button className="underline" onClick={() => fazer("retoma", { acao: "retoma" }, "Autonomia retomada.")}>
            Retomar
          </button>
        </Aviso>
      ) : null}

      {nada ? (
        <EmptyState limao title="Tudo em dia." hint={`Ninguém esperando você, nada para aprovar. O ${MARCA.nome} avisa quando algo pedir a sua atenção.`} />
      ) : null}

      {/* No monitor largo, duas colunas: à esquerda o que pede ação sua agora, à direita o
          que acompanhar. No celular, uma só, na mesma ordem. */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] [&>*]:min-w-0">
      <div className="flex flex-col gap-6">
      {d.rascunhos.length ? (
        <Secao titulo="Para aprovar" contagem={d.rascunhos.length} largo>
          {d.rascunhos.map((r) => (
            <Rascunho key={r.id} r={r} ocupado={ocupado} fazer={fazer} />
          ))}
        </Secao>
      ) : null}

      {d.respostas.length ? (
        <Secao titulo="Responderam" contagem={d.respostas.length} largo>
          <Cartao>
            <ul className="flex flex-col divide-y divide-[var(--color-border)]">
              {d.respostas.map((v) => (
                <li key={v.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                  <Linha nome={v.nome} meta={haQuanto(v.respondido_em)} />
                  {v.texto ? (
                    <p className="line-clamp-2 text-sm text-[var(--color-text-primary)]">
                      <Formatado texto={v.texto} />
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-x-3 text-caption text-[var(--color-text-secondary)]">
                    {v.motivo ? <span>Você esperava: {v.motivo}</span> : null}
                    <a className="font-medium text-[var(--color-text-primary)] underline" href={noWhatsapp(v.jid)} target="_blank" rel="noreferrer">
                      Abrir no WhatsApp
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </Cartao>
        </Secao>
      ) : null}

      </div>
      <div className="flex flex-col gap-6">
      {d.esperando.length ? (
        <Secao titulo="Esperando você" contagem={d.esperando.length} largo>
          {d.esperando.map((e) => (
            <Cartao key={e.jid}>
              <Linha nome={e.nome} meta={haQuanto(e.quando)} />
              <p className="line-clamp-3 text-sm text-[var(--color-text-secondary)]">{e.situacao || <Formatado texto={`"${e.ultima.slice(0, 160)}"`} />}</p>
              <Acoes>
                <Button size="sm" loading={ocupado === `r${e.jid}`} onClick={() => fazer(`r${e.jid}`, { acao: "responder", jid: e.jid }, "Rascunho pronto: ele aparece aqui para aprovar.")}>
                  Preparar resposta
                </Button>
                <Button size="sm" variant="ghost" onClick={() => fazer(`ok${e.jid}`, { acao: "pendencia", tipo: "espera", jid: e.jid, titulo: e.nome, verbo: "resolvi" }, "Tirei da lista.")}>
                  Já resolvi
                </Button>
                <Button size="sm" variant="ghost" onClick={() => fazer(`ad${e.jid}`, { acao: "pendencia", tipo: "espera", jid: e.jid, titulo: e.nome, verbo: "adia", quando: "amanhã" }, "Volta amanhã.")}>
                  Amanhã
                </Button>
              </Acoes>
            </Cartao>
          ))}
        </Secao>
      ) : null}

      {d.compromissos.length ? (
        <Secao titulo="Seus compromissos de hoje" contagem={d.compromissos.length} largo>
          {d.compromissos.map((k) => (
            <Cartao key={k.id}>
              <Linha nome={k.descricao} meta={horario(k.quando)} />
              {k.nome ? <p className="text-caption text-[var(--color-text-secondary)]">Com {k.nome}</p> : null}
              <Acoes>
                <Button size="sm" variant="secondary" loading={ocupado === `f${k.id}`} onClick={() => fazer(`f${k.id}`, { acao: "feito", id: k.id }, "Marcado como feito.")}>
                  Feito
                </Button>
                <Button size="sm" variant="ghost" onClick={() => fazer(`i${k.id}`, { acao: "ignora", id: k.id }, "Descartado.")}>
                  Não era compromisso
                </Button>
              </Acoes>
            </Cartao>
          ))}
        </Secao>
      ) : null}

      {d.aguardo.length ? (
        <Secao titulo="Você espera deles" contagem={d.aguardo.length} largo>
          <Cartao>
            <ul className="flex flex-col divide-y divide-[var(--color-border)] text-sm">
              {d.aguardo.map((a) => {
                // Mais de duas semanas: provavelmente esquecido dos dois lados; vale cobrar ou tirar.
                const antigo = a.desde ? Date.now() - new Date(a.desde).getTime() > 14 * 86400_000 : false;
                return (
                  <li key={a.jid} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <strong className="text-[var(--color-text-primary)]">{a.nome}</strong>
                      <span className="block text-[var(--color-text-secondary)]">{a.o_que}</span>
                    </span>
                    <span className={`shrink-0 text-caption ${antigo ? "font-medium text-[var(--color-warning-text,#b45309)]" : "text-[var(--color-text-secondary)]"}`}>
                      {haQuanto(a.desde)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Cartao>
        </Secao>
      ) : null}
      </div>
      </div>
    </div>
  );
}

function Rascunho({
  r,
  ocupado,
  fazer,
}: {
  r: DadosAgora["rascunhos"][number];
  ocupado: string;
  fazer: (chave: string, campos: Record<string, string | number | undefined>, sucesso: string) => Promise<void>;
}) {
  const [ajustando, setAjustando] = useState(false);
  const [inteiro, setInteiro] = useState(false);
  const [instrucao, setInstrucao] = useState("");
  return (
    <Cartao>
      <Linha nome={`Para ${r.nome}`} meta={haQuanto(r.criado_em)} />
      {r.ultima_dele ? (
        <p className="line-clamp-2 text-caption text-[var(--color-text-secondary)]">
          Última mensagem: “<Formatado texto={r.ultima_dele.slice(0, 200)} />”
        </p>
      ) : null}
      <div className="rounded-xl bg-[var(--color-surface-hover)] px-3 py-2 text-sm whitespace-pre-wrap [overflow-wrap:anywhere] text-[var(--color-text-primary)]">
        {r.anexo ? <span className="mb-1 block text-caption">📎 {r.anexo}</span> : null}
        <div className={inteiro ? "" : "line-clamp-6"}>
          <Formatado texto={r.texto} />
        </div>
        {r.texto.split("\n").length > 6 || r.texto.length > 420 ? (
          <button className="mt-1 text-caption font-medium underline" onClick={() => setInteiro(!inteiro)}>
            {inteiro ? "ver menos" : "ver tudo"}
          </button>
        ) : null}
      </div>
      {r.enviar_em ? (
        <p className="text-caption text-[var(--color-text-secondary)]">Sai sozinho {horario(r.enviar_em)}, se você não vetar.</p>
      ) : null}
      {r.risco === "alto" ? <Badge variant="warning">Atenção: {r.motivo_risco || "assunto sensível"}</Badge> : null}
      {ajustando ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (instrucao.trim()) void fazer(`a${r.id}`, { acao: "ajustar", id: r.id, instrucao }, "Ajustado: confira o texto novo.");
            setAjustando(false);
          }}
        >
          <div className="flex-1">
            <Input label="O que mudar" placeholder="mais curto, sem prometer prazo…" value={instrucao} onChange={(e) => setInstrucao(e.target.value)} fullWidth />
          </div>
          <Button size="sm" type="submit">
            Ajustar
          </Button>
        </form>
      ) : (
        <Acoes>
          <Button size="sm" loading={ocupado === `e${r.id}`} onClick={() => fazer(`e${r.id}`, { acao: "enviar", id: r.id }, "Enviado.")}>
            Enviar
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAjustando(true)}>
            Ajustar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fazer(`d${r.id}`, { acao: "descartar", id: r.id }, "Descartado: não sai.")}>
            {r.enviar_em ? "Vetar" : "Descartar"}
          </Button>
        </Acoes>
      )}
    </Cartao>
  );
}

/** Texto com a marcação do WhatsApp (*negrito*, _itálico_) e o áudio como 🎙️. */
function Formatado({ texto }: { texto: string }) {
  return (
    <>
      {pedacosWhatsapp(texto).map((p, i) => (p.b ? <strong key={i}>{p.t}</strong> : p.i ? <em key={i}>{p.t}</em> : <span key={i}>{p.t}</span>))}
    </>
  );
}

function Secao({ titulo, contagem, largo, children }: { titulo: string; contagem: number; largo?: boolean; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-mono text-caption tracking-[.08em] text-[var(--color-text-secondary)] uppercase">
        {titulo} · {contagem}
      </h2>
      <div className={largo ? "flex flex-col gap-2" : "grid gap-2 md:grid-cols-2"}>{children}</div>
    </section>
  );
}

function Cartao({ children }: { children: React.ReactNode }) {
  return (
    <Panel padding="none">
      <PanelBody>
        <div className="flex flex-col gap-2 p-4">{children}</div>
      </PanelBody>
    </Panel>
  );
}

function Linha({ nome, meta }: { nome: string; meta: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{nome}</p>
      <span className="shrink-0 text-caption text-[var(--color-text-secondary)]">{meta}</span>
    </div>
  );
}


function Acoes({ children }: { children: React.ReactNode }) {
  return <div className="mt-1 flex flex-wrap items-center gap-2">{children}</div>;
}
