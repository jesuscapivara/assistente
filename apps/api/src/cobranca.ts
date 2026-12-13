import { createHmac } from "node:crypto";
import { cadastroPermitido } from "./auth.js";
import type { Db } from "./db.js";
import { digitosNacionais, validarCelularBr } from "./telefone_br.js";
import { diasUteisEntre } from "./formato.js";
import { catalogo, direitosDe, ehCiclo, ehPlano, nomeDaAssinatura, NUMERO_EXTRA, PACOTE_IA, PLANOS, precoCentavos, precoDoNumeroExtra, precoDoPacote, receitaMensalComPacote, temPacote, valorDaAssinatura, type AjusteDeDireitos, type Ciclo, type Direitos, type Plano } from "./planos.js";
import { aplicarDesconto, cobrancasComDesconto, criarPrecos, MINIMO_POR_FORMA, normalizarCodigo, textoDaDuracao, type Cupom, type Precos } from "./precos.js";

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
  /**
   * Vagas da turma (TEO_VAGAS; Lucas, 30/11/2026: 20 na turma de fundadores, para medir a VM). Conta
   * quem paga ou está pagando agora e os testers isentos com acesso (pesam na VM igual). Sem valor,
   * sem limite. Quem chega com a turma cheia fica com a conta criada, que é a lista de espera.
   */
  vagas?: number;
  /** E-mails que não ocupam vaga (TEO_VAGAS_FORA): a conta da equipe, que já roda antes da turma. */
  vagasFora?: string[];
  /** Avisa a equipe (Telegram): dinheiro que entrou sem destino, estorno a fazer à mão, chargeback. */
  alertar?(texto: string): Promise<void>;
  fetcher?: typeof fetch;
  /** Relê na API do Asaas o pagamento de cada webhook antes de aplicar (ligado no produto). */
  conferirNoAsaas?: boolean;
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
  /** Ainda na garantia: pode pedir o reembolso (também depois de "só cancelar"). */
  pode_reembolsar: boolean;
  /** Uma assinatura nova agora teria a garantia de 7 dias. */
  tera_garantia: boolean;
  /** O pacote como está guardado (o checkout o cobra quando o plano escolhido aceita). */
  pacote_guardado: boolean;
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
  numeros_extras: number;
  numero_extra: { nome: string; mensal_centavos: number; anual_centavos: number; maximo: number };
  /** Os planos à venda, com o preço mensal e o anual (10 mensais) e a promoção do admin. */
  planos: ReturnType<Precos["catalogoComPromocao"]>;
  /** O que a assinatura cobra hoje (com promoção e cupom); null antes do checkout. */
  valor_atual_centavos: number | null;
  /** O cupom em uso (o desconto e por quanto tempo). */
  cupom: { codigo: string; texto: string } | null;
  /** O que o plano libera (planos.ts: direitosDe, com o ajuste da conta). */
  recursos: Direitos["recursos"];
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
  /** Código do cupom (precos.ts): o desconto entra no valor; o plano continua o escolhido. */
  cupom?: string;
}

