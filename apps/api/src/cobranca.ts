import { cadastroPermitido } from "./auth.js";
import type { Db } from "./db.js";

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
  precoCentavos: number;
  /** Teste grátis em dias (0 = sem teste, a decisão atual). */
  testeDias: number;
  /** Garantia de reembolso, em dias desde o primeiro pagamento. */
  garantiaDias: number;
  /** Desligada (beta), todo mundo usa; ligada, vale a regra do acesso. */
  ligada: boolean;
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
    if (!r.ok) throw new Error(`Asaas: ${j?.errors?.map((e) => e.description).join("; ") || r.status}`);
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
        }>("SELECT isento, status, teste_ate, pago_ate, fatura_url, cliente_id, assinatura_id, primeiro_pagamento_em FROM assinaturas WHERE usuario_id = $1", [
          usuarioId,
        ])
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
        preco_centavos: o.precoCentavos,
        cobranca_ligada: o.ligada,
        garantia_ate: l.primeiro_pagamento_em ? new Date(new Date(l.primeiro_pagamento_em).getTime() + o.garantiaDias * 86400_000) : null,
        garantia_dias: o.garantiaDias,
      };
    },

    async temAcesso(usuarioId: string): Promise<boolean> {
      return temAcesso(await linha(usuarioId));
    },

    /** Cria (ou reaproveita) a assinatura e devolve o link da fatura no Asaas. */
    async assinar(u: { id: string; nome: string; email: string }, documento: string): Promise<string> {
      const doc = soDigitos(documento);
      if (!doc) throw new Error("CPF ou CNPJ inválido");
      const l = await linha(u.id);
      if (l.assinatura_id && l.fatura_url && l.status !== "cancelada") return l.fatura_url;
      const cliente =
        l.cliente_id ??
        (await asaas<{ id: string }>("POST", "/customers", { name: u.nome || u.email, email: u.email, cpfCnpj: doc, externalReference: REFERENCIA(u.id), notificationDisabled: false })).id;
      // Sem teste, a primeira cobrança vence hoje (no fuso de Brasília); com teste, no fim dele.
      const hoje = new Date(Date.now() - 3 * 3600_000);
      const fimTeste = l.teste_ate && new Date(l.teste_ate) > new Date() ? new Date(l.teste_ate) : hoje;
      const assinatura = await asaas<{ id: string }>("POST", "/subscriptions", {
        customer: cliente,
        billingType: "UNDEFINED",
        value: o.precoCentavos / 100,
        nextDueDate: fimTeste.toISOString().slice(0, 10),
        cycle: "MONTHLY",
        description: "KoreOS Teo — assinatura mensal",
        externalReference: REFERENCIA(u.id),
      });
      const cobrancas = await asaas<{ data?: { invoiceUrl?: string }[] }>("GET", `/subscriptions/${assinatura.id}/payments?limit=1`);
      const fatura = cobrancas.data?.[0]?.invoiceUrl ?? null;
      await db.query(
        `UPDATE assinaturas SET cliente_id = $2, assinatura_id = $3, fatura_url = $4,
           status = CASE WHEN status = 'teste' THEN 'teste' WHEN status = 'ativa' THEN 'ativa' ELSE 'aguardando' END, atualizado_em = now()
         WHERE usuario_id = $1`,
        [u.id, cliente, assinatura.id, fatura],
      );
      if (!fatura) throw new Error("o Asaas não devolveu a fatura; tente de novo em instantes");
      return fatura;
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
      if (l.assinatura_id) await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch(() => undefined);
      await db.query(
        `UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL,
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
    async webhook(evento: { id?: string; event?: string; payment?: any; subscription?: any }): Promise<{ usuario: string; acesso: boolean } | null> {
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
      const tipo = String(evento.event ?? "");
      if (tipo === "PAYMENT_CONFIRMED" || tipo === "PAYMENT_RECEIVED") {
        // Paga uma competência: o acesso vai até um mês depois do vencimento dela.
        const venc = new Date(`${pagamento.dueDate}T12:00:00Z`);
        const ate = new Date(Date.UTC(venc.getUTCFullYear(), venc.getUTCMonth() + 1, venc.getUTCDate(), 12));
        await db.query(
          `UPDATE assinaturas SET status = 'ativa', pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), fatura_url = NULL,
             primeiro_pagamento_em = COALESCE(primeiro_pagamento_em, now()), atualizado_em = now()
           WHERE usuario_id = $1 AND status <> 'cancelada'`,
          [usuario, ate],
        );
      } else if (tipo === "PAYMENT_OVERDUE") {
        await db.query("UPDATE assinaturas SET status = 'atrasada', fatura_url = COALESCE($2, fatura_url), atualizado_em = now() WHERE usuario_id = $1", [
          usuario,
          pagamento?.invoiceUrl ?? null,
        ]);
      } else if (tipo === "PAYMENT_CREATED" && pagamento?.invoiceUrl) {
        await db.query("UPDATE assinaturas SET fatura_url = $2, atualizado_em = now() WHERE usuario_id = $1", [usuario, pagamento.invoiceUrl]);
      } else if (tipo === "SUBSCRIPTION_DELETED") {
        await db.query("UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, atualizado_em = now() WHERE usuario_id = $1", [usuario]);
      } else {
        return null;
      }
      return { usuario, acesso: temAcesso(await linha(usuario)) };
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
      }>(
        `SELECT u.id, u.name AS nome, u.email, u."createdAt" AS criado_em,
                a.isento, a.status, a.teste_ate, a.pago_ate, a.primeiro_pagamento_em, a.assinatura_id, a.cliente_id,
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
        };
      });
      const conta = (f: (c: (typeof contas)[number]) => boolean) => contas.filter(f).length;
      const pagantes = conta((c) => c.situacao === "ativa" && c.acesso);
      return {
        cobranca_ligada: o.ligada,
        preco_centavos: o.precoCentavos,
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
          receita_mensal_centavos: pagantes * o.precoCentavos,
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
