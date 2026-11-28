import type { Db } from "./db.js";

/**
 * Cobrança do KoreOS Teo (28/11/2026, decisão do Lucas: mensal fixo, Asaas do KoreOS).
 * Uma assinatura mensal por pessoa, com fatura em que ela escolhe Pix, boleto ou cartão no
 * próprio Asaas: dado de cartão nunca passa pelo Teo. A primeira cobrança vence no fim do
 * teste grátis. O acesso é liberado pelo webhook, nunca pela volta do navegador.
 *
 * A conta do Asaas é a mesma do KoreOS: a referência `teo|<usuário>` separa o que é do Teo
 * (o webhook do KoreOS registra esses eventos como de organização desconhecida e segue).
 */

export interface OpcoesCobranca {
  db: Db;
  apiKey?: string;
  apiUrl: string;
  precoCentavos: number;
  testeDias: number;
  /** Desligada (beta), todo mundo usa; ligada, vale a regra do acesso. */
  ligada: boolean;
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
}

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

  /** Garante a linha da pessoa: quem chega agora começa no teste grátis. */
  async function linha(usuarioId: string) {
    await db.query(
      `INSERT INTO assinaturas (usuario_id, status, teste_ate) VALUES ($1, 'teste', now() + make_interval(days => $2))
       ON CONFLICT (usuario_id) DO NOTHING`,
      [usuarioId, o.testeDias],
    );
    const r = await db.query<{
      isento: boolean;
      status: Situacao["status"];
      teste_ate: Date | null;
      pago_ate: Date | null;
      fatura_url: string | null;
      cliente_id: string | null;
      assinatura_id: string | null;
    }>("SELECT isento, status, teste_ate, pago_ate, fatura_url, cliente_id, assinatura_id FROM assinaturas WHERE usuario_id = $1", [usuarioId]);
    return r.rows[0];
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
      // A primeira cobrança vence no fim do teste (ou amanhã, se o teste já acabou).
      const fimTeste = l.teste_ate && new Date(l.teste_ate) > new Date() ? new Date(l.teste_ate) : new Date(Date.now() + 86400_000);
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
           status = CASE WHEN status = 'teste' THEN 'teste' ELSE 'aguardando' END, atualizado_em = now()
         WHERE usuario_id = $1`,
        [u.id, cliente, assinatura.id, fatura],
      );
      if (!fatura) throw new Error("o Asaas não devolveu a fatura; tente de novo em instantes");
      return fatura;
    },

    /** Cancela a renovação: o acesso segue até o fim do período pago. */
    async cancelar(usuarioId: string): Promise<void> {
      const l = await linha(usuarioId);
      if (l.assinatura_id) await asaas("DELETE", `/subscriptions/${l.assinatura_id}`).catch(() => undefined);
      await db.query("UPDATE assinaturas SET status = 'cancelada', assinatura_id = NULL, fatura_url = NULL, atualizado_em = now() WHERE usuario_id = $1", [usuarioId]);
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
          `UPDATE assinaturas SET status = 'ativa', pago_ate = GREATEST(COALESCE(pago_ate, $2), $2), fatura_url = NULL, atualizado_em = now()
           WHERE usuario_id = $1`,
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
