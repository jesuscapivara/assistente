import { createHmac, timingSafeEqual } from "node:crypto";
import { gravarEstado, lerEstado, type Db } from "./db.js";
import type { Microsoft } from "./ferramentas_microsoft.js";
import type { Google } from "./google.js";
import { urlRecusada } from "./webhook_saida.js";

/**
 * Arquivos pelo agente de qualquer cliente (claude.ai no celular, ChatGPT, Claude Code),
 * pedido do Lucas de 28/11/2026. Regra: nada fica guardado. A VM tem pouco disco.
 * - Baixar: link assinado de 15 min que puxa do WhatsApp na hora do clique, o conteúdo
 *   direto na resposta do MCP, ou salvar no Drive ou no OneDrive da pessoa.
 * - Enviar: o arquivo vem de um link de envio (a pessoa escolhe no celular), de uma URL
 *   pública, do Drive, do OneDrive ou em base64. Vive no máximo 30 min (tabela `anexos`) e
 *   some assim que a mensagem sai.
 */

export const MINUTOS_LINK_BAIXAR = 15;
export const MINUTOS_LINK_ENVIAR = 30;
/** Quanto um arquivo para enviar pode esperar o sim do dono antes de sumir. */
export const MINUTOS_ANEXO = 30;
/** Teto do que pode estar esperando envio ao mesmo tempo, por pessoa. */
export const LIMITE_ANEXOS_BYTES = 150 * 1024 * 1024;
export const LIMITE_ARQUIVO_BYTES = 64 * 1024 * 1024;

export interface Arquivo {
  buffer: Buffer;
  mimetype: string;
  nome: string;
}

// ─── Link assinado (sem token no cabeçalho: dá para abrir no celular) ────────────

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const deB64 = (s: string) => Buffer.from(s, "base64url").toString();

/** tipo b = baixar o arquivo da mensagem `ref`; e = página para mandar arquivo. */
export function assinarLink(segredo: string, tipo: "b" | "e", ref: string, minutos: number, agora = Date.now()): string {
  const exp = Math.floor(agora / 1000) + minutos * 60;
  const corpo = `${tipo}.${b64(ref)}.${exp}`;
  const sig = createHmac("sha256", segredo).update(corpo).digest("base64url").slice(0, 32);
  return `${corpo}.${sig}`;
}

export function conferirLink(segredo: string, token: string, agora = Date.now()): { tipo: "b" | "e"; ref: string } | null {
  const partes = token.split(".");
  if (partes.length !== 4) return null;
  const [tipo, ref, exp, sig] = partes;
  if (tipo !== "b" && tipo !== "e") return null;
  const esperado = createHmac("sha256", segredo).update(`${tipo}.${ref}.${exp}`).digest("base64url").slice(0, 32);
  const a = Buffer.from(sig);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) * 1000 < agora) return null;
  return { tipo, ref: deB64(ref) };
}

// ─── Onde salvar ──────────────────────────────────────────────────────────────

export interface Pastas {
  /** Para onde salvar_arquivo manda quando o agente não diz. */
  padrao?: "drive" | "onedrive";
  drive?: string;
  onedrive?: string;
  /** Pasta no computador do dono, para o agente que roda nele (Claude Code). */
  local?: string;
  /** Salva sozinho, na pasta padrão, todo arquivo que chegar nas conversas individuais. */
  automatico?: boolean;
}

export async function lerPastas(db: Db): Promise<Pastas> {
  try {
    return JSON.parse((await lerEstado(db, "pastas_arquivos")) ?? "{}") as Pastas;
  } catch {
    return {};
  }
}

export async function gravarPastas(db: Db, p: Pastas): Promise<void> {
  await gravarEstado(db, "pastas_arquivos", JSON.stringify(p));
}

/**
 * Número de processo no padrão CNJ (NNNNNNN-DD.AAAA.J.TR.OOOO), com ou sem pontuação, no primeiro
 * texto que tiver um. Devolve sempre formatado, para virar nome de pasta igual em todo arquivo do
 * mesmo processo (pedido do Douglas, 01/12/2026: documentos de processo organizados na nuvem).
 */