/** O cupom guardado na assinatura: conta as cobranças com desconto e devolve o valor cheio no fim. */
interface CupomDaAssinatura {
  codigo: string;
  assinatura_id: string;
  /** O valor sem o cupom (com a promoção do dia do checkout), que volta quando o desconto acaba. */
  cheio: number;
  /** Quantas cobranças levam desconto (null: todas). */
  cobrancas: number | null;
  contados: string[];
  encerrado?: boolean;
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
/** Teto de números extras por conta (a migração 047 também confere: 0 a 5). */
export const MAX_NUMEROS_EXTRAS = 4;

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

/** O número na forma canônica: DDI + DDD + 8 últimos (com e sem o 9º dígito é o mesmo WhatsApp). */
export function numeroCanonico(n: string): string {
  return n.startsWith("55") && (n.length === 12 || n.length === 13) ? n.slice(0, 4) + n.slice(-8) : n;
}

/** Hash com segredo (o mesmo cofre do produto), para guardar CPF e número sem deixá-los em claro. */
let segredoDoHash = "teo";
export function definirSegredoDoHash(s: string) {
  segredoDoHash = s;
}
function resumo(valor: string): string {
  return createHmac("sha256", segredoDoHash).update(valor).digest("hex");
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
// A disputa (PAYMENT_CHARGEBACK_DISPUTE) não entra: o chargeback (REQUESTED) já cortou o acesso, e ela só avisa.
const ESTORNO = new Set(["PAYMENT_REFUNDED", "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_RECEIVED_IN_CASH_UNDONE"]);

/** O plano de antes de uma troca (para desfazer se a diferença for estornada). */
interface PlanoDeAntes {
  plano: Plano;
  ciclo: Ciclo;
  pacote: boolean;
  /** Números extras de antes (Multi WhatsApp F7); ausente nas trocas gravadas antes dele. */
  extras?: number;
  pago_ate: string | null;
}

/** O que fica guardado enquanto a diferença de uma troca não é paga. */
interface TrocaPendente {
  plano: Plano;
  ciclo: Ciclo;
  pacote: boolean;
  /** Números extras depois da troca (F7); ausente: os de antes. */
  extras?: number;
  novo_pago_ate: string | null;
  /** Vazio enquanto o Asaas não respondeu (o webhook reconhece pelo valor). */
  pagamento_id: string;
  fatura_url: string | null;
  centavos: number;
  criado_em: string;
  de: PlanoDeAntes;
  /** O valor que a assinatura passa a cobrar (o mesmo usado no proporcional). */
  valor?: number;
}

/** A última troca paga, com o pagamento da diferença e o plano de antes. */
interface UltimaTroca {
  pagamento_id: string;
  de: PlanoDeAntes;
}

/** Falha de rede ou tempo esgotado na chamada ao Asaas (o pedido pode ter chegado). */
const ehErroDeRede = (err: unknown) =>
  err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError" || err instanceof TypeError || /fetch|ECONN|ETIMEDOUT|socket|network/i.test(String(err.message)));
/** A descrição do Asaas, curta e sem detalhes técnicos. */
const mensagemDoAsaas = (d: string | undefined) => {
  const t = String(d ?? "").replace(/\s+/g, " ").trim();
  return t && t.length <= 200 ? t : "O Asaas recusou o pedido. Confira os dados e tente de novo.";
};
const semCerteza = (err: unknown) => !(err instanceof AsaasErro && err.status >= 400 && err.status < 500);

const MENSAGEM_SEM_CONFIRMACAO =
  'O Asaas não confirmou a cobrança a tempo. Não pague por outro meio: se o pagamento passou, o Teo libera sozinho em alguns minutos. Aguarde e use "Conferir de novo".';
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

const PAGO = new Set(["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"]);
const ABERTA = new Set(["PENDING", "OVERDUE", "AWAITING_RISK_ANALYSIS"]);
const ESTORNAVEL = new Set(["CREDIT_CARD", "PIX"]);

/**
 * Dias de tolerância depois do fim do período pago, antes de cortar (Lucas, 29/11/2026: "no máximo
 * dois dias, e depois encerra"; Pix e boleto levam um tempo). O Teo avisa no grupo antes de parar.
 */
export const TOLERANCIA_DIAS = 2;
/**
 * Referência no Asaas. Na assinatura vai o plano e o ciclo (`teo|usuario|plano|ciclo`, como o
 * `tenantId|plano|intervalo` do KoreOS): o plano que o pagamento libera vem dela, nunca do valor
 * (desconto e cupom). No cliente, só a conta.
 */
export const REFERENCIA = (usuarioId: string, plano?: Plano, ciclo?: Ciclo) => (plano && ciclo ? `teo|${usuarioId}|${plano}|${ciclo}` : `teo|${usuarioId}`);
export function lerReferencia(ref: unknown): { usuario: string; plano: Plano | null; ciclo: Ciclo | null } | null {
  const p = String(ref ?? "").split("|");
  if (p[0] !== "teo" || !p[1]) return null;
  return { usuario: p[1], plano: ehPlano(p[2]) ? p[2] : null, ciclo: ehCiclo(p[3]) ? p[3] : null };
}

export function soDigitos(doc: string): string | null {
  const d = doc.replace(/\D/g, "");
  return d.length === 11 || d.length === 14 ? d : null;
}

export function criarCobranca(o: OpcoesCobranca) {
  const { db } = o;
  const f = o.fetcher ?? fetch;
  // Promoção e cupom do admin (precos.ts); o preço cheio é o do código.
  const precos = criarPrecos(db);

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
  /** O mesmo aviso no máximo uma vez por dia (lembretes da conciliação, que roda a cada 15 min). */
  async function alertarUmaVezPorDia(chave: string, texto: string) {
    const r = await db.query(
      `INSERT INTO alertas_cobranca (chave, dia) VALUES ($1, (now() AT TIME ZONE 'America/Sao_Paulo')::date) ON CONFLICT DO NOTHING`,
      [chave],
    );
    if (r.rowCount) await alertar(texto);
  }

  /** Convidado do beta com o e-mail confirmado (sem confirmar, qualquer um se cadastraria com o endereço). */
  async function convidadoConfirmado(usuarioId: string): Promise<boolean> {
    if (!o.convidados?.length) return false;
    const u = (await db.query<{ email: string; verificado: boolean }>('SELECT email, "emailVerified" AS verificado FROM "user" WHERE id = $1', [usuarioId])).rows[0];
    return Boolean(u?.verificado && cadastroPermitido(u.email, o.convidados));
  }

  /**
   * Quantas vagas sobram (null: sem limite). A vaga é um número de WhatsApp (multi WhatsApp: cada um é
   * um processo na VM), então a conta ocupa um por perfil pareando ou conectado, e no mínimo um. Ocupa
   * quem tem acesso (ativa ou atrasada, pagante ou tester isento) e quem já tem assinatura no Asaas
   * esperando o primeiro pagamento (Pix ou boleto em aberto), menos a própria pessoa, que pode estar
   * tentando de novo, e os e-mails de `vagasFora`. Dois checkouts no mesmo segundo podem passar um da
   * conta: o limite mede a VM, não é contrato, e o admin vê os assinantes.
   */
  async function vagasRestantes(usuarioId?: string): Promise<number | null> {
    if (!o.vagas || o.vagas <= 0) return null;
    const r = await db.query<{ n: number }>(
      `SELECT COALESCE(sum(GREATEST(1, (SELECT count(*) FROM assistentes s WHERE s.user_id = a.usuario_id AND s.estado IN ('pareando', 'conectado')))), 0)::int AS n
         FROM assinaturas a JOIN "user" u ON u.id = a.usuario_id
        WHERE a.usuario_id <> $1 AND NOT (lower(u.email) = ANY($2::text[]))
          AND (a.status IN ('ativa', 'atrasada') OR (a.status = 'aguardando' AND a.assinatura_id IS NOT NULL))`,
      [usuarioId ?? "", (o.vagasFora ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean)],
    );
    return Math.max(0, o.vagas - (r.rows[0]?.n ?? 0));
  }

  /** Garante a linha da pessoa: convidado do beta nasce isento; os outros, aguardando o primeiro pagamento. */
  async function linha(usuarioId: string) {
    // As promoções valem nos cálculos que vêm depois (lidas de novo a cada 30 s).
    await precos.atualizar();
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
          garantia_desde: Date | null;
          garantia_assinatura: string | null;
          garantia_usada_em: Date | null;
          encerrada_por_atraso: string | null;
          plano_pedido_desde: Date | null;
          cupom: CupomDaAssinatura | null;
          valor_centavos: number | null;
          pago_no_periodo_centavos: number | null;
          numeros_extras: number;
        }>(
          `SELECT isento, status, teste_ate, pago_ate, fatura_url, cliente_id, assinatura_id, primeiro_pagamento_em,
                  documento, forma, titular, checkout_incerto_em, plano, ciclo, pacote_ia, plano_pedido, ciclo_pedido, troca_pendente, ultima_troca,
                  garantia_desde, garantia_assinatura, garantia_usada_em, encerrada_por_atraso, plano_pedido_desde, cupom, valor_centavos, pago_no_periodo_centavos,
                  numeros_extras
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

  function temAcesso(l: { isento: boolean; teste_ate: Date | null; pago_ate: Date | null; status?: string }, agora = new Date()): boolean {
    if (!o.ligada || l.isento) return true;
    if (l.teste_ate && new Date(l.teste_ate) > agora) return true;
    // Quem cancelou usa até o fim do período, sem a tolerância (ela é para o pagamento que demora a cair).
    // Nem para quem cancelou e gerou outro checkout sem pagar ("aguardando").
    const tolerancia = l.status === "cancelada" || l.status === "aguardando" ? 0 : TOLERANCIA_DIAS;
    return Boolean(l.pago_ate && new Date(l.pago_ate).getTime() + tolerancia * DIA > agora.getTime());
  }

  /** Até quando vale a garantia (7 dias do primeiro pagamento desta assinatura, uma vez); null: sem garantia. */
  function garantiaAte(l: { garantia_desde: Date | null; garantia_usada_em: Date | null }): Date | null {
    if (!l.garantia_desde) return null;
    if (l.garantia_usada_em && new Date(l.garantia_usada_em) >= new Date(l.garantia_desde)) return null;
    return new Date(new Date(l.garantia_desde).getTime() + o.garantiaDias * DIA);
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
    // Paga e vencendo até hoje, sem nada vencido: está paga (o aviso pode estar atrasado). A pendente que
    // sobra é a do mês seguinte, gerada 40 dias antes: oferecê-la cobraria de novo.
    if (!abertas.some((x) => x.status === "OVERDUE")) {
      const hoje = diaEmSp(new Date());
      for (const st of ["RECEIVED", "CONFIRMED"]) {
        const r = await asaas<{ data?: C[] }>("GET", `/subscriptions/${assinaturaId}/payments?status=${st}`).catch(() => ({ data: [] as C[] }));
        const paga = (r.data ?? []).find((x) => (x.dueDate ?? "") <= hoje);
        if (paga) return { forma, situacao: "pago", valor: paga.value ?? null, vencimento: paga.dueDate ?? null, url: paga.invoiceUrl ?? null };
      }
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
    // Sem o QR Code ou a linha digitável (o Asaas falhou ao gerar), a assinatura já existe: a tela mostra
    // o link da fatura, onde se paga do mesmo jeito. Antes, o checkout inteiro falhava (achado no sandbox).
    if (forma === "PIX") {
      const qr = await asaas<{ encodedImage?: string; payload?: string }>("GET", `/payments/${c.id}/pixQrCode`).catch(() => null);
      return qr ? { ...base, pix: { imagem: qr.encodedImage ?? null, copiaECola: qr.payload ?? null } } : base;
    }
    if (forma === "BOLETO") {
      const linhaDigitavel = await asaas<{ identificationField?: string }>("GET", `/payments/${c.id}/identificationField`).catch(() => null);
      return { ...base, boleto: { linhaDigitavel: linhaDigitavel?.identificationField ?? null, pdf: c.bankSlipUrl ?? null } };
    }
    return base;
  }

  /** A assinatura ativa desta pessoa no Asaas, pela referência (retomada de tentativa sem resposta). */
  async function assinaturaPelaReferencia(clienteId: string, usuarioId: string, excluir: string | null = null) {
    const r = await asaas<{ data?: { id: string; status: string; externalReference?: string; value?: number; cycle?: string; billingType?: string }[] }>(
      "GET",
      `/subscriptions?customer=${encodeURIComponent(clienteId)}&limit=20`,
    );
    return (r.data ?? []).find((a) => a.status === "ACTIVE" && lerReferencia(a.externalReference)?.usuario === usuarioId && a.id !== excluir) ?? null;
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
    extras = l.numeros_extras,
  ): { cobrar: number; novoPagoAte: Date | null; valorNovo: number } {
    // O crédito é o que a pessoa PAGOU pelo período em curso (com o desconto do cupom, que não vira
    // crédito). O novo é o preço do dia, sem cupom (a troca encerra o cupom); ligar ou tirar o pacote no
    // mesmo plano e ciclo mantém o preço do plano que ela tem (a promoção de quando assinou).
    const atual = l.pago_no_periodo_centavos ?? l.valor_centavos ?? precos.valor(l.plano, l.ciclo, l.pacote_ia, undefined, l.numeros_extras);
    const novo = valorNovoDaTroca(l, plano, ciclo, pacote, extras);
    // O mínimo do Asaas para a forma da assinatura (R$ 5 no cartão; R$ 10 no Pix e no boleto).
    const minimo = MINIMO_POR_FORMA[(l.forma ?? "CREDIT_CARD") as keyof typeof MINIMO_POR_FORMA] ?? 500;
    // Descer (o plano novo custa menos que o de hoje, pelo preço de lista) nunca cobra, mesmo com cupom.
    const descendo = novo < precoDeListaAtual(l);
    const fim = l.pago_ate ? new Date(l.pago_ate) : null;
    const restante = fim ? Math.max(0, fim.getTime() - agora.getTime()) : 0;
    // Quantos ciclos faltam: o ciclo em curso pela duração real dele (mês de 28 a 31 dias, senão o
    // proporcional passava da diferença cheia), e o que passar disso (meses ganhos) pela média.
    const real = fim ? fim.getTime() - somarMeses(fim, l.ciclo === "anual" ? -12 : -1).getTime() : DURACAO[l.ciclo];
    const ciclos = restante <= real ? restante / real : 1 + (restante - real) / DURACAO[l.ciclo];
    if (ciclo === l.ciclo) {
      // Diferença positiva abaixo de R$ 5 (o mínimo do Asaas) vira R$ 5: de graça, o pacote saía grátis
      // nos últimos dias de cada mês. A prévia mostra o valor antes.
      const bruto = descendo ? 0 : Math.round((novo - atual) * ciclos);
      return { cobrar: bruto <= 0 ? 0 : Math.max(minimo, bruto), novoPagoAte: null, valorNovo: novo };
    }
    const credito = atual * ciclos;
    const cobrar = Math.round(novo - credito);
    if (cobrar >= minimo) return { cobrar, novoPagoAte: somarMeses(agora, ciclo === "anual" ? 12 : 1), valorNovo: novo };
    return { cobrar: 0, novoPagoAte: new Date(agora.getTime() + Math.round((DURACAO[ciclo] * credito) / novo)), valorNovo: novo };
  }

  /** O preço do plano de hoje sem o cupom (o valor cheio guardado no cupom, ou o que a assinatura cobra). */
  function precoDeListaAtual(l: Awaited<ReturnType<typeof linha>>): number {
    const comCupom = l.cupom && !l.cupom.encerrado && l.cupom.assinatura_id === l.assinatura_id ? l.cupom.cheio : null;
    return comCupom ?? l.valor_centavos ?? precos.valor(l.plano, l.ciclo, l.pacote_ia, undefined, l.numeros_extras);
  }

  /** O valor que a assinatura passa a cobrar depois da troca. */
  function valorNovoDaTroca(l: Awaited<ReturnType<typeof linha>>, plano: Plano, ciclo: Ciclo, pacote: boolean, extras = l.numeros_extras): number {
    if (plano === l.plano && ciclo === l.ciclo && l.assinatura_id) {
      // Só o pacote ou os números extras mudam: o plano fica no preço que ela tem (a promoção de quando assinou não some).
      const base = precoDeListaAtual(l) - (temPacote(l.plano, l.pacote_ia) ? precoDoPacote(l.ciclo) : 0) - l.numeros_extras * precoDoNumeroExtra(l.ciclo);
      return base + (temPacote(plano, pacote) ? precoDoPacote(ciclo) : 0) + extras * precoDoNumeroExtra(ciclo);
    }
    return precos.valor(plano, ciclo, pacote, undefined, extras);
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
      // A fatura vence em 3 dias, mas nunca depois do fim do período (a troca vale para ele).
      dueDate: diaEmSp(new Date(token ? Date.now() : Math.max(Date.now(), Math.min(Date.now() + 3 * DIA, l.pago_ate ? new Date(l.pago_ate).getTime() : Infinity)))),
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
    t: { plano: Plano; ciclo: Ciclo; pacote: boolean; extras?: number; novoPagoAte: Date | null; valor?: number },
    registro?: UltimaTroca,
  ) {
    const pacote = temPacote(t.plano, t.pacote);
    // Sem `extras`, os de agora (troca de plano ou do pacote não mexe nos números extras).
    const extras = t.extras ?? (await db.query<{ n: number }>("SELECT numeros_extras AS n FROM assinaturas WHERE usuario_id = $1", [usuarioId])).rows[0]?.n ?? 0;
    const valorNovo = t.valor ?? precos.valor(t.plano, t.ciclo, pacote, undefined, extras);
    if (assinaturaId) {
      await asaas("POST", `/subscriptions/${assinaturaId}`, {
        value: valorNovo / 100,
        // A referência leva o plano novo (o pagamento seguinte libera este plano, não o do checkout).
        externalReference: REFERENCIA(usuarioId, t.plano, t.ciclo),
        cycle: t.ciclo === "anual" ? "YEARLY" : "MONTHLY",
        description: `KoreOS Teo ${nomeDaAssinatura(t.plano, pacote, extras)}, assinatura ${t.ciclo}`,
        updatePendingPayments: true,
      });
      if (t.novoPagoAte) await reagendar(assinaturaId, t.novoPagoAte, t.ciclo);
    }
    await db.query(
      `UPDATE assinaturas SET plano = $2, ciclo = $3, pacote_ia = $4, pago_ate = COALESCE($5, pago_ate), numeros_extras = $9,
         plano_pedido = NULL, ciclo_pedido = NULL, troca_pendente = NULL, ultima_troca = COALESCE($6::jsonb, ultima_troca),
         -- A troca encerra o cupom: o Asaas passa a cobrar o preço do plano novo.
         cupom = CASE WHEN $8 THEN NULL ELSE cupom END, valor_centavos = CASE WHEN $8 THEN $7 ELSE valor_centavos END,
         -- Depois da troca, o período em curso vale o preço novo (pagou a diferença ou desceu sem devolução).
         pago_no_periodo_centavos = CASE WHEN $8 THEN $7 ELSE pago_no_periodo_centavos END, atualizado_em = now()
       WHERE usuario_id = $1`,
      [usuarioId, t.plano, t.ciclo, pacote, t.novoPagoAte, registro ? JSON.stringify(registro) : null, valorNovo, Boolean(assinaturaId), extras],
    );
    if (registro) await marcarAplicado(registro.pagamento_id, usuarioId, assinaturaId);
  }

  /** As chaves do cupom: a conta e o CPF/CNPJ (em hash), para não usar duas vezes. */
  const chavesDoCupom = (usuarioId: string, documento: string | null) => [`u:${usuarioId}`, ...(documento ? [resumo(`doc:${documento}`)] : [])];

  /**
   * Uma cobrança paga com o cupom: a primeira conta o uso; quando acabam as cobranças com desconto, a
   * assinatura volta ao valor cheio no Asaas (como o `encerrarCupomSeAcabou` do KoreOS). Se o Asaas
   * recusar, a equipe ajusta à mão.
   */
  async function contarCobrancaDoCupom(usuario: string, assinaturaId: string, pagamentoId: string, documento: string | null) {
    const c = (await db.query<{ cupom: CupomDaAssinatura | null }>("SELECT cupom FROM assinaturas WHERE usuario_id = $1", [usuario])).rows[0]?.cupom;
    if (!c || c.assinatura_id !== assinaturaId || c.encerrado || c.contados.includes(pagamentoId)) return;
    const contados = [...c.contados, pagamentoId];
    if (contados.length === 1) await precos.registrarUso(c.codigo, usuario, chavesDoCupom(usuario, documento));
    const acabou = c.cobrancas !== null && contados.length >= c.cobrancas;
    await db.query("UPDATE assinaturas SET cupom = $2::jsonb WHERE usuario_id = $1", [usuario, JSON.stringify({ ...c, contados, encerrado: acabou })]);
    if (!acabou) return;
    try {
      await asaas("POST", `/subscriptions/${assinaturaId}`, { value: c.cheio / 100, updatePendingPayments: true });
      await db.query("UPDATE assinaturas SET valor_centavos = $2 WHERE usuario_id = $1", [usuario, c.cheio]);
    } catch (err) {
      await alertar(`⚠️ Teo: o cupom ${c.codigo} da conta ${usuario} acabou, mas o Asaas não voltou a assinatura ${assinaturaId} para R$ ${c.cheio / 100} (${String(err).slice(0, 120)}). Ajustar à mão.`);
    }
  }

  /** As chaves que identificam a pessoa fora da conta (CPF/CNPJ e WhatsApp): a garantia usada fica nelas. */
  async function chavesDaPessoa(usuarioId: string, documento: string | null): Promise<string[]> {
    // Todos os números da conta (multi WhatsApp): a garantia usada fica em cada um deles.
    const numeros = (await db.query<{ numero: string | null }>("SELECT numero FROM assistentes WHERE user_id = $1 ORDER BY principal DESC, ordem", [usuarioId])).rows
      .map((r) => r.numero)
      .filter((n): n is string => Boolean(n));
    // Guardadas como hash (LGPD): servem só para conferir se já usou, sem o CPF ou o número em claro.
    const chaves = [documento ? `doc:${documento}` : "", ...numeros.map((n) => `wa:${numeroCanonico(n)}`)].filter(Boolean);
    return [...new Set(chaves)].map((k) => resumo(k));
  }
  /** Pode ganhar garantia: nem o documento nem o WhatsApp usaram uma nos últimos 12 meses (mesmo em conta excluída). */
  async function podeTerGarantia(usuarioId: string, documento: string | null): Promise<boolean> {
    const chaves = await chavesDaPessoa(usuarioId, documento);
    if (!chaves.length) return true;
    const r = await db.query("SELECT 1 FROM garantias_usadas WHERE chave = ANY($1) AND usada_em > now() - interval '12 months'", [chaves]);
    return !r.rowCount;
  }

  async function jaAplicado(pagamentoId: string): Promise<boolean> {
    return Boolean((await db.query("SELECT 1 FROM pagamentos_aplicados WHERE pagamento_id = $1", [pagamentoId])).rowCount);
  }
  async function marcarAplicado(pagamentoId: string, usuarioId: string, assinaturaId: string | null): Promise<void> {
    await db.query("INSERT INTO pagamentos_aplicados (pagamento_id, usuario_id, assinatura_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [pagamentoId, usuarioId, assinaturaId]);
  }

  /**
   * Chargeback (da mensalidade ou da diferença de uma troca): o acesso é cortado primeiro; a assinatura
   * sai do Asaas (senão segue cobrando quem contestou) e fica guardada, para a disputa ganha devolver o
   * período. Se o Asaas não apagar, a equipe é avisada, sem o evento ficar falhando a cada reenvio.
   */
  async function encerrarPorChargeback(usuario: string, assinaturaId: string | null, pagamento: { id?: string; value?: number } | undefined) {
    await db.query(
      "UPDATE assinaturas SET status = 'cancelada', encerrada_por_atraso = COALESCE(assinatura_id, encerrada_por_atraso), assinatura_id = NULL, fatura_url = NULL, troca_pendente = NULL, pago_ate = LEAST(pago_ate, now() - interval '4 days'), atualizado_em = now() WHERE usuario_id = $1",
      [usuario],
    );
    const apagou = assinaturaId
      ? await asaas("DELETE", `/subscriptions/${assinaturaId}`)
          .then(() => true)
          .catch((err) => err instanceof AsaasErro && err.status === 404)
      : true;
    await alertar(
      `⚠️ Teo: chargeback na cobrança ${pagamento?.id ?? "?"} (R$ ${pagamento?.value ?? "?"}) da conta ${usuario}. Acesso cortado.${apagou ? "" : ` O Asaas não apagou a assinatura ${assinaturaId}: apagar à mão.`}`,
    );
  }

  /** Os direitos da conta: o plano e o pacote de agora com o ajuste guardado pelo admin. */
  async function direitosDaConta(usuarioId: string, l: { plano: Plano; pacote_ia: boolean; isento: boolean }): Promise<Direitos> {
    const a = (await db.query<{ recursos: AjusteDeDireitos["recursos"]; limites: AjusteDeDireitos["limites"] }>("SELECT recursos, limites FROM direitos_conta WHERE usuario_id = $1", [usuarioId]).catch(() => null))?.rows[0];
    return direitosDe(l.plano, l.pacote_ia, a ?? null);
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
    montar: (l: Awaited<ReturnType<typeof linha>>) => { plano: Plano; ciclo: Ciclo; pacote: boolean; extras?: number },
    descricao: string,
    opcoes: { remoteIp?: string; cobrar?: boolean },
  ): Promise<{ cobrado_centavos: number; fatura_url: string | null; pendente: boolean; de: { plano: Plano; ciclo: Ciclo; pacote: boolean; extras: number } }> {
    if (!(await travar(usuarioId))) throw new TrocaEmAndamento();
    try {
      const l = await linha(usuarioId);
      if (!l.assinatura_id) throw new TrocaEmAndamento("A assinatura mudou enquanto você trocava. Recarregue a página.");
      const alvo = montar(l);
      const de = { plano: l.plano, ciclo: l.ciclo, pacote: l.pacote_ia, extras: l.numeros_extras };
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
      const d = opcoes.cobrar === false ? { cobrar: 0, novoPagoAte: null, valorNovo: valorNovoDaTroca(l, alvo.plano, alvo.ciclo, alvo.pacote, alvo.extras ?? l.numeros_extras) } : diferencaDaTroca(l, alvo.plano, alvo.ciclo, alvo.pacote, undefined, alvo.extras ?? l.numeros_extras);
      // O webhook da renovação não usa a trava: se o período mudou enquanto a troca calculava, o valor e
      // o período calculados não valem mais.
      const periodoMudou = async () => {
        const x = await linha(usuarioId);
        return (x.pago_ate ? new Date(x.pago_ate).getTime() : 0) !== (l.pago_ate ? new Date(l.pago_ate).getTime() : 0) || x.assinatura_id !== l.assinatura_id;
      };
      if (await periodoMudou()) throw new TrocaEmAndamento("A assinatura acabou de renovar. Recarregue a página e tente de novo.");
      if (d.cobrar <= 0) {
        await aplicarTroca(usuarioId, l.assinatura_id, { ...alvo, novoPagoAte: d.novoPagoAte, valor: d.valorNovo });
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
        valor: d.valorNovo,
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
      if (c.pago && (await periodoMudou()))
        await alertar(`⚠️ Teo: a conta ${usuarioId} renovou durante a troca paga ${c.id} (R$ ${d.cobrar / 100}). Conferir o proporcional e o período.`);
      if (c.pago) await aplicarTroca(usuarioId, l.assinatura_id, { ...alvo, novoPagoAte: d.novoPagoAte, valor: d.valorNovo }, { pagamento_id: c.id, de: pend.de });
      return { cobrado_centavos: d.cobrar, fatura_url: c.fatura_url, pendente: !c.pago, de };
    } finally {
      await destravar(usuarioId);
    }
  }

  /**
   * Um pagamento de assinatura entrou (webhook ou conciliação). Só vale o da assinatura atual (ou o
   * da encerrada por atraso, quando o boleto compensa depois): o de uma assinatura já substituída é
   * estornado e avisado, senão a pessoa pagaria duas vezes. A assinatura criada numa tentativa sem
   * resposta (o Teo não soube o id) é adotada. O acesso vai até um ciclo depois do vencimento; o plano
   * pedido no checkout vale quando o período pago começa; e a garantia de 7 dias começa no primeiro
   * pagamento de cada assinatura nova (de novo só 30 dias depois da anterior).
   */
  /** Eventos do webhook sendo tratados agora (o mesmo evento em dobro não roda junto). */
  const eventosEmAndamento = new Set<string>();

  async function aplicarPagamento(
    usuario: string,
    assinaturaId: string,
    vencimento: string,
    pagamentoId?: string,
    valor?: number,
    doRef?: { plano: Plano | null; ciclo: Ciclo | null } | null,
  ): Promise<{ aplicou: boolean; planoMudou: boolean }> {
    if (assinaturaId)
      await db.query(
        // Recente: inclusive para quem estava cancelado e voltou (o status só muda depois da resposta).
        `UPDATE assinaturas SET assinatura_id = $2,
           plano_pedido = COALESCE((pedido_incerto->>'plano'), plano_pedido), ciclo_pedido = COALESCE((pedido_incerto->>'ciclo'), ciclo_pedido),
           -- O cupom e o valor da tentativa vão junto (senão o desconto valia para sempre, sem contar o uso).
           valor_centavos = COALESCE((pedido_incerto->>'valor')::int, valor_centavos),
           cupom = CASE WHEN jsonb_typeof(pedido_incerto->'cupom') = 'object' THEN jsonb_set(pedido_incerto->'cupom', '{assinatura_id}', to_jsonb($2::text)) ELSE cupom END,
           pedido_incerto = NULL
         WHERE usuario_id = $1 AND assinatura_id IS NULL AND checkout_incerto_em > now() - interval '2 hours'`,
        [usuario, assinaturaId],
      );
    // O mesmo pagamento de novo (no cartão, o RECEIVED ~32 dias depois do CONFIRMED): nada muda, nem o
    // status (senão uma conta em atraso voltava a "ativa" pelo aviso do mês anterior).
    if (pagamentoId && (await jaAplicado(pagamentoId))) return { aplicou: false, planoMudou: false };
    const l = await linha(usuario);
    const atual = Boolean(assinaturaId) && l.assinatura_id === assinaturaId;
    const encerrada = !atual && Boolean(assinaturaId) && l.encerrada_por_atraso === assinaturaId;
    if (!atual && !encerrada) {
      // Já aplicado (no cartão, o PAYMENT_RECEIVED chega ~32 dias depois do CONFIRMED, quando a pessoa
      // pode ter cancelado ou trocado de assinatura): nada a fazer. Nunca estorna sozinho: um pagamento
      // legítimo não pode voltar por engano. O que nunca foi visto vai para a equipe conferir.
      if (pagamentoId && (await jaAplicado(pagamentoId))) return { aplicou: false, planoMudou: false };
      await alertar(`💸 Teo: pagamento ${pagamentoId ?? "?"} (R$ ${valor ?? "?"}) de uma assinatura que não é a atual (conta ${usuario}). Conferir no Asaas e devolver se for cobrança em dobro.`);
      return { aplicou: false, planoMudou: false };
    }
    if (encerrada) await alertar(`ℹ️ Teo: o pagamento ${pagamentoId ?? "?"} da conta ${usuario} caiu depois do encerramento (atraso ou chargeback). O período pago vale; não há renovação.`);
    // O plano que esta assinatura vende está na referência dela: vale quando há um checkout esperando o
    // pagamento (a troca e o admin limpam o pedido, e a renovação não muda o plano da conta).
    // Mudança marcada para a renovação (`plano_pedido_desde`, admin): ela vale, não a referência.
    if (atual && doRef?.plano && doRef.ciclo && l.plano_pedido && !l.plano_pedido_desde && (doRef.plano !== l.plano_pedido || doRef.ciclo !== l.ciclo_pedido)) {
      await db.query("UPDATE assinaturas SET plano_pedido = $2, ciclo_pedido = $3 WHERE usuario_id = $1", [usuario, doRef.plano, doRef.ciclo]);
      l.plano_pedido = doRef.plano;
      l.ciclo_pedido = doRef.ciclo;
    }
    const garantiaPossivel = atual && l.garantia_assinatura !== assinaturaId ? await podeTerGarantia(usuario, l.documento) : false;
    const ciclo = atual ? (l.ciclo_pedido ?? l.ciclo) : l.ciclo;
    const ate = somarMeses(new Date(`${vencimento}T12:00:00Z`), ciclo === "anual" ? 12 : 1);
    // O plano pedido vale quando o período pago começa: pago adiantado (quem cancelou e voltou com dias
    // sobrando), ele espera o vencimento (`plano_pedido_desde`, aplicado na conciliação).
    // Sem período pago do plano antigo correndo, o pedido vale já (é o caso comum: a primeira cobrança vence hoje).
    const pedidoAgora = atual && (vencimento <= diaEmSp(new Date()) || !l.pago_ate || new Date(l.pago_ate) <= new Date());
    const r = await db.query<{ primeiro: boolean; mudou: boolean }>(
      `WITH antes AS (SELECT primeiro_pagamento_em IS NULL AS p, plano AS pl, ciclo AS ci FROM assinaturas WHERE usuario_id = $1 FOR UPDATE)
       UPDATE assinaturas SET
         -- Só passa a ativa quando o pagamento estende o período (o RECEIVED tardio do cartão, de um mês
         -- já aplicado, não tira a conta de "atrasada" e o encerramento por atraso segue valendo).
         status = CASE WHEN $5 THEN status WHEN pago_ate IS NULL OR $2 >= pago_ate THEN 'ativa' ELSE status END,
         pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), fatura_url = NULL, atualizado_em = now(),
         primeiro_pagamento_em = COALESCE(primeiro_pagamento_em, now()),
         -- A garantia começa no primeiro pagamento de uma assinatura nova (30 dias depois da anterior, e
         -- se a pessoa não usou uma nos últimos 12 meses). A assinatura fica marcada como avaliada mesmo
         -- sem ganhar: a renovação dela não abre garantia depois.
         garantia_desde = CASE WHEN $3 AND $8 AND garantia_assinatura IS DISTINCT FROM $4 AND (garantia_desde IS NULL OR garantia_desde < now() - interval '30 days')
                               THEN now() ELSE garantia_desde END,
         garantia_assinatura = CASE WHEN $3 AND garantia_assinatura IS DISTINCT FROM $4 THEN $4 ELSE garantia_assinatura END,
         plano = CASE WHEN $6 THEN COALESCE(plano_pedido, plano) ELSE plano END,
         ciclo = CASE WHEN $6 THEN COALESCE(ciclo_pedido, ciclo) ELSE ciclo END,
         pacote_ia = CASE WHEN $6 AND plano_pedido = 'completo' THEN false ELSE pacote_ia END,
         plano_pedido_desde = CASE WHEN $3 AND NOT $6 AND plano_pedido IS NOT NULL THEN $7::date ELSE plano_pedido_desde END,
         plano_pedido = CASE WHEN $6 THEN NULL ELSE plano_pedido END,
         ciclo_pedido = CASE WHEN $6 THEN NULL ELSE ciclo_pedido END
       WHERE usuario_id = $1
       RETURNING (SELECT p FROM antes) AS primeiro,
                 (plano IS DISTINCT FROM (SELECT pl FROM antes) OR ciclo IS DISTINCT FROM (SELECT ci FROM antes)) AS mudou`,
      [usuario, ate, atual, assinaturaId, encerrada, pedidoAgora, vencimento, garantiaPossivel],
    );
    // O dia da próxima cobrança de verdade (assinatura feita no dia 29 a 31: o mês curto não pode cortar
    // o acesso antes de o Asaas cobrar). É a cobrança PENDENTE seguinte à paga, NUNCA o `nextDueDate` da
    // assinatura: esse é a próxima a ser GERADA (o Asaas gera a cobrança 40 dias antes), quase dois
    // meses à frente (o erro da f77 dava um mês de graça e inflava o proporcional das trocas). Só ajusta
    // se a data real ficar a poucos dias da calculada: é o mesmo período, com o dia certo.
    if (atual) {
      const pend = await asaas<{ data?: { dueDate?: string }[] }>("GET", `/subscriptions/${assinaturaId}/payments?status=PENDING`).catch(() => null);
      const seguinte = (pend?.data ?? [])
        .map((x) => x.dueDate)
        .filter((d): d is string => Boolean(d && d > vencimento))
        .sort()[0];
      if (seguinte) {
        const real = new Date(`${seguinte}T12:00:00-03:00`);
        if (Math.abs(real.getTime() - ate.getTime()) <= 4 * DIA)
          await db.query("UPDATE assinaturas SET pago_ate = $2 WHERE usuario_id = $1 AND abs(extract(epoch FROM pago_ate - $3::timestamptz)) <= 4 * 86400", [usuario, real, ate]);
      }
    }
    if (pagamentoId) await marcarAplicado(pagamentoId, usuario, assinaturaId);
    // O valor pago por este período (com o desconto do cupom): é o crédito de uma troca, não o cheio.
    if (atual && valor !== undefined && Number.isFinite(Number(valor)) && Number(valor) > 0)
      await db.query("UPDATE assinaturas SET pago_no_periodo_centavos = $2 WHERE usuario_id = $1", [usuario, Math.round(Number(valor) * 100)]);
    if (atual && pagamentoId) await contarCobrancaDoCupom(usuario, assinaturaId, pagamentoId, l.documento).catch(async (err) => {
      await alertar(`⚠️ Teo: não consegui contar o cupom do pagamento ${pagamentoId} da conta ${usuario} (${String(err).slice(0, 120)}). Conferir o valor da assinatura no Asaas.`);
    });
    if (r.rows[0]?.primeiro && o.aoPrimeiroPagamento) await o.aoPrimeiroPagamento(usuario).catch(() => undefined);
    return { aplicou: true, planoMudou: Boolean(r.rows[0]?.mudou) };
  }

  /**
   * Devolve uma cobrança registrada em `estornos`: cartão e Pix pelo Asaas; boleto vira manual. Sem
   * resposta do Asaas, fica `a_estornar` (a conciliação confere o status antes de tentar de novo: um
   * estorno que saiu não sai duas vezes). Recusado, confere se já estava estornado antes de virar manual.
   */
  async function estornar(c: { id: string; billingType: string; value: number }): Promise<"estornado" | "manual" | "pendente"> {
    if (!ESTORNAVEL.has(c.billingType)) {
      await db.query("UPDATE estornos SET situacao = 'manual', atualizado_em = now() WHERE pagamento_id = $1", [c.id]);
      return "manual";
    }
    try {
      await asaas("POST", `/payments/${c.id}/refund`, { description: `Garantia de ${o.garantiaDias} dias do KoreOS Teo` });
    } catch (err) {
      if (semCerteza(err)) return "pendente";
      // Recusado: talvez já houvesse um estorno pedido; a conferência abaixo decide. O motivo fica para
      // a equipe (a conciliação avisa se a recusa continuar).
      await db.query("UPDATE estornos SET ultimo_erro = $2 WHERE pagamento_id = $1", [c.id, String((err as AsaasErro).descricao ?? err).slice(0, 300)]).catch(() => undefined);
    }
    // Só é "estornado" quando o dinheiro saiu: no Pix, o Asaas aceita o pedido e pode deixá-lo
    // esperando autorização (ação crítica) no painel (visto no sandbox). Aí fica a_estornar, a
    // conciliação acompanha e a equipe é avisada.
    const p = await asaas<{ status?: string }>("GET", `/payments/${c.id}`).catch(() => null);
    if (p?.status === "REFUNDED") {
      await db.query("UPDATE estornos SET situacao = 'estornado', ultimo_erro = NULL, atualizado_em = now() WHERE pagamento_id = $1", [c.id]);
      return "estornado";
    }
    if (p?.status === "REFUND_REQUESTED" || p?.status === "REFUND_IN_PROGRESS" || p?.status === "RECEIVED" || p?.status === "CONFIRMED") {
      await db.query("UPDATE estornos SET atualizado_em = now() WHERE pagamento_id = $1", [c.id]);
      return "pendente";
    }
    await db.query("UPDATE estornos SET situacao = 'manual', atualizado_em = now() WHERE pagamento_id = $1", [c.id]);
    return "manual";
  }

  /** Um estorno pedido que ainda não saiu (Pix esperando autorização no painel). */
  async function estornoPedido(pagamentoId: string): Promise<boolean> {
    const r = await asaas<{ data?: { status?: string }[] }>("GET", `/payments/${pagamentoId}/refunds`).catch(() => null);
    return Boolean(r?.data?.some((x) => x.status && x.status !== "CANCELLED"));
  }

  /**
   * A diferença de uma troca foi paga (webhook ou conciliação). Só aplica se o período ainda é o mesmo
   * do pedido: pago depois de a renovação virar, o valor calculado não vale mais, e aplicar daria o
   * plano novo o mês inteiro pelo preço de uns dias. Aí estorna, desfaz a pendência e avisa.
   */
  async function aplicarAjustePago(usuario: string, pagamentoId: string, valor?: number): Promise<boolean> {
    // Já aplicada (o cartão aprova na hora e o aviso chega depois; e o RECEIVED, 32 dias depois): nada.
    if (await jaAplicado(pagamentoId)) return false;
    const l = await linha(usuario);
    if (l.ultima_troca?.pagamento_id === pagamentoId) return false;
    const t = l.troca_pendente;
    const casa = Boolean(t && (t.pagamento_id === pagamentoId || (!t.pagamento_id && Math.round(Number(valor) * 100) === t.centavos)));
    const mesmoPeriodo =
      casa && l.status !== "cancelada" && (!t!.de.pago_ate || !l.pago_ate || Math.abs(new Date(l.pago_ate).getTime() - new Date(t!.de.pago_ate).getTime()) < 60_000);
    if (!casa || !t || !mesmoPeriodo) {
      // Nunca estorna sozinho (o período pode ter mudado por outro motivo, como o mês de indicação, e o
      // pagamento é legítimo): a pendência cai e a equipe confere e devolve, se for o caso.
      const devolvido = false;
      if (casa) await db.query("UPDATE assinaturas SET troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1", [usuario]);
      await alertar(
        `💸 Teo: diferença de troca ${pagamentoId} (R$ ${valor ?? "?"}) paga ${casa ? "depois de o período virar" : "sem troca pendente"} (conta ${usuario}). ${devolvido ? "Estornada automaticamente." : "Estornar pelo painel do Asaas."}`,
      );
      return false;
    }
    await aplicarTroca(usuario, l.assinatura_id, { plano: t.plano, ciclo: t.ciclo, pacote: t.pacote, extras: t.extras, novoPagoAte: t.novo_pago_ate ? new Date(t.novo_pago_ate) : null, valor: t.valor }, { pagamento_id: pagamentoId, de: t.de });
    return true;
  }

  async function contratar(
    u: { id: string; nome: string; email: string },
    pedido: PedidoDeAssinatura,
    l: Awaited<ReturnType<typeof linha>>,
  ): Promise<ResultadoDoCheckout> {
    let antiga: string | null = null;
    const plano = pedido.plano ?? l.plano;
    const ciclo = pedido.ciclo ?? l.ciclo;
    const doc = soDigitos(String(pedido.documento ?? "")) ?? l.documento;
    if (!doc) return { ok: false, status: 400, code: "DOCUMENTO_INVALIDO", message: "CPF ou CNPJ inválido." };
    // O CPF/CNPJ da conta não muda no checkout (a garantia fica guardada nele; trocá-lo a renovaria).
    if (l.documento && doc !== l.documento)
      return { ok: false, status: 409, code: "DOCUMENTO_DIFERENTE", message: "Esta conta já tem outro CPF ou CNPJ. Para mudar, fale com o suporte." };

    // O valor: o preço do plano com a promoção do dia (precos.ts) e, por cima, o cupom. O plano é o
    // escolhido, sempre (vai na referência da assinatura).
    const cheio = precos.valor(plano, ciclo, l.pacote_ia, undefined, l.numeros_extras);
    let cupom: Cupom | null = null;
    if (pedido.cupom && normalizarCodigo(pedido.cupom)) {
      const v = await precos.cupomPara(pedido.cupom, plano, ciclo, chavesDoCupom(u.id, doc));
      if (!v.ok) return { ok: false, status: 400, code: v.code, message: v.message };
      cupom = v.cupom;
    }
    const valorCobrado = cupom ? aplicarDesconto(cheio, cupom, pedido.forma) : cheio;
    const cupomGuardado = (assinaturaId: string): CupomDaAssinatura | null =>
      cupom ? { codigo: cupom.codigo, assinatura_id: assinaturaId, cheio, cobrancas: cobrancasComDesconto(cupom), contados: [] } : null;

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
      // Mesmo plano e o mesmo valor (um cupom novo, ou uma promoção que mudou, pede outra assinatura).
      const mesmoPlano = (l.plano_pedido ?? l.plano) === plano && (l.ciclo_pedido ?? l.ciclo) === ciclo && (l.valor_centavos ?? valorCobrado) === valorCobrado;
      if (atual && mesmoPlano && l.forma === pedido.forma && pedido.forma !== "CREDIT_CARD") return { ok: true, ...atual };
      // A antiga só sai depois de a nova ser criada (cartão recusado não deixa a pessoa sem nenhuma).
      antiga = l.assinatura_id;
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
    // Houve tentativa sem resposta (em qualquer tempo): procura pela referência antes de criar outra,
    // senão a assinatura órfã e a nova cobravam as duas. A antiga desta troca nunca conta.
    let assinatura: { id: string } | null = l.checkout_incerto_em ? await assinaturaPelaReferencia(cliente, u.id, antiga).catch(() => null) : null;
    // A tentativa sem resposta pode ter sido de outro plano, ciclo ou forma: aí ela sai e a nova é
    // criada (senão quem pagou o Completo anual ficaria com o Solo mensal, ou o contrário).
    const valorEsperado = valorCobrado / 100;
    const r0 = assinatura as { id: string; value?: number; cycle?: string; billingType?: string } | null;
    if (r0 && (r0.value !== valorEsperado || r0.cycle !== (ciclo === "anual" ? "YEARLY" : "MONTHLY") || r0.billingType !== pedido.forma)) {
      await asaas("DELETE", `/subscriptions/${r0.id}`).catch((err) => {
        if (!(err instanceof AsaasErro && err.status === 404)) throw err;
      });
      assinatura = null;
    }

    if (!assinatura) {
      // A reserva de outro cupom (ou de um checkout anterior sem ele) volta para quem esperava.
      await db.query("DELETE FROM cupons_reservas WHERE usuario_id = $1 AND codigo <> $2", [u.id, cupom?.codigo ?? ""]).catch(() => undefined);
      // Com limite de usos, o cupom fica reservado antes de criar (duas compras juntas não passam do limite).
      if (cupom && !(await precos.reservar(cupom, u.id)))
        return { ok: false, status: 409, code: "CUPOM_ESGOTADO", message: "Este cupom acabou de esgotar." };
      // A marca entra antes do POST: se o Asaas criar e a resposta se perder, a próxima confere.
      // O plano desta tentativa fica à parte (`pedido_incerto`), preso a ela: só vira o pedido quando a
      // assinatura nova existe (resposta do Asaas ou adoção pelo webhook). O pedido da assinatura que
      // ainda vale não muda, senão pagar o Pix dela daria o plano de um checkout recusado.
      await db.query("UPDATE assinaturas SET checkout_incerto_em = $2, pedido_incerto = $3::jsonb WHERE usuario_id = $1", [
        u.id,
        agora,
        JSON.stringify({ plano, ciclo, valor: valorCobrado, cupom: cupomGuardado("") }),
      ]);
      const corpo = {
        customer: cliente,
        billingType: pedido.forma,
        value: valorCobrado / 100,
        // Com dias grátis (indicação) ou período já pago (quem cancelou e voltou), a primeira cobrança
        // vence no fim deles, para não cobrar duas vezes o mesmo período; sem nenhum, hoje.
        nextDueDate: diaEmSp(
          new Date(Math.max(agora.getTime(), l.teste_ate ? new Date(l.teste_ate).getTime() : 0, l.pago_ate ? new Date(l.pago_ate).getTime() : 0)),
        ),
        cycle: ciclo === "anual" ? "YEARLY" : "MONTHLY",
        description: `KoreOS Teo ${nomeDaAssinatura(plano, l.pacote_ia, l.numeros_extras)}, assinatura ${ciclo}${cupom ? ` · cupom ${cupom.codigo}` : ""}`,
        externalReference: REFERENCIA(u.id, plano, ciclo),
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
          // Recusado: nada foi criado; a tentativa sai e o pedido da assinatura atual segue como estava.
          await db.query("UPDATE assinaturas SET checkout_incerto_em = NULL, pedido_incerto = NULL WHERE usuario_id = $1", [u.id]);
          if (cupom) await precos.liberarReserva(cupom.codigo, u.id);
          if (cartao) return { ok: false, status: 422, code: "CARTAO_RECUSADO", message: `Cartão não aprovado: ${(err as AsaasErro).descricao}` };
          throw err;
        }
        assinatura = await assinaturaPelaReferencia(cliente, u.id, antiga).catch(() => null);
        if (!assinatura) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
      }
    }

    // O plano escolhido fica como pedido e só vale no pagamento (Lucas, 29/11/2026: "a conta só ativa
    // depois de pagar"): nem quem tem dias grátis ganha o plano antes do webhook confirmar.
    await db.query(
      `UPDATE assinaturas SET assinatura_id = $2, forma = $3, checkout_incerto_em = NULL, pedido_incerto = NULL,
         titular = COALESCE($4::jsonb, titular), plano_pedido = $5, ciclo_pedido = $6,
         -- O webhook pode ter adotado a assinatura (e contado o cupom) antes desta resposta: aí fica o dele.
         cupom = CASE WHEN cupom->>'assinatura_id' = $2 THEN cupom ELSE $7::jsonb END, valor_centavos = $8,
         status = CASE WHEN status IN ('teste', 'ativa', 'atrasada') THEN status ELSE 'aguardando' END, atualizado_em = now()
       WHERE usuario_id = $1`,
      [u.id, assinatura.id, pedido.forma, cartao ? JSON.stringify(cartao.guardar) : null, plano, ciclo, JSON.stringify(cupomGuardado(assinatura.id)), valorCobrado],
    );
    // A nova existe: agora a antiga sai (404 é a que já não existia). Se o Asaas recusar, a equipe apaga.
    if (antiga && antiga !== assinatura.id)
      await asaas("DELETE", `/subscriptions/${antiga}`).catch(async (err) => {
        if (!(err instanceof AsaasErro && err.status === 404)) await alertar(`⚠️ Teo: não consegui apagar a assinatura antiga ${antiga} da conta ${u.id} depois do checkout novo. Apagar à mão.`);
      });
    const dados = await dadosDaPrimeiraCobranca(assinatura.id, pedido.forma);
    if (!dados) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
    await db.query("UPDATE assinaturas SET fatura_url = $2 WHERE usuario_id = $1", [u.id, dados.url]);
    return { ok: true, ...dados };
  }

  return {
    vagasRestantes,
    async situacao(usuarioId: string): Promise<Situacao> {
      const l = await linha(usuarioId);
      return {
        acesso: temAcesso(l),
        isento: l.isento,
        status: l.status,
        teste_ate: l.teste_ate,
        pago_ate: l.pago_ate,
        fatura_url: l.status === "ativa" || l.status === "cancelada" ? null : l.fatura_url,
        preco_centavos: precos.valor(l.plano, l.ciclo, l.pacote_ia, undefined, l.numeros_extras),
        valor_atual_centavos: l.assinatura_id ? l.valor_centavos : null,
        cupom: l.cupom && !l.cupom.encerrado && l.cupom.assinatura_id === l.assinatura_id ? { codigo: l.cupom.codigo, texto: textoDaDuracao({ duracao: l.cupom.cobrancas === null ? "sempre" : "cobrancas", cobrancas: l.cupom.cobrancas }, l.ciclo) } : null,
        recursos: (await direitosDaConta(usuarioId, l)).recursos,
        cobranca_ligada: o.ligada,
        plano: l.plano,
        ciclo: l.ciclo,
        pacote_ia: temPacote(l.plano, l.pacote_ia),
        pacote: { nome: PACOTE_IA.nome, mensal_centavos: precoDoPacote("mensal"), anual_centavos: precoDoPacote("anual") },
        // Números extras de WhatsApp (F7): quantos a conta tem e o preço de cada um.
        numeros_extras: l.numeros_extras,
        numero_extra: { nome: NUMERO_EXTRA.nome, mensal_centavos: precoDoNumeroExtra("mensal"), anual_centavos: precoDoNumeroExtra("anual"), maximo: MAX_NUMEROS_EXTRAS },
        planos: precos.catalogoComPromocao(),
        garantia_ate: garantiaAte(l),
        // O pacote guardado (pode estar ligado num plano que não o usa): o checkout cobra se o plano escolhido o aceitar.
        pacote_guardado: l.pacote_ia,
        garantia_dias: o.garantiaDias,
        tem_documento: Boolean(l.documento),
        // Cancelar vale para qualquer assinatura criada, inclusive o cartão agendado no fim dos dias grátis.
        pode_cancelar: !l.isento && Boolean(l.assinatura_id),
        // Reembolso até o 7º dia, mesmo depois de "só cancelar".
        pode_reembolsar: !l.isento && Boolean(garantiaAte(l) && garantiaAte(l)! > new Date()),
        // Se uma assinatura nova agora teria a garantia (a tela mostra o selo só nesse caso).
        tera_garantia:
          !l.isento &&
          (!l.garantia_desde || new Date(l.garantia_desde).getTime() < Date.now() - 30 * DIA) &&
          (await podeTerGarantia(usuarioId, l.documento)),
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

    /** Promoções e cupons (precos.ts), para as rotas do admin e o checkout. */
    precos,

    /** O que a conta pode usar: o plano, o pacote e o ajuste do admin (planos.ts: direitosDe). */
    async direitos(usuarioId: string): Promise<Direitos> {
      return direitosDaConta(usuarioId, await linha(usuarioId));
    },

    /** O ajuste da conta, como está guardado (para o admin editar). */
    async ajusteDeDireitos(usuarioId: string) {
      const r = await db.query<{ recursos: AjusteDeDireitos["recursos"]; limites: AjusteDeDireitos["limites"]; nota: string | null; atualizado_por: string | null; atualizado_em: Date }>(
        "SELECT recursos, limites, nota, atualizado_por, atualizado_em FROM direitos_conta WHERE usuario_id = $1",
        [usuarioId],
      );
      return r.rows[0] ?? null;
    },

    /** Grava o ajuste da conta (recurso true/false/ausente; limite em dólares ou ausente). */
    async ajustarDireitos(usuarioId: string, ajuste: AjusteDeDireitos, nota: string | null, quem: string): Promise<Direitos> {
      await db.query(
        `INSERT INTO direitos_conta (usuario_id, recursos, limites, nota, atualizado_por, atualizado_em) VALUES ($1, $2::jsonb, $3::jsonb, $4, $5, now())
         ON CONFLICT (usuario_id) DO UPDATE SET recursos = $2::jsonb, limites = $3::jsonb, nota = $4, atualizado_por = $5, atualizado_em = now()`,
        [usuarioId, JSON.stringify(ajuste.recursos ?? {}), JSON.stringify(ajuste.limites ?? {}), nota, quem],
      );
      return direitosDaConta(usuarioId, await linha(usuarioId));
    },

    /** Confere o cupom na tela, antes de pagar: o valor com desconto e por quanto tempo. */
    async conferirCupom(usuarioId: string, codigo: unknown, plano: unknown, ciclo: unknown, forma: unknown) {
      const l = await linha(usuarioId);
      const pl = ehPlano(plano) ? plano : l.plano;
      const ci = ehCiclo(ciclo) ? ciclo : l.ciclo;
      const fo = FORMAS.has(forma as FormaAsaas) ? (forma as FormaAsaas) : "PIX";
      const v = await precos.cupomPara(codigo, pl, ci, chavesDoCupom(usuarioId, l.documento));
      if (!v.ok) return v;
      const cheio = precos.valor(pl, ci, l.pacote_ia, undefined, l.numeros_extras);
      return { ok: true as const, codigo: v.cupom.codigo, cheio_centavos: cheio, valor_centavos: aplicarDesconto(cheio, v.cupom, fo), texto: textoDaDuracao(v.cupom, ci) };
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
        if ((await vagasRestantes(u.id)) === 0)
          return {
            ok: false,
            status: 409,
            code: "TURMA_CHEIA",
            message: "As vagas desta turma do Teo acabaram. A sua conta ficou na lista de espera: avisamos por e-mail quando abrir a próxima.",
          };
        return await contratar(u, pedido, l);
      } catch (err) {
        // Só o que veio do Asaas (ou da rede até ele) é "sem confirmação"; o resto é erro nosso, sem
        // mandar a pessoa esperar por um pagamento que nem foi pedido.
        if (!(err instanceof AsaasErro) && !ehErroDeRede(err)) {
          console.error(JSON.stringify({ msg: "checkout falhou", usuario: u.id, err: String(err).slice(0, 300) }));
          return { ok: false, status: 500, code: "ERRO_INTERNO", message: "Não consegui concluir agora. Tente de novo em alguns minutos." };
        }
        if (semCerteza(err)) return { ok: false, status: 409, code: "ASAAS_SEM_CONFIRMACAO", message: MENSAGEM_SEM_CONFIRMACAO };
        return { ok: false, status: 400, code: "ASAAS_RECUSOU", message: mensagemDoAsaas((err as AsaasErro).descricao) };
      } finally {
        await destravar(u.id);
      }
    },

    /** Quanto a troca custa agora (para a tela mostrar antes de confirmar). */
    async previaDaTroca(usuarioId: string, plano: unknown, ciclo: unknown, pacote?: boolean, extras?: number): Promise<{ diferenca_centavos: number; vale_ate?: string } | null> {
      if (!ehPlano(plano) || !ehCiclo(ciclo)) return null;
      if (extras !== undefined && (!Number.isInteger(extras) || extras < 0 || extras > MAX_NUMEROS_EXTRAS)) return null;
      const l = await linha(usuarioId);
      if (l.isento) return { diferenca_centavos: 0 };
      // `extras`: quanto custa mudar os números extras (F7); sem ele, os de agora.
      const d = diferencaDaTroca(l, plano, ciclo, plano === "completo" ? false : (pacote ?? l.pacote_ia), undefined, extras ?? l.numeros_extras);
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
      if (l.plano_pedido_desde)
        return { ok: false, status: 409, code: "MUDANCA_MARCADA", message: "Já há uma mudança de plano marcada para o início do próximo período. Depois dela, você troca." };
      // Na tolerância (período acabou, renovação ainda não caiu), subir sairia de graça.
      if (!l.pago_ate || new Date(l.pago_ate) <= new Date())
        return { ok: false, status: 409, code: "RENOVACAO_PENDENTE", message: "A renovação ainda não caiu. Assim que ela for paga, você troca de plano." };
      // Pelo admin (sem cobrar), mudar o ciclo vale na renovação: na hora, o banco marcava "anual" com um
      // mês pago, e o cliente levava a cobrança anual no vencimento mensal.
      if (opcoes.cobrar === false && ciclo !== l.ciclo && l.pago_ate && new Date(l.pago_ate) > new Date()) {
        const pacote = plano === "completo" ? false : l.pacote_ia;
        const valorNovo = precos.valor(plano, ciclo, pacote, undefined, l.numeros_extras);
        await asaas("POST", `/subscriptions/${l.assinatura_id}`, {
          value: valorNovo / 100,
          // A referência leva o plano e o ciclo novos (a cobrança pendente também muda: visto no sandbox).
          externalReference: REFERENCIA(usuarioId, plano, ciclo),
          cycle: ciclo === "anual" ? "YEARLY" : "MONTHLY",
          description: `KoreOS Teo ${nomeDaAssinatura(plano, pacote, l.numeros_extras)}, assinatura ${ciclo}`,
          updatePendingPayments: true,
        });
        await reagendar(l.assinatura_id, new Date(l.pago_ate), ciclo);
        await db.query(
          // A mudança encerra o cupom (o Asaas cobra o preço novo); o valor do período em curso não muda.
          "UPDATE assinaturas SET plano_pedido = $2, ciclo_pedido = $3, plano_pedido_desde = (pago_ate AT TIME ZONE 'America/Sao_Paulo')::date, cupom = NULL, valor_centavos = $4, atualizado_em = now() WHERE usuario_id = $1",
          [usuarioId, plano, ciclo, valorNovo],
        );
        return { ok: true, plano: l.plano, ciclo: l.ciclo, cobrado_centavos: 0, fatura_url: null, pendente: true };
      }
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
      // Sem assinatura (quem vai voltar a assinar): tirar o pacote guardado é só no Teo, antes do checkout.
      if (!ativo && !l.assinatura_id) {
        await db.query("UPDATE assinaturas SET pacote_ia = false, atualizado_em = now() WHERE usuario_id = $1", [usuarioId]);
        return { ok: true, pacote_ia: false, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (ativo && l.plano_pedido_desde)
        return { ok: false, status: 409, code: "MUDANCA_MARCADA", message: "Já há uma mudança de plano marcada. Depois dela, você liga o pacote." };
      const montar = (x: typeof l) => ({ plano: x.plano, ciclo: x.ciclo, pacote: ativo });
      if (l.isento) {
        await aplicarTroca(usuarioId, null, { ...montar(l), novoPagoAte: null });
        return { ok: true, pacote_ia: ativo, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
        return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: o pacote é um adicional da assinatura." };
      if (ativo && (!l.pago_ate || new Date(l.pago_ate) <= new Date()))
        return { ok: false, status: 409, code: "RENOVACAO_PENDENTE", message: "A renovação ainda não caiu. Assim que ela for paga, você liga o pacote." };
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
     * Números extras de WhatsApp (Multi WhatsApp F7): quantos a conta compra além do limite do plano.
     * Como o pacote: isento muda na hora; assinatura ativa passa por `trocar`, que cobra o proporcional
     * ao que falta do período ao aumentar e não devolve ao diminuir. Quem diminui com números ligados
     * demais é recusado antes, no produto (precisa saber dos perfis).
     */
    async mudarNumerosExtras(
      usuarioId: string,
      quantos: number,
      opcoes: { remoteIp?: string } = {},
    ): Promise<
      { ok: true; numeros_extras: number; cobrado_centavos: number; fatura_url: string | null; pendente: boolean } | { ok: false; status: number; code: string; message: string }
    > {
      if (!Number.isInteger(quantos) || quantos < 0 || quantos > MAX_NUMEROS_EXTRAS)
        return { ok: false, status: 400, code: "QUANTIDADE", message: `Escolha de 0 a ${MAX_NUMEROS_EXTRAS} números extras.` };
      const l = await linha(usuarioId);
      if (l.numeros_extras === quantos) return { ok: true, numeros_extras: quantos, cobrado_centavos: 0, fatura_url: null, pendente: false };
      const aumenta = quantos > l.numeros_extras;
      // Sem assinatura (quem vai voltar a assinar): diminuir é só no Teo, antes do checkout.
      if (!aumenta && !l.assinatura_id) {
        await db.query("UPDATE assinaturas SET numeros_extras = $2, atualizado_em = now() WHERE usuario_id = $1", [usuarioId, quantos]);
        return { ok: true, numeros_extras: quantos, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (aumenta && l.plano_pedido_desde)
        return { ok: false, status: 409, code: "MUDANCA_MARCADA", message: "Já há uma mudança de plano marcada. Depois dela, você adiciona o número." };
      const montar = (x: typeof l) => ({ plano: x.plano, ciclo: x.ciclo, pacote: x.pacote_ia, extras: quantos });
      if (l.isento) {
        await aplicarTroca(usuarioId, null, { ...montar(l), novoPagoAte: null });
        return { ok: true, numeros_extras: quantos, cobrado_centavos: 0, fatura_url: null, pendente: false };
      }
      if (!(l.status === "ativa" && temAcesso(l)) || !l.assinatura_id)
        return { ok: false, status: 409, code: "SEM_ASSINATURA", message: "Assine primeiro: o número extra é um adicional da assinatura." };
      if (aumenta && (!l.pago_ate || new Date(l.pago_ate) <= new Date()))
        return { ok: false, status: 409, code: "RENOVACAO_PENDENTE", message: "A renovação ainda não caiu. Assim que ela for paga, você adiciona o número." };
      try {
        const r = await trocar(usuarioId, montar, `${NUMERO_EXTRA.nome}, proporcional ao período`, opcoes);
        const { de, ...resto } = r;
        return { ok: true, numeros_extras: r.pendente ? de.extras : quantos, ...resto };
      } catch (err) {
        if (err instanceof TrocaEmAndamento) return { ok: false, status: 409, code: "TROCA_EM_ANDAMENTO", message: err.message };
        throw err;
      }
    },

    /**
     * Um mês grátis para quem tem assinatura (indicação): toda a agenda de cobranças anda 1 mês (a
     * pendente já gerada e a próxima a gerar) e o acesso estende junto, inclusive para quem está nos
     * dias grátis com o cartão agendado. Com a trava: duas rodadas não adiam duas vezes. False sem
     * assinatura (ou isento): aí o mês vira dias de acesso.
     */
    async adiarProximaCobranca(usuarioId: string): Promise<boolean> {
      const l0 = await linha(usuarioId);
      // Aguardando (nunca pagou) não ganha o mês na fatura: ele vira dias de acesso.
      if (l0.isento || !l0.assinatura_id || l0.status === "cancelada" || l0.status === "aguardando") return false;
      if (!(await travar(usuarioId))) throw new TrocaEmAndamento();
      try {
        const l = await linha(usuarioId);
        if (!l.assinatura_id) return false;
        const a = await asaas<{ nextDueDate?: string }>("GET", `/subscriptions/${l.assinatura_id}`);
        if (!a.nextDueDate) return false;
        const pend = await asaas<{ data?: { id: string; dueDate?: string }[] }>("GET", `/subscriptions/${l.assinatura_id}/payments?status=PENDING`);
        const mais1 = (dia: string) => somarMeses(new Date(`${dia}T12:00:00Z`), 1).toISOString().slice(0, 10);
        for (const p of pend.data ?? []) if (p.dueDate) await asaas("POST", `/payments/${p.id}`, { dueDate: mais1(p.dueDate) });
        await asaas("POST", `/subscriptions/${l.assinatura_id}`, { nextDueDate: mais1(a.nextDueDate) });
        await db.query(
          `UPDATE assinaturas SET pago_ate = pago_ate + interval '1 month',
             teste_ate = CASE WHEN teste_ate > now() THEN teste_ate + interval '1 month' ELSE teste_ate END, atualizado_em = now()
           WHERE usuario_id = $1`,
          [usuarioId],
        );
        return true;
      } finally {
        await destravar(usuarioId);
      }
    },

    /**
     * Cancela. Sempre encerra a renovação, e o acesso (e o pacote) seguem até o fim do período pago.
     * Dentro da garantia (7 dias desde o primeiro pagamento desta assinatura; uma vez), a pessoa pode
     * pedir o reembolso, inclusive depois de "só cancelar": aí o acesso é cortado, volta ao Solo e tudo
     * o que foi pago desde o início da garantia volta (de qualquer assinatura e as diferenças de troca).
     * As devoluções são registradas em `estornos` DEPOIS de o Asaas cancelar (se ele falhar, nada sai)
     * e o laço tenta de novo o que não saiu. Dois cliques não devolvem em dobro.
     */
    async cancelar(usuarioId: string, email?: string, opcoes: { reembolso?: boolean } = {}): Promise<ResultadoCancelamento> {
      await linha(usuarioId);
      if (!(await travar(usuarioId))) throw new TrocaEmAndamento();
      try {
        const l = await linha(usuarioId);
        const ate = garantiaAte(l);
        // Reconferida agora (o CPF e o WhatsApp podem ter sido comprovados depois do pagamento): quem já usou
        // a garantia nos últimos 12 meses, em qualquer conta, só cancela.
        const garantia = Boolean(opcoes.reembolso && ate && ate > new Date() && (await podeTerGarantia(usuarioId, l.documento)));
        if (l.status === "cancelada" && !l.assinatura_id && !garantia) return { garantia: false, estornadas: [], manual: [] };
        type Paga = { id: string; status: string; billingType: string; value: number; paymentDate?: string; confirmedDate?: string; dateCreated?: string; subscription?: string; dueDate?: string; externalReference?: string };
        let pagas: Paga[] = [];
        if (garantia) {
          // Tudo o que o Teo aplicou desde o início da garantia (mensalidades de qualquer assinatura, inclusive
          // a de quem "só cancelou" e voltou, e as diferenças de troca), pelo registro exato da hora em que
          // cada pagamento entrou: a renovação de uma assinatura anterior à garantia não volta.
          const ids = await db.query<{ pagamento_id: string }>(
            "SELECT pagamento_id FROM pagamentos_aplicados WHERE usuario_id = $1 AND criado_em >= $2::timestamptz - interval '1 minute'",
            [usuarioId, l.garantia_desde],
          );
          for (const { pagamento_id } of ids.rows) {
            const pg = await asaas<Paga>("GET", `/payments/${pagamento_id}`);
            if (PAGO.has(pg.status)) pagas.push({ ...pg, id: pagamento_id });
          }
        }
        if (l.troca_pendente?.pagamento_id) await asaas("DELETE", `/payments/${l.troca_pendente.pagamento_id}`).catch(() => undefined);
        // Se o Asaas não cancelar, nada muda: nem o banco nem os estornos (senão o dinheiro voltava com
        // a assinatura viva, cobrando de novo no mês seguinte). 404 é assinatura que já não existe lá.
        if (l.assinatura_id)
          await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch((err) => {
            if (!(err instanceof AsaasErro && err.status === 404)) throw err;
          });
        for (const c of pagas)
          await db.query(
            "INSERT INTO estornos (pagamento_id, usuario_id, email, valor, forma) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (pagamento_id) DO NOTHING",
            [c.id, usuarioId, email ?? null, c.value, c.billingType],
          );
        // Reembolso: o período pago antes da garantia (quem voltou pagando adiantado) continua; só sai o
        // período das cobranças devolvidas. Sem período antes, o acesso acaba e volta ao Solo.
        const vencimentos = pagas.filter((x) => x.dueDate && !x.externalReference?.startsWith(REF_AJUSTE)).map((x) => x.dueDate!).sort();
        const fimLegitimo = garantia && vencimentos[0] ? new Date(`${vencimentos[0]}T12:00:00-03:00`) : null;
        // Período antes da garantia só existe se algum pagamento entrou antes dela (quem voltou com dias
        // pagos). Os dias grátis (teste_ate) seguem à parte, no plano de entrada.
        const antesPago = garantia
          ? Boolean((await db.query("SELECT 1 FROM pagamentos_aplicados WHERE usuario_id = $1 AND criado_em < $2::timestamptz - interval '1 minute'", [usuarioId, l.garantia_desde])).rowCount)
          : false;
        const mantem = Boolean(fimLegitimo && fimLegitimo > new Date() && antesPago);
        // Mantém o período: o plano volta ao de antes da troca devolvida (se uma das devolvidas foi a diferença).
        const trocaDevolvida = mantem && l.ultima_troca && pagas.some((x) => x.id === l.ultima_troca!.pagamento_id) ? l.ultima_troca.de : null;
        await db.query(
          `UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, troca_pendente = NULL,
             plano_pedido = NULL, ciclo_pedido = NULL, plano_pedido_desde = NULL,
             pacote_ia = CASE WHEN $2 AND NOT $4 THEN false WHEN $5::boolean IS NOT NULL THEN $5 ELSE pacote_ia END,
             -- Números extras seguem o pacote: a garantia devolve tudo; a troca devolvida volta aos de antes.
             numeros_extras = CASE WHEN $2 AND NOT $4 THEN 0 WHEN $8::int IS NOT NULL THEN $8 ELSE numeros_extras END,
             plano = CASE WHEN $2 AND NOT $4 THEN 'solo' ELSE COALESCE($6, plano) END,
             ciclo = CASE WHEN $2 AND NOT $4 THEN ciclo ELSE COALESCE($7, ciclo) END,
             ultima_troca = CASE WHEN $2 THEN NULL ELSE ultima_troca END,
             garantia_usada_em = CASE WHEN $2 THEN now() ELSE garantia_usada_em END,
             pago_ate = CASE WHEN $2 AND $4 THEN $3 WHEN $2 THEN now() - interval '4 days' ELSE pago_ate END, atualizado_em = now()
           WHERE usuario_id = $1`,
          [usuarioId, garantia, fimLegitimo, mantem, trocaDevolvida?.pacote ?? null, trocaDevolvida?.plano ?? null, trocaDevolvida?.ciclo ?? null, trocaDevolvida?.extras ?? null],
        );
        // A garantia usada fica no CPF e no WhatsApp: excluir a conta e recriar não dá outra.
        if (garantia)
          for (const chave of await chavesDaPessoa(usuarioId, l.documento))
            await db.query("INSERT INTO garantias_usadas (chave, usada_em) VALUES ($1, now()) ON CONFLICT (chave) DO UPDATE SET usada_em = now()", [chave]);
        const r: ResultadoCancelamento = { garantia, estornadas: [], manual: [] };
        for (const c of pagas) {
          const ja = (await db.query<{ situacao: string }>("SELECT situacao FROM estornos WHERE pagamento_id = $1", [c.id])).rows[0]?.situacao;
          if (ja && ja !== "a_estornar") continue;
          const s = await estornar(c);
          if (s === "manual") r.manual.push({ id: c.id, valor: c.value });
          else r.estornadas.push(c.id); // "pendente" sai pela conciliação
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
      // O corpo do webhook não é a fonte: o pagamento é relido na API do Asaas (referência, valor,
      // assinatura e situação). Com o token do webhook vazado, um evento forjado liberava plano ou
      // cortava o acesso de outra conta (auditoria de 13/12/2026).
      let pagamento = evento.payment;
      if (o.conferirNoAsaas && pagamento?.id) {
        const real = await asaas<Record<string, unknown>>("GET", `/payments/${encodeURIComponent(String(pagamento.id))}`).catch(() => null);
        if (!real || real.id !== pagamento.id) return null;
        const tipoEvento = String(evento.event ?? "");
        const situacao = String(real.status ?? "");
        if ((tipoEvento === "PAYMENT_CONFIRMED" || tipoEvento === "PAYMENT_RECEIVED") && !["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"].includes(situacao)) return null;
        if (tipoEvento === "PAYMENT_REFUNDED" && !["REFUNDED", "REFUND_IN_PROGRESS"].includes(situacao)) return null;
        pagamento = real;
      }
      const ref = String(pagamento?.externalReference ?? evento.subscription?.externalReference ?? "");
      const assinaturaId = String(pagamento?.subscription ?? evento.subscription?.id ?? "");
      const ajuste = ref.startsWith(REF_AJUSTE);
      const doRef = lerReferencia(ref);
      let usuario = doRef?.usuario ?? (ajuste ? ref.slice(REF_AJUSTE.length) : "");
      if (!usuario && assinaturaId) {
        const r = await db.query<{ usuario_id: string }>("SELECT usuario_id FROM assinaturas WHERE assinatura_id = $1", [assinaturaId]);
        usuario = r.rows[0]?.usuario_id ?? "";
      }
      if (!usuario) return null;
      const tipo = String(evento.event ?? "");
      // Conta excluída: nada a aplicar (e sem isto a rota daria 500 e o Asaas pausaria a fila de
      // todos). Dinheiro que entrou para ela vai para a equipe devolver.
      if (!(await db.query('SELECT 1 FROM "user" WHERE id = $1', [usuario])).rowCount) {
        if ((tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED") && !(pagamento?.id && (await jaAplicado(pagamento.id))))
          await alertar(`💸 Teo: pagamento ${pagamento?.id ?? "?"} (R$ ${pagamento?.value ?? "?"}) de uma conta já excluída. Conferir no Asaas e devolver se não foi usado.`);
        return null;
      }
      if (evento.id) {
        if (eventosEmAndamento.has(evento.id)) return null;
        if ((await db.query("SELECT 1 FROM asaas_eventos WHERE id = $1", [evento.id])).rowCount) return null;
        eventosEmAndamento.add(evento.id);
      }
      // Se aplicar falhar, tira a marca: a rota responde erro e o reenvio do Asaas trata de novo (e a
      // conciliação pega o pagamento que se perder no meio de um deploy).
      let planoMudou = false;
      try {
        const resultado = await (async () => {
          const pagou = tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED";
          const devolveu = ESTORNO.has(tipo);
          if (tipo === "PAYMENT_REFUNDED" && pagamento?.id)
            await db.query("UPDATE estornos SET situacao = 'estornado', atualizado_em = now() WHERE pagamento_id = $1 AND situacao = 'a_estornar'", [pagamento.id]);
          if (tipo === "PAYMENT_REFUND_DENIED") {
            // O estorno foi negado: a devolução fica para a equipe (o acesso já foi cortado).
            await db.query("UPDATE estornos SET situacao = 'manual', atualizado_em = now() WHERE pagamento_id = $1", [pagamento?.id]);
            await alertar(`💸 Teo: o Asaas negou o estorno ${pagamento?.id} (R$ ${pagamento?.value}) da conta ${usuario}. Devolver por Pix.`);
            return null;
          }
          if (ajuste) {
            if (pagou) {
              planoMudou = await aplicarAjustePago(usuario, String(pagamento?.id ?? ""), Number(pagamento?.value));
              if (!planoMudou) return null;
            } else if (tipo === "PAYMENT_DELETED") {
              // Vencida não derruba a troca (boleto e Pix pagos depois do vencimento ainda valem, se o
              // período for o mesmo); apagada, sim.
              const l = await linha(usuario);
              if (l.troca_pendente?.pagamento_id !== pagamento?.id) return null;
              await db.query("UPDATE assinaturas SET troca_pendente = NULL, atualizado_em = now() WHERE usuario_id = $1", [usuario]);
            } else if (devolveu) {
              // A diferença foi estornada ou contestada: a troca é desfeita (volta o plano de antes). Conta
              // cancelada (o estorno da garantia) não volta a nada: o acesso já foi cortado.
              const l = await linha(usuario);
              const u = l.ultima_troca;
              if (l.status === "cancelada") return null;
              if (!u || u.pagamento_id !== pagamento?.id) {
                await alertar(`⚠️ Teo: ${tipo} na diferença de troca ${pagamento?.id} (R$ ${pagamento?.value}) da conta ${usuario}, que não é a última troca. Conferir à mão.`);
                return null;
              }
              // Chargeback da diferença: é contestação de quem pagou; encerra como o chargeback da assinatura.
              if (tipo === "PAYMENT_CHARGEBACK_REQUESTED") {
                await encerrarPorChargeback(usuario, l.assinatura_id, pagamento);
                return { usuario, acesso: false, planoMudou: false };
              }
              // Troca de ciclo desfeita: o período volta ao de antes; se ele já passou, acaba agora e a
              // assinatura volta a cobrar hoje no ciclo antigo (antes ficava o ano novo inteiro de graça).
              const antes = u.de.pago_ate ? new Date(u.de.pago_ate) : null;
              const volta = u.de.ciclo !== l.ciclo ? (antes && antes > new Date() ? antes : new Date(Date.now() + 60_000)) : null;
              try {
                await aplicarTroca(usuario, l.assinatura_id, { plano: u.de.plano, ciclo: u.de.ciclo, pacote: u.de.pacote, extras: u.de.extras, novoPagoAte: volta });
              } catch (err) {
                await alertar(`⚠️ Teo: não consegui desfazer a troca da conta ${usuario} (${String(err).slice(0, 120)}). Conferir à mão.`);
                return null;
              }
              await db.query("UPDATE assinaturas SET ultima_troca = NULL WHERE usuario_id = $1", [usuario]);
              await alertar(`↩️ Teo: diferença de troca ${pagamento?.id} estornada ou contestada; a conta ${usuario} voltou ao ${PLANOS[u.de.plano].nome}.`);
              planoMudou = true;
            } else return null;
            return { usuario, acesso: temAcesso(await linha(usuario)), planoMudou };
          }
          if (tipo === "PAYMENT_AWAITING_CHARGEBACK_REVERSAL") {
            // Disputa ganha: o dinheiro fica, e o período daquele pagamento volta (sem renovação: a
            // assinatura saiu no chargeback). O pagamento já está em `pagamentos_aplicados`, então não
            // passa por aplicarPagamento (que o ignoraria).
            if (!pagamento?.dueDate) return null;
            const l = await linha(usuario);
            const ate = somarMeses(new Date(`${pagamento.dueDate}T12:00:00Z`), l.ciclo === "anual" ? 12 : 1);
            await db.query("UPDATE assinaturas SET pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), atualizado_em = now() WHERE usuario_id = $1", [usuario, ate]);
            await alertar(`✅ Teo: disputa do chargeback ${pagamento.id} (R$ ${pagamento.value}) ganha. A conta ${usuario} tem acesso até ${diaEmSp(ate)}, sem renovação.`);
          } else if (pagou) {
            if (!pagamento?.dueDate) return null;
            const r = await aplicarPagamento(usuario, assinaturaId, pagamento.dueDate, pagamento.id, Number(pagamento.value), doRef);
            if (!r.aplicou) return null;
            planoMudou = r.planoMudou;
          } else if (devolveu) {
            const l = await linha(usuario);
            // Conta cancelada: o estorno da própria garantia (registrado em `estornos`) não muda nada.
            // Qualquer outro (chargeback de quem "só cancelou", estorno pelo painel) tira o período.
            const daGarantia = pagamento?.id
              ? Boolean((await db.query("SELECT 1 FROM estornos WHERE pagamento_id = $1", [pagamento.id])).rowCount)
              : false;
            if (daGarantia) {
              // Chargeback de um pagamento que a garantia já devolve: o dinheiro sairia duas vezes.
              if (tipo === "PAYMENT_CHARGEBACK_REQUESTED")
                await alertar(`🚨 Teo: chargeback na cobrança ${pagamento?.id} (R$ ${pagamento?.value}) da conta ${usuario}, que já está no reembolso da garantia. Contestar com o comprovante do estorno.`);
              return null;
            }
            if (tipo === "PAYMENT_CHARGEBACK_REQUESTED") {
              await encerrarPorChargeback(usuario, l.assinatura_id, pagamento);
            } else {
              // Estorno pelo painel (ou disputa, ou dinheiro desfeito): sai um ciclo do período pago, não o
              // período todo (meses posteriores pagos seguem). Se outra cobrança paga cobre o mesmo
              // vencimento (duplicada), nada muda.
              // Cobrança de outra assinatura (antiga): o período da atual não muda.
              if (assinaturaId && l.assinatura_id && assinaturaId !== l.assinatura_id) return null;
              // Pagamento que nunca foi aplicado (a cobrança em dobro que a equipe devolveu): o período não muda.
              if (!pagamento?.id || !(await jaAplicado(pagamento.id))) {
                await alertar(`ℹ️ Teo: ${tipo} na cobrança ${pagamento?.id ?? "?"} (R$ ${pagamento?.value ?? "?"}) da conta ${usuario}, que não tinha sido aplicada. O acesso não muda.`);
                return null;
              }
              let duplicada = false;
              if (assinaturaId) {
                const outras = await asaas<{ data?: { id: string; status: string; dueDate?: string }[] }>("GET", `/subscriptions/${assinaturaId}/payments?limit=100`).catch(() => ({ data: [] }));
                duplicada = (outras.data ?? []).some((x) => x.id !== pagamento?.id && PAGO.has(x.status) && x.dueDate === pagamento?.dueDate);
              }
              if (!duplicada)
                await db.query(
                  `UPDATE assinaturas SET pago_ate = pago_ate - (CASE WHEN ciclo = 'anual' THEN interval '1 year' ELSE interval '1 month' END), atualizado_em = now()
                    WHERE usuario_id = $1 AND pago_ate IS NOT NULL`,
                  [usuario],
                );
              await alertar(`⚠️ Teo: ${tipo} na cobrança ${pagamento?.id} (R$ ${pagamento?.value}) da conta ${usuario}. ${duplicada ? "Era duplicada: o acesso segue." : "Um ciclo saiu do período pago."}`);
            }
          } else if (tipo === "PAYMENT_CHARGEBACK_DISPUTE" || tipo === "PAYMENT_PARTIALLY_REFUNDED" || tipo === "PAYMENT_REPROVED_BY_RISK_ANALYSIS" || tipo === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") {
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
        // Marcado só depois de aplicado: se o processo cair no meio, o reenvio do Asaas trata de novo.
        if (evento.id) await db.query("INSERT INTO asaas_eventos (id) VALUES ($1) ON CONFLICT DO NOTHING", [evento.id]);
        return resultado;
      } finally {
        if (evento.id) eventosEmAndamento.delete(evento.id);
      }
    },

    /**
     * Conciliação com o Asaas (roda no laço do produto). Sem ela, um aviso perdido (deploy no meio,
     * erro passageiro) deixava a pessoa paga e sem acesso. Também: encerra a assinatura de quem está 2
     * dias úteis em atraso, contados do vencimento da cobrança em aberto (boleto pago na sexta compensa
     * na segunda); aplica o plano pedido quando o período dele começa; confere diferenças de troca
     * pendentes; e conclui as devoluções da garantia que não saíram. Devolve as contas cujo acesso
     * ou plano pode ter mudado.
     */
    async conciliar(agora = new Date()): Promise<string[]> {
      if (!o.apiKey) return [];
      const mudaram = new Set<string>();
      // 1. Pagamento confirmado no Asaas que não chegou ao banco (inclusive a renovação de quem está
      // ativo: cobrança paga não gera "vencida", e o período acabaria sem ninguém notar).
      const abertas = await db.query<{ usuario_id: string; assinatura_id: string; pago_ate: Date | null; ciclo: Ciclo }>(
        `SELECT usuario_id, assinatura_id, pago_ate, ciclo FROM assinaturas
          WHERE assinatura_id IS NOT NULL AND atualizado_em < $1::timestamptz - interval '10 minutes'
            AND (status IN ('aguardando', 'teste', 'atrasada') OR (status = 'ativa' AND pago_ate < $1::timestamptz + interval '1 day'))
          ORDER BY random() LIMIT 50`,
        [agora],
      );
      for (const a of abertas.rows) {
        const pagas: { id: string; dueDate?: string; value?: number; externalReference?: string }[] = [];
        for (const st of ["RECEIVED", "CONFIRMED"]) {
          const r = await asaas<{ data?: { id: string; dueDate?: string; value?: number; externalReference?: string }[] }>("GET", `/subscriptions/${a.assinatura_id}/payments?status=${st}&limit=100`).catch(() => ({ data: [] }));
          pagas.push(...(r.data ?? []));
        }
        for (const p of pagas) {
          if (!p.dueDate) continue;
          const cobre = somarMeses(new Date(`${p.dueDate}T12:00:00Z`), a.ciclo === "anual" ? 12 : 1);
          if (a.pago_ate && new Date(a.pago_ate) >= cobre) continue;
          const r = await aplicarPagamento(a.usuario_id, a.assinatura_id, p.dueDate, p.id, p.value, lerReferencia(p.externalReference)).catch(() => null);
          if (r?.aplicou) mudaram.add(a.usuario_id);
        }
      }
      // 2. Atraso: 2 dias úteis depois do vencimento da cobrança em aberto, a assinatura é encerrada
      // (guardada em `encerrada_por_atraso`: se o pagamento dela cair depois, o período vale).
      const devendo = await db.query<{ usuario_id: string; assinatura_id: string }>(
        "SELECT usuario_id, assinatura_id FROM assinaturas WHERE assinatura_id IS NOT NULL AND NOT isento AND (status = 'atrasada' OR (status = 'ativa' AND pago_ate < now()))",
      );
      for (const a of devendo.rows) {
        const vencidas = await asaas<{ data?: { dueDate?: string }[] }>("GET", `/subscriptions/${a.assinatura_id}/payments?status=OVERDUE`).catch(() => null);
        const venc = (vencidas?.data ?? []).map((x) => x.dueDate).filter(Boolean).sort()[0];
        if (!venc || diasUteisEntre(new Date(`${venc}T23:59:00-03:00`), agora, "America/Sao_Paulo") < INADIMPLENCIA_DIAS) continue;
        const apagou = await asaas("DELETE", `/subscriptions/${a.assinatura_id}`)
          .then(() => true)
          .catch((err) => err instanceof AsaasErro && err.status === 404);
        if (!apagou) continue;
        await db.query(
          `UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, encerrada_por_atraso = $2, fatura_url = NULL, troca_pendente = NULL, atualizado_em = now()
            WHERE usuario_id = $1 AND assinatura_id = $2`,
          [a.usuario_id, a.assinatura_id],
        );
        mudaram.add(a.usuario_id);
      }
      // 3. Plano pedido cujo período começou.
      const pedidos = await db.query<{ usuario_id: string }>(
        `UPDATE assinaturas SET plano = COALESCE(plano_pedido, plano), ciclo = COALESCE(ciclo_pedido, ciclo),
           pacote_ia = CASE WHEN plano_pedido = 'completo' THEN false ELSE pacote_ia END,
           plano_pedido = NULL, ciclo_pedido = NULL, plano_pedido_desde = NULL, atualizado_em = now()
         WHERE plano_pedido_desde IS NOT NULL AND plano_pedido_desde <= ($1::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date
           -- Só com o período novo pago (o pago_ate passou da data marcada); sem pagar, espera o pagamento,
           -- que aplica o pedido (antes, o plano novo saía de graça até o encerramento por atraso).
           AND pago_ate > (plano_pedido_desde + 2)::timestamp AT TIME ZONE 'America/Sao_Paulo'
         RETURNING usuario_id`,
        [agora],
      );
      for (const p of pedidos.rows) mudaram.add(p.usuario_id);
      // 4. Diferença de troca pendente: paga (aviso perdido) aplica; apagada sai; 7 dias sem pagar, sai.
      const trocas = await db.query<{ usuario_id: string; troca_pendente: TrocaPendente }>("SELECT usuario_id, troca_pendente FROM assinaturas WHERE troca_pendente IS NOT NULL");
      for (const v of trocas.rows) {
        const t = v.troca_pendente;
        const velha = new Date(t.criado_em).getTime() < agora.getTime() - 7 * DIA;
        if (t.pagamento_id) {
          const p = await asaas<{ status?: string; value?: number }>("GET", `/payments/${t.pagamento_id}`).catch((err) => (err instanceof AsaasErro && err.status === 404 ? { status: "DELETED", value: undefined } : null));
          if (!p) continue;
          if (p.status && PAGO.has(p.status)) {
            if (await aplicarAjustePago(v.usuario_id, t.pagamento_id, p.value).catch(() => false)) mudaram.add(v.usuario_id);
            continue;
          }
          if (p.status !== "DELETED" && !velha) continue;
          if (p.status !== "DELETED") {
            const apagou = await asaas("DELETE", `/payments/${t.pagamento_id}`)
              .then(() => true)
              .catch(() => false);
            if (!apagou) continue;
          }
        } else if (!velha) continue;
        await db.query("UPDATE assinaturas SET troca_pendente = NULL WHERE usuario_id = $1", [v.usuario_id]);
      }
      // 5. Devoluções da garantia que não saíram: confere o status antes (um estorno incerto pode ter saído).
      const aDevolver = await db.query<{ pagamento_id: string; valor: string; forma: string | null; email: string | null; usuario_id: string; criado_em: Date }>(
        "SELECT pagamento_id, valor, forma, email, usuario_id, criado_em FROM estornos WHERE situacao = 'a_estornar' AND atualizado_em < $1::timestamptz - interval '5 minutes'",
        [agora],
      );
      for (const e of aDevolver.rows) {
        const p = await asaas<{ status?: string }>("GET", `/payments/${e.pagamento_id}`).catch(() => null);
        if (p?.status === "REFUNDED") {
          await db.query("UPDATE estornos SET situacao = 'estornado', atualizado_em = now() WHERE pagamento_id = $1", [e.pagamento_id]);
          continue;
        }
        // Já pedido e esperando (autorização no painel): não pede de novo; avisa a equipe uma vez por dia.
        if (await estornoPedido(e.pagamento_id)) {
          await alertarUmaVezPorDia(`estorno:${e.pagamento_id}`, `⏳ Teo: estorno ${e.pagamento_id} (R$ ${e.valor}) de ${e.email ?? e.usuario_id} pedido no Asaas e ainda não saiu. Autorizar no painel do Asaas.`);
          continue;
        }
        const s = await estornar({ id: e.pagamento_id, billingType: e.forma ?? "", value: Number(e.valor) });
        if (s === "manual") await alertar(`💸 Teo: reembolso manual da garantia para ${e.email ?? e.usuario_id}: ${e.pagamento_id} (R$ ${e.valor}). Devolver por Pix ou pelo painel do Asaas.`);
        // O Asaas segue recusando (saldo, prazo de estorno): a pessoa já perdeu o acesso e espera o
        // dinheiro. Depois de 2 h, a equipe é avisada uma vez por dia com o motivo.
        if (s === "pendente" && new Date(e.criado_em).getTime() < agora.getTime() - 2 * 3600_000) {
          const erro = (await db.query<{ ultimo_erro: string | null }>("SELECT ultimo_erro FROM estornos WHERE pagamento_id = $1", [e.pagamento_id])).rows[0]?.ultimo_erro;
          if (erro)
            await alertarUmaVezPorDia(`recusa:${e.pagamento_id}`, `💸 Teo: o Asaas recusa o estorno ${e.pagamento_id} (R$ ${e.valor}) de ${e.email ?? e.usuario_id}: "${erro}". Resolver no painel ou devolver por Pix e marcar como devolvida.`);
        }
      }
      // 7. Garantia usada há mais de 12 meses não bloqueia mais nada: sai (é o prazo da Política de Privacidade).
      await db.query("DELETE FROM garantias_usadas WHERE usada_em < now() - interval '12 months'").catch(() => undefined);
      // 6. Devolução manual não esquecida: lembra a equipe todo dia até marcar como devolvida (admin).
      const manuais = await db.query<{ pagamento_id: string; valor: string; email: string | null; usuario_id: string }>(
        "SELECT pagamento_id, valor, email, usuario_id FROM estornos WHERE situacao = 'manual'",
      );
      for (const e of manuais.rows)
        await alertarUmaVezPorDia(`manual:${e.pagamento_id}`, `💸 Teo: devolução manual pendente para ${e.email ?? e.usuario_id}: ${e.pagamento_id} (R$ ${e.valor}). Devolver por Pix e marcar como devolvida.`);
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
        perfis: Array<{ id: string; perfil: string; letra: string; principal: boolean; estado: string }> | null;
        ultimo_acesso: Date | null;
        plano: Plano | null;
        ciclo: Ciclo | null;
        pacote_ia: boolean | null;
        numeros_extras: number | null;
        garantia_desde: Date | null;
        garantia_usada_em: Date | null;
      }>(
        `SELECT u.id, u.name AS nome, u.email, u."createdAt" AS criado_em,
                a.plano, a.ciclo, a.pacote_ia, a.numeros_extras, a.isento, a.garantia_desde, a.garantia_usada_em, a.status, a.teste_ate, a.pago_ate, a.primeiro_pagamento_em, a.assinatura_id, a.cliente_id,
                s.estado AS whatsapp,
                (SELECT COALESCE(json_agg(json_build_object('id', x.id, 'perfil', x.perfil_nome, 'letra', x.perfil_letra, 'principal', x.principal, 'estado', x.estado)
                                          ORDER BY x.principal DESC, x.ordem, x.criado_em), '[]'::json)
                   FROM assistentes x WHERE x.user_id = u.id) AS perfis,
                (SELECT max(se."updatedAt") FROM session se WHERE se."userId" = u.id) AS ultimo_acesso
           FROM "user" u
           LEFT JOIN assinaturas a ON a.usuario_id = u.id
           LEFT JOIN assistentes s ON s.user_id = u.id AND s.principal
          ORDER BY u."createdAt" DESC`,
      );
      const contas = r.rows.map((l) => {
        const acesso = l.status ? temAcesso({ isento: Boolean(l.isento), teste_ate: l.teste_ate, pago_ate: l.pago_ate, status: l.status }, agora) : !o.ligada;
        const garantia_ate = l.garantia_desde && !(l.garantia_usada_em && new Date(l.garantia_usada_em) >= new Date(l.garantia_desde))
          ? new Date(new Date(l.garantia_desde).getTime() + o.garantiaDias * 86400_000)
          : null;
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
          // Multi WhatsApp: cada número da conta, numa linha só (o JOIN com todos duplicava a conta).
          perfis: l.perfis ?? [],
          ultimo_acesso: l.ultimo_acesso,
          plano: l.plano ?? ("solo" as Plano),
          ciclo: l.ciclo ?? ("mensal" as Ciclo),
          pacote_ia: temPacote(l.plano ?? "solo", Boolean(l.pacote_ia)),
          numeros_extras: l.numeros_extras ?? 0,
        };
      });
      const conta = (f: (c: (typeof contas)[number]) => boolean) => contas.filter(f).length;
      const pagantes = conta((c) => c.situacao === "ativa" && c.acesso);
      return {
        cobranca_ligada: o.ligada,
        preco_centavos: precoCentavos("solo", "mensal"),
        planos: precos.catalogoComPromocao(),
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
            .reduce((t, c) => t + receitaMensalComPacote(c.plano, c.ciclo, c.pacote_ia, c.numeros_extras), 0),
          com_pacote: conta((c) => c.situacao === "ativa" && c.acesso && c.pacote_ia),
          por_plano: Object.fromEntries(
            (Object.keys(PLANOS) as Plano[]).map((p) => [p, conta((c) => c.situacao === "ativa" && c.acesso && c.plano === p)]),
          ),
        },
        contas,
      };
    },

    /**
     * O número do WhatsApp foi comprovado agora: se ele (ou o CPF) já usou a garantia nos últimos 12
     * meses, a garantia em curso desta conta acaba (pagou antes de conectar, ou digitou outro número).
     */
    async reconferirGarantia(usuarioId: string): Promise<boolean> {
      const l = await linha(usuarioId);
      if (!garantiaAte(l) || (await podeTerGarantia(usuarioId, l.documento))) return false;
      await db.query("UPDATE assinaturas SET garantia_usada_em = now() WHERE usuario_id = $1", [usuarioId]);
      return true;
    },

    /** As devoluções que a equipe faz à mão (boleto, estorno negado) e as que esperam autorização no Asaas. */
    async devolucoesPendentes() {
      const r = await db.query<{ pagamento_id: string; usuario_id: string; email: string | null; valor: string; forma: string | null; situacao: string; criado_em: Date }>(
        "SELECT pagamento_id, usuario_id, email, valor, forma, situacao, criado_em FROM estornos WHERE situacao IN ('manual', 'a_estornar') ORDER BY criado_em",
      );
      return r.rows;
    },

    /** A equipe devolveu por Pix: a lembrança diária para. */
    async marcarDevolvido(pagamentoId: string): Promise<boolean> {
      const r = await db.query("UPDATE estornos SET situacao = 'devolvido', devolvido_em = now(), atualizado_em = now() WHERE pagamento_id = $1 AND situacao = 'manual'", [pagamentoId]);
      return Boolean(r.rowCount);
    },

    /** Quem perdeu o acesso (para o produto parar o assistente). */
    async semAcesso(): Promise<string[]> {
      if (!o.ligada) return [];
      const r = await db.query<{ usuario_id: string; isento: boolean; teste_ate: Date | null; pago_ate: Date | null; status: string }>(
        "SELECT usuario_id, isento, teste_ate, pago_ate, status FROM assinaturas WHERE NOT isento",
      );
      return r.rows.filter((l) => !temAcesso(l)).map((l) => l.usuario_id);
    },
  };
}

export type Cobranca = ReturnType<typeof criarCobranca>;
