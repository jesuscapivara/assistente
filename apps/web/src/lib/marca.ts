/**
 * Marca da instância no web (white-label por configuração, 29/11/2026). Mesmo papel do
 * `apps/api/src/marca.ts`, lido das NEXT_PUBLIC_MARCA_*: o build do web acontece na VM, com o
 * `.env` dela, e o Next grava estes valores no código (servidor e navegador). Sem nenhuma
 * variável, tudo fica como o KoreOS Teo de sempre.
 *
 * Os acessos são literais (`process.env.NEXT_PUBLIC_X`) de propósito: é só assim que o Next
 * troca pelo valor no build.
 */

const ligado = (v: string | undefined, padrao: boolean) => {
  const t = (v ?? "").trim();
  return t ? !/^(0|nao|não|false|off)$/i.test(t) : padrao;
};
const texto = (v: string | undefined, padrao: string) => (v && v.trim() ? v.trim() : padrao);

/** Pasta dos desenhos da marca (`/marcas/<id>`), ou vazio quando é o Teo ou a pasta não existe (next.config.ts). */
const pasta = texto(process.env.NEXT_PUBLIC_MARCA_PASTA, "");

export const MARCA = {
  id: texto(process.env.NEXT_PUBLIC_MARCA_ID, "teo"),
  /** "o Teo": os textos dizem "o"/"do", então o nome é tratado no masculino. */
  nome: texto(process.env.NEXT_PUBLIC_MARCA_NOME, "Teo"),
  nomeCompleto: texto(process.env.NEXT_PUBLIC_MARCA_NOME_COMPLETO, "KoreOS Teo"),
  descricao: texto(process.env.NEXT_PUBLIC_MARCA_DESCRICAO, "Seu assistente no WhatsApp"),
  /** Integrações, links e menções ao KoreOS (e o limão, que é a marca do KoreOS). */
  koreos: ligado(process.env.NEXT_PUBLIC_MARCA_KOREOS, true),
  /** Landing, termos, privacidade, reembolso e FAQ. Sem site, a raiz leva a /entrar. */
  site: ligado(process.env.NEXT_PUBLIC_MARCA_SITE, true),
  /** Acento da marca no tema claro e no escuro. Vazio: o acento Kore (lima/oliva). */
  cor: texto(process.env.NEXT_PUBLIC_MARCA_COR, ""),
  corEscuro: texto(process.env.NEXT_PUBLIC_MARCA_COR_ESCURO, ""),
  /** Cor de fundo do aplicativo instalado (manifesto). */
  fundo: texto(process.env.NEXT_PUBLIC_MARCA_FUNDO, "#141820"),
  /** Desenhos próprios? Sem pasta, ficam os do Teo. */
  propria: Boolean(pasta),
  logoClaro: pasta ? `${pasta}/logo-claro.svg` : "/logos/kore-logo-on-light.svg",
  logoEscuro: pasta ? `${pasta}/logo-escuro.svg` : "/logos/kore-logo-on-dark.svg",
  simbolo: pasta ? `${pasta}/simbolo.svg` : "/logos/kore-simbolo.svg",
  icone192: pasta ? `${pasta}/icone-192.png` : "/icone-192.png",
  icone512: pasta ? `${pasta}/icone-512.png` : "/icone-512.png",
  apple: pasta ? `${pasta}/apple-icone.png` : "/apple-icone.png",
} as const;

/**
 * As variáveis do acento no <html> (a paleta do kore.css, `data-palette`), ou nada quando a
 * marca não tem cor própria: o Teo fica com a Marca Limão.
 */
export function estiloDaMarca(): { palette?: string; style?: Record<string, string> } {
  if (!MARCA.cor) return {};
  const claro = MARCA.cor;
  const escuro = MARCA.corEscuro || MARCA.cor;
  return {
    palette: MARCA.id,
    style: {
      "--kore-accent-fill-claro": claro,
      "--kore-accent-text-claro": claro,
      "--kore-accent-soft-claro": `color-mix(in srgb, ${claro} 10%, white)`,
      "--kore-accent-fill-escuro": escuro,
      "--kore-accent-text-escuro": escuro,
      "--kore-accent-soft-escuro": `color-mix(in srgb, ${escuro} 18%, black)`,
      "--marca-limao": claro,
    },
  };
}