export function numeroDoProcesso(...textos: (string | null | undefined)[]): string | null {
  // Só espaço comum entre as partes (quebra de linha juntaria números de linhas diferentes).
  const re = /(?<!\d)(\d{7})[- ]?(\d{2})[. ]?(\d{4})[. ]?(\d)[. ]?(\d{2})[. ]?(\d{4})(?!\d)/g;
  for (const t of textos) {
    for (const m of t ? t.matchAll(re) : []) {
      // O dígito verificador (Res. CNJ 65/2008, módulo 97) separa processo de boleto, Pix ou telefone.
      if (digitoCnjConfere(m[1], m[2], m[3], m[4], m[5], m[6])) return `${m[1]}-${m[2]}.${m[3]}.${m[4]}.${m[5]}.${m[6]}`;
    }
  }
  return null;
}

/** NNNNNNN-DD.AAAA.J.TR.OOOO: 98 - (NNNNNNN AAAA J TR OOOO 00 mod 97) tem de dar DD. */
function digitoCnjConfere(n: string, dd: string, a: string, j: string, tr: string, o: string): boolean {
  const resto = BigInt(`${n}${a}${j}${tr}${o}00`) % 97n;
  return 98n - resto === BigInt(dd);
}

/**
 * Onde salvar um arquivo de processo quando o modelo de pasta não fala em `{processo}`: uma pasta
 * "Processos/<número>" dentro da raiz do modelo ("Teo/{contato}" → "Teo/Processos/<número>").
 */
export function modeloComProcesso(modelo: string): string {
  if (modelo.includes("{processo}")) return modelo;
  const raiz = modelo.split("/").filter(Boolean)[0] ?? "Teo";
  return `${raiz.includes("{") ? "Teo" : raiz}/Processos/{processo}`;
}

/** "Teo/{contato}/{tipo}" → "Teo/Bruno/documento". Barra no nome do contato não abre pasta. */
export function montarCaminho(modelo: string, v: { contato?: string; tipo?: string; ano?: string; mes?: string; processo?: string }): string {
  const limpo = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "sem nome";
  return modelo
    .replace(/\{contato\}/g, limpo(v.contato ?? "sem nome"))
    .replace(/\{tipo\}/g, limpo(v.tipo ?? "arquivo"))
    .replace(/\{ano\}/g, v.ano ?? "")
    .replace(/\{mes\}/g, v.mes ?? "")
    .replace(/\{processo\}/g, limpo(v.processo ?? "sem número"))
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean)
    .join("/");
}

// ─── Google Drive ─────────────────────────────────────────────────────────────

const DRIVE = "https://www.googleapis.com/drive/v3";
const PASTA = "application/vnd.google-apps.folder";

async function pastaDoDrive(g: Google, caminho: string): Promise<string> {
  let pai = "root";
  for (const nome of caminho.split("/").filter(Boolean)) {
    const q = `name = '${nome.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and mimeType = '${PASTA}' and '${pai}' in parents and trashed = false`;
    const r = await g.api<{ files?: { id: string }[] }>(`${DRIVE}/files?${new URLSearchParams({ q, fields: "files(id)", pageSize: "1" })}`);
    pai = r.files?.[0]?.id ?? (await g.api<{ id: string }>(`${DRIVE}/files`, { method: "POST", body: JSON.stringify({ name: nome, mimeType: PASTA, parents: [pai] }) })).id;
  }
  return pai;
}

export async function salvarNoDrive(g: Google, a: Arquivo, caminho: string): Promise<{ link: string; caminho: string }> {
  if (!g.bruto) throw new Error("o Google deste assistente não sobe arquivos");
  const pasta = await pastaDoDrive(g, caminho);
  const fronteira = `teo${Date.now().toString(36)}`;
  const meta = JSON.stringify({ name: a.nome, parents: [pasta] });
  const corpo = Buffer.concat([
    Buffer.from(`--${fronteira}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${fronteira}\r\nContent-Type: ${a.mimetype}\r\n\r\n`),
    a.buffer,
    Buffer.from(`\r\n--${fronteira}--`),
  ]);
  const r = await g.bruto("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${fronteira}` },
    body: new Uint8Array(corpo),
  });
  const j = (await r.json()) as { id: string; webViewLink?: string };
  return { link: j.webViewLink ?? `https://drive.google.com/file/d/${j.id}/view`, caminho: `${caminho}/${a.nome}` };
}

