import { randomBytes } from "node:crypto";
import type { Db } from "./db.js";
import { MARCA } from "./marca.js";

/**
 * Entrada de e-mail do KoreOS Teo (28/11/2026). O Teo não pede o Gmail ao Google (escopo
 * restrito, com avaliação de segurança paga todo ano); a pessoa encaminha a caixa do Gmail
 * para o endereço dela em mail.koreos.pro. O Resend recebe e avisa por webhook; aqui o
 * produto acha de quem é, busca o e-mail inteiro na API do Resend (o conteúdo nunca vem do
 * webhook, que qualquer um poderia forjar) e entrega ao processo da pessoa.
 */

export interface EmailParaAssistente {
  id: string;
  de: string;
  para: string;
  assunto: string;
  data: string;
  texto: string;
  messageId: string;
  emResposta: string;
  referencias: string;
  /** A caixa que encaminhou (ex.: o Gmail da pessoa); vazia quando não dá para saber. */
  caixa: string;
}

const LOCAL = /^e[a-z0-9]{12}$/;

/** O endereço de encaminhamento da pessoa; cria na primeira vez. */
export async function enderecoDeEntrada(db: Db, assistenteId: string, dominio: string): Promise<string> {
  const r = await db.query<{ email_entrada: string | null }>("SELECT email_entrada FROM assistentes WHERE id = $1", [assistenteId]);
  let local = r.rows[0]?.email_entrada ?? null;
  if (!local) {
    // base32 sem letras ambíguas, minúsculo: cabe em qualquer filtro do Gmail.
    const alfabeto = "abcdefghjkmnpqrstuvwxyz23456789";
    local = "e" + [...randomBytes(12)].map((b) => alfabeto[b % alfabeto.length]).join("");
    await db.query("UPDATE assistentes SET email_entrada = $2 WHERE id = $1 AND email_entrada IS NULL", [assistenteId, local]);
    local = (await db.query<{ email_entrada: string }>("SELECT email_entrada FROM assistentes WHERE id = $1", [assistenteId])).rows[0].email_entrada;
  }
  return `${local}@${dominio}`;
}

/** Os endereços nossos citados em qualquer canto do e-mail (para, cópia, cabeçalhos de encaminhamento). */
export function locaisCitados(coisas: unknown, dominio: string): string[] {
  const texto = JSON.stringify(coisas ?? "").toLowerCase();
  const re = new RegExp(String.raw`\b([a-z0-9]+)@` + dominio.replace(/\./g, String.raw`\.`), "g");
  return [...new Set([...texto.matchAll(re)].map((m) => m[1]).filter((l) => LOCAL.test(l)))];
}

function semHtml(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

const cabecalho = (h: unknown, nome: string): string => {
  if (!h || typeof h !== "object") return "";
  for (const [k, v] of Object.entries(h as Record<string, unknown>)) if (k.toLowerCase() === nome) return Array.isArray(v) ? v.join(" ") : String(v ?? "");
  return "";
};

/**
 * A caixa que encaminhou: o Gmail põe "X-Forwarded-For: caixa destino"; outros provedores, o
 * Delivered-To ou o X-Original-To. O "Para" do Resend é o nosso endereço (o envelope).
 */
export function caixaDeOrigem(h: unknown, dominio: string): string {
  const nossos = (x: string) => x.toLowerCase().endsWith(`@${dominio}`);
  const enderecos = (v: string) => v.toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+[a-z]/g) ?? [];
  for (const nome of ["x-forwarded-for", "delivered-to", "x-original-to"]) {
    const achado = enderecos(cabecalho(h, nome)).find((x) => !nossos(x));
    if (achado) return achado;
  }
  return "";
}

/** Confirmação de encaminhamento do Gmail: o código e o link que a pessoa precisa ver. */
export function confirmacaoDoGmail(de: string, assunto: string, texto: string): { codigo: string; link: string } | null {
  if (!/forwarding-noreply@google\.com/i.test(de)) return null;
  // O código vem no assunto ("(#123456789) ...") ou numa linha "código de confirmação"; o
  // corpo também traz números de links de ajuda (answer=184973), que não são código.
  const codigo = (/#(\d{6,12})/.exec(assunto) ?? /c[óo]digo de confirma[çc][ãa]o:?\s*(\d{6,12})/i.exec(texto))?.[1] ?? "";
  const link = /https:\/\/mail(?:-settings)?\.google\.com\/mail\/[^\s"<>]+/i.exec(texto)?.[0] ?? "";
  return codigo || link ? { codigo, link } : null;
}

export interface DepsEntrada {
  db: Db;
  dominio: string;
  resendKey: string;
  entregar(assistenteId: string, e: EmailParaAssistente): Promise<void>;
  avisar(assistenteId: string, texto: string): Promise<void>;
  fetcher?: typeof fetch;
}

/** Evento `email.received` do Resend. Devolve quantas entregas fez. */
export async function tratarEmailRecebido(deps: DepsEntrada, evento: { type?: string; data?: Record<string, unknown> }): Promise<number> {
  if (evento?.type !== "email.received") return 0;
  const id = String(evento.data?.email_id ?? evento.data?.id ?? "");
  if (!/^[\w-]{8,100}$/.test(id)) return 0;
  // O encaminhamento do Gmail pode manter o "Para" original (o Gmail da pessoa): o endereço
  // nosso às vezes só aparece nos cabeçalhos, que o webhook não traz. Por isso busca sempre.
  const f = deps.fetcher ?? fetch;
  const r = await f(`https://api.resend.com/emails/receiving/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${deps.resendKey}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}`);
  const m = (await r.json()) as Record<string, unknown>;
  const locais = locaisCitados([m.to, m.cc, m.bcc, m.headers], deps.dominio);
  if (!locais.length) return 0;
  const donos = await deps.db.query<{ id: string }>("SELECT id FROM assistentes WHERE email_entrada = ANY($1)", [locais]);
  if (!donos.rows.length) return 0;

  const lista = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v ?? ""));
  const texto = typeof m.text === "string" && m.text.trim() ? m.text : typeof m.html === "string" ? semHtml(m.html) : "";
  const de = lista(m.from);
  const assunto = String(m.subject ?? "");
  const email: EmailParaAssistente = {
    id,
    de,
    para: lista(m.to),
    assunto,
    data: String(m.created_at ?? new Date().toISOString()),
    texto: texto.slice(0, 50_000),
    messageId: String(m.message_id ?? cabecalho(m.headers, "message-id")),
    emResposta: cabecalho(m.headers, "in-reply-to"),
    referencias: cabecalho(m.headers, "references"),
    caixa: caixaDeOrigem(m.headers, deps.dominio),
  };
  const conf = confirmacaoDoGmail(de, assunto, texto);
  for (const d of donos.rows) {
    if (conf) {
      // Não vai para a caixa: é o Gmail pedindo para confirmar o encaminhamento.
      await deps.avisar(
        d.id,
        `📧 O Gmail pediu para confirmar o encaminhamento ao ${MARCA.nome}.${conf.codigo ? ` Código de confirmação: ${conf.codigo}` : ""}${conf.link ? `\nOu abra: ${conf.link}` : ""}`,
      );
      continue;
    }
    await deps.entregar(d.id, email);
  }
  return donos.rows.length;
}
