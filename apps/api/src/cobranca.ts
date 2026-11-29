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
        }>(
          `SELECT isento, status, teste_ate, pago_ate, fatura_url, cliente_id, assinatura_id, primeiro_pagamento_em,
                  documento, forma, titular, checkout_incerto_em, plano, ciclo, pacote_ia, plano_pedido, ciclo_pedido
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
    const cobrancas = await asaas<{ data?: { id: string; status: string; value: number; dueDate?: string; invoiceUrl?: string; bankSlipUrl?: string }[] }>(
      "GET",
      `/subscriptions/${assinaturaId}/payments?limit=20`,
    );
    const lista = [...(cobrancas.data ?? [])].sort((x, y) => String(x.dueDate ?? "").localeCompare(String(y.dueDate ?? "")));
    const c = lista.find((x) => !PAGO.has(x.status) && (x.status === "PENDING" || x.status === "OVERDUE")) ?? lista.filter((x) => PAGO.has(x.status)).pop();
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
   * falta do período pago; o período não muda. Ciclo novo: o ciclo novo começa hoje, e o que falta
   * do atual vira crédito (valor novo cheio − crédito); se o crédito cobre tudo, nada é cobrado e o
   * ciclo novo começa no fim do período pago. Abaixo de R$ 5 (mínimo do Asaas) não cobra.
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
      const inicio = new Date(Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth() - mesesAtual, fim.getUTCDate(), fim.getUTCHours()));
      fracao = Math.min(1, Math.max(0, (fim.getTime() - agora.getTime()) / (fim.getTime() - inicio.getTime())));
    }
    let cobrar: number;
    let novoPagoAte: Date | null = null;
    if (ciclo === l.ciclo) {
      cobrar = Math.round((novo - atual) * fracao);
    } else {
      cobrar = Math.round(novo - atual * fracao);
      const meses = ciclo === "anual" ? 12 : 1;
      novoPagoAte =
        cobrar > 0 ? new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + meses, agora.getUTCDate(), 12)) : fim && fim > agora ? fim : null;
    }
    return { cobrar: cobrar >= 500 ? cobrar : 0, novoPagoAte };
  }

  /**
   * Cobra a diferença agora, numa cobrança avulsa: no cartão salvo da assinatura quando o Asaas deu o
   * token; senão, uma fatura (Pix, boleto ou cartão) que a tela mostra. A referência é `teo-ajuste|`,
   * que o webhook ignora: o pagamento dela não mexe no período da assinatura.
   */
  async function cobrarDiferenca(
    usuarioId: string,
    l: Awaited<ReturnType<typeof linha>>,
    centavos: number,
    descricao: string,
  ): Promise<{ cobrado_centavos: number; fatura_url: string | null }> {
    if (centavos <= 0 || !l.cliente_id || !l.assinatura_id) return { cobrado_centavos: 0, fatura_url: null };
    let token: string | null = null;
    if (l.forma === "CREDIT_CARD") {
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
      ...(token ? { creditCardToken: token } : {}),
    });
    return { cobrado_centavos: centavos, fatura_url: pg.status && PAGO.has(pg.status) ? null : (pg.invoiceUrl ?? null) };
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
        nextDueDate: new Date(
          Math.max(
            agora.getTime() - 3 * 3600_000,
            l.teste_ate ? new Date(l.teste_ate).getTime() : 0,
            l.pago_ate ? new Date(l.pago_ate).getTime() : 0,
          ),
        )
          .toISOString()
          .slice(0, 10),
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
    // depois de pagar"). Quem ainda não tem acesso já vê o plano escolhido na tela; quem tem (dias
    // grátis, atraso na tolerância) segue no plano atual até o webhook confirmar.
    await db.query(
      `UPDATE assinaturas SET assinatura_id = $2, forma = $3, checkout_incerto_em = NULL,
         titular = COALESCE($4::jsonb, titular), plano_pedido = $5, ciclo_pedido = $6,
         plano = CASE WHEN $7 THEN $5 ELSE plano END, ciclo = CASE WHEN $7 THEN $6 ELSE ciclo END,
         status = CASE WHEN status IN ('teste', 'ativa', 'atrasada') THEN status ELSE 'aguardando' END, atualizado_em = now()
       WHERE usuario_id = $1`,
      [u.id, assinatura.id, pedido.forma, cartao ? JSON.stringify(cartao.guardar) : null, plano, ciclo, !temAcesso(l)],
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
    async previaDaTroca(usuarioId: string, plano: unknown, ciclo: unknown, pacote?: boolean): Promise<{ diferenca_centavos: number } | null> {
      if (!ehPlano(plano) || !ehCiclo(ciclo)) return null;
      const l = await linha(usuarioId);
      if (l.isento) return { diferenca_centavos: 0 };
      const d = diferencaDaTroca(l, plano, ciclo, temPacote(plano, pacote ?? l.pacote_ia));
      return { diferenca_centavos: d.cobrar };
    },

    /**
     * Troca de plano ou de ciclo de quem já assina (Lucas, 29/11/2026: "vale na hora; a gente faz o
     * cálculo de compensação e só cobra o adicional"). Isento (beta): na hora, sem cobrança. Assinatura
     * ativa: a diferença proporcional ao que falta do período é cobrada agora (cartão salvo, ou
     * fatura), e o Asaas passa a cobrar o valor novo na renovação. Descer de plano não devolve.
     */
    async trocarPlano(
      usuarioId: string,
      plano: unknown,
      ciclo: unknown,
    ): Promise<{ ok: true; plano: Plano; ciclo: Ciclo; cobrado_centavos: number; fatura_url: string | null } | { ok: false; status: number; code: string; message: string }> {
      if (!ehPlano(plano) || !ehCiclo(ciclo)) return { ok: false, status: 400, code: "PLANO_INVALIDO", message: "Escolha um plano e o ciclo." };
      if (!PLANOS[plano].disponivel) return { ok: false, status: 400, code: "PLANO_EM_BREVE", message: `O plano ${PLANOS[plano].nome} chega em breve.` };
      const l = await linha(usuarioId);
      if (l.plano === plano && l.ciclo === ciclo) return { ok: true, plano, ciclo, cobrado_centavos: 0, fatura_url: null };
      // O pacote fica guardado: quem volta do Completo para o Solo o reencontra ligado.
      const pacote = temPacote(plano, l.pacote_ia);
      let cobranca = { cobrado_centavos: 0, fatura_url: null as string | null };
      let novoPagoAte: Date | null = null;
      if (!l.isento) {
        if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
          return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: a troca de plano vale para quem já assina." };
        const d = diferencaDaTroca(l, plano, ciclo, pacote);
        cobranca = await cobrarDiferenca(usuarioId, l, d.cobrar, `Diferença da troca para o ${PLANOS[plano].nome} ${ciclo}`);
        novoPagoAte = d.novoPagoAte;
        await asaas("POST", `/subscriptions/${l.assinatura_id}`, {
          value: valorDaAssinatura(plano, ciclo, pacote) / 100,
          cycle: ciclo === "anual" ? "YEARLY" : "MONTHLY",
          description: `KoreOS Teo ${PLANOS[plano].nome}${pacote ? ` + ${PACOTE_IA.nome}` : ""}, assinatura ${ciclo}`,
          updatePendingPayments: true,
          ...(d.novoPagoAte ? { nextDueDate: d.novoPagoAte.toISOString().slice(0, 10) } : {}),
        });
      }
      await db.query(
        "UPDATE assinaturas SET plano = $2, ciclo = $3, pago_ate = COALESCE($4, pago_ate), plano_pedido = NULL, ciclo_pedido = NULL, atualizado_em = now() WHERE usuario_id = $1",
        [usuarioId, plano, ciclo, novoPagoAte],
      );
      return { ok: true, plano, ciclo, ...cobranca };
    },

    /**
     * Liga ou desliga o pacote "Teo responde no WhatsApp" (Solo e Duo). Isento: na hora, sem
     * cobrança. Assinatura ativa: o Asaas passa a cobrar o valor novo a partir da próxima
     * cobrança, sem proporcional (como a troca de plano).
     */
    async ligarPacote(
      usuarioId: string,
      ativo: boolean,
    ): Promise<{ ok: true; pacote_ia: boolean; cobrado_centavos: number; fatura_url: string | null } | { ok: false; status: number; code: string; message: string }> {
      const l = await linha(usuarioId);
      if (l.plano === "completo") return { ok: false, status: 400, code: "JA_INCLUIDO", message: "No Completo o Teo já responde no WhatsApp." };
      if (l.pacote_ia === ativo) return { ok: true, pacote_ia: ativo, cobrado_centavos: 0, fatura_url: null };
      let cobranca = { cobrado_centavos: 0, fatura_url: null as string | null };
      if (!l.isento) {
        if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
          return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: o pacote é um adicional da assinatura." };
        // Na hora, cobrando só o proporcional ao que falta do período (desligar não devolve).
        const d = diferencaDaTroca(l, l.plano, l.ciclo, ativo);
        cobranca = await cobrarDiferenca(usuarioId, l, d.cobrar, `${PACOTE_IA.nome}, proporcional ao período`);
        await asaas("POST", `/subscriptions/${l.assinatura_id}`, {
          value: valorDaAssinatura(l.plano, l.ciclo, ativo) / 100,
          description: `KoreOS Teo ${PLANOS[l.plano].nome}${ativo ? ` + ${PACOTE_IA.nome}` : ""}, assinatura ${l.ciclo}`,
          updatePendingPayments: true,
        });
      }
      await db.query("UPDATE assinaturas SET pacote_ia = $2, atualizado_em = now() WHERE usuario_id = $1", [usuarioId, ativo]);
      return { ok: true, pacote_ia: ativo, ...cobranca };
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
      const d = new Date(`${a.nextDueDate}T12:00:00Z`);
      const nova = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 12)).toISOString().slice(0, 10);
      await asaas("POST", `/subscriptions/${l.assinatura_id}`, { nextDueDate: nova, updatePendingPayments: true });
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
      // Se o Asaas não cancelar, o banco não marca: senão a tela diz "cancelada" e o cartão segue
      // sendo cobrado. 404 é assinatura que já não existe lá.
      if (l.assinatura_id)
        await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch((err) => {
          if (!(err instanceof AsaasErro && err.status === 404)) throw err;
        });
      // O pacote sai com a assinatura: quem voltar a assinar escolhe de novo e vê o valor certo.
      await db.query(
        `UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, pacote_ia = false,
           pago_ate = CASE WHEN $2 THEN now() - interval '4 days' ELSE pago_ate END, atualizado_em = now()
         WHERE usuario_id = $1`,
        [usuarioId, garantia],
      );
      const r: ResultadoCancelamento = { garantia, estornadas: [], manual: [] };
      if (!garantia || !l.assinatura_id || !desde) return r;
      const pagas = await asaas<{ data?: { id: string; status: string; billingType: string; value: number }[] }>(
        "GET",
        `/subscriptions/${l.assinatura_id}/payments?limit=100`,
      ).catch(() => ({ data: [] as { id: string; status: string; billingType: string; value: number }[] }));
      for (const c of (pagas.data ?? []).filter((x) => PAGO.has(x.status))) {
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
      let usuario = ref.startsWith("teo|") ? ref.slice(4) : "";
      if (!usuario && assinaturaId) {
        const r = await db.query<{ usuario_id: string }>("SELECT usuario_id FROM assinaturas WHERE assinatura_id = $1", [assinaturaId]);
        usuario = r.rows[0]?.usuario_id ?? "";
      }
      if (!usuario) return null;
      if (evento.id) {
        const novo = await db.query("INSERT INTO asaas_eventos (id) VALUES ($1) ON CONFLICT DO NOTHING", [evento.id]);
        if (!novo.rowCount) return null;
      }
      // Se aplicar falhar, tira a marca: a rota responde erro e o reenvio do Asaas trata de novo.
      let planoMudou = false;
      try {
        return await (async () => {
      const tipo = String(evento.event ?? "");
      if (tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED") {
        // Paga uma competência: o acesso vai até um mês (um ano, no anual) depois do vencimento dela.
        const ciclo = (await db.query<{ ciclo: Ciclo }>("SELECT COALESCE(ciclo_pedido, ciclo) AS ciclo FROM assinaturas WHERE usuario_id = $1", [usuario])).rows[0]?.ciclo ?? "mensal";
        const meses = ciclo === "anual" ? 12 : 1;
        const venc = new Date(`${pagamento.dueDate}T12:00:00Z`);
        const ate = new Date(Date.UTC(venc.getUTCFullYear(), venc.getUTCMonth() + meses, venc.getUTCDate(), 12));
        // O "primeiro" sai do mesmo UPDATE (com a linha travada): CONFIRMED e RECEIVED quase juntos
        // não recompensam a indicação duas vezes. Cancelada só barra pagamento de outra assinatura.
        // Com o pagamento, o plano pedido no checkout passa a valer.
        const r = await db.query<{ primeiro: boolean; mudou: boolean }>(
          `WITH antes AS (SELECT primeiro_pagamento_em IS NULL AS p, plano AS pl, ciclo AS ci FROM assinaturas WHERE usuario_id = $1 FOR UPDATE)
           UPDATE assinaturas SET status = 'ativa', pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), fatura_url = NULL,
             primeiro_pagamento_em = COALESCE(primeiro_pagamento_em, now()), atualizado_em = now(),
             plano = COALESCE(plano_pedido, plano), ciclo = COALESCE(ciclo_pedido, ciclo), plano_pedido = NULL, ciclo_pedido = NULL
           WHERE usuario_id = $1 AND (status <> 'cancelada' OR (assinatura_id IS NOT NULL AND assinatura_id = $3))
           RETURNING (SELECT p FROM antes) AS primeiro,
                     (plano IS DISTINCT FROM (SELECT pl FROM antes) OR ciclo IS DISTINCT FROM (SELECT ci FROM antes)) AS mudou`,
          [usuario, ate, assinaturaId],
        );
        planoMudou = Boolean(r.rows[0]?.mudou);
        if (r.rows[0]?.primeiro && o.aoPrimeiroPagamento) await o.aoPrimeiroPagamento(usuario).catch(() => undefined);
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
          "UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, atualizado_em = now() WHERE usuario_id = $1 AND assinatura_id = $2",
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