/** Arquivo do Drive; Docs, Planilhas e Apresentações vão como PDF. */
export async function baixarDoDrive(g: Google, id: string): Promise<Arquivo> {
  if (!g.bruto) throw new Error("o Google deste assistente não baixa arquivos");
  const meta = await g.api<{ name: string; mimeType: string; size?: string }>(`${DRIVE}/files/${encodeURIComponent(id)}?fields=name,mimeType,size`);
  if (Number(meta.size ?? 0) > LIMITE_ARQUIVO_BYTES) throw new Error("arquivo acima de 64 MB");
  const nativo = meta.mimeType.startsWith("application/vnd.google-apps.");
  const url = nativo
    ? `${DRIVE}/files/${encodeURIComponent(id)}/export?mimeType=application%2Fpdf`
    : `${DRIVE}/files/${encodeURIComponent(id)}?alt=media`;
  const r = await g.bruto(url);
  return {
    buffer: Buffer.from(await r.arrayBuffer()),
    mimetype: nativo ? "application/pdf" : meta.mimeType,
    nome: nativo && !meta.name.toLowerCase().endsWith(".pdf") ? `${meta.name}.pdf` : meta.name,
  };
}

// ─── OneDrive ─────────────────────────────────────────────────────────────────

/**
 * A pasta que a própria pessoa criou para o processo, em qualquer lugar do OneDrive dela: a que tem o
 * número no nome (o escopo Files.ReadWrite.All enxerga tudo; no Google, o drive.file não enxerga
 * pasta que o Teo não criou). Devolve o caminho a partir da raiz, ou null.
 */
export async function pastaDoProcessoNoOneDrive(ms: Microsoft, numero: string): Promise<{ id: string; nome: string } | null> {
  const so = (s: string) => s.replace(/\D/g, "");
  // A pessoa pode ter escrito o número formatado ou só os dígitos: procura dos dois jeitos.
  for (const q of [numero, so(numero)]) {
    const r = await ms.api<{ value?: { id?: string; name?: string; folder?: unknown }[] }>(
      `/me/drive/root/search(q='${encodeURIComponent(q)}')?$select=id,name,folder&$top=50`,
    );
    const pasta = (r.value ?? []).find((i) => i.folder && i.id && i.name && so(i.name).includes(so(numero)));
    if (pasta) return { id: pasta.id!, nome: pasta.name! };
  }
  return null;
}

const caminhoOneDrive = (c: string) => c.split("/").filter(Boolean).map(encodeURIComponent).join("/");

export async function salvarNoOneDrive(
  ms: Microsoft,
  a: Arquivo,
  caminho: string,
  /** A pasta que a pessoa já tem (pastaDoProcessoNoOneDrive): grava nela pelo id, onde ela estiver. */
  pastaId?: string,
): Promise<{ link: string; caminho: string }> {
  if (!ms.bruto) throw new Error("a Microsoft deste assistente não sobe arquivos");
  const alvo = pastaId
    ? `/me/drive/items/${encodeURIComponent(pastaId)}:/${encodeURIComponent(a.nome)}`
    : `/me/drive/root:/${caminhoOneDrive(`${caminho}/${a.nome}`)}`;
  let item: { webUrl?: string; name?: string };
  if (a.buffer.length <= 4 * 1024 * 1024) {
    // rename: na pasta de trabalho da pessoa, nunca substituir um arquivo que já está lá.
    item = (await (
      await ms.bruto(`${alvo}:/content?@microsoft.graph.conflictBehavior=rename`, { method: "PUT", headers: { "Content-Type": a.mimetype }, body: new Uint8Array(a.buffer) })
    ).json()) as { webUrl?: string; name?: string };
  } else {
    // Acima de 4 MB o Graph pede sessão de upload, em pedaços múltiplos de 320 KiB.
    const s = await ms.api<{ uploadUrl: string }>(`${alvo}:/createUploadSession`, {
      method: "POST",
      body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "rename" } }),
    });
    const PEDACO = 32 * 320 * 1024;
    let r: Response | null = null;
    for (let i = 0; i < a.buffer.length; i += PEDACO) {
      const parte = a.buffer.subarray(i, Math.min(i + PEDACO, a.buffer.length));
      r = await ms.bruto(s.uploadUrl, {
        method: "PUT",
        headers: { "Content-Length": String(parte.length), "Content-Range": `bytes ${i}-${i + parte.length - 1}/${a.buffer.length}` },
        body: new Uint8Array(parte),
      });
    }
    item = (await r!.json()) as { webUrl?: string; name?: string };
  }
  return { link: item.webUrl ?? "", caminho: `${caminho}/${item.name ?? a.nome}` };
}

