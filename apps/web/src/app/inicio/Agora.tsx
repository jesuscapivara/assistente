"use client";

/**
 * A tela "Agora": só o que precisa do dono, em cards, cada um resolvido em um toque. É onde a
 * notificação de aviso leva. Repaginada em 29/11/2026 (Lucas: deixar o Teo mais atrativo): no
 * topo, contadores coloridos que também filtram; cada card com a inicial da pessoa, a etiqueta do
 * tipo e o tempo; botões grandes no celular; e o orçamento sem resposta como card próprio.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Briefcase, CalendarCheck, Hourglass, MailCheck, MessageCircleReply, type LucideIcon } from "lucide-react";
import { Badge, Button, Input } from "ui";
import { EmptyState } from "@/componentes/casca";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { agir, haQuanto, horario, pedacosWhatsapp, type DadosAgora, type MarcaDoPerfil } from "@/lib/app";
import { SeloDoPerfil } from "@/componentes/perfis/SeloDoPerfil";

/** Abre a conversa no WhatsApp do próprio aparelho (número do jid). */
const noWhatsapp = (jid: string) => `https://wa.me/${jid.split("@")[0]}`;
/** Só o jid de número vira link: o @lid não é telefone e o wa.me abriria uma conversa errada. */
const temNumero = (jid: string) => jid.endsWith("@s.whatsapp.net");

type Tom = "acento" | "ok" | "info" | "alerta" | "neutro";
type Filtro = "tudo" | "aprovar" | "esperando" | "orcamentos" | "hoje" | "responderam";
type Fazer = (chave: string, campos: Record<string, string | number | undefined>, sucesso: string) => Promise<void>;

const TIPOS: Record<Exclude<Filtro, "tudo">, { rotulo: string; curto: string; Icone: LucideIcon; tom: Tom }> = {
  aprovar: { rotulo: "Para aprovar", curto: "Rascunho", Icone: MailCheck, tom: "acento" },
  esperando: { rotulo: "Esperando você", curto: "Esperando", Icone: Hourglass, tom: "alerta" },
  orcamentos: { rotulo: "Orçamentos parados", curto: "Orçamento", Icone: Briefcase, tom: "neutro" },
  hoje: { rotulo: "Para hoje", curto: "Compromisso", Icone: CalendarCheck, tom: "info" },
  responderam: { rotulo: "Responderam", curto: "Respondeu", Icone: MessageCircleReply, tom: "ok" },
};

const LEMBRETE_ORCAMENTO =
  "Lembrar com gentileza do orçamento ou proposta que mandei e ficou sem resposta: perguntar se ficou alguma dúvida ou se posso ajudar a decidir, sem soar insistente e sem mudar valor nem prazo.";

