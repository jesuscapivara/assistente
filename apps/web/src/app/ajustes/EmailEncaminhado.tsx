"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, buttonVariants, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { MARCA } from "@/lib/marca";

interface Entrada {
  disponivel: boolean;
  recebidos7dias?: number;
  caixas?: { endereco: string }[];
}

/** Resumo do e-mail em Ajustes; o passo a passo mora em /email. */
export function EmailEncaminhado() {
  const [e, setE] = useState<Entrada | null>(null);
  useEffect(() => {
    fetch("/api/teo/email-entrada", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setE)
      .catch(() => setE(null));
  }, []);
  if (!e?.disponivel) return null;
  const n = e.caixas?.length ?? 0;

  return (
    <Card>
      <CardHeader>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>E-mail</CardTitle>
            {n ? <Badge variant="success">{n === 1 ? "1 caixa encaminhando" : `${n} caixas encaminhando`}</Badge> : <Badge>Desligado</Badge>}
          </div>
          <CardSubtitle>
            Encaminhe uma cópia das suas caixas (pessoal, da empresa, de qualquer provedor) e o {MARCA.nome} avisa quando chega e-mail de quem importa.
          </CardSubtitle>
        </div>
      </CardHeader>
      <CardBody>
        <Link href="/email" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          {n ? "Ver caixas e configurar outra" : "Configurar o e-mail"}
        </Link>
      </CardBody>
    </Card>
  );
}
