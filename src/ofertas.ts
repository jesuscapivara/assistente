import { createHash } from "node:crypto";
import type { Db } from "./db.js";

/**
 * Ofertas dos grupos de promoção contra a lista de interesses do dono (pedido do Lucas,
 * 05/11/2026). Tudo por regra: os grupos mandam centenas de ofertas por dia, e chamar
 * modelo para cada uma custaria mais que o desconto.
 */

export interface Interesse {
  id: number;
  termos: string;
  preco_max: number | null;
}

/** Minúsculas e sem acento: "Monitor Gamer LG" casa com "monitor lg". */
export function normalizar(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Nomes que as lojas escrevem de jeitos diferentes viram um só, dos dois lados (interesse
 * e oferta): "PlayStation 5", "Playstation5" e "PS 5" são "ps5".
 */
function paraCasar(t: string): string {
  return normalizar(t)
    .replace(/play\s*station\s*5/g, "ps5")
    .replace(/(^|[^a-z0-9])ps\s+5(?![0-9])/g, "$1ps5");
}

/** Valor em reais escrito pelo dono ou pela oferta: "900", "1.299,90", "1,2 mil", "2k". */
export function lerValor(t: string): number | null {
  const m = t.trim().toLowerCase().match(/^(?:r\$\s*)?([\d.,]+)\s*(mil|k)?$/);
  if (!m) return null;
  let s = m[1];
  // "1.299,90" e "1.299": ponto é milhar; "1,5 mil": vírgula é decimal.
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const v = Number(s) * (m[2] ? 1000 : 1);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Os preços em reais que aparecem na oferta ("💵 R$ 655", "R$1.530,97"). */
export function precos(texto: string): number[] {
  const saida: number[] = [];
  for (const m of texto.matchAll(/R\$\s*(\d[\d.]*(?:,\d{1,2})?)/gi)) {
    const v = lerValor(m[1]);
    if (v) saida.push(v);
  }
  return saida;
}

/**
 * Todas as palavras do interesse aparecem e nenhuma das "-palavra". A palavra casa inteira,
 * ou no plural ("monitor" casa com "monitores"): pelo começo, "pro" casaria com "promoção"
 * e "x" com "xbox", que estão em quase toda oferta. Número casa inteiro ("27" não é "270").
 */
export function casa(termos: string, texto: string): boolean {
  const t = paraCasar(texto);
  const palavras = paraCasar(termos).split(/\s+/).filter(Boolean);
  const tem = (p: string) => {
    const e = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(/^\d+$/.test(p) ? `(^|[^a-z0-9])${e}([^a-z0-9]|$)` : `(^|[^a-z0-9])${e}(s|es)?([^a-z0-9]|$)`).test(t);
  };
  const quer = palavras.filter((p) => !p.startsWith("-"));
  const nao = palavras.filter((p) => p.startsWith("-") && p.length > 1).map((p) => p.slice(1));
  return quer.length > 0 && quer.every(tem) && !nao.some(tem);
}

/**
 * O título da oferta: a primeira linha com conteúdo, sem emoji nem cabeçalho de grupo
 * ("🔥 (Parcelado)", "OFERTA RELÂMPAGO"). É onde a loja diz o que está vendendo; o resto
 * é descrição, onde o console aparece em "funciona em PS5".
 */
function tituloDa(texto: string): string {
  for (const bruta of paraCasar(texto).split("\n")) {
    const l = bruta
      .replace(/[^\p{L}\p{N}\s()|/$.,+-]/gu, " ")
      .replace(/\(parcelado\)/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!/[a-z]{2}/.test(l)) continue;
    if (/^((oferta|promo|corre|bug|baixou|imperdivel|relampago|achado|cupom|do|da|de|dia|hoje|so|agora)\w*[^a-z0-9]*)+$/.test(l)) continue;
    return l;
  }
  return "";
}

/** Onde a palavra aparece no título, pela mesma regra de `casa`; -1 se não aparece. */
function posicao(p: string, t: string): number {
  const e = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(/^\d+$/.test(p) ? `(^|[^a-z0-9])${e}([^a-z0-9]|$)` : `(^|[^a-z0-9])${e}(s|es)?([^a-z0-9]|$)`).exec(t);
  return m ? m.index + m[1].length : -1;
}

/** Ligação que põe o produto como destino de outra coisa: "volante *para* PS5". */
const CONECTOR = /(^|[^a-z0-9])(para|pra|p\/|compativel|compat|funciona|serve|suporta)([^a-z0-9]|$)/;

/**
 * Tipos de produto que citam o console ou o celular sem ser ele. Só contam ANTES do nome
 * do produto: "Console PS5 + controle extra" continua sendo o console.
 */
const ACESSORIO =
  /(^|[^a-z0-9])(ssd|hd|nvme|memoria|cartao|volante|cambio|pedal|controle|controlador|joystick|gamepad|headset|fone|capa|capinha|case|pelicula|carregador|cabo|fonte|base|dock|suporte|skin|adesivo|jogo|game|edicao|edition|midia|gift|assinatura|cooler|ventoinha|adaptador|mouse|teclado|bolsa|mochila|cadeira)s?([^a-z0-9]|$)/;

/**
 * A oferta cita o produto do interesse, mas vende outra coisa (pedido do Lucas, 27/11/2026,
 * depois do PS5 e do Xbox: câmbio, volante, SSD e GTA VI chegavam como console). Pelo título,
 * sem modelo: o produto principal (a primeira palavra do interesse) tem de estar no título,
 * fora de parênteses ("GTA VI (Xbox Series X|S)"), sem "para"/"compatível"/"funciona em"
 * antes dele e sem um tipo de acessório antes dele ("SSD 2TB ... PS5 e PC").
 */
export function ehAcessorio(termos: string, texto: string): boolean {
  const palavras = paraCasar(termos)
    .split(/\s+/)
    .filter((p) => p && !p.startsWith("-"));
  const principal = palavras[0];
  if (!principal) return false;
  const titulo = tituloDa(texto);
  const pos = posicao(principal, titulo);
  if (pos < 0) return true;
  const antes = titulo.slice(0, pos);
  const parenteses = (antes.match(/\(/g) ?? []).length - (antes.match(/\)/g) ?? []).length;
  if (parenteses > 0 || CONECTOR.test(antes) || ACESSORIO.test(antes)) return true;
  return nomeDeJogo(antes, titulo.slice(pos), palavras);
}

/** Palavras que podem vir antes do produto sem que o título seja de outra coisa. */
const ANTES_DO_PRODUTO = new Set(["console", "video", "videogame", "novo", "nova", "kit", "combo", "microsoft", "sony", "apple", "samsung", "lg", "smartphone", "celular", "oferta", "promocao"]);

/**
 * "Grand Theft Auto VI Playstation 5": o título de um jogo termina no nome do console, depois
 * de duas ou mais palavras que não são marca nem "console". O console de verdade traz algo
 * depois do nome (armazenamento, cor, versão) ou só a marca antes.
 */
function nomeDeJogo(antes: string, doProduto: string, palavras: string[]): boolean {
  const semPreco = doProduto.split(/r\$|\sde\s\d|\spor\s\d/)[0];
  const depois = semPreco.split(/[^a-z0-9]+/).filter((p) => p && !palavras.includes(p) && !palavras.includes(p.replace(/e?s$/, "")));
  if (depois.length) return false;
  const anteriores = antes.split(/[^a-z0-9]+/).filter((p) => p && !ANTES_DO_PRODUTO.has(p));
  return anteriores.length >= 2;
}

/** O que identifica a mesma oferta repostada: o texto sem links e espaços, e o preço. */
function chaveDa(texto: string, preco: number | null): string {
  const base = normalizar(texto).replace(/https?:\/\/\S+/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 160);
  return createHash("sha1").update(`${base}|${preco ?? ""}`).digest("hex");
}

export async function listarInteresses(db: Db): Promise<Interesse[]> {
  const r = await db.query<{ id: number; termos: string; preco_max: string | null }>("SELECT id, termos, preco_max FROM interesses ORDER BY id");
  return r.rows.map((x) => ({ id: x.id, termos: x.termos, preco_max: x.preco_max === null ? null : Number(x.preco_max) }));
}

export async function adicionarInteresse(db: Db, termos: string, precoMax: number | null): Promise<number> {
  const r = await db.query<{ id: number }>("INSERT INTO interesses (termos, preco_max) VALUES ($1, $2) RETURNING id", [termos.trim(), precoMax]);
  return r.rows[0].id;
}

export async function removerInteresse(db: Db, id: number): Promise<boolean> {
  return ((await db.query("DELETE FROM interesses WHERE id = $1", [id])).rowCount ?? 0) > 0;
}

export function reais(v: number): string {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function descreverInteresse(i: Interesse): string {
  return `#${i.id} ${i.termos}${i.preco_max ? ` (até ${reais(i.preco_max)})` : ""}`;
}

/**
 * "monitor 27 até 900", "ssd 2tb até R$ 1.200,50", "drone dji -mini": as palavras e o
 * teto, se houver. Sem palavra nenhuma, null.
 */
export function lerInteresse(t: string): { termos: string; preco_max: number | null } | null {
  const m = t.trim().match(/^([\s\S]*?)(?:\s+(?:at[ée]|max(?:imo)?|m[áa]x(?:imo)?)\s+(r\$\s*)?([\d.,]+\s*(?:mil|k)?))?[.!]?$/i);
  if (!m) return null;
  const termos = m[1].trim();
  if (!termos) return null;
  return { termos, preco_max: m[3] ? lerValor(m[3]) : null };
}

/** Fração do teto abaixo da qual a oferta não é o produto (ver `avaliarOferta`). */
export const PISO = 0.4;

/** "12/11": a data curta do menor preço, no fuso do dono. */
function diaCurto(d: Date, fuso: string): string {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: fuso });
}

/**
 * Como o preço desta oferta se compara com o que o assistente já viu para o mesmo
 * interesse nos últimos 90 dias. Sem histórico, diz que é o primeiro: a régua se forma
 * com o tempo.
 */
export function comparacao(preco: number | null, anterior: { preco: number; em: Date } | null, teto: number | null, fuso: string): string {
  const doTeto = teto !== null && preco !== null ? ` · dentro do seu teto de ${reais(teto)}` : "";
  if (preco === null) return "💬 Sem preço no anúncio: confira na loja.";
  if (!anterior) return `🆕 Primeiro preço que vejo para isso: ainda não tenho com o que comparar${doTeto}.`;
  if (preco < anterior.preco) return `📉 *Menor preço que já vi* (antes: ${reais(anterior.preco)} em ${diaCurto(anterior.em, fuso)})${doTeto}.`;
  if (preco === anterior.preco) return `🟰 Igual ao menor que já vi (${diaCurto(anterior.em, fuso)})${doTeto}.`;
  return `📈 ${reais(preco - anterior.preco)} acima do menor que já vi (${reais(anterior.preco)} em ${diaCurto(anterior.em, fuso)})${doTeto}.`;
}

/**
 * Uma mensagem de grupo de promoção. Devolve o aviso a mandar ao dono, ou null se nada
 * bateu (ou se já avisou essa oferta para esse interesse). Todo preço que casa vai para o
 * histórico, mesmo acima do teto: é ele que diz depois se uma oferta está boa.
 */
export async function avaliarOferta(db: Db, chatJid: string, grupo: string, texto: string, fuso = "America/Sao_Paulo"): Promise<string | null> {
  if (!texto.trim()) return null;
  const interesses = await listarInteresses(db);
  if (!interesses.length) return null;
  const valores = precos(texto);
  const menor = valores.length ? Math.min(...valores) : null;
  const bateram: { i: Interesse; linha: string }[] = [];
  for (const i of interesses) {
    if (!casa(i.termos, texto)) continue;
    // Acessório ou jogo do produto: nem avisa nem entra no histórico de preços.
    if (ehAcessorio(i.termos, texto)) continue;
    // Preço muito abaixo do teto é jogo ou acessório do produto, não ele ("GTA VI PlayStation 5"
    // por R$ 349 batia com o PS5 de R$ 3.400): nem avisa nem entra no histórico, que viraria
    // um "menor preço" falso.
    if (i.preco_max !== null && menor !== null && menor < i.preco_max * PISO) continue;
    const h = await db.query<{ preco: string; visto_em: Date }>(
      `SELECT preco, visto_em FROM precos_vistos WHERE interesse_id = $1 AND visto_em > now() - interval '90 days'
       ORDER BY preco, visto_em LIMIT 1`,
      [i.id],
    );
    const anterior = h.rows[0] ? { preco: Number(h.rows[0].preco), em: h.rows[0].visto_em } : null;
    if (menor !== null) await db.query("INSERT INTO precos_vistos (interesse_id, preco) VALUES ($1, $2)", [i.id, menor]);
    // Sem preço na oferta, avisa assim mesmo: o teto não tem como ser conferido.
    if (i.preco_max !== null && menor !== null && menor > i.preco_max) continue;
    const nova = await db.query(
      `INSERT INTO ofertas_avisadas (interesse_id, chave, chat_jid, texto, preco) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING`,
      [i.id, chaveDa(texto, menor), chatJid, texto.slice(0, 2000), menor],
    );
    if (nova.rowCount) bateram.push({ i, linha: comparacao(menor, anterior, i.preco_max, fuso) });
  }
  if (!bateram.length) return null;
  const corpo = texto.length > 700 ? `${texto.slice(0, 700)}…` : texto;
  // Um interesse: a régua dele. Mais de um: cada linha diz de qual é.
  const regua = bateram.length === 1 ? bateram[0].linha : bateram.map((b) => `#${b.i.id}: ${b.linha}`).join("\n");
  return `🛒 *Oferta* para ${bateram.map((b) => descreverInteresse(b.i)).join(", ")}, no ${grupo}:\n${regua}\n\n${corpo}`;
}

/** As últimas ofertas que bateram, para a lista de interesses mostrar o que já chegou. */
export async function ultimasOfertas(db: Db, limite = 5): Promise<{ termos: string; preco: number | null; texto: string; criado_em: Date }[]> {
  const r = await db.query<{ termos: string; preco: string | null; texto: string; criado_em: Date }>(
    `SELECT i.termos, o.preco, o.texto, o.criado_em FROM ofertas_avisadas o JOIN interesses i ON i.id = o.interesse_id
     ORDER BY o.criado_em DESC LIMIT $1`,
    [limite],
  );
  return r.rows.map((x) => ({ ...x, preco: x.preco === null ? null : Number(x.preco) }));
}

/** Interesses, grupos de promoção vigiados e as últimas ofertas: o "interesses" do chat e do MCP. */
export function textoDosInteresses(
  lista: Interesse[],
  grupos: string[],
  ultimas: { termos: string; preco: number | null; texto: string }[],
): string {
  return [
    "*Interesses*",
    ...(lista.length ? lista.map((i) => `• ${descreverInteresse(i)}`) : ["• nenhum (interesse <palavras> até <valor>)"]),
    "",
    "*Grupos de promoção vigiados*",
    ...(grupos.length ? grupos.map((g) => `• ${g}`) : ["• nenhum (promo <nome do grupo>)"]),
    ...(ultimas.length
      ? ["", "*Últimas que bateram*", ...ultimas.map((o) => `• ${o.termos}${o.preco ? ` — ${reais(o.preco)}` : ""}: ${o.texto.split("\n")[0].slice(0, 80)}`)]
      : []),
  ].join("\n");
}
