import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { buttonVariants } from "ui/lib/button-variants";
import { Cabecalho } from "@/componentes/Cabecalho";
import { ExcluirConta } from "@/componentes/ExcluirConta";
import { Assinatura } from "./Assinatura";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar");
  const primeiroNome = sessao.user.name.trim().split(/\s+/)[0];
  const [c, agentes] = await Promise.all([lerApi<Conexoes>("/api/teo/conexoes"), lerApi<Agentes>("/api/teo/agentes")]);
  const conectado = c?.whatsapp.estado === "conectado";
  const temAgente = Boolean(agentes?.conexoes.length);

  const resumo = c
    ? [
        { nome: "WhatsApp", ligado: conectado },
        { nome: "Agente de IA", ligado: temAgente },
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
        {!conectado || !temAgente ? (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Para o Teo funcionar</CardTitle>
                <CardSubtitle>São duas conexões obrigatórias. O resto é opcional.</CardSubtitle>
              </div>
            </CardHeader>
            <CardBody>
              <ol className="flex flex-col gap-2 text-sm">
                <li className="flex items-center justify-between gap-3">
                  <span>1. Conectar o seu WhatsApp</span>
                  <Badge variant={conectado ? "success" : "warning"}>{conectado ? "Feito" : "Falta"}</Badge>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span>2. Ligar o seu agente de IA (Claude, ChatGPT, Gemini…): é ele quem conversa e pensa</span>
                  <Badge variant={temAgente ? "success" : "warning"}>{temAgente ? "Feito" : "Falta"}</Badge>
                </li>
              </ol>
              <Link href="/conexoes" className={`mt-3 ${buttonVariants({ variant: "primary", size: "sm" })}`}>
                Ir para Conexões
              </Link>
            </CardBody>
          </Card>
        ) : null}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[var(--color-text-secondary)]">Entrou como {sessao.user.email}.</p>
              {/* Link comum: o navegador baixa o JSON com tudo o que o Teo guarda (LGPD). */}
              <a href="/api/teo/conta/exportar" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Baixar meus dados
              </a>
            </div>
          </CardBody>
        </Card>
        <Assinatura />
        <ExcluirConta />
      </div>
    </main>
  );
}
