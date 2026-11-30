import { cadastroPermitido } from "./auth.js";
import type { Db } from "./db.js";
import { digitosNacionais, validarCelularBr } from "./telefone_br.js";
import { catalogo, ehCiclo, ehPlano, PACOTE_IA, PLANOS, precoCentavos, precoDoPacote, receitaMensalComPacote, temPacote, valorDaAssinatura, type Ciclo, type Plano } from "./planos.js";

/**
 * Cobrança do KoreOS Teo (28/11/2026, decisão do Lucas: mensal fixo, Asaas do KoreOS, sem
 * teste grátis e com garantia de reembolso de 7 dias, "igual o KoreOS, a diferença é só o
 * tempo"). Uma assinatura mensal por pessoa, com fatura em que ela escolhe Pix, boleto ou
 * cartão no próprio Asaas: dado de cartão nunca passa pelo Teo. A primeira cobrança vence no
 * dia. O acesso é liberado pelo webhook, nunca pela volta do navegador.
 *
 * A conta do Asaas é a mesma do KoreOS: a referência `teo|<usuário>` separa o que é do Teo
 * (o webhook do KoreOS registra esses eventos como de organização desconhecida e segue).
 */

export interface OpcoesCobranca {
  db: Db;
  apiKey?: string;
  apiUrl: string;
  /** Sem uso desde os planos (planos.ts): o preço sai do plano e do ciclo. */
  precoCentavos?: number;
  /** Teste grátis em dias (0 = sem teste, a decisão atual). */
  testeDias: number;
  /** Garantia de reembolso, em dias desde o primeiro pagamento. */
  garantiaDias: number;
  /** Desligada (beta), todo mundo usa; ligada, vale a regra do acesso. */
  ligada: boolean;
  /** Primeiro pagamento confirmado (indicacao.ts: quem indicou ganha o mês). */
  aoPrimeiroPagamento?(usuarioId: string): Promise<void>;
  /** Convidados do beta (CADASTRO_PERMITIDO): a conta fica isenta depois de confirmar o e-mail. */
  convidados?: string[];
  /** Avisa a equipe (Telegram): dinheiro que entrou sem destino, estorno a fazer à mão, chargeback. */
  alertar?(texto: string): Promise<void>;
  fetcher?: typeof fetch;
}

export interface Situacao {
  acesso: boolean;
  isento: boolean;
  status: "teste" | "aguardando" | "ativa" | "atrasada" | "cancelada";
  teste_ate: Date | null;
  pago_ate: Date | null;
  fatura_url: string | null;
  preco_centavos: number;
  cobranca_ligada: boolean;
  /** Até quando cancelar devolve o dinheiro (null antes do primeiro pagamento). */
  garantia_ate: Date | null;
  /** Há uma assinatura no Asaas para cancelar (também a do cartão agendado nos dias grátis). */
  pode_cancelar: boolean;
  /** Troca esperando a diferença ser paga (Pix, boleto). */
  troca_pendente: { plano: Plano; ciclo: Ciclo; pacote: boolean; centavos: number; fatura_url: string | null } | null;
  garantia_dias: number;
  /** O CPF/CNPJ já foi informado: o checkout não pede de novo. */
  tem_documento: boolean;
  forma: FormaAsaas | null;
  /** CEP, número e celular do titular do último cartão (o checkout só pede o que faltar). */
  titular_salvo: Titular | null;
  plano: Plano;
  ciclo: Ciclo;
  /** Pacote "Teo responde no WhatsApp" ligado (Solo e Duo; no Completo já vem incluído). */
  pacote_ia: boolean;
  pacote: { nome: string; mensal_centavos: number; anual_centavos: number };
  /** Os planos à venda, com o preço mensal e o anual (10 mensais). */
  planos: ReturnType<typeof catalogo>;
}

export type FormaAsaas = "CREDIT_CARD" | "PIX" | "BOLETO";
export interface Titular {
  cep: string | null;
  numero: string | null;
  celular: string | null;
}

/** O que a pessoa manda no checkout. O cartão vai ao Asaas e não é gravado nem logado aqui. */
export interface PedidoDeAssinatura {
  forma: FormaAsaas;
  plano?: Plano;
  ciclo?: Ciclo;
  documento?: string;
  cartao?: { nome?: string; numero?: string; mes?: string; ano?: string; cvv?: string };
  titular?: { cep?: string; numero?: string; celular?: string };
  remoteIp?: string;
}

/** O que a tela mostra da primeira cobrança (mesmo formato do checkout do KoreOS). */
export interface DadosDaCobranca {
  forma: FormaAsaas;
  situacao: "pago" | "aguardando";
  valor: number | null;
  vencimento: string | null;
  url: string | null;
  pix?: { imagem: string | null; copiaECola: string | null };
  boleto?: { linhaDigitavel: string | null; pdf: string | null };
}

export type ResultadoDoCheckout = ({ ok: true } & DadosDaCobranca) | { ok: false; status: number; code: string; message: string };

/** Erro do Asaas com o status: 4xx é recusa antes de criar; o resto pode ter criado. */
/** Outra troca (ou um checkout) da mesma pessoa está em andamento. */
export class TrocaEmAndamento extends Error {
  constructor(mensagem = "Já tem uma mudança da sua assinatura em andamento. Espere um minuto e tente de novo.") {
    super(mensagem);
  }
}

export class AsaasErro extends Error {
  constructor(
    readonly status: number,
    readonly descricao: string,
  ) {
    super(`Asaas: ${descricao}`);
    this.name = "AsaasErro";
  }
}

/** Sem resposta, tempo esgotado ou 5xx: não dá para saber se o Asaas criou a cobrança. */
/** Soma meses sem estourar o dia: 31/jan + 1 mês é 28/fev, não 3/mar (o acesso ganhava dias). */
export function somarMeses(d: Date, meses: number): Date {
  const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1, d.getUTCHours(), d.getUTCMinutes()));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d.getUTCDate(), ultimo));
  return alvo;
}

/** A data (AAAA-MM-DD) em São Paulo: o vencimento no Asaas é por dia, no fuso de Brasília. */
const diaEmSp = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);

const DIA = 86400_000;
/** Duração média de um ciclo, para o valor por dia do proporcional. */
const DURACAO: Record<Ciclo, number> = { mensal: (365.25 / 12) * DIA, anual: 365.25 * DIA };
/** Referência da cobrança avulsa da diferença de uma troca. */
const REF_AJUSTE = "teo-ajuste|";
/** Dias de atraso (depois do fim do período pago) até a assinatura ser encerrada: os mesmos da tolerância (TOLERANCIA_DIAS). */
const INADIMPLENCIA_DIAS = 2;
/** Eventos que devolvem o dinheiro (estorno, chargeback, recebimento em dinheiro desfeito). */
const ESTORNO = new Set(["PAYMENT_REFUNDED", "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE", "PAYMENT_RECEIVED_IN_CASH_UNDONE"]);

/** O plano de antes de uma troca (para desfazer se a diferença for estornada). */
interface PlanoDeAntes {
  plano: Plano;
  ciclo: Ciclo;
  pacote: boolean;
  pago_ate: string | null;
}

/** O que fica guardado enquanto a diferença de uma troca não é paga. */
interface TrocaPendente {
  plano: Plano;
  ciclo: Ciclo;
  pacote: boolean;
  novo_pago_ate: string | null;
  /** Vazio enquanto o Asaas não respondeu (o webhook reconhece pelo valor). */
  pagamento_id: string;
  fatura_url: string | null;
  centavos: number;
  criado_em: string;
  de: PlanoDeAntes;
}

/** A última troca paga, com o pagamento da diferença e o plano de antes. */
interface UltimaTroca {
  pagamento_id: string;
  de: PlanoDeAntes;
}

const semCerteza = (err: unknown) => !(err instanceof AsaasErro && err.status >= 400 && err.status < 500);

const MENSAGEM_SEM_CONFIRMACAO =
  'O Asaas não confirmou a cobrança a tempo. Não pague por outro meio: se o pagamento passou, o Teo libera sozinho em alguns minutos. Aguarde e use "Conferir de novo".';
/** Por quanto tempo uma tentativa sem resposta ainda é procurada no Asaas antes de criar outra. */
const JANELA_INCERTA_MS = 30 * 60 * 1000;
const FORMAS = new Set<FormaAsaas>(["CREDIT_CARD", "PIX", "BOLETO"]);
const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** Confere o cartão e o titular antes de ir ao Asaas (mesma regra do backend do KoreOS). */
export function validarCartaoETitular(cartao: PedidoDeAssinatura["cartao"], titular: Titular) {
  const numero = digitos(cartao?.numero);
  const mes = digitos(cartao?.mes).padStart(2, "0");
  let ano = digitos(cartao?.ano);
  if (ano.length === 2) ano = `20${ano}`;
  const cvv = digitos(cartao?.cvv);
  const nome = String(cartao?.nome ?? "").trim();
  const cartaoOk = numero.length >= 13 && numero.length <= 19 && nome && /^(0[1-9]|1[0-2])$/.test(mes) && ano.length === 4 && cvv.length >= 3 && cvv.length <= 4;
  if (!cartaoOk) return { ok: false as const, code: "CARTAO_INVALIDO", message: "Confira o nome, o número, a validade e o código do cartão." };
  const cep = digitos(titular.cep);
  const numeroEndereco = String(titular.numero ?? "").trim();
  const celular = digitosNacionais(titular.celular);
  if (cep.length !== 8 || !numeroEndereco) return { ok: false as const, code: "TITULAR_INVALIDO", message: "Confira o CEP e o número do endereço do titular." };
  const problema = validarCelularBr(celular);
  if (problema) return { ok: false as const, code: "TITULAR_INVALIDO", message: `Celular do titular: ${problema}` };
  return {
    ok: true as const,
    cartao: { holderName: nome, number: numero, expiryMonth: mes, expiryYear: ano, ccv: cvv },
    titular: { postalCode: cep, addressNumber: numeroEndereco.slice(0, 20), mobilePhone: celular, phone: celular },
    guardar: { cep, numero: numeroEndereco.slice(0, 20), celular } satisfies Titular,
  };
}