export function Agora({ d }: { d: DadosAgora }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("tudo");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const fazer: Fazer = async (chave, campos, sucesso) => {
    setOcupado(chave);
    setMsg(null);
    const r = await agir(campos);
    setOcupado("");
    setMsg(r.ok ? { tipo: "ok", texto: r.mensagem && !r.mensagem.startsWith("Feito.") ? r.mensagem : sucesso } : { tipo: "erro", texto: r.mensagem });
    router.refresh();
  };

  const orcamentos = d.orcamentos ?? [];
  const contagem: Record<Exclude<Filtro, "tudo">, number> = {
    aprovar: d.rascunhos.length,
    esperando: d.esperando.length,
    orcamentos: orcamentos.length,
    hoje: d.compromissos.length,
    responderam: d.respostas.length,
  };
  const total = Object.values(contagem).reduce((a, b) => a + b, 0);
  const ver = (f: Exclude<Filtro, "tudo">) => contagem[f] > 0 && (filtro === "tudo" || filtro === f);

  return (
    <div className="flex flex-col gap-5">
      {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}
      {d.pausada ? (
        <Aviso tipo="erro">
          A autonomia está pausada: nada sai sozinho.{" "}
          <button className="underline" onClick={() => fazer("retoma", { acao: "retoma" }, "Autonomia retomada.")}>
            Retomar
          </button>
        </Aviso>
      ) : null}

      {total === 0 ? (
        <EmptyState limao title="Tudo em dia." hint="Ninguém esperando você, nada para aprovar. O Teo avisa quando algo pedir a sua atenção." />
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {(Object.keys(TIPOS) as Exclude<Filtro, "tudo">[]).map((f) => {
            const t = TIPOS[f];
            const ativo = filtro === f;
            const vazio = contagem[f] === 0;
            return (
              <button
                key={f}
                type="button"
                disabled={vazio}
                aria-pressed={ativo}
                onClick={() => setFiltro(ativo ? "tudo" : f)}
                className={`flex items-center gap-2.5 rounded-[var(--radius-lg)] border-2 bg-[var(--color-surface)] p-3 text-left transition-all ${
                  ativo ? "border-[var(--color-primary)] shadow-sm" : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]"
                } ${vazio ? "opacity-45" : "cursor-pointer"}`}
              >
                <LadrilhoIcone icone={t.Icone} tom={t.tom} tamanho="sm" />
                <span className="min-w-0">
                  <span className="block text-2xl leading-none font-light tracking-tight text-[var(--color-text-primary)]">{contagem[f]}</span>
                  <span className="block truncate text-caption text-[var(--color-text-secondary)]">{t.rotulo}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        {filtro !== "tudo" ? (
          <button className="self-start text-caption text-[var(--color-text-secondary)] underline" onClick={() => setFiltro("tudo")}>
            Ver tudo
          </button>
        ) : null}

        {ver("aprovar") ? d.rascunhos.map((r) => <Rascunho key={`r${r.perfil ?? ""}${r.id}`} r={r} ocupado={ocupado} fazer={fazer} />) : null}

        {ver("responderam")
          ? d.respostas.map((v) => (
              <Card key={`v${v.perfil ?? ""}${v.id}`} tipo="responderam" nome={v.nome} meta={haQuanto(v.respondido_em)} marca={v}>
                {v.texto ? (
                  <p className="line-clamp-3 text-sm text-[var(--color-text-primary)]">
                    <Formatado texto={v.texto} />
                  </p>
                ) : null}
                {v.motivo ? <p className="text-caption text-[var(--color-text-secondary)]">Você esperava: {v.motivo}</p> : null}
                {temNumero(v.jid) ? (
                  <Acoes>
                    <a
                      className="inline-flex items-center justify-center rounded-full bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-on-primary,#0b0b0b)]"
                      href={noWhatsapp(v.jid)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir no WhatsApp
                    </a>
                  </Acoes>
                ) : null}
              </Card>
            ))
          : null}

        {ver("esperando")
          ? d.esperando.map((e) => (
              <Card key={`e${e.perfil ?? ""}${e.jid}`} tipo="esperando" nome={e.nome} meta={haQuanto(e.quando)} marca={e}>
                <p className="line-clamp-3 text-sm text-[var(--color-text-secondary)]">{e.situacao || <Formatado texto={`"${e.ultima.slice(0, 160)}"`} />}</p>
                <Acoes>
                  <Button loading={ocupado === `r${e.jid}`} onClick={() => fazer(`r${e.jid}`, { acao: "responder", jid: e.jid, perfil: e.perfil }, "Rascunho pronto: ele aparece aqui para aprovar.")}>
                    Preparar resposta
                  </Button>
                  <Button variant="secondary" onClick={() => fazer(`ok${e.jid}`, { acao: "pendencia", tipo: "espera", jid: e.jid, perfil: e.perfil, titulo: e.nome, verbo: "resolvi" }, "Tirei da lista.")}>
                    Já resolvi
                  </Button>
                  <Button variant="ghost" onClick={() => fazer(`ad${e.jid}`, { acao: "pendencia", tipo: "espera", jid: e.jid, perfil: e.perfil, titulo: e.nome, verbo: "adia", quando: "amanhã" }, "Volta amanhã.")}>
                    Amanhã
                  </Button>
                </Acoes>
              </Card>
            ))
          : null}

        {ver("orcamentos")
          ? orcamentos.map((o) => (
              <Card key={`o${o.perfil ?? ""}${o.jid}`} tipo="orcamentos" nome={o.nome} meta={`há ${o.dias} dias`} marca={o}>
                <p className="line-clamp-2 text-sm text-[var(--color-text-secondary)]">
                  Você mandou: “<Formatado texto={o.trecho} />” e ficou sem resposta.
                </p>
                <Acoes>
                  <Button
                    loading={ocupado === `o${o.jid}`}
                    onClick={() => fazer(`o${o.jid}`, { acao: "responder", jid: o.jid, perfil: o.perfil, instrucao: LEMBRETE_ORCAMENTO }, "Lembrete pronto: ele aparece aqui para aprovar.")}
                  >
                    Lembrar com gentileza
                  </Button>
                  <Button variant="secondary" onClick={() => fazer(`ok${o.jid}`, { acao: "pendencia", tipo: "espera", jid: o.jid, perfil: o.perfil, titulo: o.nome, verbo: "resolvi" }, "Tirei da lista.")}>
                    Já resolvi
                  </Button>
                </Acoes>
              </Card>
            ))
          : null}

        {ver("hoje")
          ? d.compromissos.map((k) => (
              <Card key={`k${k.perfil ?? ""}${k.id}`} tipo="hoje" nome={k.descricao} meta={horario(k.quando)} pessoa={k.nome} marca={k}>
                {k.nome ? <p className="text-caption text-[var(--color-text-secondary)]">Com {k.nome}</p> : null}
                <Acoes>
                  <Button variant="secondary" loading={ocupado === `f${k.id}`} onClick={() => fazer(`f${k.id}`, { acao: "feito", id: k.id, perfil: k.perfil }, "Marcado como feito.")}>
                    Feito
                  </Button>
                  <Button variant="ghost" onClick={() => fazer(`i${k.id}`, { acao: "ignora", id: k.id, perfil: k.perfil }, "Descartado.")}>
                    Não era compromisso
                  </Button>
                </Acoes>
              </Card>
            ))
          : null}

        {filtro === "tudo" && d.aguardo.length ? (
          <section className="mt-2 flex flex-col gap-2">
            <h2 className="font-mono text-caption tracking-[.08em] text-[var(--color-text-secondary)] uppercase">Você espera deles · {d.aguardo.length}</h2>
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <ul className="flex flex-col divide-y divide-[var(--color-border)] text-sm">
                {d.aguardo.map((a) => {
                  // Mais de duas semanas: provavelmente esquecido dos dois lados; vale cobrar ou tirar.
                  const antigo = a.desde ? Date.now() - new Date(a.desde).getTime() > 14 * 86400_000 : false;
                  return (
                    <li key={`${a.perfil ?? ""}${a.jid}`} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                      <Inicial nome={a.nome} />
                      <span className="min-w-0 flex-1">
                        <strong className="text-[var(--color-text-primary)]">{a.nome}</strong>{" "}
                        <SeloDoPerfil letra={a.perfil_letra} nome={a.perfil_nome} cor={a.perfil_cor} soLetra className="align-middle" />
                        <span className="block truncate text-[var(--color-text-secondary)]">{a.o_que}</span>
                      </span>
                      <span className={`shrink-0 text-caption ${antigo ? "font-medium text-[var(--state-warn-text)]" : "text-[var(--color-text-secondary)]"}`}>
                        {haQuanto(a.desde)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

/** A inicial da pessoa num círculo com cor estável pelo nome (tokens do Kore). */
const CORES = [
  "bg-[var(--accent-soft)] text-[var(--accent-text)]",
  "bg-[var(--state-info-soft)] text-[var(--state-info-text)]",
  "bg-[var(--state-ok-soft)] text-[var(--state-ok-text)]",
  "bg-[var(--state-warn-soft)] text-[var(--state-warn-text)]",
];
function Inicial({ nome }: { nome: string }) {
  const letra = (nome.trim().match(/\p{L}/u)?.[0] ?? "?").toUpperCase();
  let h = 0;
  for (const ch of nome) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${CORES[h % CORES.length]}`}>{letra}</span>;
}

/** O card de um item: inicial (ou ícone do tipo), nome, etiqueta do tipo e tempo. */
function Card({
  tipo,
  nome,
  meta,
  pessoa,
  marca,
  children,
}: {
  tipo: Exclude<Filtro, "tudo">;
  nome: string;
  meta: string;
  pessoa?: string | null;
  /** Modo "Todos": de qual WhatsApp é o item. */
  marca?: MarcaDoPerfil;
  children: React.ReactNode;
}) {
  const t = TIPOS[tipo];
  return (
    <article className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-center gap-3">
        {tipo === "hoje" && !pessoa ? <LadrilhoIcone icone={t.Icone} tom={t.tom} tamanho="sm" /> : <Inicial nome={pessoa ?? nome} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">{nome}</p>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1 text-caption text-[var(--color-text-secondary)]">
              <t.Icone size={12} aria-hidden /> {t.curto}
            </span>
            <SeloDoPerfil letra={marca?.perfil_letra} nome={marca?.perfil_nome} cor={marca?.perfil_cor} />
          </span>
        </div>
        <span className="shrink-0 text-caption text-[var(--color-text-tertiary)]">{meta}</span>
      </div>
      {children}
    </article>
  );
}

function Rascunho({ r, ocupado, fazer }: { r: DadosAgora["rascunhos"][number]; ocupado: string; fazer: Fazer }) {
  const [ajustando, setAjustando] = useState(false);
  const [inteiro, setInteiro] = useState(false);
  const [instrucao, setInstrucao] = useState("");
  return (
    <Card tipo="aprovar" nome={`Para ${r.nome}`} meta={haQuanto(r.criado_em)} pessoa={r.nome} marca={r}>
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
      {r.enviar_em ? <p className="text-caption text-[var(--color-text-secondary)]">Sai sozinho {horario(r.enviar_em)}, se você não vetar.</p> : null}
      {r.risco === "alto" ? <Badge variant="warning">Atenção: {r.motivo_risco || "assunto sensível"}</Badge> : null}
      {ajustando ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (instrucao.trim()) void fazer(`a${r.id}`, { acao: "ajustar", id: r.id, perfil: r.perfil, instrucao }, "Ajustado: confira o texto novo.");
            setAjustando(false);
          }}
        >
          <div className="flex-1">
            <Input label="O que mudar" placeholder="mais curto, sem prometer prazo…" value={instrucao} onChange={(e) => setInstrucao(e.target.value)} fullWidth />
          </div>
          <Button type="submit">Ajustar</Button>
        </form>
      ) : (
        <Acoes>
          <Button loading={ocupado === `e${r.id}`} onClick={() => fazer(`e${r.id}`, { acao: "enviar", id: r.id, perfil: r.perfil }, "Enviado.")}>
            Enviar
          </Button>
          <Button variant="secondary" onClick={() => setAjustando(true)}>
            Ajustar
          </Button>
          <Button variant="ghost" onClick={() => fazer(`d${r.id}`, { acao: "descartar", id: r.id, perfil: r.perfil }, "Descartado: não sai.")}>
            {r.enviar_em ? "Vetar" : "Descartar"}
          </Button>
        </Acoes>
      )}
    </Card>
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

/** No celular, os botões ocupam a largura (fáceis de tocar); no computador, ficam em linha. */
function Acoes({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center [&>*]:w-full sm:[&>*]:w-auto">{children}</div>;
}
