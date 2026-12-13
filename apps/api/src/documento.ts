import { getDocumentProxy } from "unpdf";

/**
 * Texto dos PDFs que chegam nas conversas (propostas, termos, memoriais): sem ele, o
 * assistente só guarda o nome do arquivo e a busca não acha "qual proposta tinha o valor
 * X". Sem modelo: o PDF digital já tem o texto; o escaneado volta vazio e fica como estava.
 */

/** O documento é PDF pelo nome do arquivo, que é o que a mensagem gravada guarda. */
export function ehPdf(texto: string): boolean {
  return /\[arquivo: [^\]]*\.pdf\]/i.test(texto);
}

/** Dá para ler o texto (PDF, Office, LibreOffice, RTF, texto): `documento_office.ts`. */
export function ehLegivel(texto: string): boolean {
  return /\[arquivo: [^\]]*\.(pdf|docx|docm|xlsx|xlsm|pptx|odt|ods|odp|rtf|txt|csv|md|html?)\]/i.test(texto);
}

/** Cabe na conversa sem pesar na leitura: o começo do documento é o que identifica. */
export const LIMITE_TEXTO_PDF = 3000;
/** Páginas lidas no máximo, mesmo com limite de texto alto. */
const MAX_PAGINAS_PDF = 60;

export async function textoDoPdf(buffer: Buffer, limite = LIMITE_TEXTO_PDF): Promise<string> {
  // verbosity 0: só erro. A fonte torta ("Warning: TT: undefined function") ia ao stderr a cada página e
  // enchia o registro (mais de 180 avisos em 10 dias), sem mudar o texto lido.
  const pdf = await getDocumentProxy(new Uint8Array(buffer), { verbosity: 0 });
  // Página a página, parando no limite: um PDF de milhares de páginas não é lido inteiro para
  // aproveitar só o começo (auditoria de 13/12/2026).
  const partes: string[] = [];
  let lidos = 0;
  for (let p = 1; p <= Math.min(pdf.numPages, MAX_PAGINAS_PDF) && lidos < limite * 2; p++) {
    const pagina = await pdf.getPage(p);
    const conteudo = await pagina.getTextContent();
    const t = conteudo.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
    partes.push(t);
    lidos += t.length;
  }
  const text = partes.join("\n");
  const limpo = text.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").replace(/\n{2,}/g, "\n").trim();
  return limpo.length > limite ? `${limpo.slice(0, limite)}…` : limpo;
}
