import { Resvg } from "@resvg/resvg-js";
import jpeg from "jpeg-js";

/**
 * Foto de grupo do WhatsApp: o servidor só aceita JPEG, e a foto aparece quadrada.
 * Sem biblioteca de imagem no projeto, o resvg (já usado nos cards) recorta e reduz a
 * imagem embutida num SVG quadrado, e o jpeg-js (JS puro, sem binário nativo) codifica.
 */
export const LADO_FOTO = 640;
/**
 * Tipo pela assinatura do arquivo, não pelo mimetype declarado: o resvg não reclama de imagem
 * que não consegue ler, desenha o quadrado em branco, e o grupo ficaria com foto branca.
 */
function tipoDaImagem(d: Buffer): string | null {
  if (d.length > 3 && d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff) return "image/jpeg";
  if (d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (d.subarray(0, 4).toString("latin1") === "GIF8") return "image/gif";
  if (d.subarray(0, 4).toString("latin1") === "RIFF" && d.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

export function fotoDeGrupo(dados: Buffer, mimetype: string): Buffer {
  const tipo = tipoDaImagem(dados);
  if (!tipo) throw new Error(`a foto do grupo precisa ser imagem JPEG, PNG, GIF ou WebP (veio ${mimetype || "sem tipo"})`);
  // slice: preenche o quadrado e corta as sobras pelo centro, como o próprio WhatsApp faz.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${LADO_FOTO}" height="${LADO_FOTO}">` +
    `<rect width="100%" height="100%" fill="#ffffff"/>` +
    `<image width="${LADO_FOTO}" height="${LADO_FOTO}" preserveAspectRatio="xMidYMid slice" xlink:href="data:${tipo};base64,${dados.toString("base64")}"/>` +
    `</svg>`;
  const img = new Resvg(svg, { fitTo: { mode: "original" } }).render();
  if (img.width !== LADO_FOTO || img.height !== LADO_FOTO) throw new Error("não consegui ler a imagem");
  return Buffer.from(jpeg.encode({ data: Buffer.from(img.pixels), width: img.width, height: img.height }, 85).data);
}
