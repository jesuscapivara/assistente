"use client";

import { useEffect, useState } from "react";
import { Badge, Button, buttonVariants, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";

type Estado = "nenhum" | "novo" | "pareando" | "conectado" | "parado";
interface Situacao {
  estado: Estado;
  numero?: string | null;
  whatsappPronto: boolean;
  painel?: string | null;
  codigo?: string;
}

/** 12345678 → 1234-5678, como o WhatsApp mostra. */
function formatarCodigo(c: string) {
  const s = c.replace(/[^0-9A-Z]/gi, "").toUpperCase();
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : c;
}

export function ConectarWhatsApp({ inicial }: { inicial: Situacao | null }) {
  const [situacao, setSituacao] = useState<Situacao | null>(inicial);
  const [numero, setNumero] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Pareando: pergunta a cada 4 s se o código já foi digitado no celular.
  useEffect(() => {
    if (situacao?.estado !== "pareando") return;
    const t = setInterval(async () => {
      const r = await fetch("/api/teo/assistente", { cache: "no-store" }).catch(() => null);
      if (r?.ok) {
        const s = (await r.json()) as Situacao;
        if (s.estado !== "pareando") setSituacao(s);
      }
    }, 4000);
    return () => clearInterval(t);
  }, [situacao?.estado]);

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const r = await fetch("/api/teo/assistente/conectar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ numero }),
    }).catch(() => null);
    setEnviando(false);
    const corpo = (await r?.json().catch(() => null)) as (Situacao & { erro?: string }) | null;
    if (!r?.ok || !corpo) return setErro(corpo?.erro ?? "Não deu certo agora. Tente de novo em instantes.");
    setCodigo(corpo.codigo ?? "");
    setSituacao(corpo);
  }

  if (situacao?.estado === "conectado") {
    return (
      <Card>
        <CardHeader>
          <div>
            <CardTitle>WhatsApp conectado</CardTitle>
            <CardSubtitle>
              O Teo está lendo as suas conversas{situacao.numero ? ` do número terminado em ${situacao.numero.slice(-4)}` : ""}. Os avisos
              chegam no chat com você mesmo.
            </CardSubtitle>
          </div>
          <Badge>Ligado</Badge>
        </CardHeader>
        {situacao.painel ? (
          <CardBody>
            {/* Link comum, não do Next: o painel é uma página da API, fora do app. */}
            <a href={situacao.painel} className={buttonVariants({ variant: "primary", size: "md" })}>
              Abrir o painel
            </a>
          </CardBody>
        ) : null}
      </Card>
    );
  }

  if (situacao?.estado === "pareando") {
    return (
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Digite o código no celular</CardTitle>
            <CardSubtitle>No WhatsApp: Configurações › Aparelhos conectados › Conectar aparelho › Conectar com número de telefone.</CardSubtitle>
          </div>
          <Badge>Esperando</Badge>
        </CardHeader>
        <CardBody>
          {codigo ? (
            <p className="text-center font-[family-name:var(--font-data)] text-3xl tracking-[.2em] text-[var(--color-text-primary)]">{formatarCodigo(codigo)}</p>
          ) : (
            <p className="text-sm text-[var(--color-text-secondary)]">Se o código venceu, peça outro.</p>
          )}
          <p className="mt-3 text-center text-sm text-[var(--color-text-secondary)]">Esta tela atualiza sozinha quando o celular confirmar.</p>
          <div className="mt-4 flex justify-center">
            <Button variant="ghost" size="sm" onClick={() => setSituacao({ ...situacao, estado: "novo" })}>
              Pedir outro código
            </Button>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Conectar o seu WhatsApp</CardTitle>
          <CardSubtitle>Com o código de pareamento, sem QR code. O Teo entra como mais um aparelho conectado.</CardSubtitle>
        </div>
      </CardHeader>
      <CardBody>
        {situacao && !situacao.whatsappPronto ? (
          <Aviso tipo="erro">A conexão com o WhatsApp ainda não está ligada no servidor. Volte em instantes.</Aviso>
        ) : (
          <form onSubmit={pedirCodigo} className="flex flex-col gap-3" noValidate>
            <Input
              label="Seu número de WhatsApp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(51) 99999-0000"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              fullWidth
            />
            {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
            <Button type="submit" loading={enviando} disabled={!numero}>
              Gerar o código
            </Button>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