/** O que aconteceu no cancelamento. Boleto não aceita estorno: vira devolução manual por Pix. */
export interface ResultadoCancelamento {
  garantia: boolean;
  estornadas: string[];
  manual: { id: string; valor: number }[];
}

const PAGO = new Set(["CONFIRMED", "RECEIVED"]);
const ABERTA = new Set(["PENDING", "OVERDUE", "AWAITING_RISK_ANALYSIS"]);
const ESTORNAVEL = new Set(["CREDIT_CARD", "PIX"]);

/**
 * Dias de tolerância depois do fim do período pago, antes de cortar (Lucas, 29/11/2026: "no máximo
 * dois dias, e depois encerra"; Pix e boleto levam um tempo). O Teo avisa no grupo antes de parar.
 */
export const TOLERANCIA_DIAS = 2;
export const REFERENCIA = (usuarioId: string) => `teo|${usuarioId}`;

export function soDigitos(doc: string): string | null {
  const d = doc.replace(/\D/g, "");
  return d.length === 11 || d.length === 14 ? d : null;
}

export function criarCobranca(o: OpcoesCobranca) {
  const { db } = o;
  const f = o.fetcher ?? fetch;

  async function asaas<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
    if (!o.apiKey) throw new Error("cobrança não configurada");
    const r = await f(`${o.apiUrl.replace(/\/+$/, "")}${caminho}`, {
      method: metodo,
      headers: { access_token: o.apiKey, "Content-Type": "application/json", Accept: "application/json", "User-Agent": "KoreOS-Teo" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await r.json().catch(() => null)) as { errors?: { description?: string }[] } | null;
    // A chave nunca aparece no erro: só a descrição que o Asaas devolveu.
    if (!r.ok) throw new AsaasErro(r.status, j?.errors?.map((e) => e.description).filter(Boolean).join("; ") || String(r.status));
    return j as T;
  }

  async function alertar(texto: string) {
    console.warn(JSON.stringify({ msg: "alerta da cobrança", texto }));
    await o.alertar?.(texto).catch(() => undefined);
  }

  /** Convidado do beta com o e-mail confirmado (sem confirmar, qualquer um se cadastraria com o endereço). */
  async function convidadoConfirmado(usuarioId: string): Promise<boolean> {
    if (!o.convidados?.length) return false;
    const u = (await db.query<{ email: string; verificado: boolean }>('SELECT email, "emailVerified" AS verificado FROM "user" WHERE id = $1', [usuarioId])).rows[0];
    return Boolean(u?.verificado && cadastroPermitido(u.email, o.convidados));
  }

  /** Garante a linha da pessoa: convidado do beta nasce isento; os outros, aguardando o primeiro pagamento. */
  async function linha(usuarioId: string) {
    const ler = async () =>
      (
        await db.query<{
          isento: boolean;
          status: Situacao["status"];
          teste_ate: Date | null;
          pago_ate: Date | null;
          fatura_url: string | null;
          cliente_id: string | null;
          assinatura_id: string | null;
          primeiro_pagamento_em: Date | null;
          documento: string | null;
          forma: FormaAsaas | null;
          titular: Titular | null;
          checkout_incerto_em: Date | null;
          plano: Plano;
          ciclo: Ciclo;
          pacote_ia: boolean;
          plano_pedido: Plano | null;
          ciclo_pedido: Ciclo | null;
          troca_pendente: TrocaPendente | null;
          ultima_troca: UltimaTroca | null;
        }>(
          `SELECT isento, status, teste_ate, pago_ate, fatura_url, cliente_id, assinatura_id, primeiro_pagamento_em,
                  documento, forma, titular, checkout_incerto_em, plano, ciclo, pacote_ia, plano_pedido, ciclo_pedido, troca_pendente, ultima_troca
             FROM assinaturas WHERE usuario_id = $1`,
          [
            usuarioId,
          ],
        )
      ).rows[0];
    const l = await ler();
    if (l) {
      // Convidado que confirmou o e-mail depois de a linha nascer: passa a isento (se ainda não pagou).
      if (!l.isento && !l.assinatura_id && !l.primeiro_pagamento_em && (l.status === "aguardando" || l.status === "teste") && (await convidadoConfirmado(usuarioId))) {
        await db.query("UPDATE assinaturas SET isento = true, status = 'ativa', atualizado_em = now() WHERE usuario_id = $1", [usuarioId]);
        return (await ler())!;
      }
      return l;
    }
    const isento = await convidadoConfirmado(usuarioId);
    await db.query(
      `INSERT INTO assinaturas (usuario_id, isento, status, teste_ate)
       VALUES ($1, $3, CASE WHEN $3 THEN 'ativa' WHEN $2::int > 0 THEN 'teste' ELSE 'aguardando' END,
               CASE WHEN NOT $3 AND $2::int > 0 THEN now() + make_interval(days => $2::int) END)
       ON CONFLICT (usuario_id) DO NOTHING`,
      [usuarioId, o.testeDias, isento],
    );
    return (await ler())!;
  }

  function temAcesso(l: { isento: boolean; teste_ate: Date | null; pago_ate: Date | null }, agora = new Date()): boolean {
    if (!o.ligada || l.isento) return true;
    if (l.teste_ate && new Date(l.teste_ate) > agora) return true;
    return Boolean(l.pago_ate && new Date(l.pago_ate).getTime() + TOLERANCIA_DIAS * 86400_000 > agora.getTime());
  }

  /**
   * A cobrança em aberto mais antiga da assinatura (ou, sem nenhuma em aberto, a última paga), com o
   * Pix ou o boleto para pagar na tela. Não confia na ordem do Asaas: com atraso, a primeira da lista
   * pode ser a já paga, e a tela diria "pago" sem cobrar o que está vencido.
   */
  async function dadosDaPrimeiraCobranca(assinaturaId: string, forma: FormaAsaas): Promise<DadosDaCobranca | null> {
    type C = { id: string; status: string; value: number; dueDate?: string; invoiceUrl?: string; bankSlipUrl?: string };
    // Em aberto primeiro, pelo filtro de status (documentado); a lista sem filtro não tem ordem
    // garantida e, com mais de 20 cobranças, poderia não trazer a vencida.
    const abertas: C[] = [];
    for (const st of ["OVERDUE", "PENDING", "AWAITING_RISK_ANALYSIS"]) {
      const r = await asaas<{ data?: C[] }>("GET", `/subscriptions/${assinaturaId}/payments?status=${st}`);
      abertas.push(...(r.data ?? []));
    }
    const todas = abertas.length ? [] : ((await asaas<{ data?: C[] }>("GET", `/subscriptions/${assinaturaId}/payments?limit=20`)).data ?? []);
    const lista = [...abertas, ...todas].sort((x, y) => String(x.dueDate ?? "").localeCompare(String(y.dueDate ?? "")));
    // Em análise de risco também está em aberto (sem isto, a tela não achava a cobrança e a próxima
    // tentativa apagava e recriava a assinatura).
    const c = lista.find((x) => ABERTA.has(x.status)) ?? lista.filter((x) => PAGO.has(x.status)).pop();
    if (!c) return null;
    const pago = PAGO.has(c.status);
    const base: DadosDaCobranca = { forma, situacao: pago ? "pago" : "aguardando", valor: c.value ?? null, vencimento: c.dueDate ?? null, url: c.invoiceUrl ?? null };
    if (pago) return base;
    if (forma === "PIX") {
      const qr = await asaas<{ encodedImage?: string; payload?: string }>("GET", `/payments/${c.id}/pixQrCode`);
      return { ...base, pix: { imagem: qr.encodedImage ?? null, copiaECola: qr.payload ?? null } };
    }
    if (forma === "BOLETO") {
      const linhaDigitavel = await asaas<{ identificationField?: string }>("GET", `/payments/${c.id}/identificationField`);
      return { ...base, boleto: { linhaDigitavel: linhaDigitavel.identificationField ?? null, pdf: c.bankSlipUrl ?? null } };
    }
    return base;
  }

  /** A assinatura ativa desta pessoa no Asaas, pela referência (retomada de tentativa sem resposta). */
  async function assinaturaPelaReferencia(clienteId: string, usuarioId: string) {
    const r = await asaas<{ data?: { id: string; status: string; externalReference?: string; value?: number; cycle?: string; billingType?: string }[] }>(
      "GET",
      `/subscriptions?customer=${encodeURIComponent(clienteId)}&externalReference=${encodeURIComponent(REFERENCIA(usuarioId))}&limit=10`,
    );
    return (r.data ?? []).find((a) => a.status === "ACTIVE" && a.externalReference === REFERENCIA(usuarioId)) ?? null;
  }

  /**
   * A compensação de uma troca (Lucas, 29/11/2026), pelo valor por DIA de tudo o que falta do
   * período pago (sem teto de um ciclo: quem tem meses ganhos, de indicação ou de uma troca de
   * ciclo, tem esses meses contados). Mesmo ciclo: (valor novo − atual) por dia × dias que faltam;
   * o período não muda. Ciclo novo: o que falta vira crédito; se ele não cobre o ciclo novo, cobra a
   * diferença e o ciclo novo começa hoje; se cobre, não cobra e o crédito vira TEMPO no preço novo.
   * Abaixo de R$ 5 (o mínimo do Asaas) não cobra.
   */
  function diferencaDaTroca(
    l: Awaited<ReturnType<typeof linha>>,
    plano: Plano,
    ciclo: Ciclo,
    pacote: boolean,
    agora = new Date(),
  ): { cobrar: number; novoPagoAte: Date | null } {
    const atual = valorDaAssinatura(l.plano, l.ciclo, l.pacote_ia);
    const novo = valorDaAssinatura(plano, ciclo, pacote);
    const restante = l.pago_ate ? Math.max(0, new Date(l.pago_ate).getTime() - agora.getTime()) : 0;
    if (ciclo === l.ciclo) {
      const cobrar = Math.round(((novo - atual) * restante) / DURACAO[ciclo]);
      return { cobrar: cobrar >= 500 ? cobrar : 0, novoPagoAte: null };
    }
    const credito = (atual * restante) / DURACAO[l.ciclo];
    const cobrar = Math.round(novo - credito);
    if (cobrar >= 500) return { cobrar, novoPagoAte: somarMeses(agora, ciclo === "anual" ? 12 : 1) };
    return { cobrar: 0, novoPagoAte: new Date(agora.getTime() + Math.round((DURACAO[ciclo] * credito) / novo)) };
  }

  /**
   * Cobra a diferença numa cobrança avulsa: no cartão salvo da assinatura quando o Asaas deu o token
   * (com o IP de quem pediu, que o Asaas exige); senão, uma fatura (Pix, boleto ou cartão) que vence
   * em 3 dias (boleto compensa em 1 a 2). Referência `teo-ajuste|`: o webhook dela aplica a troca.
   */
  async function cobrarDiferenca(
    usuarioId: string,
    l: Awaited<ReturnType<typeof linha>>,
    centavos: number,
    descricao: string,
    remoteIp?: string,
  ): Promise<{ id: string; pago: boolean; fatura_url: string | null }> {
    if (!l.cliente_id || !l.assinatura_id) throw new Error("assinatura sem cliente no Asaas");
    let token: string | null = null;
    if (l.forma === "CREDIT_CARD" && remoteIp) {
      const p = await asaas<{ data?: { status: string; creditCard?: { creditCardToken?: string } }[] }>(
        "GET",
        `/subscriptions/${l.assinatura_id}/payments?limit=20`,
      ).catch(() => ({ data: [] as { status: string; creditCard?: { creditCardToken?: string } }[] }));
      token = (p.data ?? []).find((x) => PAGO.has(x.status) && x.creditCard?.creditCardToken)?.creditCard?.creditCardToken ?? null;
    }
    const pg = await asaas<{ id: string; status?: string; invoiceUrl?: string }>("POST", "/payments", {
      customer: l.cliente_id,
      billingType: token ? "CREDIT_CARD" : l.forma && l.forma !== "CREDIT_CARD" ? l.forma : "UNDEFINED",
      value: centavos / 100,
      dueDate: diaEmSp(new Date(Date.now() + (token ? 0 : 3 * DIA))),
      description: `KoreOS Teo: ${descricao}`,
      externalReference: `${REF_AJUSTE}${usuarioId}`,
      ...(token ? { creditCardToken: token, remoteIp } : {}),
    });
    const pago = Boolean(pg.status && PAGO.has(pg.status));
    return { id: pg.id, pago, fatura_url: pago ? null : (pg.invoiceUrl ?? null) };
  }

  /** A cobrança de ajuste criada numa tentativa sem resposta (mesma pessoa, mesmo valor, hoje). */
  async function ajustePelaReferencia(clienteId: string | null, usuarioId: string, centavos: number) {
    if (!clienteId) return null;
    const r = await asaas<{ data?: { id: string; status: string; value: number; invoiceUrl?: string; dateCreated?: string }[] }>(
      "GET",
      `/payments?customer=${encodeURIComponent(clienteId)}&externalReference=${encodeURIComponent(`${REF_AJUSTE}${usuarioId}`)}&limit=10`,
    );
    const ontem = diaEmSp(new Date(Date.now() - DIA));
    const c = (r.data ?? []).find((x) => Math.round(x.value * 100) === centavos && (x.dateCreated ?? "").slice(0, 10) >= ontem && x.status !== "DELETED");
    return c ? { id: c.id, pago: PAGO.has(c.status), fatura_url: PAGO.has(c.status) ? null : (c.invoiceUrl ?? null) } : null;
  }

  /**
   * Leva a próxima cobrança da assinatura para `para`. No Asaas, o `nextDueDate` da assinatura é a
   * próxima cobrança AINDA NÃO GERADA (doc), e a seguinte costuma já existir como PENDING (gerada ~40
   * dias antes). Então: a pendente vai para `para` e a assinatura passa a gerar a partir do ciclo
   * seguinte; sem pendente, a assinatura gera em `para`. Nunca as duas na mesma data.
   */
  async function reagendar(assinaturaId: string, para: Date, ciclo: Ciclo): Promise<void> {
    const r = await asaas<{ data?: { id: string; dueDate?: string }[] }>("GET", `/subscriptions/${assinaturaId}/payments?status=PENDING`);
    const pendentes = (r.data ?? []).filter((p) => p.dueDate).sort((x, y) => String(x.dueDate).localeCompare(String(y.dueDate)));
    if (!pendentes.length) {
      await asaas("POST", `/subscriptions/${assinaturaId}`, { nextDueDate: diaEmSp(para) });
      return;
    }
    await asaas("POST", `/payments/${pendentes[0].id}`, { dueDate: diaEmSp(para) });
    // Mais de uma pendente (raro): as outras saem, e a assinatura gera de novo no ciclo certo.
    for (const p of pendentes.slice(1)) await asaas("DELETE", `/payments/${p.id}`).catch(() => undefined);
    await asaas("POST", `/subscriptions/${assinaturaId}`, { nextDueDate: diaEmSp(somarMeses(para, ciclo === "anual" ? 12 : 1)) });
  }

  /**
   * Aplica uma troca (plano, ciclo, pacote) que já está paga ou não custa nada: o Asaas passa a cobrar
   * o valor novo na renovação, e o banco grava o plano. `registro` guarda de onde veio, para desfazer
   * se a diferença for estornada ou contestada. Idempotente (o webhook pode repetir).
   */
  async function aplicarTroca(
    usuarioId: string,
    assinaturaId: string | null,
    t: { plano: Plano; ciclo: Ciclo; pacote: boolean; novoPagoAte: Date | null },
    registro?: UltimaTroca,
  ) {
    const pacote = temPacote(t.plano, t.pacote);
    if (assinaturaId) {
      await asaas("POST", `/subscriptions/${assinaturaId}`, {
        value: valorDaAssinatura(t.plano, t.ciclo, pacote) / 100,
        cycle: t.ciclo === "anual" ? "YEARLY" : "MONTHLY",
        description: `KoreOS Teo ${PLANOS[t.plano].nome}${pacote ? ` + ${PACOTE_IA.nome}` : ""}, assinatura ${t.ciclo}`,
        updatePendingPayments: true,
      });
      if (t.novoPagoAte) await reagendar(assinaturaId, t.novoPagoAte, t.ciclo);
    }
    await db.query(
      `UPDATE assinaturas SET plano = $2, ciclo = $3, pacote_ia = $4, pago_ate = COALESCE($5, pago_ate),
         plano_pedido = NULL, ciclo_pedido = NULL, troca_pendente = NULL, ultima_troca = COALESCE($6::jsonb, ultima_troca), atualizado_em = now()
       WHERE usuario_id = $1`,
      [usuarioId, t.plano, t.ciclo, pacote, t.novoPagoAte, registro ? JSON.stringify(registro) : null],
    );
  }

  /** Uma mudança por vez por pessoa (checkout, troca, cancelamento): a mesma trava. */
  async function travar(usuarioId: string): Promise<boolean> {
    const r = await db.query(
      `UPDATE assinaturas SET checkout_ate = now() + interval '3 minutes'
        WHERE usuario_id = $1 AND (checkout_ate IS NULL OR checkout_ate < now()) RETURNING 1`,
      [usuarioId],
    );
    return Boolean(r.rowCount);
  }
  const destravar = (usuarioId: string) => db.query("UPDATE assinaturas SET checkout_ate = NULL WHERE usuario_id = $1", [usuarioId]).catch(() => undefined);

  /**
   * Troca de plano ou pacote de quem paga (Lucas, 29/11/2026: vale na hora, cobrando só o adicional).
   * Sem diferença, ou sem cobrar (admin): aplica já. Com diferença: a pendência é gravada ANTES de
   * cobrar; no cartão aprovado aplica já; em fatura fica pendente até o webhook confirmar o pagamento.
   * A linha é relida depois da trava (duas abas não trocam ao mesmo tempo).
   */
  async function trocar(
    usuarioId: string,
    montar: (l: Awaited<ReturnType<typeof linha>>) => { plano: Plano; ciclo: Ciclo; pacote: boolean },
    descricao: string,
    opcoes: { remoteIp?: string; cobrar?: boolean },
  ): Promise<{ cobrado_centavos: number; fatura_url: string | null; pendente: boolean; de: { plano: Plano; ciclo: Ciclo; pacote: boolean } }> {
    if (!(await travar(usuarioId))) throw new TrocaEmAndamento();
    try {
      const l = await linha(usuarioId);
      if (!l.assinatura_id) throw new TrocaEmAndamento("A assinatura mudou enquanto você trocava. Recarregue a página.");
      const alvo = montar(l);
      const de = { plano: l.plano, ciclo: l.ciclo, pacote: l.pacote_ia };
      if (l.troca_pendente) {
        const t = l.troca_pendente;
        if (!t.pagamento_id) {
          // Tentativa sem resposta do Asaas: espera o webhook um tempo antes de liberar outra.
          if (Date.now() - new Date(t.criado_em).getTime() < 30 * 60_000) throw new TrocaEmAndamento();
        } else {
          // A fatura anterior pode ter acabado de ser paga: só sai se o Asaas apagar; senão, espera o webhook.
          const apagou = await asaas("DELETE", `/payments/${t.pagamento_id}`)
            .then(() => true)
            .catch((err) => err instanceof AsaasErro && err.status === 404);
          if (!apagou) throw new TrocaEmAndamento();
        }
        await db.query("UPDATE assinaturas SET troca_pendente = NULL WHERE usuario_id = $1", [usuarioId]);
      }
      const d = opcoes.cobrar === false ? { cobrar: 0, novoPagoAte: null } : diferencaDaTroca(l, alvo.plano, alvo.ciclo, alvo.pacote);
      if (d.cobrar <= 0) {
        await aplicarTroca(usuarioId, l.assinatura_id, { ...alvo, novoPagoAte: d.novoPagoAte });
        return { cobrado_centavos: 0, fatura_url: null, pendente: false, de };
      }
      const pend: TrocaPendente = {
        ...alvo,
        novo_pago_ate: d.novoPagoAte ? d.novoPagoAte.toISOString() : null,
        pagamento_id: "",
        fatura_url: null,
        centavos: d.cobrar,
        criado_em: new Date().toISOString(),
        de: { ...de, pago_ate: l.pago_ate ? new Date(l.pago_ate).toISOString() : null },
      };
      const gravar = () => db.query("UPDATE assinaturas SET troca_pendente = $2::jsonb WHERE usuario_id = $1", [usuarioId, JSON.stringify(pend)]);
      await gravar();
      let c: { id: string; pago: boolean; fatura_url: string | null } | null;
      try {
        c = await cobrarDiferenca(usuarioId, l, d.cobrar, descricao, opcoes.remoteIp);
      } catch (err) {
        if (!semCerteza(err)) {
          await db.query("UPDATE assinaturas SET troca_pendente = NULL WHERE usuario_id = $1", [usuarioId]);
          throw err;
        }
        // Sem resposta: a cobrança pode ter sido criada (e até aprovada). Procura antes de desistir;
        // sem achar, a pendência fica (sem id) e o webhook a reconhece pelo valor.
        c = await ajustePelaReferencia(l.cliente_id, usuarioId, d.cobrar).catch(() => null);
        if (!c) throw err;
      }
      pend.pagamento_id = c.id;
      pend.fatura_url = c.fatura_url;
      await gravar();
      if (c.pago) await aplicarTroca(usuarioId, l.assinatura_id, { ...alvo, novoPagoAte: d.novoPagoAte }, { pagamento_id: c.id, de: pend.de });
      return { cobrado_centavos: d.cobrar, fatura_url: c.fatura_url, pendente: !c.pago, de };
    } finally {
      await destravar(usuarioId);
    }
  }

  /**
   * Um pagamento da assinatura entrou: o acesso vai até um ciclo depois do vencimento dele; se é da
   * assinatura atual, o plano pedido no checkout passa a valer. Usado pelo webhook e pela conciliação.
   */
  async function aplicarPagamento(usuario: string, assinaturaId: string, vencimento: string, pagamentoId?: string): Promise<{ aplicou: boolean; planoMudou: boolean }> {
    const ciclo =
      (
        await db.query<{ ciclo: Ciclo }>(
          "SELECT CASE WHEN assinatura_id = $2 THEN COALESCE(ciclo_pedido, ciclo) ELSE ciclo END AS ciclo FROM assinaturas WHERE usuario_id = $1",
          [usuario, assinaturaId],
        )
      ).rows[0]?.ciclo ?? "mensal";
    const ate = somarMeses(new Date(`${vencimento}T12:00:00Z`), ciclo === "anual" ? 12 : 1);
    // O "primeiro" sai do mesmo UPDATE (linha travada): CONFIRMED e RECEIVED juntos não duplicam.
    // Cancelada só barra pagamento de outra assinatura.
    const r = await db.query<{ primeiro: boolean; mudou: boolean }>(
      `WITH antes AS (SELECT primeiro_pagamento_em IS NULL AS p, plano AS pl, ciclo AS ci FROM assinaturas WHERE usuario_id = $1 FOR UPDATE)
       UPDATE assinaturas SET status = 'ativa', pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), fatura_url = NULL,
         primeiro_pagamento_em = COALESCE(primeiro_pagamento_em, now()), atualizado_em = now(),
         plano = CASE WHEN assinatura_id = $3 THEN COALESCE(plano_pedido, plano) ELSE plano END,
         ciclo = CASE WHEN assinatura_id = $3 THEN COALESCE(ciclo_pedido, ciclo) ELSE ciclo END,
         plano_pedido = CASE WHEN assinatura_id = $3 THEN NULL ELSE plano_pedido END,
         ciclo_pedido = CASE WHEN assinatura_id = $3 THEN NULL ELSE ciclo_pedido END
       WHERE usuario_id = $1
         AND (status <> 'cancelada' OR (assinatura_id IS NOT NULL AND assinatura_id = $3))
       RETURNING (SELECT p FROM antes) AS primeiro,
                 (plano IS DISTINCT FROM (SELECT pl FROM antes) OR ciclo IS DISTINCT FROM (SELECT ci FROM antes)) AS mudou`,
      [usuario, ate, assinaturaId],
    );
    if (!r.rowCount) {
      await alertar(`💸 Teo: pagamento ${pagamentoId ?? "?"} de uma assinatura que não é a atual (conta ${usuario}). Conferir no Asaas e devolver se for o caso.`);
      return { aplicou: false, planoMudou: false };
    }
    if (r.rows[0]?.primeiro && o.aoPrimeiroPagamento) await o.aoPrimeiroPagamento(usuario).catch(() => undefined);
    return { aplicou: true, planoMudou: Boolean(r.rows[0]?.mudou) };
  }

  /** Devolve uma cobrança registrada em `estornos`: cartão e Pix pelo Asaas; o resto vira manual. */
  async function estornar(c: { id: string; billingType: string; value: number }): Promise<"estornado" | "manual"> {
    let situacao: "estornado" | "manual" = "manual";
    if (ESTORNAVEL.has(c.billingType)) {
      situacao = await asaas("POST", `/payments/${c.id}/refund`, { description: `Garantia de ${o.garantiaDias} dias do KoreOS Teo` })
        .then(() => "estornado" as const)
        .catch((err) => (err instanceof AsaasErro && /refund|estorn/i.test(err.descricao) && /j[aá]/i.test(err.descricao) ? ("estornado" as const) : ("manual" as const)));
    }
    await db.query("UPDATE estornos SET situacao = $2, atualizado_em = now() WHERE pagamento_id = $1", [c.id, situacao]);
    return situacao;
  }

  async function contratar(
    u: { id: string; nome: string; email: string },
    pedido: PedidoDeAssinatura,
    l: Awaited<ReturnType<typeof linha>>,
  ): Promise<ResultadoDoCheckout> {
    const plano = pedido.plano ?? l.plano;
    const ciclo = pedido.ciclo ?? l.ciclo;
    const doc = soDigitos(String(pedido.documento ?? "")) ?? l.documento;
    if (!doc) return { ok: false, status: 400, code: "DOCUMENTO_INVALIDO", message: "CPF ou CNPJ inválido." };

    // Cartão: o que a tela não pediu sai do que já foi informado da outra vez.
    let cartao: Extract<ReturnType<typeof validarCartaoETitular>, { ok: true }> | null = null;
    if (pedido.forma === "CREDIT_CARD") {
      const salvo = l.titular ?? { cep: null, numero: null, celular: null };
      const t: Titular = {
        cep: digitos(pedido.titular?.cep) || salvo.cep,
        numero: String(pedido.titular?.numero ?? "").trim() || salvo.numero,
        celular: digitos(pedido.titular?.celular) || salvo.celular,
      };
      const v = validarCartaoETitular(pedido.cartao, t);
      if (!v.ok) return { ok: false, status: 400, code: v.code, message: v.message };
      cartao = v;
    }

    // Já existe uma assinatura sem pagamento confirmado: paga, só espera o webhook; mesma forma
    // (fora o cartão), reaproveita a cobrança; outra forma, troca.
    if (l.assinatura_id && l.status !== "cancelada") {
      const atual = await dadosDaPrimeiraCobranca(l.assinatura_id, l.forma ?? pedido.forma);
      if (atual?.situacao === "pago") return { ok: true, ...atual };
      const mesmoPlano = (l.plano_pedido ?? l.plano) === plano && (l.ciclo_pedido ?? l.ciclo) === ciclo;
      if (atual && mesmoPlano && l.forma === pedido.forma && pedido.forma !== "CREDIT_CARD") return { ok: true, ...atual };
      // 404: já não existe no Asaas (sem isto, o checkout travava para sempre).
      await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch((err) => {
        if (!(err instanceof AsaasErro && err.status === 404)) throw err;
      });
      await db.query("UPDATE assinaturas SET assinatura_id = NULL, fatura_url = NULL, atualizado_em = now() WHERE usuario_id = $1", [u.id]);
    }

    let cliente = l.cliente_id;
    const contato = cartao ? { mobilePhone: cartao.titular.mobilePhone, postalCode: cartao.titular.postalCode, addressNumber: cartao.titular.addressNumber } : {};
    if (!cliente) {
      cliente = (
        await asaas<{ id: string }>("POST", "/customers", {
          name: u.nome || u.email,
          email: u.email,
          cpfCnpj: doc,
          externalReference: REFERENCIA(u.id),
          notificationDisabled: false,
          ...contato,
        })
      ).id;
    } else if (doc !== l.documento) {
      await asaas("POST", `/customers/${cliente}`, { cpfCnpj: doc, ...contato });
    }
    await db.query("UPDATE assinaturas SET cliente_id = $2, documento = $3 WHERE usuario_id = $1", [u.id, cliente, doc]);

    // Tentativa anterior sem resposta: ela pode ter criado a assinatura. Confere antes.
    const agora = new Date();
    let assinatura: { id: string } | null =
      l.checkout_incerto_em && agora.getTime() - new Date(l.checkout_incerto_em).getTime() < JANELA_INCERTA_MS
        ? await assinaturaPelaReferencia(cliente, u.id).catch(() => null)
        : null;
    // A tentativa sem resposta pode ter sido de outro plano, ciclo ou forma: aí ela sai e a nova é
    // criada (senão quem pagou o Completo anual ficaria com o Solo mensal, ou o contrário).
    const valorEsperado = valorDaAssinatura(plano, ciclo, l.pacote_ia) / 100;
    const r0 = assinatura as { id: string; value?: number; cycle?: string; billingType?: string } | null;
    if (r0 && (r0.value !== valorEsperado || r0.cycle !== (ciclo === "anual" ? "YEARLY" : "MONTHLY") || r0.billingType !== pedido.forma)) {
      await asaas("DELETE", `/subscriptions/${r0.id}`).catch((err) => {
        if (!(err instanceof AsaasErro && err.status === 404)) throw err;
      });
      assinatura = null;
    }

    if (!assinatura) {
      // A marca entra antes do POST: se o Asaas criar e a resposta se perder, a próxima confere.
      await db.query("UPDATE assinaturas SET checkout_incerto_em = $2 WHERE usuario_id = $1", [u.id, agora]);
      const corpo = {
        customer: cliente,
        billingType: pedido.forma,
        value: valorDaAssinatura(plano, ciclo, l.pacote_ia) / 100,
        // Com dias grátis (indicação) ou período já pago (quem cancelou e voltou), a primeira cobrança
        // vence no fim deles, para não cobrar duas vezes o mesmo período; sem nenhum, hoje.
        nextDueDate: diaEmSp(
          new Date(Math.max(agora.getTime(), l.teste_ate ? new Date(l.teste_ate).getTime() : 0, l.pago_ate ? new Date(l.pago_ate).getTime() : 0)),
        ),
        cycle: ciclo === "anual" ? "YEARLY" : "MONTHLY",
        description: `KoreOS Teo ${PLANOS[plano].nome}, assinatura ${ciclo}`,
        externalReference: REFERENCIA(u.id),
      };
      try {
        assinatura = await asaas<{ id: string }>(
          "POST",
          "/subscriptions",
          cartao
            ? {
                ...corpo,
                creditCard: cartao.cartao,
                creditCardHolderInfo: { ...cartao.titular, name: cartao.cartao.holderName, email: u.email, cpfCnpj: doc },
                ...(pedido.remoteIp ? { remoteIp: pedido.remoteIp } : {}),
              }
            : corpo,
        );
      } catch (err) {
        if (!semCerteza(err)) {
          await db.query("UPDATE assinaturas SET checkout_incerto_em = NULL WHERE usuario_id = $1", [u.id]);
          if (cartao) return { ok: false, status: 422, code: "CARTAO_RECUSADO", message: `Cartão não aprovado: ${(err as AsaasErro).descricao}` };
          throw err;
        }
        assinatura = await assinaturaPelaReferencia(cliente, u.id).catch(() => null);
        if (!assinatura) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
      }
    }

    // O plano escolhido fica como pedido e só vale no pagamento (Lucas, 29/11/2026: "a conta só ativa
    // depois de pagar"): nem quem tem dias grátis ganha o plano antes do webhook confirmar.
    await db.query(
      `UPDATE assinaturas SET assinatura_id = $2, forma = $3, checkout_incerto_em = NULL,
         titular = COALESCE($4::jsonb, titular), plano_pedido = $5, ciclo_pedido = $6,
         status = CASE WHEN status IN ('teste', 'ativa', 'atrasada') THEN status ELSE 'aguardando' END, atualizado_em = now()
       WHERE usuario_id = $1`,
      [u.id, assinatura.id, pedido.forma, cartao ? JSON.stringify(cartao.guardar) : null, plano, ciclo],
    );
    const dados = await dadosDaPrimeiraCobranca(assinatura.id, pedido.forma);
    if (!dados) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
    await db.query("UPDATE assinaturas SET fatura_url = $2 WHERE usuario_id = $1", [u.id, dados.url]);
    return { ok: true, ...dados };
  }

  return {
    async situacao(usuarioId: string): Promise<Situacao> {
      const l = await linha(usuarioId);
      return {
        acesso: temAcesso(l),
        isento: l.isento,
        status: l.status,
        teste_ate: l.teste_ate,
        pago_ate: l.pago_ate,
        fatura_url: l.status === "ativa" || l.status === "cancelada" ? null : l.fatura_url,
        preco_centavos: valorDaAssinatura(l.plano, l.ciclo, l.pacote_ia),
        cobranca_ligada: o.ligada,
        plano: l.plano,
        ciclo: l.ciclo,
        pacote_ia: temPacote(l.plano, l.pacote_ia),
        pacote: { nome: PACOTE_IA.nome, mensal_centavos: precoDoPacote("mensal"), anual_centavos: precoDoPacote("anual") },
        planos: catalogo(),
        garantia_ate: l.primeiro_pagamento_em ? new Date(new Date(l.primeiro_pagamento_em).getTime() + o.garantiaDias * 86400_000) : null,
        garantia_dias: o.garantiaDias,
        tem_documento: Boolean(l.documento),
        // Cancelar vale para qualquer assinatura criada, inclusive o cartão agendado no fim dos dias grátis.
        pode_cancelar: !l.isento && Boolean(l.assinatura_id),
        troca_pendente: l.troca_pendente
          ? { plano: l.troca_pendente.plano, ciclo: l.troca_pendente.ciclo, pacote: l.troca_pendente.pacote, centavos: l.troca_pendente.centavos, fatura_url: l.troca_pendente.fatura_url }
          : null,
        forma: l.forma,
        titular_salvo: l.titular,
      };
    },

    async temAcesso(usuarioId: string): Promise<boolean> {
      return temAcesso(await linha(usuarioId));
    },

    /**
     * Checkout dentro do Teo, como o do KoreOS (`services/billing/asaas/checkoutAsaas.js`):
     * cartão (transparente: vai ao Asaas e não é guardado), Pix ou boleto, com o QR Code e a
     * linha digitável devolvidos para a tela. Um por vez por pessoa. Uma assinatura ainda
     * sem pagamento é reaproveitada (mesma forma) ou trocada; se a primeira cobrança já foi
     * paga, nada novo é criado. Sem resposta do Asaas, confere pela referência antes de
     * criar outra, para não cobrar duas vezes.
     */
    async assinar(u: { id: string; nome: string; email: string }, pedido: PedidoDeAssinatura): Promise<ResultadoDoCheckout> {
      if (!o.ligada) return { ok: false, status: 409, code: "COBRANCA_DESLIGADA", message: "A assinatura ainda não está aberta." };
      if (!FORMAS.has(pedido.forma)) return { ok: false, status: 400, code: "FORMA_INVALIDA", message: "Escolha cartão, Pix ou boleto." };
      if (pedido.plano !== undefined && !ehPlano(pedido.plano)) return { ok: false, status: 400, code: "PLANO_INVALIDO", message: "Escolha um plano." };
      if (pedido.ciclo !== undefined && !ehCiclo(pedido.ciclo)) return { ok: false, status: 400, code: "CICLO_INVALIDO", message: "Escolha mensal ou anual." };
      if (pedido.plano && !PLANOS[pedido.plano].disponivel)
        return { ok: false, status: 400, code: "PLANO_EM_BREVE", message: `O plano ${PLANOS[pedido.plano].nome} chega em breve.` };
      await linha(u.id);
      if (!(await travar(u.id)))
        return { ok: false, status: 409, code: "CHECKOUT_EM_ANDAMENTO", message: "Já há um pagamento sendo processado. Aguarde alguns segundos e confira." };
      try {
        // Relida depois da trava: outra aba pode ter acabado de criar a assinatura.
        const l = await linha(u.id);
        if (l.isento || (l.status === "ativa" && temAcesso(l))) return { ok: false, status: 409, code: "JA_ASSINANTE", message: "A sua assinatura já está ativa." };
        return await contratar(u, pedido, l);
      } catch (err) {
        if (semCerteza(err)) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
        return { ok: false, status: 400, code: "ASAAS_RECUSOU", message: (err as AsaasErro).descricao };
      } finally {
        await destravar(u.id);
      }
    },

    /** Quanto a troca custa agora (para a tela mostrar antes de confirmar). */
    async previaDaTroca(usuarioId: string, plano: unknown, ciclo: unknown, pacote?: boolean): Promise<{ diferenca_centavos: number; vale_ate?: string } | null> {
      if (!ehPlano(plano) || !ehCiclo(ciclo)) return null;
      const l = await linha(usuarioId);
      if (l.isento) return { diferenca_centavos: 0 };
      const d = diferencaDaTroca(l, plano, ciclo, plano === "completo" ? false : (pacote ?? l.pacote_ia));
      return { diferenca_centavos: d.cobrar, ...(d.novoPagoAte ? { vale_ate: d.novoPagoAte.toISOString() } : {}) };
    },

    /**
     * Troca de plano ou de ciclo de quem já assina (Lucas, 29/11/2026: "vale na hora; a gente faz o
     * cálculo de compensação e só cobra o adicional"). Isento (beta): na hora, sem cobrança. Assinatura
     * ativa: ver `trocar` (a diferença paga no cartão vale na hora; em fatura, quando for paga).
     * Descer de plano não cobra nem devolve. O admin troca sem cobrar (`cobrar: false`). No Completo
     * o pacote sai (já vem incluído; guardado, ele voltaria cobrado sem aparecer na tela).
     */
    async trocarPlano(
      usuarioId: string,
      plano: unknown,
      ciclo: unknown,
      opcoes: { remoteIp?: string; cobrar?: boolean } = {},
    ): Promise<
      | { ok: true; plano: Plano; ciclo: Ciclo; cobrado_centavos: number; fatura_url: string | null; pendente: boolean }
      | { ok: false; status: number; code: string; message: string }
    > {
      if (!ehPlano(plano) || !ehCiclo(ciclo)) return { ok: false, status: 400, code: "PLANO_INVALIDO", message: "Escolha um plano e o ciclo." };
      if (!PLANOS[plano].disponivel) return { ok: false, status: 400, code: "PLANO_EM_BREVE", message: `O plano ${PLANOS[plano].nome} chega em breve.` };
      const l = await linha(usuarioId);
      if (l.plano === plano && l.ciclo === ciclo) return { ok: true, plano, ciclo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      const montar = (x: typeof l) => ({ plano, ciclo, pacote: plano === "completo" ? false : x.pacote_ia });
      if (l.isento) {
        await aplicarTroca(usuarioId, null, { ...montar(l), novoPagoAte: null });
        return { ok: true, plano, ciclo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
        return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: a troca de plano vale para quem já assina." };
      try {
        const r = await trocar(usuarioId, montar, `Diferença da troca para o ${PLANOS[plano].nome} ${ciclo}`, opcoes);
        const { de, ...resto } = r;
        return r.pendente ? { ok: true, plano: de.plano, ciclo: de.ciclo, ...resto } : { ok: true, plano, ciclo, ...resto };
      } catch (err) {
        if (err instanceof TrocaEmAndamento) return { ok: false, status: 409, code: "TROCA_EM_ANDAMENTO", message: err.message };
        throw err;
      }
    },

    /**
     * Liga ou desliga o pacote "Teo responde no WhatsApp" (Solo e Duo). Isento: na hora, sem
     * cobrança. Assinatura ativa: como a troca de plano (`trocar`), cobrando o proporcional.
     */
    async ligarPacote(
      usuarioId: string,
      ativo: boolean,
      opcoes: { remoteIp?: string } = {},
    ): Promise<
      { ok: true; pacote_ia: boolean; cobrado_centavos: number; fatura_url: string | null; pendente: boolean } | { ok: false; status: number; code: string; message: string }
    > {
      const l = await linha(usuarioId);
      if (l.plano === "completo") return { ok: false, status: 400, code: "JA_INCLUIDO", message: "No Completo o Teo já responde no WhatsApp." };
      if (l.pacote_ia === ativo) return { ok: true, pacote_ia: ativo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      const montar = (x: typeof l) => ({ plano: x.plano, ciclo: x.ciclo, pacote: ativo });
      if (l.isento) {
        await aplicarTroca(usuarioId, null, { ...montar(l), novoPagoAte: null });
        return { ok: true, pacote_ia: ativo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
        return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: o pacote é um adicional da assinatura." };
      try {
        // Ligar cobra só o proporcional ao que falta do período; desligar não devolve.
        const r = await trocar(usuarioId, montar, `${PACOTE_IA.nome}, proporcional ao período`, opcoes);
        const { de, ...resto } = r;
        return { ok: true, pacote_ia: r.pendente ? de.pacote : ativo, ...resto };
      } catch (err) {
        if (err instanceof TrocaEmAndamento) return { ok: false, status: 409, code: "TROCA_EM_ANDAMENTO", message: err.message };
        throw err;
      }
    },

    /**
     * Um mês grátis para quem já assina (indicação): toda a agenda de cobranças anda 1 mês (a pendente
     * já gerada e a próxima a gerar, cada uma no seu dia) e o acesso estende junto. False se não há
     * assinatura ativa (ou é isento): aí o mês vira dias de acesso.
     */
    async adiarProximaCobranca(usuarioId: string): Promise<boolean> {
      const l = await linha(usuarioId);
      if (l.isento || !l.assinatura_id || !(l.status === "ativa" && temAcesso(l))) return false;
      const a = await asaas<{ nextDueDate?: string }>("GET", `/subscriptions/${l.assinatura_id}`);
      if (!a.nextDueDate) return false;
      const pend = await asaas<{ data?: { id: string; dueDate?: string }[] }>("GET", `/subscriptions/${l.assinatura_id}/payments?status=PENDING`);
      const mais1 = (dia: string) => somarMeses(new Date(`${dia}T12:00:00Z`), 1).toISOString().slice(0, 10);
      for (const p of pend.data ?? []) if (p.dueDate) await asaas("POST", `/payments/${p.id}`, { dueDate: mais1(p.dueDate) });
      await asaas("POST", `/subscriptions/${l.assinatura_id}`, { nextDueDate: mais1(a.nextDueDate) });
      await db.query("UPDATE assinaturas SET pago_ate = pago_ate + interval '1 month', atualizado_em = now() WHERE usuario_id = $1", [usuarioId]);
      return true;
    },

    /**
     * Cancela. Sempre encerra a renovação, e o acesso (e o pacote) seguem até o fim do período pago.
     * Dentro da garantia, a pessoa pode escolher o reembolso (Lucas, 29/11/2026: "dar a opção de só
     * cancelar e usar até o fim ou pedir reembolso"): aí o acesso é cortado, volta ao Solo e tudo o
     * que foi pago volta (mensalidades e diferenças de troca): cartão e Pix pelo Asaas; boleto vira
     * devolução manual por Pix. Cada devolução é registrada em `estornos` ANTES de apagar a assinatura,
     * e o laço tenta de novo o que não saiu. Uma vez só (dois cliques não devolvem em dobro).
     */
    async cancelar(usuarioId: string, email?: string, opcoes: { reembolso?: boolean } = {}): Promise<ResultadoCancelamento> {
      await linha(usuarioId);
      if (!(await travar(usuarioId))) throw new TrocaEmAndamento();
      try {
        const l = await linha(usuarioId);
        if (l.status === "cancelada" && !l.assinatura_id) return { garantia: false, estornadas: [], manual: [] };
        const desde = l.primeiro_pagamento_em ? new Date(l.primeiro_pagamento_em) : null;
        const garantia = Boolean(opcoes.reembolso && desde && Date.now() - desde.getTime() <= o.garantiaDias * DIA);
        type Paga = { id: string; status: string; billingType: string; value: number };
        let pagas: Paga[] = [];
        if (garantia && l.assinatura_id) {
          const daAssinatura = await asaas<{ data?: Paga[] }>("GET", `/subscriptions/${l.assinatura_id}/payments?limit=100`);
          const ajustes = l.cliente_id
            ? await asaas<{ data?: Paga[] }>(
                "GET",
                `/payments?customer=${encodeURIComponent(l.cliente_id)}&externalReference=${encodeURIComponent(`${REF_AJUSTE}${usuarioId}`)}&limit=100`,
              )
            : { data: [] };
          pagas = [...(daAssinatura.data ?? []), ...(ajustes.data ?? [])].filter((x) => PAGO.has(x.status));
          for (const c of pagas)
            await db.query(
              "INSERT INTO estornos (pagamento_id, usuario_id, email, valor, forma) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (pagamento_id) DO NOTHING",
              [c.id, usuarioId, email ?? null, c.value, c.billingType],
            );
        }
        if (l.troca_pendente?.pagamento_id) await asaas("DELETE", `/payments/${l.troca_pendente.pagamento_id}`).catch(() => undefined);
        // Se o Asaas não cancelar, o banco não marca: senão a tela diz "cancelada" e o cartão segue
        // sendo cobrado. 404 é assinatura que já não existe lá.
        if (l.assinatura_id)
          await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch((err) => {
            if (!(err instanceof AsaasErro && err.status === 404)) throw err;
          });
        await db.query(
          `UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, troca_pendente = NULL,
             pacote_ia = CASE WHEN $2 THEN false ELSE pacote_ia END,
             plano = CASE WHEN $2 THEN 'solo' ELSE plano END,
             pago_ate = CASE WHEN $2 THEN now() - interval '4 days' ELSE pago_ate END, atualizado_em = now()
           WHERE usuario_id = $1`,
          [usuarioId, garantia],
        );
        const r: ResultadoCancelamento = { garantia, estornadas: [], manual: [] };
        for (const c of pagas) {
          const ja = (await db.query<{ situacao: string }>("SELECT situacao FROM estornos WHERE pagamento_id = $1", [c.id])).rows[0]?.situacao;
          if (ja && ja !== "a_estornar") continue;
          if ((await estornar(c)) === "estornado") r.estornadas.push(c.id);
          else r.manual.push({ id: c.id, valor: c.value });
        }
        return r;
      } finally {
        await destravar(usuarioId);
      }
    },

    /**
     * Webhook do Asaas. Só trata o que tem a referência do Teo (`teo|` da assinatura, `teo-ajuste|` da
     * diferença de uma troca); o resto é do KoreOS. Cada evento uma vez. Devolve o usuário afetado,
     * para o produto ligar ou desligar o assistente.
     */
    async webhook(evento: { id?: string; event?: string; payment?: any; subscription?: any }): Promise<{ usuario: string; acesso: boolean; planoMudou: boolean } | null> {
      const pagamento = evento.payment;
      const ref = String(pagamento?.externalReference ?? evento.subscription?.externalReference ?? "");
      const assinaturaId = String(pagamento?.subscription ?? evento.subscription?.id ?? "");
      const ajuste = ref.startsWith(REF_AJUSTE);
      let usuario = ref.startsWith("teo|") ? ref.slice(4) : ajuste ? ref.slice(REF_AJUSTE.length) : "";
      if (!usuario && assinaturaId) {
        const r = await db.query<{ usuario_id: string }>("SELECT usuario_id FROM assinaturas WHERE assinatura_id = $1", [assinaturaId]);
        usuario = r.rows[0]?.usuario_id ?? "";
      }
      if (!usuario) return null;
      const tipo = String(evento.event ?? "");
      // Conta excluída: nada a aplicar (e sem isto a rota daria 500 e o Asaas pausaria a fila de
      // todos). Dinheiro que entrou para ela vai para a equipe devolver.
      if (!(await db.query('SELECT 1 FROM "user" WHERE id = $1', [usuario])).rowCount) {
        if (tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED")
          await alertar(`💸 Teo: pagamento ${pagamento?.id ?? "?"} (R$ ${pagamento?.value ?? "?"}) de uma conta já excluída. Devolver pelo painel do Asaas.`);
        return null;
      }
      if (evento.id) {
        const novo = await db.query("INSERT INTO asaas_eventos (id) VALUES ($1) ON CONFLICT DO NOTHING", [evento.id]);
        if (!novo.rowCount) return null;
      }
      // Se aplicar falhar, tira a marca: a rota responde erro e o reenvio do Asaas trata de novo (e a
      // conciliação pega o pagamento que se perder no meio de um deploy).
      let planoMudou = false;
      try {
        return await (async () => {
          const pagou = tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED";
          const devolveu = ESTORNO.has(tipo);
          if (ajuste) {
            const l = await linha(usuario);
            const t = l.troca_pendente;
            const casa = Boolean(t && (t.pagamento_id === pagamento?.id || (!t.pagamento_id && Math.round(Number(pagamento?.value) * 100) === t.centavos)));
            if (pagou) {
              if (!casa || !t) {
                // Diferença paga sem troca à espera (substituída, cancelada): não fica com o dinheiro.
                const devolvido = await asaas("POST", `/payments/${pagamento?.id}/refund`, { description: "Diferença de troca que não foi aplicada" })
                  .then(() => true)
                  .catch(() => false);
                await alertar(
                  `💸 Teo: diferença de troca ${pagamento?.id} (R$ ${pagamento?.value}) paga sem troca pendente (conta ${usuario}). ${devolvido ? "Estornada automaticamente." : "Estornar pelo painel do Asaas."}`,
                );
                return null;
              }
              await aplicarTroca(
                usuario,
                l.assinatura_id,
                { plano: t.plano, ciclo: t.ciclo, pacote: t.pacote, novoPagoAte: t.novo_pago_ate ? new Date(t.novo_pago_ate) : null },
                { pagamento_id: pagamento.id, de: t.de },
              );
              planoMudou = true;
            } else if (tipo === "PAYMENT_DELETED") {
              // Vencida não derruba a troca (boleto e Pix pagos depois do vencimento ainda valem); apagada, sim.
              if (!casa) return null;
              await db.query("UPDATE assinaturas SET troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1", [usuario]);
            } else if (devolveu) {
              // A diferença foi estornada ou contestada: a troca é desfeita (volta o plano de antes).
              const u = l.ultima_troca;
              if (!u || u.pagamento_id !== pagamento?.id) return null;
              const volta = u.de.ciclo !== l.ciclo && u.de.pago_ate ? new Date(u.de.pago_ate) : null;
              await aplicarTroca(usuario, l.assinatura_id, { plano: u.de.plano, ciclo: u.de.ciclo, pacote: u.de.pacote, novoPagoAte: volta });
              await db.query("UPDATE assinaturas SET ultima_troca = NULL WHERE usuario_id = $1", [usuario]);
              await alertar(`↩️ Teo: diferença de troca ${pagamento?.id} estornada ou contestada; a conta ${usuario} voltou ao ${PLANOS[u.de.plano].nome}.`);
              planoMudou = true;
            } else return null;
            return { usuario, acesso: temAcesso(await linha(usuario)), planoMudou };
          }
          if (pagou || tipo === "PAYMENT_AWAITING_CHARGEBACK_REVERSAL") {
            // Disputa ganha (AWAITING_CHARGEBACK_REVERSAL) devolve o período como um pagamento.
            if (!pagamento?.dueDate) return null;
            const r = await aplicarPagamento(usuario, assinaturaId, pagamento.dueDate, pagamento.id);
            planoMudou = r.planoMudou;
          } else if (devolveu) {
            // Estorno ou chargeback de fora do cancelamento: o período desse pagamento sai (o acesso
            // volta ao vencimento dele). Se outra cobrança paga cobre o mesmo período (duplicada), nada muda.
            const l = await linha(usuario);
            if (l.status === "cancelada" && !l.assinatura_id) return null;
            let duplicada = false;
            if (assinaturaId) {
              const outras = await asaas<{ data?: { id: string; status: string; dueDate?: string }[] }>("GET", `/subscriptions/${assinaturaId}/payments?limit=100`).catch(() => ({ data: [] }));
              duplicada = (outras.data ?? []).some((x) => x.id !== pagamento?.id && PAGO.has(x.status) && x.dueDate === pagamento?.dueDate);
            }
            if (!duplicada && pagamento?.dueDate)
              // Menos a tolerância: o acesso vai só até o vencimento do pagamento devolvido.
              await db.query(
                `UPDATE assinaturas SET pago_ate = LEAST(pago_ate, $2::date + time '12:00' - make_interval(days => $3::int)), atualizado_em = now()
                  WHERE usuario_id = $1 AND status <> 'cancelada'`,
                [
                  usuario,
                  pagamento.dueDate,
                  TOLERANCIA_DIAS,
                ],
              );
            await alertar(`⚠️ Teo: ${tipo} na cobrança ${pagamento?.id} (R$ ${pagamento?.value}) da conta ${usuario}. ${duplicada ? "Era duplicada: o acesso segue." : "O período dela saiu do acesso."}`);
          } else if (tipo === "PAYMENT_PARTIALLY_REFUNDED" || tipo === "PAYMENT_REPROVED_BY_RISK_ANALYSIS" || tipo === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") {
            await alertar(`⚠️ Teo: ${tipo} na cobrança ${pagamento?.id} (R$ ${pagamento?.value}) da conta ${usuario}. Conferir no Asaas.`);
            return null;
          } else if (tipo === "PAYMENT_OVERDUE") {
            await db.query("UPDATE assinaturas SET status = 'atrasada', fatura_url = COALESCE($2, fatura_url), atualizado_em = now() WHERE usuario_id = $1 AND status <> 'cancelada'", [
              usuario,
              pagamento?.invoiceUrl ?? null,
            ]);
          } else if (tipo === "PAYMENT_CREATED" && pagamento?.invoiceUrl) {
            await db.query("UPDATE assinaturas SET fatura_url = $2, atualizado_em = now() WHERE usuario_id = $1", [usuario, pagamento.invoiceUrl]);
          } else if (tipo === "SUBSCRIPTION_DELETED" || tipo === "SUBSCRIPTION_INACTIVATED") {
            // Só a assinatura atual: o checkout apaga a pendente e cria outra, e o aviso da apagada
            // chega depois; sem esta conferência, ele cancelaria a nova e o pagamento não liberaria.
            if (!assinaturaId) return null;
            const r = await db.query(
              "UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1 AND assinatura_id = $2",
              [usuario, assinaturaId],
            );
            if (!r.rowCount) return null;
          } else {
            return null;
          }
          return { usuario, acesso: temAcesso(await linha(usuario)), planoMudou };
        })();
      } catch (err) {
        if (evento.id) await db.query("DELETE FROM asaas_eventos WHERE id = $1", [evento.id]).catch(() => undefined);
        throw err;
      }
    },

    /**
     * Conciliação com o Asaas (roda no laço do produto). Sem ela, um aviso perdido (deploy no meio,
     * erro passageiro) deixava a pessoa paga e sem acesso. Também: encerra a assinatura de quem está
     * 15 dias em atraso (quem voltar assina de novo, a partir do dia em que voltar), limpa diferenças
     * de troca esquecidas há 7 dias e tenta de novo as devoluções da garantia que não saíram.
     * Devolve as contas cujo acesso pode ter mudado.
     */
    async conciliar(agora = new Date()): Promise<string[]> {
      if (!o.apiKey) return [];
      const mudaram = new Set<string>();
      // 1. Pagamento confirmado no Asaas que não chegou ao banco.
      const abertas = await db.query<{ usuario_id: string; assinatura_id: string; pago_ate: Date | null }>(
        `SELECT usuario_id, assinatura_id, pago_ate FROM assinaturas
          WHERE assinatura_id IS NOT NULL AND status IN ('aguardando', 'teste', 'atrasada') AND atualizado_em < $1::timestamptz - interval '10 minutes'
          ORDER BY atualizado_em LIMIT 50`,
        [agora],
      );
      for (const a of abertas.rows) {
        const pagas: { id: string; dueDate?: string }[] = [];
        for (const st of ["RECEIVED", "CONFIRMED"]) {
          const r = await asaas<{ data?: { id: string; dueDate?: string }[] }>("GET", `/subscriptions/${a.assinatura_id}/payments?status=${st}`).catch(() => ({ data: [] }));
          pagas.push(...(r.data ?? []));
        }
        for (const p of pagas) {
          if (!p.dueDate) continue;
          const cobre = somarMeses(new Date(`${p.dueDate}T12:00:00Z`), 1);
          if (a.pago_ate && new Date(a.pago_ate) >= cobre) continue;
          const r = await aplicarPagamento(a.usuario_id, a.assinatura_id, p.dueDate, p.id).catch(() => null);
          if (r?.aplicou) mudaram.add(a.usuario_id);
        }
      }
      // 2. Inadimplência: 15 dias depois do fim do período pago, a assinatura é encerrada.
      const devendo = await db.query<{ usuario_id: string; assinatura_id: string }>(
        `SELECT usuario_id, assinatura_id FROM assinaturas
          WHERE assinatura_id IS NOT NULL AND status = 'atrasada' AND NOT isento
            AND COALESCE(pago_ate, atualizado_em) < $1::timestamptz - make_interval(days => $2::int)`,
        [agora, INADIMPLENCIA_DIAS],
      );
      for (const a of devendo.rows) {
        const apagou = await asaas("DELETE", `/subscriptions/${a.assinatura_id}`)
          .then(() => true)
          .catch((err) => err instanceof AsaasErro && err.status === 404);
        if (!apagou) continue;
        await db.query(
          "UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1 AND assinatura_id = $2",
          [a.usuario_id, a.assinatura_id],
        );
        mudaram.add(a.usuario_id);
      }
      // 3. Diferença de troca esquecida (7 dias sem pagar): a fatura sai e a troca cai.
      const velhas = await db.query<{ usuario_id: string; troca_pendente: TrocaPendente }>(
        `SELECT usuario_id, troca_pendente FROM assinaturas
          WHERE troca_pendente IS NOT NULL AND (troca_pendente->>'criado_em')::timestamptz < $1::timestamptz - interval '7 days'`,
        [agora],
      );
      for (const v of velhas.rows) {
        if (v.troca_pendente.pagamento_id) {
          const apagou = await asaas("DELETE", `/payments/${v.troca_pendente.pagamento_id}`)
            .then(() => true)
            .catch((err) => err instanceof AsaasErro && err.status === 404);
          if (!apagou) continue;
        }
        await db.query("UPDATE assinaturas SET troca_pendente = NULL WHERE usuario_id = $1", [v.usuario_id]);
      }
      // 4. Devoluções da garantia que não saíram (processo caiu no meio, Asaas fora).
      const aDevolver = await db.query<{ pagamento_id: string; valor: string; forma: string | null; email: string | null; usuario_id: string }>(
        "SELECT pagamento_id, valor, forma, email, usuario_id FROM estornos WHERE situacao = 'a_estornar' AND criado_em < $1::timestamptz - interval '5 minutes'",
        [agora],
      );
      for (const e of aDevolver.rows) {
        const s = await estornar({ id: e.pagamento_id, billingType: e.forma ?? "", value: Number(e.valor) });
        if (s === "manual") await alertar(`💸 Teo: reembolso manual da garantia para ${e.email ?? e.usuario_id}: ${e.pagamento_id} (R$ ${e.valor}). Devolver por Pix ou pelo painel do Asaas.`);
      }
      return [...mudaram];
    },

    /**
     * Quem usa o Teo, para o admin do KoreOS: cada conta com a situação da assinatura e do
     * WhatsApp, e o resumo (pagantes e receita do mês). Conta sem linha em `assinaturas` é
     * quem criou a conta e nunca abriu a tela de assinar.
     */
    async painel(agora = new Date()) {
      const r = await db.query<{
        id: string;
        nome: string;
        email: string;
        criado_em: Date;
        isento: boolean | null;
        status: Situacao["status"] | null;
        teste_ate: Date | null;
        pago_ate: Date | null;
        primeiro_pagamento_em: Date | null;
        assinatura_id: string | null;
        cliente_id: string | null;
        whatsapp: string | null;
        ultimo_acesso: Date | null;
        plano: Plano | null;
        ciclo: Ciclo | null;
        pacote_ia: boolean | null;
      }>(
        `SELECT u.id, u.name AS nome, u.email, u."createdAt" AS criado_em,
                a.plano, a.ciclo, a.pacote_ia, a.isento, a.status, a.teste_ate, a.pago_ate, a.primeiro_pagamento_em, a.assinatura_id, a.cliente_id,
                s.estado AS whatsapp,
                (SELECT max(se."updatedAt") FROM session se WHERE se."userId" = u.id) AS ultimo_acesso
           FROM "user" u
           LEFT JOIN assinaturas a ON a.usuario_id = u.id
           LEFT JOIN assistentes s ON s.user_id = u.id
          ORDER BY u."createdAt" DESC`,
      );
      const contas = r.rows.map((l) => {
        const acesso = l.status ? temAcesso({ isento: Boolean(l.isento), teste_ate: l.teste_ate, pago_ate: l.pago_ate }, agora) : !o.ligada;
        const garantia_ate = l.primeiro_pagamento_em ? new Date(new Date(l.primeiro_pagamento_em).getTime() + o.garantiaDias * 86400_000) : null;
        return {
          id: l.id,
          nome: l.nome,
          email: l.email,
          criado_em: l.criado_em,
          situacao: l.isento ? ("isento" as const) : (l.status ?? ("sem_assinatura" as const)),
          acesso,
          pago_ate: l.pago_ate,
          primeiro_pagamento_em: l.primeiro_pagamento_em,
          em_garantia: Boolean(garantia_ate && garantia_ate > agora),
          garantia_ate,
          assinatura_id: l.assinatura_id,
          cliente_id: l.cliente_id,
          whatsapp: l.whatsapp ?? "sem_assistente",
          ultimo_acesso: l.ultimo_acesso,
          plano: l.plano ?? ("solo" as Plano),
          ciclo: l.ciclo ?? ("mensal" as Ciclo),
          pacote_ia: temPacote(l.plano ?? "solo", Boolean(l.pacote_ia)),
        };
      });
      const conta = (f: (c: (typeof contas)[number]) => boolean) => contas.filter(f).length;
      const pagantes = conta((c) => c.situacao === "ativa" && c.acesso);
      return {
        cobranca_ligada: o.ligada,
        preco_centavos: precoCentavos("solo", "mensal"),
        planos: catalogo(),
        garantia_dias: o.garantiaDias,
        resumo: {
          contas: contas.length,
          pagantes,
          isentos: conta((c) => c.situacao === "isento"),
          aguardando: conta((c) => c.situacao === "aguardando" || c.situacao === "sem_assinatura"),
          atrasadas: conta((c) => c.situacao === "atrasada"),
          canceladas: conta((c) => c.situacao === "cancelada"),
          em_garantia: conta((c) => c.em_garantia && c.situacao === "ativa"),
          whatsapp_conectado: conta((c) => c.whatsapp === "conectado"),
          receita_mensal_centavos: contas
            .filter((c) => c.situacao === "ativa" && c.acesso)
            .reduce((t, c) => t + receitaMensalComPacote(c.plano, c.ciclo, c.pacote_ia), 0),
          com_pacote: conta((c) => c.situacao === "ativa" && c.acesso && c.pacote_ia),
          por_plano: Object.fromEntries(
            (Object.keys(PLANOS) as Plano[]).map((p) => [p, conta((c) => c.situacao === "ativa" && c.acesso && c.plano === p)]),
          ),
        },
        contas,
      };
    },

    /** Quem perdeu o acesso (para o produto parar o assistente). */
    async semAcesso(): Promise<string[]> {
      if (!o.ligada) return [];
      const r = await db.query<{ usuario_id: string; isento: boolean; teste_ate: Date | null; pago_ate: Date | null }>(
        "SELECT usuario_id, isento, teste_ate, pago_ate FROM assinaturas WHERE NOT isento",
      );
      return r.rows.filter((l) => !temAcesso(l)).map((l) => l.usuario_id);
    },
  };
}

export type Cobranca = ReturnType<typeof criarCobranca>;
