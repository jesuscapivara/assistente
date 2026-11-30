"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BellRing, Brain, Forward, Inbox, Mail, Plus, ShieldCheck } from "lucide-react";
import { Badge, Button, buttonVariants, Card, CardBody } from "ui";
import { PageHeader } from "@/componentes/casca";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import type { Conexoes } from "@/lib/tipos";
import { MARCA } from "@/lib/marca";

interface Entrada {
  disponivel: boolean;
  endereco: string | null;
  recebidos7dias?: number;
  caixas?: { endereco: string; recebidos: number; ultimo: string }[];
}

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const temEmail = (escopos: string[]) => escopos.some((e) => /(^|\/)Mail\./.test(e));

/** Passo a passo de cada provedor, com o logo dele. O texto é curto e na ordem dos cliques. */
const PROVEDORES: { id: string; nome: string; quem: string; visual: React.ReactNode; passos: React.ReactNode[]; atencao?: React.ReactNode }[] = [
  {
    id: "gmail",
    nome: "Gmail",
    quem: "Conta pessoal @gmail.com",
    visual: <LogoMarca marca="gmail" />,
    passos: [
      <>
        No computador, abra{" "}
        <a className="underline" href="https://mail.google.com/mail/u/0/#settings/fwdandpop" target="_blank" rel="noreferrer">
          Configurações → Encaminhamento e POP/IMAP
        </a>
        .
      </>,
      <>Clique em “Adicionar um endereço de encaminhamento”, cole o endereço do {MARCA.nome} e clique em Avançar e depois em Prosseguir.</>,
      <>O Google pode pedir para você confirmar no celular que é você. É normal: aprove e volte para a tela.</>,
      <>O Gmail manda um e-mail de confirmação para o {MARCA.nome}, e o {MARCA.nome} te mostra o link nos seus avisos. Abra o link e clique em Confirmar.</>,
      <>Marque “Encaminhar uma cópia dos e-mails recebidos para”, escolha o endereço do {MARCA.nome} e “manter cópia do Gmail na Caixa de entrada”. Salve.</>,
    ],
    atencao: <>Quer mandar só alguns e-mails? Em vez do último passo, crie um filtro (por remetente, assunto ou marcador) e escolha “Encaminhar para” o endereço do {MARCA.nome}.</>,
  },
  {
    id: "workspace",
    nome: "Google Workspace",
    quem: "E-mail da empresa no Google (ex.: voce@suaempresa.com.br)",
    visual: <LogoMarca marca="google" />,
    passos: [
      <>O caminho é o mesmo do Gmail: Configurações → Encaminhamento e POP/IMAP → Adicionar um endereço de encaminhamento.</>,
      <>Confirme pelo link que aparece nos avisos do {MARCA.nome} e ligue o encaminhamento mantendo a cópia na caixa.</>,
    ],
    atencao: (
      <>
        Se a opção não aparecer ou der erro de “desativado pelo administrador”, quem administra o Google da empresa precisa liberar no Admin Console:
        Apps → Google Workspace → Gmail → Conformidade do usuário final → “Encaminhamento automático”.
      </>
    ),
  },
  {
    id: "outlook",
    nome: "Outlook, Hotmail e Live",
    quem: "Conta pessoal da Microsoft",
    visual: <LogoMarca marca="microsoft" />,
    passos: [
      <>
        O jeito mais fácil: ligue a conta em{" "}
        <Link className="underline" href="/conexoes#apps">
          Conectar → Microsoft
        </Link>
        . O {MARCA.nome} lê sozinho, sem encaminhar nada.
      </>,
      <>
        Se preferir encaminhar: abra o{" "}
        <a className="underline" href="https://outlook.live.com/mail/0/options/mail/forwarding" target="_blank" rel="noreferrer">
          Outlook na web → Configurações → E-mail → Encaminhamento
        </a>
        , ligue, cole o endereço do {MARCA.nome} e marque “Manter uma cópia”.
      </>,
    ],
  },
  {
    id: "m365",
    nome: "Microsoft 365",
    quem: "E-mail da empresa no Outlook (Exchange)",
    visual: <LogoMarca marca="microsoft" />,
    passos: [
      <>
        Tente primeiro ligar em{" "}
        <Link className="underline" href="/conexoes#apps">
          Conectar → Microsoft
        </Link>
        . Se a empresa pedir aprovação do administrador, use o encaminhamento abaixo.
      </>,
      <>No Outlook na web da empresa: Configurações → E-mail → Encaminhamento, cole o endereço do {MARCA.nome} e mantenha a cópia. Salve.</>,
    ],
    atencao: (
      <>
        Muitas empresas bloqueiam encaminhamento para fora (o teste volta com o erro 5.7.520). Quem administra precisa liberar em Microsoft Defender →
        Políticas antispam → Política de saída → “Regras de encaminhamento automático”.
      </>
    ),
  },
  {
    id: "outros",
    nome: "Outros provedores",
    quem: "Hostinger, Locaweb, HostGator, Zoho, UOL, iCloud, webmail do site",
    visual: <LadrilhoIcone icone={Mail} tom="neutro" />,
    passos: [
      <>No webmail, procure em Configurações por “Encaminhamento”, “Redirecionamento” ou “Encaminhadores” (no cPanel fica em E-mail → Encaminhadores).</>,
      <>Cole o endereço do {MARCA.nome} e, se houver a opção, mantenha uma cópia na sua caixa.</>,
    ],
  },
];

