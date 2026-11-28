"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";

interface Situacao {
  acesso: boolean;
  isento: boolean;
  status: "teste" | "aguardando" | "ativa" | "atrasada" | "cancelada";
  teste_ate: string | null;
  pago_ate: string | null;
  fatura_url: string | null;
  preco_centavos: number;
  cobranca_ligada: boolean;
}

const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Plano mensal pelo Asaas: a fatura abre no Asaas, onde a pessoa escolhe Pix, boleto ou cartão. */
export function Assinatura() {
  const [s, setS] = useState<Situacao | null>(null);
  const [doc, setDoc] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    fetch("/api/teo/assinatura", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setS)
      .catch(() => null);
  }, []);

  // No beta (cobrança desligada) e para quem é isento, o cartão nem aparece.
  if (!s || !s.cobranca_ligada || s.isento) return null;

  async function assinar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOcupado(true);
    const r = await fetch("/api/teo/assinatura/assinar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documento: doc }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { fatura?: string; erro?: string } | null;
    setOcupado(false);
    if (!r?.ok || !j?.fatura) return setErro(j?.erro ?? "Não deu certo agora.");
    window.location.href = j.fatura;
  }

  async function cancelar() {
    if (!confirm("Cancelar a assinatura? O Teo segue até o fim do período pago.")) return;
    await fetch("/api/teo/assinatura/cancelar", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    window.location.reload();
  }

  const titulo =
    s.status === "ativa"
      ? `Ativa até ${data(s.pago_ate)}`
      : s.status === "teste" && s.acesso
        ? `Teste grátis até ${data(s.teste_ate)}`
        : s.status === "atrasada"
          ? "Pagamento em atraso"
          : s.status === "cancelada"
            ? s.acesso
              ? `Cancelada, segue até ${data(s.pago_ate)}`
              : "Cancelada"
            : "Aguardando pagamento";

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Assinatura</CardTitle>
          <CardSubtitle>
            {reais(s.preco_centavos)} por mês. Pix, boleto ou cartão, pelo Asaas. Cancele quando quiser.
          </CardSubtitle>
        </div>
        <Badge variant={s.acesso ? "success" : "warning"}>{titulo}</Badge>
      </CardHeader>
      <CardBody>
        {!s.acesso ? <Aviso tipo="erro">O Teo está parado. Assine para ele voltar a ler e avisar; a sua memória está guardada.</Aviso> : null}
        {s.fatura_url ? (
          <a className="text-sm underline" href={s.fatura_url}>
            Abrir a fatura
          </a>
        ) : s.status === "ativa" ? (
          <Button variant="ghost" size="sm" onClick={cancelar}>
            Cancelar assinatura
          </Button>
        ) : (
          <form onSubmit={assinar} className="flex items-end gap-2" noValidate>
            <div className="flex-1">
              <Input label="CPF ou CNPJ (para a nota)" value={doc} onChange={(e) => setDoc(e.target.value)} fullWidth />
            </div>
            <Button type="submit" loading={ocupado}>
              Assinar
            </Button>
          </form>
        )}
        {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      </CardBody>
    </Card>
  );
}
