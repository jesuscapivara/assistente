"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Contact, FolderClosed, ListTodo, Mail, Plus, Star } from "lucide-react";
import { Badge, Button, buttonVariants, Card, CardBody } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LogoMarca } from "@/componentes/marca/Logos";
import type { ConexaoProvedor as Situacao } from "@/lib/tipos";

type Servico = { nome: string; icone: typeof Mail };

/** O que cada escopo libera, com ícone, para a pessoa ver de relance o que ligou. */
const SERVICOS: Record<"google" | "microsoft", Array<[RegExp, Servico]>> = {
  google: [
    [/auth\/gmail/, { nome: "Gmail", icone: Mail }],
    // Casa com calendar.events e calendar.freebusy (o produto não pede mais o auth/calendar inteiro).
    [/auth\/calendar/, { nome: "Agenda", icone: CalendarDays }],
    [/auth\/drive/, { nome: "Drive", icone: FolderClosed }],
    [/auth\/contacts/, { nome: "Contatos", icone: Contact }],
    [/auth\/tasks/, { nome: "Tarefas", icone: ListTodo }],
  ],
  // A Microsoft devolve o escopo curto (Mail.Read) ou com o endereço do Graph na frente.
  microsoft: [
    [/(^|\/)Mail\./, { nome: "E-mail do Outlook", icone: Mail }],
    [/(^|\/)Calendars\./, { nome: "Agenda", icone: CalendarDays }],
    [/(^|\/)Contacts\./, { nome: "Contatos", icone: Contact }],
    [/(^|\/)Files\./, { nome: "OneDrive", icone: FolderClosed }],
    [/(^|\/)Tasks\./, { nome: "To Do", icone: ListTodo }],
  ],
};

function servicos(provedor: "google" | "microsoft", escopos: string[]): Servico[] {
  const achados = new Map<string, Servico>();
  for (const e of escopos) for (const [re, s] of SERVICOS[provedor]) if (re.test(e)) achados.set(s.nome, s);
  return [...achados.values()];
}

/**
 * Google ou Microsoft, com várias contas (29/11/2026): cada uma com o e-mail, a padrão marcada
 * (onde o Teo cria evento e guarda arquivo) e "Adicionar outra conta". A agenda e o e-mail do
 * Outlook juntam todas.
 */
export function ConexaoProvedor(p: {
  provedor: "google" | "microsoft";
  nome: string;
  descricao: string;
  situacao: Situacao;
  habilitado: boolean;
  aviso?: string;
  /** Tela para onde a autorização volta (o passo a passo ou as Conexões). */
  volta?: "conexoes" | "comecar";
  /**
   * Página que explica o uso dos dados desse provedor, mostrada antes do botão de ligar: a
   * verificação do Google pede o link para a política no ponto em que a pessoa autoriza.
   */
  politica?: { href: string; texto: string };
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");
  const s = p.situacao;
  const contas = s.contas?.length ? s.contas : s.ligado ? [{ conta: s.conta, escopos: s.escopos, desde: s.desde ?? "", padrao: true }] : [];
  const ligar = `/api/teo/conexoes/${p.provedor}/ligar?volta=${p.volta ?? "conexoes"}`;

  const [erro, setErro] = useState("");

  async function acao(caminho: "desligar" | "padrao", conta: string | null) {
    if (caminho === "desligar" && !window.confirm(`Desligar ${conta || `a conta ${p.nome}`}? O Teo deixa de ver a agenda e os arquivos dela.`)) return;
    setErro("");
    setOcupado(`${caminho}:${conta}`);
    try {
      const r = await fetch(`/api/teo/conexoes/${p.provedor}/${caminho}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conta: conta ?? "" }),
      }).catch(() => null);
      if (!r?.ok) setErro(caminho === "desligar" ? "Não consegui desligar a conta agora. Tente de novo em instantes." : "Não consegui trocar a conta padrão agora. Tente de novo.");
    } finally {
      setOcupado("");
      router.refresh();
    }
  }

  return (
    <Card>
      <CardBody>
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <LogoMarca marca={p.provedor} tamanho="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="m-0 text-base font-medium text-[var(--color-text-primary)]">{p.nome}</p>
                {contas.length ? (
                  <Badge variant="success">
                    {contas.length} conta{contas.length > 1 ? "s" : ""}
                  </Badge>
                ) : !s.disponivel ? (
                  <Badge>Em breve</Badge>
                ) : null}
              </div>
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">{p.descricao}</p>
            </div>
          </div>

          {p.aviso ? <Aviso tipo={p.aviso.startsWith("Conexão feita") ? "ok" : "erro"}>{p.aviso}</Aviso> : null}
          {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}

          {contas.length ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {contas.map((c) => {
                const lista = servicos(p.provedor, c.escopos);
                const rotulo = c.conta || `Conta ${p.nome}`;
                return (
                  <li key={c.conta ?? "unica"} className="rounded-xl border border-[var(--color-border)] px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        aria-hidden
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-sm font-medium uppercase text-[var(--accent-text)]"
                      >
                        {rotulo.slice(0, 1)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--color-text-primary)]">{rotulo}</span>
                      {c.padrao ? (
                        <Badge variant="info">
                          <Star size={12} aria-hidden /> Padrão
                        </Badge>
                      ) : null}
                    </div>
                    {lista.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {lista.map((x) => (
                          <span
                            key={x.nome}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-hover)] px-2 py-0.5 text-caption text-[var(--color-text-secondary)]"
                          >
                            <x.icone size={12} aria-hidden /> {x.nome}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {!c.padrao && contas.length > 1 ? (
                        <Button variant="ghost" size="sm" loading={ocupado === `padrao:${c.conta}`} onClick={() => acao("padrao", c.conta)}>
                          Tornar padrão
                        </Button>
                      ) : null}
                      <Button variant="ghost" size="sm" loading={ocupado === `desligar:${c.conta}`} onClick={() => acao("desligar", c.conta)}>
                        Desligar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {!s.disponivel ? (
            <p className="m-0 text-sm text-[var(--color-text-secondary)]">A conexão com {p.nome} está sendo preparada no servidor.</p>
          ) : !p.habilitado ? (
            <p className="m-0 text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {p.politica ? (
                <p className="m-0 text-caption text-[var(--color-text-tertiary)]">
                  <a href={p.politica.href} target="_blank" rel="noopener noreferrer" className="underline">
                    {p.politica.texto}
                  </a>
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                {/* Link comum: a autorização passa pela API e pelo site do provedor. */}
                <a href={ligar} className={buttonVariants({ variant: contas.length ? "secondary" : "primary", size: "sm" })}>
                  {contas.length ? (
                    <>
                      <Plus size={15} aria-hidden className="mr-1" /> Adicionar outra conta
                    </>
                  ) : (
                    `Ligar ${p.nome}`
                  )}
                </a>
                {contas.length > 1 ? (
                  <span className="text-caption text-[var(--color-text-tertiary)]">A agenda junta todas; evento novo e arquivo vão para a padrão.</span>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
