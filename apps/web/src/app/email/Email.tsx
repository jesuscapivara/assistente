"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { PageHeader } from "@/componentes/casca";

interface Entrada {
  disponivel: boolean;
  endereco: string | null;
  recebidos7dias?: number;
  caixas?: { endereco: string; recebidos: number; ultimo: string }[];
}

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Passo a passo de cada provedor. O texto é de propósito curto e na ordem dos cliques. */
const PROVEDORES: { id: string; nome: string; quem: string; passos: React.ReactNode[]; atencao?: React.ReactNode }[] = [
  {
    id: "gmail",
    nome: "Gmail",
    quem: "Conta pessoal @gmail.com",
    passos: [
      <>
        No computador, abra{" "}
        <a className="underline" href="https://mail.google.com/mail/u/0/#settings/fwdandpop" target="_blank" rel="noreferrer">
          Configurações → Encaminhamento e POP/IMAP
        </a>
        .
      </>,
      <>Clique em “Adicionar um endereço de encaminhamento”, cole o endereço do Teo e clique em Avançar e depois em Prosseguir.</>,
      <>O Google pode pedir para você confirmar no celular que é você. É normal: aprove e volte para a tela.</>,
      <>O Gmail manda um código de confirmação para o Teo, e o Teo te mostra esse código nos avisos. Clique em “Verificar” no Gmail e cole o código.</>,
      <>Marque “Encaminhar uma cópia dos e-mails recebidos para”, escolha o endereço do Teo e “manter cópia do Gmail na Caixa de entrada”. Clique em Salvar alterações.</>,
    ],
    atencao: <>Quer mandar só alguns e-mails? Em vez do passo 5, crie um filtro (por remetente, assunto ou marcador) e escolha “Encaminhar para” o endereço do Teo.</>,
  },
  {
    id: "workspace",
    nome: "Google Workspace",
    quem: "E-mail da empresa no Google (ex.: voce@suaempresa.com.br)",
    passos: [
      <>O caminho é o mesmo do Gmail: Configurações → Encaminhamento e POP/IMAP → Adicionar um endereço de encaminhamento.</>,
      <>Confirme com o código que aparece nos avisos do Teo e ligue o encaminhamento mantendo a cópia na caixa.</>,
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
    passos: [
      <>
        Abra o{" "}
        <a className="underline" href="https://outlook.live.com/mail/0/options/mail/forwarding" target="_blank" rel="noreferrer">
          Outlook na web → Configurações → E-mail → Encaminhamento
        </a>
        .
      </>,
      <>Ligue “Habilitar encaminhamento”, cole o endereço do Teo e marque “Manter uma cópia das mensagens encaminhadas”. Salve.</>,
    ],
    atencao: <>Se você já ligou a Microsoft em Conexões, o Teo já enxerga o seu Outlook e não precisa disso.</>,
  },
  {
    id: "m365",
    nome: "Microsoft 365",
    quem: "E-mail da empresa no Outlook (Exchange)",
    passos: [
      <>No Outlook na web da empresa: Configurações → E-mail → Encaminhamento, cole o endereço do Teo e mantenha a cópia. Salve.</>,
      <>Mande um e-mail de teste para você mesmo e veja se ele aparece aqui em “Caixas que já encaminham”.</>,
    ],
    atencao: (
      <>
        Muitas empresas bloqueiam encaminhamento para fora (o teste volta com o erro 5.7.520). Quem administra precisa liberar em Microsoft Defender →
        Políticas antispam → Política de saída → “Regras de encaminhamento automático”. Outro caminho é ligar a Microsoft em Conexões.
      </>
    ),
  },
  {
    id: "outros",
    nome: "Outros provedores",
    quem: "Zoho, Locaweb, HostGator, UOL, iCloud, webmail do site",
    passos: [
      <>No webmail, procure em Configurações por “Encaminhamento”, “Redirecionamento” ou “Encaminhadores” (no cPanel fica em E-mail → Encaminhadores).</>,
      <>Cole o endereço do Teo e, se houver a opção, mantenha uma cópia na sua caixa.</>,
    ],
  },
];

export function Email() {
  const [e, setE] = useState<Entrada | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [aberto, setAberto] = useState<string>("gmail");

  useEffect(() => {
    fetch("/api/teo/email-entrada", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setE)
      .catch(() => setE({ disponivel: false, endereco: null }));
  }, []);

  const recebendo = Boolean(e?.recebidos7dias);

  return (
    <>
      <PageHeader
        sobretitulo="Ajustes"
        titulo="E-mail"
        descricao="Encaminhe uma cópia das suas caixas para o Teo e ele avisa quando chega o que importa. Ler, procurar e responder continua com o seu agente."
      />

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>O que o Teo faz com o e-mail</CardTitle>
          </CardHeader>
          <CardBody>
            <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--color-text-secondary)]">
              <li>Avisa na hora quando escreve alguém que você marcou como importante em Pessoas.</li>
              <li>Avisa quando chega a resposta de um e-mail que você pediu para vigiar.</li>
              <li>Junta tudo na mesma memória do WhatsApp, para o seu agente saber o contexto.</li>
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>O que fica com o seu agente</CardTitle>
          </CardHeader>
          <CardBody>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Ler a caixa inteira, procurar, rascunhar e responder e-mail é com o conector do Gmail ou do Outlook do seu Claude ou ChatGPT. O Teo não
              envia e-mail pela sua conta e não mexe na sua caixa: ele só recebe a cópia que você escolher encaminhar.
            </p>
          </CardBody>
        </Card>
      </div>

      <Card className="mt-3">
        <CardHeader>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>Seu endereço no Teo</CardTitle>
              {e === null ? null : recebendo ? <Badge variant="success">Recebendo</Badge> : <Badge>Nenhum e-mail ainda</Badge>}
            </div>
            <CardSubtitle>Encaminhe para cá quantas caixas quiser: pessoal, da empresa, de outro provedor. O Teo reconhece cada uma sozinho.</CardSubtitle>
          </div>
        </CardHeader>
        <CardBody>
          {e === null ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Carregando…</p>
          ) : !e.disponivel || !e.endereco ? (
            <p className="text-sm text-[var(--color-text-secondary)]">
              O e-mail ainda não está disponível na sua conta. <Link className="underline" href="/comecar">Conecte o WhatsApp primeiro.</Link>
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 break-all rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{e.endereco}</code>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(e.endereco!).catch(() => undefined);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2000);
                  }}
                >
                  {copiado ? "Copiado" : "Copiar"}
                </Button>
              </div>
              <p className="mt-2 text-caption text-[var(--color-text-secondary)]">
                Guarde esse endereço só para o encaminhamento. Quem tiver ele consegue mandar e-mail para o seu Teo.
              </p>
              <h3 className="mt-4 text-sm font-medium text-[var(--color-text-primary)]">Caixas que já encaminham</h3>
              {e.caixas?.length ? (
                <ul className="mt-2 divide-y divide-[var(--color-border)] text-sm">
                  {e.caixas.map((c) => (
                    <li key={c.endereco} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="min-w-0 break-all text-[var(--color-text-primary)]">{c.endereco}</span>
                      <span className="text-caption text-[var(--color-text-secondary)]">
                        {c.recebidos} e-mail{c.recebidos === 1 ? "" : "s"} · último {quando(c.ultimo)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  Nenhuma ainda. Depois de configurar, mande um e-mail de teste para a sua caixa: em um minuto ela aparece aqui.
                </p>
              )}
            </>
          )}
        </CardBody>
      </Card>

      <h2 className="mt-6 mb-2 text-base font-medium text-[var(--color-text-primary)]">Como encaminhar</h2>
      <div className="flex flex-col gap-2">
        {PROVEDORES.map((p) => (
          <details
            key={p.id}
            open={aberto === p.id}
            onToggle={(ev) => (ev.currentTarget.open ? setAberto(p.id) : aberto === p.id && setAberto(""))}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="block text-sm font-medium text-[var(--color-text-primary)]">{p.nome}</span>
                <span className="block text-caption text-[var(--color-text-secondary)]">{p.quem}</span>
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
        Os e-mails encaminhados ficam guardados por até um ano, num espaço só seu, e ninguém da equipe lê. Para parar, desligue o encaminhamento na sua
        caixa; o que já chegou sai junto quando você exclui a conta.
      </p>
    </>
  );
}
