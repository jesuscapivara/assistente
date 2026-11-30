/**
 * Quem é o cliente do dono numa publicação do DJEN, pelo cabeçalho do próprio ato.
 *
 * O teor quase sempre abre com as partes e o advogado de cada lado ("AGRAVADO : GD TENORIO …
 * ADVOGADO : MARCOS DOUGLAS …", "REQUERENTE: W. A. J. Advogado(s) do reclamante: MARCOS …").
 * A parte cujo rótulo vem logo antes do nome do dono é o cliente; as do outro polo são a parte
 * contrária. Sem o nome do dono no texto, fica o `destinatarios` da API (quem foi intimado pela OAB
 * dele, que costuma ser o cliente). Tudo é regra sobre texto, sem IA; na dúvida, não afirma.
 */
import type { ItemDjen } from "./djen.js";

type Polo = "A" | "P";

const ROTULOS: [RegExp, Polo][] = [
  [/AUTOR(?:\(A\)|A|ES|AS)?/, "A"],
  [/REQUERENTES?/, "A"],
  [/DEMANDANTES?/, "A"],
  [/RECLAMANTES?/, "A"],
  [/EXEQUENTES?/, "A"],
  [/EMBARGANTES?/, "A"],
  [/AGRAVANTES?/, "A"],
  [/APELANTES?/, "A"],
  [/RECORRENTES?/, "A"],
  [/IMPETRANTES?/, "A"],
  [/INVENTARIANTE/, "A"],
  [/POLO ATIVO/, "A"],
  [/R[ÉE]U(?:\(R[ÉE]\)|S)?/, "P"],
  [/REQUERID[OA](?:\(A\))?S?/, "P"],
  [/DEMANDAD[OA](?:\(A\))?S?/, "P"],
  [/RECLAMAD[OA](?:\(A\))?S?/, "P"],
  [/EXECUTAD[OA](?:\(A\))?S?/, "P"],
  [/EMBARGAD[OA](?:\(A\))?S?/, "P"],
  [/AGRAVAD[OA](?:\(A\))?S?/, "P"],
  [/APELAD[OA](?:\(A\))?S?/, "P"],
  [/RECORRID[OA](?:\(A\))?S?/, "P"],
  [/IMPETRAD[OA](?:\(A\))?S?/, "P"],
  [/POLO PASSIVO/, "P"],
];

// String.raw: num template comum, "\s" vira só "s" e o regex deixa de achar o rótulo.
const RE_ROTULO = new RegExp(
  String.raw`(?<![A-Za-zÀ-ÿ])(REPRESENTANTES\s+)?(${ROTULOS.map(([r]) => r.source).join("|")})\s*:\s*`,
  "g",
);

/** Onde o nome de uma parte termina: advogado, outro rótulo, o ato, a data ou o fim do cabeçalho. */
const FIM_DO_NOME =
  /\s(?:Advogad|ADVOGAD|PROCURADOR|REPRESENTANTE|Representante|INTIMAÇÃO|INTIMACAO|SENTENÇA|DECISÃO|DESPACHO|ACÓRDÃO|ATO ORDINAT|CERTIDÃO|EDITAL|Vistos|VISTOS|Trata-se|Processo|PROCESSO|CLASSE|ASSUNTO|[A-ZÁ-Ú]{3,}(?:\s[A-ZÁ-Ú]{2,})*,\s\d{1,2}\sde\s)|\s-\s[A-Z]{2}\d|\s\(\d+\)/;

export interface PartesDoAto {
  /** O cliente do dono (os nomes da parte que ele representa). */
  cliente: string[];
  poloCliente: Polo | null;
  /** A parte contrária. */
  contra: string[];
  /** De onde veio: o cabeçalho do ato ("texto") ou só a lista de intimados da API. */
  fonte: "texto" | "intimados" | null;
}

interface Ocorrencia {
  inicio: number;
  polo: Polo;
  nomes: string[];
  representante: boolean;
}

function separarNomes(trecho: string): string[] {
  return trecho
    .split(/\s*,\s*(?![^()]*\))|\s+e\s+(?=[A-ZÁ-Ú]{2})/)
    .map((n) => n.replace(/\s*-\s*(ME|EPP)\b/, " $1").replace(/(?<!\b[A-Z])[\s.;:-]+$/, "").trim())
    .filter((n) => n.length >= 3 && n.length <= 120 && !/^(LTDA|ME|EPP|S\/A)$/i.test(n));
}

export function ocorrencias(cabecalho: string): Ocorrencia[] {
  const lista: Ocorrencia[] = [];
  RE_ROTULO.lastIndex = 0;
  for (let m = RE_ROTULO.exec(cabecalho); m; m = RE_ROTULO.exec(cabecalho)) {
    const rotulo = m[2];
    const polo = ROTULOS.find(([r]) => new RegExp(`^${r.source}$`).test(rotulo))?.[1];
    if (!polo) continue;
    const resto = cabecalho.slice(m.index + m[0].length, m.index + m[0].length + 400);
    const fim = resto.search(FIM_DO_NOME);
    const proximo = resto.search(new RegExp(RE_ROTULO.source));
    const corte = Math.min(...[fim, proximo, 300].filter((x) => x >= 0));
    lista.push({ inicio: m.index, polo, nomes: separarNomes(resto.slice(0, corte)), representante: Boolean(m[1]) });
  }
  return lista;
}

