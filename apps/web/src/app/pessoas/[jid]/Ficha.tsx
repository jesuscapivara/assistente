"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Input } from "ui";
import { PageHeader, Panel, PanelBody, PanelHeader, PanelTitle, PanelSubtitle } from "@/componentes/casca";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { agir, haQuanto, horario, type FichaPessoa } from "@/lib/app";

const RELACOES = ["cliente", "fornecedor", "parceiro", "familia", "amigo", "colega", "outro"];
const AUTONOMIA: [string, string][] = [
  ["", "Padrão da conta"],
  ["0", "Só quando eu pedir"],
  ["1", "Propõe a resposta e espera o meu ok"],
  ["2", "Envia se eu não vetar a tempo"],
  ["3", "Envia direto o que for simples"],
];

const campo = "w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text-primary)]";

/**
 * A ficha de uma pessoa, editável pelo dono: o que ele corrige vale acima do que a leitura
 * concluiu (o caso do "moreno", 28/11/2026). Importância, autonomia e frequência de contato
 * também se acertam aqui.
 */
export function Ficha({ f }: { f: FichaPessoa }) {
  const router = useRouter();
  const [ficha, setFicha] = useState({
    relacao: f.relacao ?? "",
    resumo: f.resumo,
    tom: f.tom,
    fatos: f.fatos,
    importancia: f.importancia,
    cadencia_dias: f.cadencia_dias ? String(f.cadencia_dias) : "",
  });
  const [novoFato, setNovoFato] = useState("");
  const [autonomia, setAutonomia] = useState(f.autonomia === null ? "" : String(f.autonomia));
  const [correcao, setCorrecao] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    setSalvando(true);
    setMsg(null);
    const r = await fetch(`/api/teo/app/pessoa/${encodeURIComponent(f.jid)}`, {
      method: "POST",
      // A ficha é de um número (Multi WhatsApp): a gravação vai a ele.
      headers: { "Content-Type": "application/json", ...(f.perfil ? { "X-Teo-Perfil": f.perfil } : {}) },
      body: JSON.stringify({
        relacao: ficha.relacao || null,
        resumo: ficha.resumo,
        tom: ficha.tom,
        fatos: ficha.fatos,
        importancia: ficha.importancia,
        cadencia_dias: ficha.cadencia_dias ? Number(ficha.cadencia_dias) : null,
      }),
    }).catch(() => null);
    const a = r?.ok && autonomia !== (f.autonomia === null ? "" : String(f.autonomia)) ? await agir({ acao: "autonomia", jid: f.jid, nivel: autonomia, perfil: f.perfil }) : null;
    setSalvando(false);
    setMsg(
      !r?.ok
        ? { tipo: "erro", texto: "Não deu certo agora." }
        : a && !a.ok
          ? { tipo: "erro", texto: `A ficha foi salva, mas a autonomia não mudou. ${a.mensagem}` }
          : { tipo: "ok", texto: "Ficha salva. Vale daqui em diante, nos rascunhos e no seu agente." },
    );
    router.refresh();
  }

  async function corrigirComTeo(e: React.FormEvent) {
    e.preventDefault();
    if (!correcao.trim()) return;
    const r = await agir({ acao: "corrigir", jid: f.jid, texto: correcao, perfil: f.perfil });
    setCorrecao("");
    setMsg(r.ok ? { tipo: "ok", texto: r.mensagem || "Corrigido." } : { tipo: "erro", texto: r.mensagem });
    router.refresh();
  }

  // Só o jid de número vira link: o @lid não é telefone e o wa.me abriria uma conversa errada.
  const numero = f.jid.endsWith("@s.whatsapp.net") ? f.jid.split("@")[0] : null;
  const compromisso = async (campos: Record<string, string | number>) => {
    const r = await agir({ ...campos, perfil: f.perfil });
    if (!r.ok) setMsg({ tipo: "erro", texto: r.mensagem });
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        sobretitulo={<Link href="/pessoas">‹ Pessoas</Link>}
        titulo={f.nome}
        descricao={f.situacao || undefined}
        acoes={
          f.grupo || !numero ? undefined : (
            <a href={`https://wa.me/${numero}`} target="_blank" rel="noreferrer" className="text-sm font-medium underline">
              Abrir no WhatsApp
            </a>
          )
        }
      />
      {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}
      {/* Duas colunas no monitor largo: à esquerda o que se edita, à direita o contexto. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      <div className="flex flex-col gap-4">

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>O que o Teo sabe</PanelTitle>
            <PanelSubtitle>O que o Teo entendeu das conversas. Corrija o que estiver errado.</PanelSubtitle>
          </div>
        </PanelHeader>
        <PanelBody>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Relação
              <select className={campo} value={ficha.relacao} onChange={(e) => setFicha({ ...ficha, relacao: e.target.value })}>
                <option value="">—</option>
                {RELACOES.map((r) => (
                  <option key={r} value={r}>
                    {r === "familia" ? "família" : r}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Quem é
              <textarea className={`${campo} min-h-[5.5rem] [field-sizing:content]`} rows={3} value={ficha.resumo} onChange={(e) => setFicha({ ...ficha, resumo: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Como você fala com essa pessoa
              <textarea className={`${campo} min-h-[5.5rem] [field-sizing:content]`} rows={3} value={ficha.tom} onChange={(e) => setFicha({ ...ficha, tom: e.target.value })} />
              <span className="text-caption text-[var(--color-text-secondary)]">Entra em todo rascunho para ela. Apague apelido que você não usa.</span>
            </label>
            <div className="flex flex-col gap-1 text-sm">
              Fatos
              <ul className="flex flex-col gap-1">
                {ficha.fatos.map((x, i) => (
                  <li key={i} className="flex items-start justify-between gap-2 rounded-lg bg-[var(--color-surface-hover)] px-3 py-1.5">
                    <span>{x}</span>
                    <button className="text-caption text-[var(--color-text-secondary)] underline" onClick={() => setFicha({ ...ficha, fatos: ficha.fatos.filter((_, j) => j !== i) })}>
                      tirar
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (novoFato.trim()) setFicha({ ...ficha, fatos: [...ficha.fatos, novoFato.trim()] });
                  setNovoFato("");
                }}
              >
                <div className="flex-1">
                  <Input label="Acrescentar fato" value={novoFato} onChange={(e) => setNovoFato(e.target.value)} fullWidth />
                </div>
                <Button size="sm" variant="secondary" type="submit">
                  Acrescentar
                </Button>
              </form>
            </div>
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Como o Teo trata essa pessoa</PanelTitle>
          </div>
        </PanelHeader>
        <PanelBody>
          <div className="flex flex-col gap-3 text-sm">
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-1">Avisos</legend>
              {(
                [
                  ["importante", "Importante: avisa a qualquer mensagem"],
                  ["normal", "Normal"],
                  ["silenciar", "Silenciar: fora dos avisos de urgência"],
                ] as const
              ).map(([v, r]) => (
                <label key={v} className={`cursor-pointer rounded-lg border px-3 py-1.5 ${ficha.importancia === v ? "border-[var(--color-text-primary)]" : "border-[var(--color-border)]"}`}>
                  <input type="radio" className="mr-2" checked={ficha.importancia === v} onChange={() => setFicha({ ...ficha, importancia: v })} />
                  {r}
                </label>
              ))}
            </fieldset>
            <label className="flex flex-col gap-1">
              Autonomia para responder
              <select className={campo} value={autonomia} onChange={(e) => setAutonomia(e.target.value)} disabled={f.grupo}>
                {AUTONOMIA.map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </select>
              <span className="text-caption text-[var(--color-text-secondary)]">Grupo, dinheiro, contrato e prazo sempre esperam o seu sim.</span>
            </label>
            <label className="flex flex-col gap-1">
              Falar com ela a cada quantos dias
              <input
                className={campo}
                type="number"
                min={1}
                max={365}
                placeholder="padrão pela relação"
                value={ficha.cadencia_dias}
                onChange={(e) => setFicha({ ...ficha, cadencia_dias: e.target.value })}
              />
            </label>
          </div>
        </PanelBody>
      </Panel>

      <div>
        <Button loading={salvando} onClick={salvar}>
          Salvar a ficha
        </Button>
      </div>

      </div>
      <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Ou diga ao Teo o que ele entendeu errado</PanelTitle>
            <PanelSubtitle>Ele relê a conversa e corrige a leitura (situação, quem espera quem).</PanelSubtitle>
          </div>
        </PanelHeader>
        <PanelBody>
          <form className="flex items-end gap-2" onSubmit={corrigirComTeo}>
            <div className="flex-1">
              <Input label="O que está errado" placeholder="ela não espera resposta; o orçamento já foi" value={correcao} onChange={(e) => setCorrecao(e.target.value)} fullWidth />
            </div>
            <Button size="sm" variant="secondary" type="submit">
              Corrigir
            </Button>
          </form>
        </PanelBody>
      </Panel>

      {f.compromissos.length || f.aguardando ? (
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Em aberto</PanelTitle>
            </div>
          </PanelHeader>
          <PanelBody>
            <ul className="flex flex-col gap-2 text-sm">
              {f.aguardando ? (
                <li>
                  Você espera dela: <strong>{f.aguardando}</strong>
                </li>
              ) : null}
              {f.compromissos.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-2">
                  <span>
                    {k.descricao}
                    {k.quando ? <span className="text-caption text-[var(--color-text-secondary)]"> · {horario(k.quando)}</span> : null}{" "}
                    <Badge>{k.responsavel === "eu" ? "você" : k.responsavel === "contato" ? "ela" : "os dois"}</Badge>
                  </span>
                  <span className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => void compromisso({ acao: "feito", id: k.id })}>
                      Feito
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void compromisso({ acao: "ignora", id: k.id })}>
                      Tirar
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      ) : null}

      {f.datas.length || f.mudancas.length ? (
        <Panel>
          <PanelBody>
            <div className="flex flex-col gap-2 text-sm">
              {f.datas.map((d, i) => (
                <p key={i}>
                  📅 {String(d.dia).padStart(2, "0")}/{String(d.mes).padStart(2, "0")} · {d.descricao}
                </p>
              ))}
              {f.mudancas.map((m, i) => (
                <p key={`m${i}`} className="text-[var(--color-text-secondary)]">
                  {haQuanto(m.criado_em)}: {m.descricao}
                </p>
              ))}
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      {f.ultimas.length ? (
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Últimas mensagens</PanelTitle>
              <PanelSubtitle>Para conferir o contexto; a conversa inteira está no seu WhatsApp.</PanelSubtitle>
            </div>
          </PanelHeader>
          <PanelBody>
            <ul className="flex flex-col gap-1.5 text-sm">
              {f.ultimas.map((m, i) => (
                <li key={i} className={m.de_mim ? "text-right" : ""}>
                  <span className={`inline-block max-w-[85%] rounded-xl px-3 py-1.5 ${m.de_mim ? "bg-[var(--color-surface-hover)]" : "border border-[var(--color-border)]"}`}>{m.texto || "[mídia]"}</span>
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      ) : null}
      </div>
      </div>
    </div>
  );
}
