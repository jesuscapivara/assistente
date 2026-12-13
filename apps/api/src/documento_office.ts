/**
 * Texto dos arquivos que não são PDF (Lucas, 29/11/2026: "faz pro word e excel também, e
 * demais arquivos"). Sem modelo e sem biblioteca pesada: Word, Excel, PowerPoint e os do
 * LibreOffice são zip com XML dentro; RTF, HTML e texto puro se limpam na mão. O formato antigo
 * do Office (.doc, .xls, .ppt) é binário e fica de fora: o Teo pede a versão nova ou PDF.
 */
import { unzipSync, strFromU8 } from "fflate";
import { LIMITE_TEXTO_PDF, textoDoPdf } from "./documento.js";

export type Leitura = { texto: string; tipo: string } | { texto: ""; motivo: string };

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function entidades(t: string): string {
  return t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

function limpar(t: string, limite: number): string {
  const l = t.replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return l.length > limite ? `${l.slice(0, limite)}…` : l;
}

/**
 * Teto da leitura de documento. Qualquer contato (até um membro qualquer de grupo) manda arquivo,
 * e o texto é lido sozinho: sem teto, uma planilha de 1,5 MB com centenas de abas de 30 MB
 * descompactava gigabytes e derrubava todos os processos do container (auditoria de 13/12/2026).
 */
export const MAX_ARQUIVO_LIDO = 25 * 1024 * 1024;
const MAX_DESCOMPACTADO = 60 * 1024 * 1024;
const MAX_PARTES_DO_ZIP = 30;

/** Abre o zip lendo só os arquivos que interessam (o resto, como imagens, nem descompacta), com teto de total e de quantidade. */
function abrir(buffer: Buffer, quer: (nome: string) => boolean): Record<string, string> {
  let total = 0;
  let partes = 0;
  const z = unzipSync(new Uint8Array(buffer), {
    filter: (f) => {
      if (!quer(f.name) || f.originalSize >= 30_000_000) return false;
      // Passou do teto: o resto fica de fora (o começo do documento já dá a leitura).
      if (partes >= MAX_PARTES_DO_ZIP || total + f.originalSize > MAX_DESCOMPACTADO) return false;
      partes++;
      total += f.originalSize;
      return true;
    },
  });
  return Object.fromEntries(Object.entries(z).map(([n, d]) => [n, strFromU8(d)]));
}

const porNumero = (a: string, b: string) => Number(/(\d+)\.xml$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.xml$/.exec(b)?.[1] ?? 0);

function docx(buffer: Buffer): string {
  const f = abrir(buffer, (n) => n === "word/document.xml");
  const xml = f["word/document.xml"] ?? "";
  return entidades(
    xml
      .replace(/<w:tab\/>/g, "\t")
      .replace(/<w:br[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<\/w:tc>/g, "\t")
      .replace(/<[^>]+>/g, ""),
  );
}

/** Coluna "AB" → índice 27. */
function coluna(ref: string): number {
  let n = 0;
  for (const c of ref.replace(/\d+/g, "")) n = n * 26 + (c.charCodeAt(0) - 64);
  return n;
}

function xlsx(buffer: Buffer): string {
  const f = abrir(buffer, (n) => n === "xl/sharedStrings.xml" || n === "xl/workbook.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const compartilhadas = [...(f["xl/sharedStrings.xml"] ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    entidades([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")),
  );
  const nomes = [...(f["xl/workbook.xml"] ?? "").matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => entidades(m[1]));
  const abas = Object.keys(f).filter((n) => n.startsWith("xl/worksheets/")).sort(porNumero);
  const saida: string[] = [];
  abas.forEach((aba, i) => {
    saida.push(`## ${nomes[i] ?? `Aba ${i + 1}`}`);
    for (const linha of f[aba].matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const celulas: string[] = [];
      for (const c of linha[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1];
        const corpo = c[2] ?? "";
        const ref = /r="([A-Z]+)\d+"/.exec(attrs)?.[1];
        const tipo = /t="(\w+)"/.exec(attrs)?.[1];
        const v = /<v>([\s\S]*?)<\/v>/.exec(corpo)?.[1];
        let valor = "";
        if (tipo === "s" && v !== undefined) valor = compartilhadas[Number(v)] ?? "";
        else if (tipo === "inlineStr") valor = entidades([...corpo.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(""));
        else if (v !== undefined) valor = entidades(v);
        if (!valor) continue;
        const pos = ref ? coluna(ref) - 1 : celulas.length;
        while (celulas.length < pos) celulas.push("");
        celulas[pos] = valor.replace(/\s+/g, " ");
      }
      if (celulas.some(Boolean)) saida.push(celulas.join(" | "));
    }
  });
  return saida.join("\n");
}

function pptx(buffer: Buffer): string {
  const f = abrir(buffer, (n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  return Object.keys(f)
    .sort(porNumero)
    .map((s, i) => `## Slide ${i + 1}\n${entidades(f[s].replace(/<\/a:p>/g, "\n").replace(/<[^>]+>/g, ""))}`)
    .join("\n");
}

function odf(buffer: Buffer): string {
  const f = abrir(buffer, (n) => n === "content.xml");
  return entidades(
    (f["content.xml"] ?? "")
      .replace(/<text:tab\/>/g, "\t")
      .replace(/<text:line-break\/>/g, "\n")
      .replace(/<\/(text:p|text:h)>/g, "\n")
      .replace(/<\/table:table-cell>/g, " | ")
      .replace(/<\/table:table-row>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  );
}

function rtf(t: string): string {
  return t
    .replace(/\\'([0-9a-f]{2})/gi, (_, h: string) => Buffer.from([parseInt(h, 16)]).toString("latin1"))
    .replace(/\\u(-?\d+)\??/g, (_, n: string) => String.fromCharCode((Number(n) + 65536) % 65536))
    .replace(/\\(par|line)\b ?/g, "\n")
    .replace(/\{\\\*[^{}]*\}/g, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "");
}

function html(t: string): string {
  return entidades(
    t
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  );
}

function listaDoZip(buffer: Buffer): string {
  const nomes: string[] = [];
  unzipSync(new Uint8Array(buffer), {
    filter: (f) => {
      if (!f.name.endsWith("/")) nomes.push(f.name);
      return false;
    },
  });
  return `Arquivos dentro (${nomes.length}):\n${nomes.slice(0, 60).join("\n")}${nomes.length > 60 ? "\n…" : ""}`;
}

/** Texto de qualquer arquivo que dê para ler; o motivo, quando não der. */
export async function textoDoArquivo(nome: string, mime: string, buffer: Buffer, limite = LIMITE_TEXTO_PDF): Promise<Leitura> {
  const ext = /\.([a-z0-9]+)$/i.exec(nome)?.[1]?.toLowerCase() ?? "";
  const m = mime.toLowerCase();
  if (buffer.length > MAX_ARQUIVO_LIDO) return { texto: "", motivo: "Arquivo grande demais para eu ler por dentro (acima de 25 MB): guardei, mas não li." };
  try {
    if (ext === "pdf" || m.includes("pdf")) {
      const t = await textoDoPdf(buffer, limite);
      return t ? { texto: t, tipo: "PDF" } : { texto: "", motivo: "Parece um PDF escaneado: não consegui ler o texto dele." };
    }
    const lido: [string, string] | null =
      ext === "docx" || ext === "docm" || m.includes("wordprocessingml")
        ? [docx(buffer), "Word"]
        : ext === "xlsx" || ext === "xlsm" || m.includes("spreadsheetml")
          ? [xlsx(buffer), "planilha"]
          : ext === "pptx" || m.includes("presentationml")
            ? [pptx(buffer), "apresentação"]
            : ["odt", "ods", "odp"].includes(ext) || m.includes("opendocument")
              ? [odf(buffer), "documento do LibreOffice"]
              : ext === "rtf" || m.includes("rtf")
                ? [rtf(buffer.toString("latin1")), "RTF"]
                : ["html", "htm"].includes(ext) || m.includes("html")
                  ? [html(buffer.toString("utf8")), "página"]
                  : ext === "zip" || m.includes("zip")
                    ? [listaDoZip(buffer), "zip"]
                    : ["txt", "csv", "tsv", "md", "json", "xml", "vcf", "log", "eml", "yaml", "yml"].includes(ext) || m.startsWith("text/")
                      ? [buffer.toString("utf8"), "texto"]
                      : null;
    if (lido) {
      const t = limpar(lido[0], limite);
      return t ? { texto: t, tipo: lido[1] } : { texto: "", motivo: "Abri, mas está sem texto dentro." };
    }
    if (["doc", "xls", "ppt"].includes(ext))
      return { texto: "", motivo: "É o formato antigo do Office, que eu não leio. Salvando como .docx, .xlsx, .pptx ou PDF eu leio." };
    if (["dwg", "dxf", "rvt", "ifc", "skp"].includes(ext)) return { texto: "", motivo: "Arquivo de projeto (CAD/BIM): guardei, mas não leio por dentro. Um PDF da prancha eu leio." };
    return { texto: "", motivo: "Esse tipo de arquivo eu ainda não leio por dentro; em PDF, Word ou Excel eu leio." };
  } catch {
    return { texto: "", motivo: "Não consegui abrir: o arquivo pode estar corrompido ou protegido por senha." };
  }
}