/** O nome do dono como vem no cabeçalho: os nomes dos advogados da OAB dele em `destinatarioadvogados`. */
function posicaoDoDono(cabecalho: string, item: ItemDjen, numeroOab: string): number {
  const nomes = (item.destinatarioadvogados ?? [])
    .map((d) => d.advogado)
    .filter((a) => a && String(a.numero_oab ?? "").replace(/\D/g, "") === numeroOab.replace(/\D/g, ""))
    .map((a) => String(a!.nome ?? "").trim().toUpperCase())
    .filter((n) => n.length >= 5);
  const alto = cabecalho.toUpperCase();
  let pos = -1;
  for (const n of new Set(nomes)) {
    const p = alto.indexOf(n);
    if (p >= 0 && (pos < 0 || p < pos)) pos = p;
  }
  // Sem o nome, a inscrição ("PE033226", "PE 33.226").
  if (pos < 0) {
    const num = numeroOab.replace(/\D/g, "").replace(/^0+/, "");
    const m = alto.match(new RegExp(String.raw`[A-Z]{2}\s*0*${num.split("").join(String.raw`\.?`)}\b`));
    if (m?.index !== undefined) pos = m.index;
  }
  return pos;
}

export function partesDoAto(item: ItemDjen, numeroOab: string, textoLimpo: string): PartesDoAto {
  const cabecalho = textoLimpo.replace(/\s+/g, " ").slice(0, 2500);
  const todas = ocorrencias(cabecalho);
  const pos = posicaoDoDono(cabecalho, item, numeroOab);
  if (pos >= 0) {
    // O rótulo de parte mais perto antes do nome do dono. "REPRESENTANTES POLO PASSIVO: fulano" diz o polo direto.
    const antes = todas.filter((o) => o.inicio < pos);
    const ultimo = antes.at(-1);
    if (ultimo) {
      const polo = ultimo.polo;
      const doLado = ultimo.representante
        ? todas.filter((o) => o.polo === polo && !o.representante).flatMap((o) => o.nomes)
        : ultimo.nomes;
      const contra = todas.filter((o) => o.polo !== polo && !o.representante).flatMap((o) => o.nomes);
      if (doLado.length) return { cliente: [...new Set(doLado)], poloCliente: polo, contra: [...new Set(contra)], fonte: "texto" };
    }
  }
  // Sem achar no texto: quem a API diz que foi intimado.
  const ds = Array.isArray((item as { destinatarios?: unknown }).destinatarios)
    ? (item as unknown as { destinatarios: { nome?: string; polo?: string }[] }).destinatarios
    : [];
  const intimados = ds.map((d) => String(d?.nome ?? "").replace(/^\s*\d+\s*[.)-]\s*/, "").replace(/\s*\([^)]*\)\s*$/, "").trim()).filter(Boolean);
  if (!intimados.length) return { cliente: [], poloCliente: null, contra: [], fonte: null };
  const polos = new Set(ds.map((d) => String(d?.polo ?? "").toUpperCase()));
  const polo = polos.size === 1 && (polos.has("A") || polos.has("P")) ? ([...polos][0] as Polo) : null;
  const contra = polo ? todas.filter((o) => o.polo !== polo && !o.representante).flatMap((o) => o.nomes) : [];
  return { cliente: [...new Set(intimados)], poloCliente: polo, contra: [...new Set(contra)], fonte: "intimados" };
}

/** O trecho do ato depois do cabeçalho (endereço do fórum, partes e advogados não dizem nada). */
export function trechoDoAto(textoLimpo: string): string {
  const t = textoLimpo.replace(/\s+/g, " ");
  const inicioAto = t.search(
    /(?:INTIMAÇÃO|INTIMACAO|SENTENÇA|DECISÃO|DESPACHO|ACÓRDÃO|ATO ORDINATÓRIO|CERTIDÃO|EDITAL|PAUTA DE JULGAMENTO|Vistos|VISTOS|Trata-se|Ante o exposto)(?![a-zá-ú])/,
  );
  let s = inicioAto > 0 ? t.slice(inicioAto) : t;
  // A fórmula de praxe da intimação não diz nada; o que importa é o que vem depois.
  s = s.replace(/^Por ordem d[oa]\(?a?\)?\s.*?,\s*(?=fica)/i, "");
  s = s.replace(/Por ordem d[oa]\(a\)\s+Exm[oa]\(a\)\.?\s+Dr\(a\)\.?\s+Juiz\(a\)\s+de\s+Direito\s+d[ae]\s+[^,]{3,120},\s*/i, "");
  return s.trim();
}