/** Pelo id do item ou pelo caminho ("Documentos/proposta.pdf"). */
export async function baixarDoOneDrive(ms: Microsoft, ref: string): Promise<Arquivo> {
  if (!ms.bruto) throw new Error("a Microsoft deste assistente não baixa arquivos");
  const base = ref.includes("/") || ref.includes(".") ? `/me/drive/root:/${caminhoOneDrive(ref)}:` : `/me/drive/items/${encodeURIComponent(ref)}`;
  const meta = await ms.api<{ name: string; size?: number; file?: { mimeType?: string } }>(`${base}?$select=name,size,file`);
  if ((meta.size ?? 0) > LIMITE_ARQUIVO_BYTES) throw new Error("arquivo acima de 64 MB");
  const r = await ms.bruto(`${base}/content`);
  return { buffer: Buffer.from(await r.arrayBuffer()), mimetype: meta.file?.mimeType ?? "application/octet-stream", nome: meta.name };
}

// ─── URL pública ──────────────────────────────────────────────────────────────

/**
 * Baixa de um endereço público. O endereço vem do agente (e, por trás dele, pode vir de
 * uma mensagem de terceiro): só https, nada de rede interna, e cada redirecionamento é
 * conferido de novo.
 */
export async function baixarDeUrl(bruto: string, fetcher: typeof fetch = fetch): Promise<Arquivo> {
  let url = bruto.trim();
  for (let salto = 0; salto < 4; salto++) {
    const motivo = await urlRecusada(url);
    if (motivo) throw new Error(`endereço recusado: ${motivo}`);
    const r = await fetcher(url, { redirect: "manual", signal: AbortSignal.timeout(120_000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      url = new URL(r.headers.get("location")!, url).toString();
      continue;
    }
    if (!r.ok) throw new Error(`o endereço respondeu ${r.status}`);
    if (Number(r.headers.get("content-length") ?? 0) > LIMITE_ARQUIVO_BYTES) throw new Error("arquivo acima de 64 MB");
    const buffer = Buffer.from(await r.arrayBuffer());
    if (buffer.length > LIMITE_ARQUIVO_BYTES) throw new Error("arquivo acima de 64 MB");
    const disp = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(r.headers.get("content-disposition") ?? "")?.[1];
    const nome = decodeURIComponent(disp ?? new URL(url).pathname.split("/").pop() ?? "") || "arquivo";
    return { buffer, mimetype: (r.headers.get("content-type") ?? "application/octet-stream").split(";")[0].trim(), nome };
  }
  throw new Error("redirecionamentos demais");
}

// ─── Anexos temporários ───────────────────────────────────────────────────────

/**
 * Apaga o que passou do prazo (30 min) ou já saiu. Roda a cada minuto.
 * Anexo de rascunho agendado (pelo dono ou pela autonomia) espera a hora do envio, mais os
 * mesmos 30 min de folga: "manda amanhã às 6h com a prancha" (pedido do Lucas, 16/12/2026).
 * Desagendado, volta à regra dos 30 min contados da criação.
 */
export async function limparAnexos(db: Db): Promise<number> {
  const r = await db.query(
    `DELETE FROM anexos a WHERE a.criado_em < now() - make_interval(mins => $1)
          AND NOT EXISTS (SELECT 1 FROM rascunhos r WHERE r.anexo_id = a.id AND r.status = 'aguardando'
                            AND COALESCE(r.envio_dono_em, r.enviar_em) > now() - make_interval(mins => $1))
        OR NOT EXISTS (SELECT 1 FROM rascunhos r WHERE r.anexo_id = a.id AND r.status = 'aguardando')
           AND EXISTS (SELECT 1 FROM rascunhos r WHERE r.anexo_id = a.id)`,
    [MINUTOS_ANEXO],
  );
  return r.rowCount ?? 0;
}

/** null quando cabe; senão, o motivo. */
export async function cabeAnexo(db: Db, bytes: number): Promise<string | null> {
  if (bytes > LIMITE_ARQUIVO_BYTES) return "arquivo acima de 64 MB";
  const r = await db.query<{ total: string }>("SELECT COALESCE(sum(length(dados)), 0)::text AS total FROM anexos");
  if (Number(r.rows[0].total) + bytes > LIMITE_ANEXOS_BYTES) return "já há arquivos demais esperando envio; envie ou espere alguns minutos";
  return null;
}
