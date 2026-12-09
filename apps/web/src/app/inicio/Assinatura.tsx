"use client";

/**
 * "Sua assinatura", no formato da aba de assinatura do KoreOS (`AssinaturaKore.tsx`): a situação
 * num selo, o plano e o preço, a próxima data que importa e as ações. Antes de pagar, a pessoa
 * escolhe o plano (Solo, Completo; o Duo chega em breve) e o ciclo (anual com 2 meses grátis);
 * pagar abre o checkout dentro do Teo (`ContratarModal`). Quem já assina, ou é isento, troca de
 * plano aqui mesmo. Cancelar abre o diálogo que diz antes até quando fica o acesso e se há reembolso.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftRight, CreditCard } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { ContratarModal, type FormaAsaas, type TitularSalvo } from "@/componentes/cobranca/ContratarModal";
import { CancelarModal } from "@/componentes/cobranca/CancelarModal";
import { EscolherPlano, type Escolha } from "@/componentes/cobranca/EscolherPlano";
import { NumerosExtras } from "@/componentes/cobranca/NumerosExtras";
import { PacoteIa } from "@/componentes/cobranca/PacoteIa";
import { CHAVE_PLANO_ESCOLHIDO } from "@/componentes/site/Plano";
import { CATALOGO_PADRAO, precoComPromocao, precoNoCard, TEXTO_DO_PLANO, type PlanoDoCatalogo } from "@/lib/planosTeo";

const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface Situacao {
  acesso: boolean;
  /** Há assinatura para cancelar (também o cartão agendado no fim dos dias grátis). */
  pode_cancelar?: boolean;
  /** Ainda na garantia: pode pedir o reembolso (também depois de "só cancelar"). */
  pode_reembolsar?: boolean;
  /** Uma assinatura nova agora teria a garantia de 7 dias (o selo só aparece então). */
  tera_garantia?: boolean;
  /** Troca esperando a diferença ser paga. */
  troca_pendente?: { plano: string; ciclo: string; pacote: boolean; centavos: number; fatura_url: string | null } | null;
  isento: boolean;
  status: "teste" | "aguardando" | "ativa" | "atrasada" | "cancelada";
  teste_ate: string | null;
  pago_ate: string | null;
  fatura_url: string | null;
  preco_centavos: number;
  /** O que a assinatura cobra hoje (com a promoção de quando assinou e o cupom); null antes do checkout. */
  valor_atual_centavos?: number | null;
  cupom?: { codigo: string; texto: string } | null;
  /** O pacote como está guardado (o checkout cobra quando o plano escolhido aceita). */
  pacote_guardado?: boolean;
  cobranca_ligada: boolean;
  garantia_ate: string | null;
  garantia_dias: number;
  tem_documento?: boolean;
  forma?: FormaAsaas | null;
  titular_salvo?: TitularSalvo;
  plano?: Escolha["plano"];
  ciclo?: Escolha["ciclo"];
  planos?: PlanoDoCatalogo[];
  pacote_ia?: boolean;
  pacote?: { nome: string; mensal_centavos: number; anual_centavos: number };
  /** Números extras de WhatsApp (Multi WhatsApp F7) e o preço de cada um. */
  numeros_extras?: number;
  numero_extra?: { nome: string; mensal_centavos: number; anual_centavos: number; maximo: number };
}

/** Quantos WhatsApps cada plano já dá (apps/api/src/planos.ts, LIMITES_DO_PLANO). */
const NUMEROS_DO_PLANO: Record<string, number> = { solo: 1, duo: 2, completo: 2 };

const NOME_DA_FORMA: Record<FormaAsaas, string> = { CREDIT_CARD: "no cartão", PIX: "no Pix", BOLETO: "no boleto" };

/** Ordem dos planos: descer perde o que o de cima tinha. */
const RANK: Record<string, number> = { solo: 0, duo: 1, completo: 2 };
const PLANO_NOME: Record<string, string> = { solo: "Solo", duo: "Duo", completo: "Completo" };
const dataCurta = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" }) : "";

