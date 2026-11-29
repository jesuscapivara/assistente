"use client";

/**
 * "Sua assinatura", no formato da aba de assinatura do KoreOS (`AssinaturaKore.tsx`): a situação
 * num selo, o plano e o preço, a próxima data que importa e as ações. Pagar abre o checkout
 * dentro do Teo (`ContratarModal`, o mesmo do KoreOS), e cancelar abre o diálogo que diz antes
 * até quando fica o acesso e se há reembolso.
 */
import { useCallback, useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { ContratarModal, type FormaAsaas, type TitularSalvo } from "@/componentes/cobranca/ContratarModal";
import { CancelarModal } from "@/componentes/cobranca/CancelarModal";
import { MARCA } from "@/lib/marca";

interface Situacao {
  acesso: boolean;
  isento: boolean;
  status: "teste" | "aguardando" | "ativa" | "atrasada" | "cancelada";
  teste_ate: string | null;
  pago_ate: string | null;
  fatura_url: string | null;
  preco_centavos: number;
  cobranca_ligada: boolean;
  garantia_ate: string | null;
  garantia_dias: number;
  tem_documento?: boolean;
  forma?: FormaAsaas | null;
  titular_salvo?: TitularSalvo;
}

const DESTAQUES = [
  "Lê o seu WhatsApp e avisa o que precisa de você",
  "Memória de cada pessoa e de cada conversa",
  "Agenda, contatos e arquivos do Google ou da Microsoft",
  "Funciona dentro do Claude, do ChatGPT ou de outro agente com MCP",
];

const NOME_DA_FORMA: Record<FormaAsaas, string> = { CREDIT_CARD: "no cartão", PIX: "no Pix", BOLETO: "no boleto" };

const dataCurta = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" }) : "";
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function Assinatura() {
  const [s, setS] = useState<Situacao | null>(null);
  const [pagando, setPagando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async (): Promise<Situacao | null> => {
    const r = await fetch("/api/teo/assinatura", { cache: "no-store" }).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as Situacao | null) : null;
    if (j) setS(j);
    return j;
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const consultarSituacao = useCallback(async () => Boolean((await carregar())?.acesso), [carregar]);
  const aoPagar = useCallback(() => {
    setPagando(false);
    setAviso(`Pagamento confirmado. O seu ${MARCA.nome} já está ligado.`);
    void carregar();
  }, [carregar]);

  // Com a cobrança desligada e para quem é isento, o cartão nem aparece.
  if (!s || !s.cobranca_ligada || s.isento) return null;

  const naGarantia = Boolean(s.garantia_ate && new Date(s.garantia_ate) > new Date());
  const forma = s.forma ? NOME_DA_FORMA[s.forma] : "";
  const selo =
    s.status === "ativa" && s.acesso ? (
      <Badge variant="success">Ativa</Badge>
    ) : s.status === "atrasada" ? (
      <Badge variant="danger">Pagamento pendente</Badge>
    ) : s.status === "cancelada" ? (
      <Badge>{s.acesso ? "Cancelada" : "Encerrada"}</Badge>
    ) : (
      <Badge variant="warning">Aguardando pagamento</Badge>
    );
  const linha =
    s.status === "ativa"
      ? { t: "Próxima cobrança", d: `${dataCurta(s.pago_ate)}${forma ? ` · ${forma}` : ""}` }
      : s.status === "atrasada"
        ? { t: "Cobrança pendente", d: `Regularize para o ${MARCA.nome} seguir lendo e avisando.` }
        : s.status === "cancelada"
          ? s.acesso
            ? { t: "Acesso até", d: `${dataCurta(s.pago_ate)} · sem novas cobranças depois disso` }
            : { t: "Assinatura encerrada", d: `Assine de novo para o ${MARCA.nome} voltar. A sua memória está guardada.` }
          : { t: "Primeiro pagamento", d: `O ${MARCA.nome} começa a ler e avisar assim que o pagamento for confirmado.` };
  const podePagar = s.status !== "ativa" || !s.acesso;
  const temCobrancaAberta = Boolean(s.fatura_url) && (s.status === "aguardando" || s.status === "atrasada");

  return (
    <>
      <Card>
        <CardHeader className="flex-wrap gap-y-2">
          <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)]">
              <CreditCard size={18} aria-hidden />
            </span>
            <div className="min-w-0">
              <CardTitle>Sua assinatura</CardTitle>
              <CardSubtitle>Cobrança pelo Asaas, gerenciada aqui no {MARCA.nome}.</CardSubtitle>
            </div>
          </div>
          {selo}
        </CardHeader>
        <CardBody className="space-y-4">
          {aviso ? <Alert variant="success">{aviso}</Alert> : null}
          {s.status === "atrasada" ? (
            <Alert variant="error" title="Pagamento pendente">
              A última cobrança não passou. Pague agora para o {MARCA.nome} seguir ligado.
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
            <span className="text-[34px] font-light leading-none tracking-[-0.02em] text-[var(--color-text-primary)]">{MARCA.nome}</span>
            <span className="text-[15px] font-medium text-[var(--color-text-secondary)]">{reais(s.preco_centavos)}/mês</span>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] px-3 py-2.5">
            <p className="m-0 text-xs text-[var(--color-text-tertiary)]">{linha.t}</p>
            <p className="m-0 text-sm text-[var(--color-text-primary)]">{linha.d}</p>
          </div>
          <p className="m-0 text-xs text-[var(--color-text-tertiary)]">
            Pix, boleto ou cartão. Garantia de {s.garantia_dias} dias: cancele nesse prazo e devolvemos o valor.
            {naGarantia ? ` A sua garantia vai até ${dataCurta(s.garantia_ate)}.` : ""}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {podePagar ? (
              <Button type="button" variant="primary" onClick={() => setPagando(true)}>
                {temCobrancaAberta ? "Pagar agora" : s.status === "cancelada" ? "Assinar de novo" : `Assinar o ${MARCA.nome}`}
              </Button>
            ) : null}
            {s.status === "ativa" || s.status === "atrasada" ? (
              <Button type="button" variant="secondary" size="sm" className="text-[var(--state-bad-text)]" onClick={() => setCancelando(true)}>
                Cancelar assinatura
              </Button>
            ) : null}
          </div>
        </CardBody>
      </Card>

      <ContratarModal
        open={pagando}
        onClose={() => {
          setPagando(false);
          void carregar();
        }}
        valor={s.preco_centavos / 100}
        garantiaDias={s.garantia_dias}
        temDocumento={Boolean(s.tem_documento)}
        titularSalvo={s.titular_salvo ?? null}
        formaInicial={temCobrancaAberta ? (s.forma ?? null) : null}
        destaques={DESTAQUES}
        consultarSituacao={consultarSituacao}
        onPago={aoPagar}
      />
      <CancelarModal
        open={cancelando}
        onClose={() => setCancelando(false)}
        naGarantia={naGarantia}
        garantiaDias={s.garantia_dias}
        pagoAte={s.pago_ate ? dataCurta(s.pago_ate) : null}
        onCancelado={(r) => {
          setAviso(
            r.garantia
              ? r.manual.length
                ? "Assinatura cancelada. O cartão e o Pix voltam pelo Asaas; o boleto, a equipe devolve por Pix e escreve para você."
                : "Assinatura cancelada. O valor volta pelo Asaas em alguns dias."
              : `Assinatura cancelada. O ${MARCA.nome} segue até o fim do período pago.`,
          );
          void carregar();
        }}
      />
    </>
  );
}
