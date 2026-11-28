import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { buttonVariants } from "ui/lib/button-variants";
import { Cabecalho } from "@/componentes/Cabecalho";
import { ExcluirConta } from "@/componentes/ExcluirConta";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Conexoes } from "@/lib/tipos";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar");
  const primeiroNome = sessao.user.name.trim().split(/\s+/)[0];
  const c = await lerApi<Conexoes>("/api/teo/conexoes");
  const conectado = c?.whatsapp.estado === "conectado";

  const resumo = c
    ? [
        { nome: "WhatsApp", ligado: conectado },
        { nome: "Google", ligado: c.google.ligado },
        { nome: "Microsoft", ligado: c.microsoft.ligado },
        { nome: "KoreOS", ligado: c.koreos.ligado },
        { nome: "Telegram", ligado: c.telegram.ligado },
      ]
    : [];

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Cabecalho atual="inicio" painel={c?.whatsapp.painel} />
      <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">Oi, {primeiroNome}.</h1>
      <p className="mt-1 mb-6 text-[var(--color-text-secondary)]">
        {conectado ? "O Teo está acompanhando as suas conversas." : "Sua conta está pronta. Falta ligar o Teo ao seu WhatsApp."}
      </p>
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{conectado ? "Painel do Teo" : "Comece pelo WhatsApp"}</CardTitle>
              <CardSubtitle>
                {conectado
                  ? "O dia, as conversas que esperam você, as pessoas e o que o Teo sabe."
                  : "Conecte o seu número em Conexões, com código ou QR code."}
              </CardSubtitle>
            </div>
          </CardHeader>
          <CardBody>
            {conectado && c?.whatsapp.painel ? (
              <a href={c.whatsapp.painel} className={buttonVariants({ variant: "primary", size: "md" })}>
                Abrir o painel
              </a>
            ) : (
              <Link href="/conexoes" className={buttonVariants({ variant: "primary", size: "md" })}>
                Conectar o WhatsApp
              </Link>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Conexões</CardTitle>
              <CardSubtitle>O que o Teo alcança.</CardSubtitle>
            </div>
            <Link href="/conexoes" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Abrir
            </Link>
          </CardHeader>
          <CardBody>
            <div className="flex flex-wrap gap-1.5">
              {resumo.map((r) => (
                <Badge key={r.nome} variant={r.ligado ? "success" : "neutral"}>
                  {r.nome} {r.ligado ? "· ligado" : "· desligado"}
                </Badge>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <p className="text-sm text-[var(--color-text-secondary)]">Entrou como {sessao.user.email}.</p>
          </CardBody>
        </Card>
        <ExcluirConta />
      </div>
    </main>
  );
}