/** O plano que a pessoa clicou no site (Plano.tsx), se houver. */
function escolhaDoSite(): Escolha | null {
  try {
    const j = JSON.parse(localStorage.getItem(CHAVE_PLANO_ESCOLHIDO) ?? "null") as Escolha | null;
    return j && (j.plano === "solo" || j.plano === "completo") && (j.ciclo === "mensal" || j.ciclo === "anual") ? j : null;
  } catch {
    return null;
  }
}

export function Assinatura() {
  const [s, setS] = useState<Situacao | null>(null);
  const [pagando, setPagando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [trocando, setTrocando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  /** Fatura da diferença de uma troca (quando o cartão salvo não pôde ser usado). */
  const [faturaDiferenca, setFaturaDiferenca] = useState<string | null>(null);
  /** Quanto a troca escolhida custa hoje (diferença proporcional); null enquanto calcula. */
  const [diferenca, setDiferenca] = useState<number | null>(null);
  // Até quando vai o período pago depois da troca (muda quando o ciclo muda).
  const [valeAte, setValeAte] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [escolha, setEscolha] = useState<Escolha>({ plano: "solo", ciclo: "anual" });

  const [falhou, setFalhou] = useState(false);

  const carregar = useCallback(async (): Promise<Situacao | null> => {
    const r = await fetch("/api/teo/assinatura", { cache: "no-store" }).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as Situacao | null) : null;
    if (j) setS(j);
    setFalhou(!j);
    return j;
  }, []);

  useEffect(() => {
    void carregar().then((j) => {
      if (!j) return;
      // Quem ainda não paga começa no plano que escolheu no site; quem já tem, no dele.
      const doSite = !j.acesso || j.status !== "ativa" ? escolhaDoSite() : null;
      setEscolha(doSite ?? { plano: j.plano ?? "solo", ciclo: j.ciclo ?? (j.acesso ? "mensal" : "anual") });
    });
  }, [carregar]);

  // Pago de verdade: ativa e com o período estendido. Só "acesso" não basta: quem está nos dias grátis
  // (ou voltou com dias sobrando) já tem acesso, e a tela dizia "confirmado" sem pagamento.
  const pagoAteAntes = useRef<string | null>(null);
  const consultarSituacao = useCallback(async () => {
    const x = await carregar();
    return Boolean(x && x.acesso && x.status === "ativa" && (x.pago_ate ?? "") !== (pagoAteAntes.current ?? ""));
  }, [carregar]);
  /** Depois de "só cancelar", ainda na garantia: o reembolso de tudo o que foi pago nela. */
  const pedirReembolso = useCallback(async () => {
    if (!window.confirm("Pedir o reembolso? O Teo para agora e o valor volta inteiro (no cartão e no Pix, pelo Asaas; no boleto, por Pix).")) return;
    const r = await fetch("/api/teo/assinatura/cancelar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reembolso: true }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { erro?: string } | null;
    if (!r?.ok) return setErro(j?.erro ?? "Não consegui pedir o reembolso agora. Tente de novo em instantes.");
    setAviso("↩️ Reembolso pedido. O valor volta pelo Asaas em alguns dias (boleto: a equipe devolve por Pix).");
    void carregar();
  }, [carregar]);

  /** Tira o pacote guardado antes de assinar de novo (ele entraria no valor). */
  const tirarPacote = useCallback(async () => {
    const r = await fetch("/api/teo/assinatura/pacote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo: false }),
    }).catch(() => null);
    if (!r?.ok) return setErro("Não consegui tirar o pacote agora. Tente de novo em instantes.");
    void carregar();
  }, [carregar]);

  const aoPagar = useCallback(() => {
    setPagando(false);
    setAviso("Pagamento confirmado. O seu Teo já está ligado.");
    try {
      localStorage.removeItem(CHAVE_PLANO_ESCOLHIDO);
    } catch {
      /* sem armazenamento */
    }
    void carregar();
  }, [carregar]);

  // Quanto a troca escolhida custa hoje: a API calcula a diferença proporcional.
  useEffect(() => {
    if (!trocando || !s || s.isento) return;
    let vivo = true;
    setDiferenca(null);
    setValeAte(null);
    void (async () => {
      const r = await fetch(`/api/teo/assinatura/previa?plano=${escolha.plano}&ciclo=${escolha.ciclo}`, { cache: "no-store" }).catch(() => null);
      const j = (await r?.json().catch(() => null)) as { diferenca_centavos?: number; vale_ate?: string } | null;
      if (!vivo) return;
      setDiferenca(r?.ok ? (j?.diferenca_centavos ?? 0) : 0);
      setValeAte(r?.ok ? (j?.vale_ate ?? null) : null);
    })();
    return () => {
      vivo = false;
    };
  }, [trocando, escolha.plano, escolha.ciclo, s]);

  const trocar = useCallback(async () => {
    setSalvando(true);
    setErro(null);
    const r = await fetch("/api/teo/assinatura/plano", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(escolha),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { message?: string; cobrado_centavos?: number; fatura_url?: string | null; pendente?: boolean } | null;
    setSalvando(false);
    if (!r?.ok) return setErro(j?.message ?? "Não consegui trocar agora. Tente de novo em instantes.");
    setTrocando(false);
    const cobrado = j?.cobrado_centavos ?? 0;
    setFaturaDiferenca(j?.fatura_url ?? null);
    setAviso(
      s?.isento || !cobrado
        ? "✅ Plano trocado. O Teo já está no plano novo."
        : j?.pendente
          ? `⏳ Falta pagar a diferença de ${reais(cobrado)}: o plano novo vale assim que o pagamento cair.`
          : `✅ Plano trocado, já valendo. A diferença de ${reais(cobrado)} foi cobrada no seu cartão.`,
    );
    void carregar();
  }, [escolha, s?.isento, carregar]);

  // Sem resposta da API (e sem dado anterior), diz isso em vez de sumir com o cartão.
  if (!s && falhou)
    return (
      <Card>
        <CardBody className="space-y-3">
          <Alert variant="error" title="Não consegui carregar a sua assinatura">
            Pode ser uma instabilidade rápida. Tente de novo em instantes.
          </Alert>
          <Button type="button" variant="secondary" size="sm" onClick={() => void carregar()}>
            Tentar de novo
          </Button>
        </CardBody>
      </Card>
    );
  // Com a cobrança desligada, o cartão nem aparece.
  if (!s || !s.cobranca_ligada) return null;

  const planos = s.planos?.length ? s.planos : CATALOGO_PADRAO;
  const atual: Escolha = { plano: s.plano ?? "solo", ciclo: s.ciclo ?? "mensal" };
  const doAtual = planos.find((p) => p.id === atual.plano) ?? planos[0];
  const doEscolhido = planos.find((p) => p.id === escolha.plano) ?? planos[0];
  // O checkout cobra o plano e, se ficou ligado (Solo e Duo), o pacote: o valor na tela é o cobrado.
  const pacoteNoCheckout =
    (s.pacote_guardado ?? s.pacote_ia) && escolha.plano !== "completo" && s.pacote ? (escolha.ciclo === "anual" ? s.pacote.anual_centavos : s.pacote.mensal_centavos) : 0;
  // Números extras guardados também entram no checkout (cobranca.ts soma `numeros_extras`).
  const extrasNoCheckout = (s.numeros_extras ?? 0) * (s.numero_extra ? (escolha.ciclo === "anual" ? s.numero_extra.anual_centavos : s.numero_extra.mensal_centavos) : 0);
  const precoEscolhido = precoComPromocao(doEscolhido, escolha.ciclo) + pacoteNoCheckout + extrasNoCheckout;
  const naGarantia = Boolean(s.garantia_ate && new Date(s.garantia_ate) > new Date());
  const forma = s.forma ? NOME_DA_FORMA[s.forma] : "";
  const selo = s.isento ? (
    <Badge variant="success">Cortesia</Badge>
  ) : s.status === "ativa" && s.acesso ? (
    <Badge variant="success">Ativa</Badge>
  ) : s.status === "atrasada" ? (
    <Badge variant="danger">Pagamento pendente</Badge>
  ) : s.status === "cancelada" ? (
    <Badge>{s.acesso ? "Cancelada" : "Encerrada"}</Badge>
  ) : (
    <Badge variant="warning">Aguardando pagamento</Badge>
  );
  const linha = s.isento
    ? { t: "Cortesia do beta", d: "Você não paga nada. Pode trocar de plano para experimentar." }
    : s.status === "ativa"
      ? { t: atual.ciclo === "anual" ? "Próxima cobrança (anual)" : "Próxima cobrança", d: `${dataCurta(s.pago_ate)}${forma ? ` · ${forma}` : ""}` }
      : s.status === "atrasada"
        ? { t: "Cobrança pendente", d: "Regularize para o Teo seguir lendo e avisando." }
        : s.status === "cancelada"
          ? s.acesso
            ? { t: "Acesso até", d: `${dataCurta(s.pago_ate)} · sem novas cobranças depois disso` }
            : { t: "Assinatura encerrada", d: "Assine de novo para o Teo voltar. A sua memória está guardada." }
          : s.status === "teste" && s.teste_ate && new Date(s.teste_ate) > new Date()
            ? // A API não diz de onde veio o período grátis: rótulo neutro, sem afirmar que foi indicação.
              { t: "🎁 Período grátis", d: `Até ${dataCurta(s.teste_ate)}. Assine quando quiser: a primeira cobrança vence só nesse dia.` }
            : { t: "Primeiro pagamento", d: "O Teo começa a ler e avisar assim que o pagamento for confirmado." };
  const podePagar = !s.isento && (s.status !== "ativa" || !s.acesso);
  const podeTrocar = s.isento || (s.status === "ativa" && s.acesso);
  const temCobrancaAberta = Boolean(s.fatura_url) && (s.status === "aguardando" || s.status === "atrasada");
  // O valor de verdade da assinatura: o que o Asaas cobra dela (promoção de quando assinou, cupom,
  // pacote); sem assinatura ainda, o preço do dia (os Termos: o valor cobrado é o exibido).
  const valorDela = s.valor_atual_centavos ?? s.preco_centavos;
  const precoAtual =
    atual.ciclo === "mensal"
      ? { grande: reais(valorDela), pequeno: s.cupom ? `/mês · cupom ${s.cupom.codigo} ${s.cupom.texto}` : "/mês" }
      : { grande: reais(Math.round(valorDela / 12)), pequeno: `/mês · ${reais(valorDela)} por ano${s.cupom ? ` · cupom ${s.cupom.codigo} ${s.cupom.texto}` : ""}` };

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
              <CardSubtitle>Cobrança pelo Asaas, gerenciada aqui no Teo.</CardSubtitle>
            </div>
          </div>
          {selo}
        </CardHeader>
        <CardBody className="space-y-4">
          {s.troca_pendente ? (
            <Alert variant="warning" title="⏳ Mudança esperando o pagamento">
              Falta pagar {reais(s.troca_pendente.centavos)} da diferença. A mudança vale assim que o pagamento cair.
              {s.troca_pendente.fatura_url ? (
                <>
                  {" "}
                  <a href={s.troca_pendente.fatura_url} target="_blank" rel="noreferrer" className="font-semibold underline">
                    Pagar agora
                  </a>
                </>
              ) : null}
            </Alert>
          ) : null}
          {aviso ? (
            <Alert variant="success">
              {aviso}
              {faturaDiferenca ? (
                <>
                  {" "}
                  <a href={faturaDiferenca} target="_blank" rel="noreferrer" className="font-semibold underline">
                    Pagar a diferença
                  </a>
                </>
              ) : null}
            </Alert>
          ) : null}
          {erro ? <Alert variant="error">{erro}</Alert> : null}
          {s.status === "atrasada" && !s.isento ? (
            <Alert variant="error" title="Pagamento pendente">
              A última cobrança não passou. Pague agora para o Teo seguir ligado.
            </Alert>
          ) : null}

          {podePagar ? (
            <EscolherPlano planos={planos} escolha={escolha} onEscolher={setEscolha} />
          ) : (
            <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
              <span className="text-[34px] font-light leading-none tracking-[-0.02em] text-[var(--color-text-primary)]">Teo {doAtual.nome}</span>
              {!s.isento ? (
                <span className="text-[15px] font-medium text-[var(--color-text-secondary)]">
                  {precoAtual.grande}
                  {precoAtual.pequeno}
                </span>
              ) : null}
              <span className="basis-full text-sm text-[var(--color-text-tertiary)]">{TEXTO_DO_PLANO[doAtual.id].frase}</span>
            </div>
          )}

          <div className="rounded-xl border border-[var(--color-border)] px-3 py-2.5">
            <p className="m-0 text-xs text-[var(--color-text-tertiary)]">{linha.t}</p>
            <p className="m-0 text-sm text-[var(--color-text-primary)]">{linha.d}</p>
          </div>

          {/* Solo e Duo: o pacote "Teo responde no WhatsApp", para quem já assina ou é cortesia. */}
          {podeTrocar && atual.plano !== "completo" && s.pacote ? (
            <PacoteIa
              ativo={Boolean(s.pacote_ia)}
              plano={atual.plano}
              ciclo={atual.ciclo}
              mensalCentavos={s.pacote.mensal_centavos}
              anualCentavos={s.pacote.anual_centavos}
              isento={s.isento}
              onMudou={(t) => (setAviso(t), void carregar())}
            />
          ) : null}

          {/* Multi WhatsApp: mais um número na conta, para quem já assina ou é cortesia. */}
          {podeTrocar && s.numero_extra ? (
            <NumerosExtras
              atuais={s.numeros_extras ?? 0}
              plano={atual.plano}
              ciclo={atual.ciclo}
              mensalCentavos={s.numero_extra.mensal_centavos}
              anualCentavos={s.numero_extra.anual_centavos}
              maximo={s.numero_extra.maximo}
              incluidos={NUMEROS_DO_PLANO[atual.plano] ?? 1}
              isento={s.isento}
              onMudou={(t) => (setAviso(t), void carregar())}
            />
          ) : null}

          {trocando ? (
            <div className="space-y-3 rounded-xl border border-[var(--color-border)] p-3">
              <EscolherPlano planos={planos} escolha={escolha} onEscolher={setEscolha} atual={atual} />
              {!s.isento && (escolha.plano !== atual.plano || escolha.ciclo !== atual.ciclo) ? (
                <p className="m-0 rounded-lg bg-[var(--state-info-soft)] px-3 py-2 text-xs text-[var(--state-info-text)]">
                  {diferenca === null
                    ? "⏳ Calculando quanto fica…"
                    : diferenca > 0
                      ? `⚡ Hoje você paga só a diferença do que falta do período: ${reais(diferenca)}. No cartão, muda na hora; no Pix ou boleto, quando o pagamento cair.${valeAte ? ` O período pago passa a ir até ${dataCurta(valeAte)}.` : ""}${s.cupom ? ` O cupom ${s.cupom.codigo} deixa de valer.` : ""}`
                      : `⚡ Muda na hora, sem cobrança hoje.${RANK[escolha.plano] < RANK[atual.plano] ? ` O que o ${PLANO_NOME[atual.plano] ?? "plano atual"} tem a mais deixa de valer agora, sem devolução da diferença.` : ""}${valeAte ? ` O período pago passa a ir até ${dataCurta(valeAte)}.` : ""} O valor novo vale a partir da próxima cobrança.${s.cupom ? ` O cupom ${s.cupom.codigo} deixa de valer.` : ""}`}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  disabled={salvando || (escolha.plano === atual.plano && escolha.ciclo === atual.ciclo)}
                  onClick={() => void trocar()}
                >
                  {salvando ? "Trocando…" : `Mudar para o ${doEscolhido.nome} ${escolha.ciclo}`}
                </Button>
                <Button type="button" variant="secondary" onClick={() => (setTrocando(false), setEscolha(atual), setErro(null))}>
                  Deixar como está
                </Button>
              </div>
            </div>
          ) : null}

          {!s.isento && !naGarantia && s.tera_garantia === false ? (
            <p className="m-0 text-xs text-[var(--color-text-tertiary)]">Pix, boleto ou cartão.</p>
          ) : null}
          {!s.isento && (naGarantia || s.tera_garantia !== false) ? (
            <p className="m-0 text-xs text-[var(--color-text-tertiary)]">
              Pix, boleto ou cartão. Garantia de {s.garantia_dias} dias: cancele nesse prazo e devolvemos o valor.
              {naGarantia ? ` A sua garantia vai até ${dataCurta(s.garantia_ate)}.` : ""}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {podePagar ? (
              <Button type="button" variant="primary" disabled={!doEscolhido.disponivel} onClick={() => ((pagoAteAntes.current = s.pago_ate), setPagando(true))}>
                {temCobrancaAberta ? "Pagar agora" : s.status === "cancelada" ? `Assinar de novo o ${doEscolhido.nome}` : `Assinar o ${doEscolhido.nome}`}
              </Button>
            ) : null}
            {podeTrocar && !trocando ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => (setTrocando(true), setAviso(null))}>
                <ArrowLeftRight size={15} aria-hidden /> Trocar de plano
              </Button>
            ) : null}
            {!s.isento && (s.pode_cancelar ?? (s.status === "ativa" || s.status === "atrasada")) ? (
              <Button type="button" variant="secondary" size="sm" className="text-[var(--state-bad-text)]" onClick={() => setCancelando(true)}>
                Cancelar assinatura
              </Button>
            ) : s.pode_reembolsar ? (
              <Button type="button" variant="secondary" size="sm" className="text-[var(--state-bad-text)]" onClick={() => void pedirReembolso()}>
                ↩️ Pedir o reembolso
              </Button>
            ) : null}
          </div>
          {podePagar && pacoteNoCheckout > 0 ? (
            <p className="m-0 mt-2 text-xs text-[var(--color-text-secondary)]">
              Inclui o pacote “Teo responde no WhatsApp” ({reais(pacoteNoCheckout)}).{" "}
              <button type="button" className="font-semibold underline" onClick={() => void tirarPacote()}>
                Tirar o pacote
              </button>
            </p>
          ) : null}
        </CardBody>
      </Card>

      <ContratarModal
        open={pagando}
        onClose={() => {
          setPagando(false);
          void carregar();
        }}
        valor={precoEscolhido / 100}
        plano={{ id: doEscolhido.id, nome: doEscolhido.nome }}
        ciclo={escolha.ciclo}
        garantiaDias={s.tera_garantia === false ? 0 : s.garantia_dias}
        cobraEm={(() => {
          // A primeira cobrança vence no fim dos dias grátis ou do período que sobrou (não hoje).
          const futuro = [s.teste_ate, s.pago_ate].filter((x): x is string => Boolean(x && new Date(x) > new Date())).sort().pop();
          return futuro ? new Date(new Date(futuro).getTime() - 3 * 3600_000).toISOString().slice(0, 10) : null;
        })()}
        temDocumento={Boolean(s.tem_documento)}
        titularSalvo={s.titular_salvo ?? null}
        formaInicial={temCobrancaAberta ? (s.forma ?? null) : null}
        destaques={TEXTO_DO_PLANO[doEscolhido.id].itens}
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
              : "Assinatura cancelada. O Teo segue até o fim do período pago.",
          );
          void carregar();
        }}
      />
    </>
  );
}
