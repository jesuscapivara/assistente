import { redirect } from "next/navigation";
import { Badge, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { lerAssistente, lerSessao } from "@/lib/sessao";
import { BotaoSair } from "./BotaoSair";
import { ConectarWhatsApp } from "./ConectarWhatsApp";

export const dynamic = "force-dynamic";

// Primeira tela depois do login. Os próximos passos (conectar o WhatsApp, ligar o
// Telegram e o Google) chegam nas fases F3 e F4 do plano: por ora aparecem como "em breve".
const PASSOS = [
  { titulo: "Receber os avisos", texto: "Pelo Telegram ou no seu próprio WhatsApp." },
  { titulo: "Ligar agenda e e-mail", texto: "Google Agenda e Gmail, se você quiser." },
];

export default async function Inicio() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar");
  const primeiroNome = sessao.user.name.trim().split(/\s+/)[0];
  const assistente = await lerAssistente();
  const conectado = assistente?.estado === "conectado";

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="mb-8 flex items-center justify-between">
        <p className="text-caption uppercase tracking-[.08em] text-[var(--color-text-secondary)]">KoreOS Teo</p>
        <BotaoSair />
      </header>
      <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">Oi, {primeiroNome}.</h1>
      <p className="mt-1 mb-6 text-[var(--color-text-secondary)]">
        {conectado ? "O Teo já está acompanhando as suas conversas." : "Sua conta está pronta. Falta ligar o Teo ao seu WhatsApp."}
      </p>
      <div className="flex flex-col gap-3">
        <ConectarWhatsApp inicial={assistente} />
        {PASSOS.map((p) => (
          <Card key={p.titulo}>
            <CardHeader>
              <div>
                <CardTitle>{p.titulo}</CardTitle>
                <CardSubtitle>{p.texto}</CardSubtitle>
              </div>
              <Badge>Em breve</Badge>
            </CardHeader>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardBody>
          <p className="text-sm text-[var(--color-text-secondary)]">Entrou como {sessao.user.email}.</p>
        </CardBody>
      </Card>
    </main>
  );
}
