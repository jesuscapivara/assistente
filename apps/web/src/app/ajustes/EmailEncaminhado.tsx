"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";

interface Entrada {
  disponivel: boolean;
  endereco: string | null;
  recebidos7dias?: number;
}

/**
 * O Teo não lê o Gmail pelo Google (o escopo é restrito e a verificação é paga). Ler, procurar e
 * enviar e-mail é com o conector do Gmail do agente; para o Teo avisar o que chega (pessoa
 * importante, resposta vigiada, resumo do dia), a pessoa encaminha a caixa para este endereço.
 */
export function EmailEncaminhado() {
  const [e, setE] = useState<Entrada | null>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    fetch("/api/teo/email-entrada", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setE)
      .catch(() => setE(null));
  }, []);
  if (!e?.disponivel || !e.endereco) return null;
  const endereco = e.endereco;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>E-mail do Gmail</CardTitle>
          {e.recebidos7dias ? <Badge variant="success">{e.recebidos7dias} na última semana</Badge> : <Badge>Desligado</Badge>}
        </div>
        <CardSubtitle>
          Para ler, procurar e responder e-mail, use o conector do Gmail do seu agente (Claude ou ChatGPT). Para o Teo avisar quando chega e-mail de
          quem importa, encaminhe uma cópia da sua caixa para o endereço abaixo.
        </CardSubtitle>
      </CardHeader>
      <CardBody>
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 break-all rounded-lg bg-[var(--color-surface-hover)] px-3 py-2 text-sm">{endereco}</code>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(endereco).catch(() => undefined);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2000);
            }}
          >
            {copiado ? "Copiado" : "Copiar"}
          </Button>
        </div>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[var(--color-text-secondary)]">
          <li>
            No Gmail, abra{" "}
            <a className="underline" href="https://mail.google.com/mail/u/0/#settings/fwdandpop" target="_blank" rel="noreferrer">
              Configurações → Encaminhamento e POP/IMAP
            </a>{" "}
            e clique em “Adicionar um endereço de encaminhamento”. Cole o endereço acima.
          </li>
          <li>O Gmail manda um código de confirmação para esse endereço. O Teo recebe e te mostra o código nos avisos. Cole no Gmail.</li>
          <li>
            Escolha “Encaminhar uma cópia dos e-mails recebidos” e “manter a cópia do Gmail na Caixa de entrada”. Se preferir só alguns, crie um filtro
            e escolha “Encaminhar para” esse endereço.
          </li>
        </ol>
        <p className="mt-3 text-caption text-[var(--color-text-secondary)]">
          O Teo guarda os e-mails encaminhados por até um ano, só para os seus avisos e para o seu agente. Para parar, desligue o encaminhamento no Gmail.
        </p>
      </CardBody>
    </Card>
  );
}
