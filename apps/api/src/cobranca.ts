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
  /** Convidados do beta (CADASTRO_PERMITIDO): a conta nasce isenta. */
  convidados?: string[];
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
  constructor() {
    super("Já tem uma mudança da sua assinatura em andamento. Espere um minuto e tente de novo.");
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

/** O que fica guardado enquanto a diferença de uma troca não é paga. */
interface TrocaPendente {
  plano: Plano;
  ciclo: Ciclo;
  pacote: boolean;
  novo_pago_ate: string | null;
  pagamento_id: string;
  fatura_url: string | null;
  centavos: number;
  criado_em: string;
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
const ESTORNAVEL = new Set(["CREDIT_CARD", "PIX"]);

/** Dias de tolerância depois do vencimento, antes de cortar (Pix e boleto levam um tempo). */
const TOLERANCIA_DIAS = 3;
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
        }>(
          `SELECT isento, status, teste_ate, pago_ate, fatura_url, cliente_id, assinatura_id, primeiro_pagamento_em,
                  documento, forma, titular, checkout_incerto_em, plano, ciclo, pacote_ia, plano_pedido, ciclo_pedido, troca_pendente
             FROM assinaturas WHERE usuario_id = $1`,
          [
            usuarioId,
          ],
        )
      ).rows[0];
    const l = await ler();
    if (l) return l;
    const email = o.convidados?.length
      ? (await db.query<{ email: string }>('SELECT email FROM "user" WHERE id = $1', [usuarioId])).rows[0]?.email
      : undefined;
    const isento = Boolean(email && cadastroPermitido(email, o.convidados!));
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
    for (const st of ["OVERDUE", "PENDING"]) {
      const r = await asaas<{ data?: C[] }>("GET", `/subscriptions/${assinaturaId}/payments?status=${st}`);
      abertas.push(...(r.data ?? []));
    }
    const todas = abertas.length ? [] : ((await asaas<{ data?: C[] }>("GET", `/subscriptions/${assinaturaId}/payments?limit=20`)).data ?? []);
    const lista = [...abertas, ...todas].sort((x, y) => String(x.dueDate ?? "").localeCompare(String(y.dueDate ?? "")));
    const c = lista.find((x) => x.status === "PENDING" || x.status === "OVERDUE") ?? lista.filter((x) => PAGO.has(x.status)).pop();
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
    const r = await asaas<{ data?: { id: string; status: string; externalReference?: string }[] }>(
      "GET",
      `/subscriptions?customer=${encodeURIComponent(clienteId)}&externalReference=${encodeURIComponent(REFERENCIA(usuarioId))}&limit=10`,
    );
    return (r.data ?? []).find((a) => a.status === "ACTIVE" && a.externalReference === REFERENCIA(usuarioId)) ?? null;
  }

  /**
   * A compensação de uma troca (Lucas, 29/11/2026). Mesmo ciclo: (valor novo − atual) × fração que
   * falta do período pago; o período não muda (abaixo de R$ 5, o mínimo do Asaas, não cobra). Ciclo
   * novo: o que falta do atual vira crédito. Se o crédito não cobre o ciclo novo, cobra a diferença e
   * o ciclo novo começa hoje; se cobre (ou falta menos de R$ 5), não cobra e o crédito vira TEMPO no
   * preço novo (Solo anual recém-pago para Completo mensal dá ~2,8 meses, não o ano inteiro).
   */
  function diferencaDaTroca(
    l: Awaited<ReturnType<typeof linha>>,
    plano: Plano,
    ciclo: Ciclo,
    pacote: boolean,
    agora = new Date(),
  ): { cobrar: number; novoPagoAte: Date | null } {
    const atual = valorDaAssinatura(l.plano, l.ciclo, temPacote(l.plano, l.pacote_ia));
    const novo = valorDaAssinatura(plano, ciclo, pacote);
    const fim = l.pago_ate ? new Date(l.pago_ate) : null;
    const mesesAtual = l.ciclo === "anual" ? 12 : 1;
    let fracao = 0;
    if (fim && fim > agora) {
      const inicio = somarMeses(fim, -mesesAtual);
      fracao = Math.min(1, Math.max(0, (fim.getTime() - agora.getTime()) / (fim.getTime() - inicio.getTime())));
    }
    if (ciclo === l.ciclo) {
      const cobrar = Math.round((novo - atual) * fracao);
      return { cobrar: cobrar >= 500 ? cobrar : 0, novoPagoAte: null };
    }
    const credito = atual * fracao;
    const fimDoNovo = somarMeses(agora, ciclo === "anual" ? 12 : 1);
    const cobrar = Math.round(novo - credito);
    if (cobrar >= 500) return { cobrar, novoPagoAte: fimDoNovo };
    const duracao = fimDoNovo.getTime() - agora.getTime();
    return { cobrar: 0, novoPagoAte: new Date(agora.getTime() + Math.round((duracao * credito) / novo)) };
  }

  /**
   * Cobra a diferença numa cobrança avulsa: no cartão salvo da assinatura quando o Asaas deu o token
   * (com o IP de quem pediu, que o Asaas exige); senão, uma fatura (Pix, boleto ou cartão). A
   * referência é `teo-ajuste|`: o webhook dela aplica a troca pendente, nunca o período da assinatura.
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
      dueDate: new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10),
      description: `KoreOS Teo: ${descricao}`,
      externalReference: `teo-ajuste|${usuarioId}`,
      ...(token ? { creditCardToken: token, remoteIp } : {}),
    });
    const pago = Boolean(pg.status && PAGO.has(pg.status));
    return { id: pg.id, pago, fatura_url: pago ? null : (pg.invoiceUrl ?? null) };
  }

  /** Cobranças em aberto da assinatura vão para a data nova (o Asaas gera a próxima ~40 dias antes). */
  async function moverPendentes(assinaturaId: string, para: Date): Promise<void> {
    const r = await asaas<{ data?: { id: string; dueDate?: string }[] }>("GET", `/subscriptions/${assinaturaId}/payments?status=PENDING`);
    const dia = diaEmSp(para);
    for (const p of r.data ?? []) if (p.dueDate && p.dueDate < dia) await asaas("POST", `/payments/${p.id}`, { dueDate: dia });
  }

  /**
   * Aplica uma troca (plano, ciclo, pacote) que já está paga ou não custa nada: o Asaas passa a cobrar
   * o valor novo na renovação, e o banco grava o plano. Idempotente (o webhook pode repetir).
   */
  async function aplicarTroca(usuarioId: string, assinaturaId: string | null, t: { plano: Plano; ciclo: Ciclo; pacote: boolean; novoPagoAte: Date | null }) {
    if (assinaturaId) {
      await asaas("POST", `/subscriptions/${assinaturaId}`, {
        value: valorDaAssinatura(t.plano, t.ciclo, t.pacote) / 100,
        cycle: t.ciclo === "anual" ? "YEARLY" : "MONTHLY",
        description: `KoreOS Teo ${PLANOS[t.plano].nome}${temPacote(t.plano, t.pacote) ? ` + ${PACOTE_IA.nome}` : ""}, assinatura ${t.ciclo}`,
        updatePendingPayments: true,
        ...(t.novoPagoAte ? { nextDueDate: diaEmSp(t.novoPagoAte) } : {}),
      });
      // Ciclo novo: a cobrança já gerada no ciclo antigo não pode vencer antes do período novo acabar.
      if (t.novoPagoAte) await moverPendentes(assinaturaId, t.novoPagoAte);
    }
    await db.query(
      `UPDATE assinaturas SET plano = $2, ciclo = $3, pacote_ia = $4, pago_ate = COALESCE($5, pago_ate),
         plano_pedido = NULL, ciclo_pedido = NULL, troca_pendente = NULL, atualizado_em = now()
       WHERE usuario_id = $1`,
      [usuarioId, t.plano, t.ciclo, t.pacote, t.novoPagoAte],
    );
  }

  /**
   * Troca de plano ou pacote de quem paga (Lucas, 29/11/2026: vale na hora, cobrando só o adicional).
   * Sem diferença, ou sem cobrar (admin): aplica já. Com diferença: cobra; no cartão aprovado aplica
   * já; em fatura (Pix, boleto, cartão sem token) fica pendente até o webhook confirmar o pagamento,
   * senão a diferença nunca precisaria ser paga. Uma troca por vez (a trava do checkout).
   */
  async function trocar(
    usuarioId: string,
    l: Awaited<ReturnType<typeof linha>>,
    alvo: { plano: Plano; ciclo: Ciclo; pacote: boolean },
    descricao: string,
    opcoes: { remoteIp?: string; cobrar?: boolean },
  ): Promise<{ cobrado_centavos: number; fatura_url: string | null; pendente: boolean }> {
    const trava = await db.query(
      `UPDATE assinaturas SET checkout_ate = now() + interval '3 minutes'
        WHERE usuario_id = $1 AND (checkout_ate IS NULL OR checkout_ate < now()) RETURNING 1`,
      [usuarioId],
    );
    if (!trava.rowCount) throw new TrocaEmAndamento();
    try {
      // Uma troca pendente anterior (fatura não paga) dá lugar à nova.
      if (l.troca_pendente) {
        await asaas("DELETE", `/payments/${l.troca_pendente.pagamento_id}`).catch(() => undefined);
        await db.query("UPDATE assinaturas SET troca_pendente = NULL WHERE usuario_id = $1", [usuarioId]);
      }
      const d = opcoes.cobrar === false ? { cobrar: 0, novoPagoAte: null } : diferencaDaTroca(l, alvo.plano, alvo.ciclo, alvo.pacote);
      if (d.cobrar <= 0) {
        await aplicarTroca(usuarioId, l.assinatura_id, { ...alvo, novoPagoAte: d.novoPagoAte });
        return { cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      const c = await cobrarDiferenca(usuarioId, l, d.cobrar, descricao, opcoes.remoteIp);
      // Grava a pendência antes de aplicar: se algo cair no meio, o webhook do pagamento termina.
      const pend: TrocaPendente = {
        ...alvo,
        novo_pago_ate: d.novoPagoAte ? d.novoPagoAte.toISOString() : null,
        pagamento_id: c.id,
        fatura_url: c.fatura_url,
        centavos: d.cobrar,
        criado_em: new Date().toISOString(),
      };
      await db.query("UPDATE assinaturas SET troca_pendente = $2::jsonb WHERE usuario_id = $1", [usuarioId, JSON.stringify(pend)]);
      if (c.pago) await aplicarTroca(usuarioId, l.assinatura_id, { ...alvo, novoPagoAte: d.novoPagoAte });
      return { cobrado_centavos: d.cobrar, fatura_url: c.fatura_url, pendente: !c.pago };
    } finally {
      await db.query("UPDATE assinaturas SET checkout_ate = NULL WHERE usuario_id = $1", [usuarioId]).catch(() => undefined);
    }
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
      await asaas("DELETE", `/subscriptions/${l.assinatura_id}`);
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
      if (!FORMAS.has(pedido.forma)) return { ok: false, status: 400, code: "FORMA_INVALIDA", message: "Escolha cartão, Pix ou boleto." };
      if (pedido.plano !== undefined && !ehPlano(pedido.plano)) return { ok: false, status: 400, code: "PLANO_INVALIDO", message: "Escolha um plano." };
      if (pedido.ciclo !== undefined && !ehCiclo(pedido.ciclo)) return { ok: false, status: 400, code: "CICLO_INVALIDO", message: "Escolha mensal ou anual." };
      if (pedido.plano && !PLANOS[pedido.plano].disponivel)
        return { ok: false, status: 400, code: "PLANO_EM_BREVE", message: `O plano ${PLANOS[pedido.plano].nome} chega em breve.` };
      const l = await linha(u.id);
      if (l.isento || (l.status === "ativa" && temAcesso(l))) return { ok: false, status: 409, code: "JA_ASSINANTE", message: "A sua assinatura já está ativa." };
      const reservou = await db.query(
        `UPDATE assinaturas SET checkout_ate = now() + interval '3 minutes'
          WHERE usuario_id = $1 AND (checkout_ate IS NULL OR checkout_ate < now()) RETURNING 1`,
        [u.id],
      );
      if (!reservou.rowCount)
        return { ok: false, status: 409, code: "CHECKOUT_EM_ANDAMENTO", message: "Já há um pagamento sendo processado. Aguarde alguns segundos e confira." };
      try {
        return await contratar(u, pedido, l);
      } catch (err) {
        if (semCerteza(err)) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
        return { ok: false, status: 400, code: "ASAAS_RECUSOU", message: (err as AsaasErro).descricao };
      } finally {
        await db.query("UPDATE assinaturas SET checkout_ate = NULL WHERE usuario_id = $1", [u.id]).catch(() => undefined);
      }
    },

    /** Quanto a troca custa agora (para a tela mostrar antes de confirmar). */
    async previaDaTroca(usuarioId: string, plano: unknown, ciclo: unknown, pacote?: boolean): Promise<{ diferenca_centavos: number; vale_ate?: string } | null> {
      if (!ehPlano(plano) || !ehCiclo(ciclo)) return null;
      const l = await linha(usuarioId);
      if (l.isento) return { diferenca_centavos: 0 };
      const d = diferencaDaTroca(l, plano, ciclo, temPacote(plano, pacote ?? l.pacote_ia));
      return { diferenca_centavos: d.cobrar, ...(d.novoPagoAte ? { vale_ate: d.novoPagoAte.toISOString() } : {}) };
    },

    /**
     * Troca de plano ou de ciclo de quem já assina (Lucas, 29/11/2026: "vale na hora; a gente faz o
     * cálculo de compensação e só cobra o adicional"). Isento (beta): na hora, sem cobrança. Assinatura
     * ativa: ver `trocar` (a diferença paga no cartão vale na hora; em fatura, quando for paga).
     * Descer de plano não cobra nem devolve. O admin troca sem cobrar (`cobrar: false`).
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
      // O pacote fica guardado (pacote_ia): quem volta do Completo para o Solo o reencontra ligado.
      const alvo = { plano, ciclo, pacote: l.pacote_ia };
      if (l.isento) {
        await aplicarTroca(usuarioId, null, { ...alvo, novoPagoAte: null });
        return { ok: true, plano, ciclo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
        return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: a troca de plano vale para quem já assina." };
      try {
        const r = await trocar(usuarioId, l, alvo, `Diferença da troca para o ${PLANOS[plano].nome} ${ciclo}`, opcoes);
        return r.pendente ? { ok: true, plano: l.plano, ciclo: l.ciclo, ...r } : { ok: true, plano, ciclo, ...r };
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
      const alvo = { plano: l.plano, ciclo: l.ciclo, pacote: ativo };
      if (l.isento) {
        await aplicarTroca(usuarioId, null, { ...alvo, novoPagoAte: null });
        return { ok: true, pacote_ia: ativo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
        return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: o pacote é um adicional da assinatura." };
      try {
        // Ligar cobra só o proporcional ao que falta do período; desligar não devolve.
        const r = await trocar(usuarioId, l, alvo, `${PACOTE_IA.nome}, proporcional ao período`, opcoes);
        return { ok: true, pacote_ia: r.pendente ? l.pacote_ia : ativo, ...r };
      } catch (err) {
        if (err instanceof TrocaEmAndamento) return { ok: false, status: 409, code: "TROCA_EM_ANDAMENTO", message: err.message };
        throw err;
      }
    },

    /**
     * Um mês grátis para quem já assina (indicação): a próxima cobrança anda 1 mês no Asaas e o
     * acesso estende junto. False se não há assinatura ativa (ou é isento): aí o mês vira dias de acesso.
     */
    async adiarProximaCobranca(usuarioId: string): Promise<boolean> {
      const l = await linha(usuarioId);
      if (l.isento || !l.assinatura_id || !(l.status === "ativa" && temAcesso(l))) return false;
      const a = await asaas<{ nextDueDate?: string }>("GET", `/subscriptions/${l.assinatura_id}`);
      if (!a.nextDueDate) return false;
      const nova = somarMeses(new Date(`${a.nextDueDate}T12:00:00Z`), 1);
      await asaas("POST", `/subscriptions/${l.assinatura_id}`, { nextDueDate: diaEmSp(new Date(nova.getTime() + 3 * 3600_000)), updatePendingPayments: true });
      // A mensalidade já gerada (o Asaas cria ~40 dias antes) também anda: senão o mês grátis era cobrado.
      await moverPendentes(l.assinatura_id, new Date(nova.getTime() + 3 * 3600_000));
      await db.query("UPDATE assinaturas SET pago_ate = pago_ate + interval '1 month', atualizado_em = now() WHERE usuario_id = $1", [usuarioId]);
      return true;
    },

    /**
     * Cancela. Dentro da garantia (como no KoreOS): encerra a assinatura, corta o acesso na
     * hora e estorna o que foi pago no cartão e no Pix; boleto não aceita estorno e volta na
     * lista `manual`, para a devolução por Pix. Fora dela: só encerra a renovação, e o
     * acesso segue até o fim do período pago. A assinatura é encerrada antes do estorno, para
     * o evento do estorno já achar a pessoa cancelada.
     */
    async cancelar(usuarioId: string): Promise<ResultadoCancelamento> {
      const l = await linha(usuarioId);
      const desde = l.primeiro_pagamento_em ? new Date(l.primeiro_pagamento_em) : null;
      const garantia = Boolean(desde && Date.now() - desde.getTime() <= o.garantiaDias * 86400_000);
      // Na garantia, o que foi pago é listado ANTES de apagar a assinatura (as mensalidades e as
      // cobranças avulsas de troca, `teo-ajuste|`): se o Asaas não responder, nada muda e a pessoa
      // tenta de novo; depois de apagada, a assinatura some e o estorno ficaria esquecido.
      type Paga = { id: string; status: string; billingType: string; value: number };
      let pagas: Paga[] = [];
      if (garantia && l.assinatura_id) {
        const daAssinatura = await asaas<{ data?: Paga[] }>("GET", `/subscriptions/${l.assinatura_id}/payments?limit=100`);
        const ajustes = l.cliente_id
          ? await asaas<{ data?: Paga[] }>(
              "GET",
              `/payments?customer=${encodeURIComponent(l.cliente_id)}&externalReference=${encodeURIComponent(`teo-ajuste|${usuarioId}`)}&limit=100`,
            )
          : { data: [] };
        pagas = [...(daAssinatura.data ?? []), ...(ajustes.data ?? [])].filter((x) => PAGO.has(x.status));
      }
      // Fatura de troca ainda não paga: sai junto.
      if (l.troca_pendente) await asaas("DELETE", `/payments/${l.troca_pendente.pagamento_id}`).catch(() => undefined);
      // Se o Asaas não cancelar, o banco não marca: senão a tela diz "cancelada" e o cartão segue
      // sendo cobrado. 404 é assinatura que já não existe lá.
      if (l.assinatura_id)
        await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch((err) => {
          if (!(err instanceof AsaasErro && err.status === 404)) throw err;
        });
      // O pacote sai com a assinatura: quem voltar a assinar escolhe de novo e vê o valor certo.
      await db.query(
        `UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, pacote_ia = false, troca_pendente = NULL,
           pago_ate = CASE WHEN $2 THEN now() - interval '4 days' ELSE pago_ate END, atualizado_em = now()
         WHERE usuario_id = $1`,
        [usuarioId, garantia],
      );
      const r: ResultadoCancelamento = { garantia, estornadas: [], manual: [] };
      for (const c of pagas) {
        if (!ESTORNAVEL.has(c.billingType)) {
          r.manual.push({ id: c.id, valor: c.value });
          continue;
        }
        try {
          await asaas("POST", `/payments/${c.id}/refund`, { description: `Garantia de ${o.garantiaDias} dias do KoreOS Teo` });
          r.estornadas.push(c.id);
        } catch {
          r.manual.push({ id: c.id, valor: c.value });
        }
      }
      return r;
    },

    /**
     * Webhook do Asaas. Só trata o que tem a referência do Teo; o resto é do KoreOS. Cada
     * evento uma vez. Pagamento confirmado estende o acesso até o próximo vencimento.
     * Devolve o usuário afetado, para o produto ligar ou desligar o assistente.
     */
    async webhook(evento: { id?: string; event?: string; payment?: any; subscription?: any }): Promise<{ usuario: string; acesso: boolean; planoMudou: boolean } | null> {
      const pagamento = evento.payment;
      const ref = String(pagamento?.externalReference ?? evento.subscription?.externalReference ?? "");
      const assinaturaId = String(pagamento?.subscription ?? evento.subscription?.id ?? "");
      // `teo-ajuste|`: a cobrança avulsa da diferença de uma troca (`trocar`).
      const ajuste = ref.startsWith("teo-ajuste|");
      let usuario = ref.startsWith("teo|") ? ref.slice(4) : ajuste ? ref.slice("teo-ajuste|".length) : "";
      if (!usuario && assinaturaId) {
        const r = await db.query<{ usuario_id: string }>("SELECT usuario_id FROM assinaturas WHERE assinatura_id = $1", [assinaturaId]);
        usuario = r.rows[0]?.usuario_id ?? "";
      }
      if (!usuario) return null;
      // Conta excluída: o evento chega e não há o que fazer (sem isto, `linha` tentaria criar a linha
      // de um usuário que não existe, a rota responderia 500 e o Asaas pausaria a fila de todos).
      if (!(await db.query('SELECT 1 FROM "user" WHERE id = $1', [usuario])).rowCount) return null;
      if (evento.id) {
        const novo = await db.query("INSERT INTO asaas_eventos (id) VALUES ($1) ON CONFLICT DO NOTHING", [evento.id]);
        if (!novo.rowCount) return null;
      }
      // Se aplicar falhar, tira a marca: a rota responde erro e o reenvio do Asaas trata de novo.
      let planoMudou = false;
      try {
        return await (async () => {
      const tipo = String(evento.event ?? "");
      if (ajuste) {
        // A diferença de uma troca: paga, aplica a troca pendente; vencida ou apagada, a troca cai.
        const l = await linha(usuario);
        const t = l.troca_pendente;
        if (!t || t.pagamento_id !== pagamento?.id) return null;
        if (tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED") {
          await aplicarTroca(usuario, l.assinatura_id, { plano: t.plano, ciclo: t.ciclo, pacote: t.pacote, novoPagoAte: t.novo_pago_ate ? new Date(t.novo_pago_ate) : null });
          planoMudou = true;
        } else if (tipo === "PAYMENT_OVERDUE" || tipo === "PAYMENT_DELETED") {
          await db.query("UPDATE assinaturas SET troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1", [usuario]);
        } else return null;
        return { usuario, acesso: temAcesso(await linha(usuario)), planoMudou };
      }
      if (tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED") {
        // Paga uma competência: o acesso vai até um mês (um ano, no anual) depois do vencimento dela.
        // O plano pedido no checkout só vale se o pagamento é da assinatura atual.
        const ciclo =
          (
            await db.query<{ ciclo: Ciclo }>(
              "SELECT CASE WHEN assinatura_id = $2 THEN COALESCE(ciclo_pedido, ciclo) ELSE ciclo END AS ciclo FROM assinaturas WHERE usuario_id = $1",
              [usuario, assinaturaId],
            )
          ).rows[0]?.ciclo ?? "mensal";
        const meses = ciclo === "anual" ? 12 : 1;
        const ate = somarMeses(new Date(`${pagamento.dueDate}T12:00:00Z`), meses);
        // O "primeiro" sai do mesmo UPDATE (com a linha travada): CONFIRMED e RECEIVED quase juntos
        // não recompensam a indicação duas vezes. Cancelada só barra pagamento de outra assinatura.
        // Com o pagamento, o plano pedido no checkout passa a valer.
        const r = await db.query<{ primeiro: boolean; mudou: boolean }>(
          `WITH antes AS (SELECT primeiro_pagamento_em IS NULL AS p, plano AS pl, ciclo AS ci FROM assinaturas WHERE usuario_id = $1 FOR UPDATE)
           UPDATE assinaturas SET status = 'ativa', pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), fatura_url = NULL,
             primeiro_pagamento_em = COALESCE(primeiro_pagamento_em, now()), atualizado_em = now(),
             plano = CASE WHEN assinatura_id = $3 THEN COALESCE(plano_pedido, plano) ELSE plano END,
             ciclo = CASE WHEN assinatura_id = $3 THEN COALESCE(ciclo_pedido, ciclo) ELSE ciclo END,
             plano_pedido = CASE WHEN assinatura_id = $3 THEN NULL ELSE plano_pedido END,
             ciclo_pedido = CASE WHEN assinatura_id = $3 THEN NULL ELSE ciclo_pedido END
           WHERE usuario_id = $1 AND (status <> 'cancelada' OR (assinatura_id IS NOT NULL AND assinatura_id = $3))
           RETURNING (SELECT p FROM antes) AS primeiro,
                     (plano IS DISTINCT FROM (SELECT pl FROM antes) OR ciclo IS DISTINCT FROM (SELECT ci FROM antes)) AS mudou`,
          [usuario, ate, assinaturaId],
        );
        planoMudou = Boolean(r.rows[0]?.mudou);
        // Dinheiro que entrou e não liberou nada (assinatura antiga, conta cancelada): fica no log.
        if (!r.rowCount) console.warn(JSON.stringify({ usuario, pagamento: pagamento?.id, msg: "pagamento do Asaas sem assinatura que o receba" }));
        if (r.rows[0]?.primeiro && o.aoPrimeiroPagamento) await o.aoPrimeiroPagamento(usuario).catch(() => undefined);
      } else if (
        tipo === "PAYMENT_REFUNDED" ||
        tipo === "PAYMENT_CHARGEBACK_REQUESTED" ||
        tipo === "PAYMENT_CHARGEBACK_DISPUTE" ||
        tipo === "PAYMENT_RECEIVED_IN_CASH_UNDONE"
      ) {
        // Estorno ou chargeback de fora do cancelamento (pelo painel do Asaas ou pelo banco): o
        // período pago some. O cancelamento na garantia já deixa a conta cancelada e não passa aqui.
        await db.query(
          "UPDATE assinaturas SET pago_ate = LEAST(pago_ate, now() - interval '4 days'), atualizado_em = now() WHERE usuario_id = $1 AND status <> 'cancelada'",
          [usuario],
        );
        console.warn(JSON.stringify({ usuario, pagamento: pagamento?.id, evento: tipo, msg: "estorno ou chargeback: acesso cortado" }));
      } else if (tipo === "PAYMENT_OVERDUE") {
        await db.query("UPDATE assinaturas SET status = 'atrasada', fatura_url = COALESCE($2, fatura_url), atualizado_em = now() WHERE usuario_id = $1", [
          usuario,
          pagamento?.invoiceUrl ?? null,
        ]);
      } else if (tipo === "PAYMENT_CREATED" && pagamento?.invoiceUrl) {
        await db.query("UPDATE assinaturas SET fatura_url = $2, atualizado_em = now() WHERE usuario_id = $1", [usuario, pagamento.invoiceUrl]);
      } else if (tipo === "SUBSCRIPTION_DELETED") {
        // Só a assinatura atual: o checkout apaga a pendente e cria outra, e o aviso da apagada
        // chega depois; sem esta conferência, ele cancelaria a nova e o pagamento não liberaria.
        if (!assinaturaId) return null;
        const r = await db.query(
          "UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, pacote_ia = false, troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1 AND assinatura_id = $2",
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
