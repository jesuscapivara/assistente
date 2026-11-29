"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, buttonVariants, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import type { ConexaoProvedor as Situacao } from "@/lib/tipos";

/** Nome legível de cada escopo autorizado, por provedor, para a pessoa ver o que liberou. */
const ROTULOS: Record<"google" | "microsoft", Array<[RegExp, string]>> = {
  google: [
    [/auth\/gmail/, "Gmail"],
    [/auth\/calendar/, "Agenda"],
    [/auth\/drive/, "Drive"],
    [/auth\/documents/, "Docs"],
    [/auth\/spreadsheets/, "Planilhas"],
    [/auth\/presentations/, "Apresentações"],
    [/auth\/contacts/, "Contatos"],
    [/auth\/tasks/, "Tarefas"],
  ],
  // A Microsoft devolve o escopo curto (Mail.Read) ou com o endereço do Graph na frente.
  microsoft: [
    [/(^|\/)Mail\./, "Outlook (e-mail)"],
    [/(^|\/)Calendars\./, "Outlook (agenda)"],
    [/(^|\/)Contacts\./, "Contatos"],
    [/(^|\/)Files\./, "OneDrive"],
    [/(^|\/)Tasks\./, "To Do"],
  ],
};

function servicos(provedor: "google" | "microsoft", escopos: string[]): string[] {
  const nomes = new Set<string>();
  for (const e of escopos) for (const [re, nome] of ROTULOS[provedor]) if (re.test(e)) nomes.add(nome);
  return [...nomes];
}

export function ConexaoProvedor(p: {
  provedor: "google" | "microsoft";
  nome: string;
  descricao: string;
  situacao: Situacao;
  habilitado: boolean;
  aviso?: string;
  /** Tela para onde a autorização volta (o passo a passo ou as Conexões). */
  volta?: "conexoes" | "comecar";
}) {
  const router = useRouter();
  const [desligando, setDesligando] = useState(false);
  const s = p.situacao;
  const liberados = servicos(p.provedor, s.escopos);

  async function desligar() {
    setDesligando(true);
    await fetch(`/api/teo/conexoes/${p.provedor}/desligar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    setDesligando(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{p.nome}</CardTitle>
          <CardSubtitle>{s.ligado ? `Ligado${s.conta ? ` como ${s.conta}` : ""}.` : p.descricao}</CardSubtitle>
        </div>
        {s.ligado ? <Badge>Ligado</Badge> : !s.disponivel ? <Badge>Em breve</Badge> : null}
      </CardHeader>
      <CardBody>
        <div className="flex flex-col gap-3">
          {p.aviso ? <Aviso tipo={p.aviso.startsWith("Conexão feita") ? "ok" : "erro"}>{p.aviso}</Aviso> : null}
          {s.ligado && liberados.length ? (
            <div className="flex flex-wrap gap-1.5">
              {liberados.map((n) => (
                <Badge key={n}>{n}</Badge>
              ))}
            </div>
          ) : null}
          {!s.disponivel ? (
            <p className="text-sm text-[var(--color-text-secondary)]">A conexão com {p.nome} está sendo preparada no servidor.</p>
          ) : !p.habilitado ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>
          ) : (
            <div className="flex gap-2">
              {/* Link comum: a autorização passa pela API e pelo site do provedor. */}
              <a href={`/api/teo/conexoes/${p.provedor}/ligar?volta=${p.volta ?? "conexoes"}`} className={buttonVariants({ variant: s.ligado ? "secondary" : "primary", size: "sm" })}>
                {s.ligado ? "Ligar de novo" : `Ligar ${p.nome}`}
              </a>
              {s.ligado ? (
                <Button variant="ghost" size="sm" loading={desligando} onClick={desligar}>
                  Desligar
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