/** O que o Teo faz com o e-mail, em figuras. */
const FAZ = [
  { icone: BellRing, tom: "alerta" as const, titulo: "Avisa na hora", texto: "Quando escreve alguém importante ou chega a resposta que você esperava." },
  { icone: Brain, tom: "acento" as const, titulo: "Junta na memória", texto: `O e-mail entra na mesma memória do WhatsApp, para o ${MARCA.nome} saber o contexto quando você perguntar.` },
  { icone: ShieldCheck, tom: "ok" as const, titulo: "Não mexe na caixa", texto: "Não envia, não apaga, não marca como lido: a caixa continua sendo sua." },
];

export function Email() {
  const [e, setE] = useState<Entrada | null>(null);
  const [c, setC] = useState<Conexoes | null>(null);
  const [copiado, setCopiado] = useState<"" | "ok" | "falhou">("");
  const [aberto, setAberto] = useState<string>("gmail");

  // "Carregando" e "falhou" separados: sem isso, a API fora do ar deixava "Carregando…" para sempre.
  const [falhou, setFalhou] = useState(false);

  const carregar = useCallback(() => {
    fetch("/api/teo/email-entrada", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Entrada | null) => {
        if (j) setE(j);
        setFalhou(!j);
      })
      .catch(() => setFalhou(true));
    fetch("/api/teo/conexoes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setC)
      .catch(() => null);
  }, []);

  // Atualiza sozinha: a caixa nova aparece quando o primeiro e-mail encaminhado chega.
  useEffect(() => {
    carregar();
    const t = setInterval(() => document.visibilityState === "visible" && carregar(), 8000);
    window.addEventListener("focus", carregar);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", carregar);
    };
  }, [carregar]);

  const diretas = (c?.microsoft.contas ?? []).filter((x) => temEmail(x.escopos)).map((x) => (x.conta ?? "").toLowerCase());
  const encaminhadas = (e?.caixas ?? []).filter((x) => !diretas.includes(x.endereco.toLowerCase()));

  return (
    <>
      <PageHeader
        sobretitulo="Conectar"
        titulo="E-mail"
        descricao={`O ${MARCA.nome} acompanha as suas caixas e avisa quando chega o que importa. Ler e responder continua no seu e-mail de sempre, ou pelo seu agente de IA, se você ligou um.`}
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {FAZ.map((f) => (
          <div key={f.titulo} className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
            <LadrilhoIcone icone={f.icone} tom={f.tom} />
            <div className="min-w-0">
              <p className="m-0 text-sm font-medium text-[var(--color-text-primary)]">{f.titulo}</p>
              <p className="m-0 text-caption text-[var(--color-text-secondary)]">{f.texto}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardBody>
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <LogoMarca marca="microsoft" tamanho="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="m-0 text-base font-medium text-[var(--color-text-primary)]">Lido direto</p>
                    {diretas.length ? <Badge variant="success">{diretas.length} ligada{diretas.length > 1 ? "s" : ""}</Badge> : null}
                  </div>
                  <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                    Outlook, Hotmail e Microsoft 365: ligue a conta e o {MARCA.nome} lê a caixa de entrada sozinho, a cada 2 minutos. Nada para configurar.
                  </p>
                </div>
              </div>
              {diretas.length ? (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {diretas.map((d) => {
                    const info = e?.caixas?.find((x) => x.endereco.toLowerCase() === d);
                    return <CaixaLinha key={d} endereco={d || "Conta Microsoft"} detalhe={info ? `${info.recebidos} e-mail${info.recebidos === 1 ? "" : "s"} · último ${quando(info.ultimo)}` : "Lendo a caixa de entrada"} />;
                  })}
                </ul>
              ) : null}
              <Link href="/conexoes#apps" className={buttonVariants({ variant: diretas.length ? "secondary" : "primary", size: "sm" })}>
                <Plus size={15} aria-hidden className="mr-1" /> {diretas.length ? "Ligar outra conta Microsoft" : "Ligar a Microsoft"}
              </Link>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <LadrilhoIcone icone={Forward} tom="info" tamanho="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="m-0 text-base font-medium text-[var(--color-text-primary)]">Por encaminhamento</p>
                    {encaminhadas.length ? <Badge variant="success">{encaminhadas.length} caixa{encaminhadas.length > 1 ? "s" : ""}</Badge> : null}
                  </div>
                  <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                    Gmail, e-mail da empresa, Hostinger e qualquer outro: encaminhe uma cópia para o seu endereço no {MARCA.nome}. Quantas caixas quiser.
                  </p>
                </div>
              </div>
              {e === null ? (
                falhou ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="m-0 text-sm text-[var(--color-text-secondary)]">Não consegui carregar o seu endereço agora.</p>
                    <Button variant="secondary" size="sm" onClick={carregar}>
                      Tentar de novo
                    </Button>
                  </div>
                ) : (
                  <p className="m-0 text-sm text-[var(--color-text-secondary)]">Carregando…</p>
                )
              ) :!e.disponivel || !e.endereco ? (
                <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                  O e-mail ainda não está disponível na sua conta.{" "}
                  <Link className="underline" href="/conexoes">
                    Conecte o WhatsApp primeiro.
                  </Link>
                </p>
              ) : (
                <>
                  <div className="rounded-xl bg-[var(--color-surface-hover)] p-3">
                    <p className="m-0 mb-1 text-caption text-[var(--color-text-tertiary)]">Seu endereço no {MARCA.nome}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="min-w-0 flex-1 break-all text-sm text-[var(--color-text-primary)]">{e.endereco}</code>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          const ok = await navigator.clipboard?.writeText(e.endereco!).then(() => true, () => false);
                          setCopiado(ok ? "ok" : "falhou");
                          setTimeout(() => setCopiado(""), ok ? 2000 : 4000);
                        }}
                      >
                        {copiado === "ok" ? "Copiado" : copiado === "falhou" ? "Não copiou: selecione e copie à mão" : "Copiar"}
                      </Button>
                    </div>
                    <p className="m-0 mt-1 text-caption text-[var(--color-text-tertiary)]">Use só para o encaminhamento: quem tiver ele consegue mandar e-mail ao seu {MARCA.nome}.</p>
                  </div>
                  {encaminhadas.length ? (
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {encaminhadas.map((x) => (
                        <CaixaLinha key={x.endereco} endereco={x.endereco} detalhe={`${x.recebidos} e-mail${x.recebidos === 1 ? "" : "s"} · último ${quando(x.ultimo)}`} />
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                      <Inbox size={16} aria-hidden /> Nenhuma caixa ainda. Depois de configurar, mande um e-mail de teste: em um minuto ela aparece aqui.
                    </p>
                  )}
                </>
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      <h2 className="mt-6 mb-2 text-base font-medium text-[var(--color-text-primary)]">Como ligar cada caixa</h2>
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {PROVEDORES.map((p) => (
          <details
            key={p.id}
            open={aberto === p.id}
            onToggle={(ev) => (ev.currentTarget.open ? setAberto(p.id) : aberto === p.id && setAberto(""))}
            className="self-start rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
              <span className="flex min-w-0 items-center gap-3">
                {p.visual}
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[var(--color-text-primary)]">{p.nome}</span>
                  <span className="block text-caption text-[var(--color-text-secondary)]">{p.quem}</span>
                </span>
              </span>
              <span aria-hidden className="text-[var(--color-text-secondary)]">
                {aberto === p.id ? "−" : "+"}
              </span>
            </summary>
            <div className="px-4 pb-4">
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[var(--color-text-secondary)]">
                {p.passos.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ol>
              {p.atencao ? <p className="mt-3 rounded-xl bg-[var(--color-surface-hover)] px-3 py-2 text-caption text-[var(--color-text-secondary)]">{p.atencao}</p> : null}
            </div>
          </details>
        ))}
      </div>

      <p className="mt-6 text-caption text-[var(--color-text-secondary)]">
        Os e-mails ficam guardados por até um ano, num espaço só seu, e ninguém da equipe lê. Para parar, desligue a conta em Conectar ou o
        encaminhamento na sua caixa; o que já chegou sai junto quando você exclui a conta.
      </p>
    </>
  );
}

function CaixaLinha({ endereco, detalhe }: { endereco: string; detalhe: string }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-[var(--state-ok)] bg-[var(--state-ok-soft)] px-3 py-2">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--color-surface)] text-sm font-medium uppercase text-[var(--state-ok-text)]">
        {endereco.slice(0, 1)}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm text-[var(--color-text-primary)]">{endereco}</span>
        <span className="block text-caption text-[var(--color-text-secondary)]">{detalhe}</span>
      </span>
    </li>
  );
}
