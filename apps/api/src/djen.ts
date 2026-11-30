/**
 * DJEN (Diário de Justiça Eletrônico Nacional, CNJ) pela API pública do Comunica PJe, sem login:
 * `GET https://comunicaapi.pje.jus.br/api/v1/comunicacao`. Só leitura: nada aqui dá ciência,
 * peticiona ou entra em sistema de tribunal, e nada calcula prazo (o dono usa outra ferramenta
 * para isso; aqui só se avisa o que saiu).
 *
 * Adaptado do cliente testado do assistente do Douglas (assistente-wt/src/processos/djen.ts),
 * sem o módulo de prazos e calendário.
 *
 * O CNJ limita por IP (observado: 20 por janela, com `x-ratelimit-*`), pede para esperar 1 minuto
 * depois de um 429 e trata como abuso usar vários IPs. Por isso todo pedido passa por uma fila só:
 * no máximo `porMinuto` por 60 s, um de cada vez, e 60 s de espera no 429.
 */

/** Um item da consulta, como vem da API (o que o Teo usa; o resto fica no bruto). */
export interface ItemDjen {
  id: number;
  hash: string;
  data_disponibilizacao: string;
  siglaTribunal?: string;
  tipoComunicacao?: string;
  nomeOrgao?: string;
  texto?: string;
  numero_processo?: string;
  numeroprocessocommascara?: string;
  link?: string | null;
  tipoDocumento?: string;
  nomeClasse?: string;
  ativo?: boolean;
  motivo_cancelamento?: string | null;
  data_cancelamento?: string | null;
  destinatarioadvogados?: { advogado?: { nome?: string; numero_oab?: string; uf_oab?: string } }[];
  [campo: string]: unknown;
}

export interface ConsultaDjen {
  numeroOab?: string;
  ufOab?: string;
  numeroProcesso?: string;
  /** "AAAA-MM-DD". */
  dataInicio?: string;
  dataFim?: string;
}

export interface ResultadoDjen {
  itens: ItemDjen[];
  /** O `count` da API (vem 10000 quando estoura o teto). */
  total: number;
  /** Parou antes do fim (teto de páginas). */
  truncado: boolean;
}

export interface Djen {
  consultar(q: ConsultaDjen, opts?: { maxPaginas?: number }): Promise<ResultadoDjen>;
}

/** Falha do DJEN: `status` 0 é rede ou tempo esgotado (o DJEN não respondeu). */
export class ErroDjen extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ErroDjen";
  }
}

export const BASE_DJEN = "https://comunicaapi.pje.jus.br/api/v1";
const POR_PAGINA = 100;

/** Os parâmetros na forma da API (as datas têm outro nome lá). */
export function urlDaConsulta(q: ConsultaDjen, pagina: number, base = BASE_DJEN): string {
  const p = new URLSearchParams();
  if (q.numeroOab) p.set("numeroOab", q.numeroOab);
  if (q.ufOab) p.set("ufOab", q.ufOab);
  if (q.numeroProcesso) p.set("numeroProcesso", q.numeroProcesso.replace(/\D/g, ""));
  if (q.dataInicio) p.set("dataDisponibilizacaoInicio", q.dataInicio);
  if (q.dataFim) p.set("dataDisponibilizacaoFim", q.dataFim);
  p.set("itensPorPagina", String(POR_PAGINA));
  p.set("pagina", String(pagina));
  return `${base}/comunicacao?${p}`;
}

export function criarDjen(
  opts: {
    fetcher?: typeof fetch;
    porMinuto?: number;
    /** Espera injetável nos testes. */
    dormir?: (ms: number) => Promise<void>;
    agora?: () => number;
    base?: string;
    timeoutMs?: number;
    log?: (o: object, t: string) => void;
  } = {},
): Djen {
  const fetcher = opts.fetcher ?? fetch;
  const porMinuto = opts.porMinuto ?? 15;
  const dormir = opts.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const agora = opts.agora ?? Date.now;
  const base = opts.base ?? BASE_DJEN;
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const marcas: number[] = [];
  let fila: Promise<unknown> = Promise.resolve();

  /** Espera a vez na janela de 60 s. */
  async function vez(): Promise<void> {
    for (;;) {
      const t = agora();
      while (marcas.length && t - marcas[0] >= 60_000) marcas.shift();
      if (marcas.length < porMinuto) {
        marcas.push(t);
        return;
      }
      await dormir(60_000 - (t - marcas[0]) + 50);
    }
  }

  /** Um GET pela fila, com 3 tentativas depois de 429 (60 s cada). */
  function obter(url: string): Promise<unknown> {
    const tarefa = fila.then(async () => {
      for (let tentativa = 0; ; tentativa++) {
        await vez();
        let res: Response;
        try {
          res = await fetcher(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
        } catch (err) {
          throw new ErroDjen(`DJEN sem resposta: ${String(err).slice(0, 160)}`, 0);
        }
        if (res.status === 429) {
          if (tentativa >= 3) throw new ErroDjen("DJEN recusou por excesso de pedidos (429) depois de esperar", 429);
          opts.log?.({ tentativa }, "DJEN respondeu 429: esperando 1 minuto");
          await dormir(60_000);
          continue;
        }
        // 404 é "nada encontrado" em alguns caminhos; a consulta de comunicações devolve 200 vazia.
        if (res.status === 404) return null;
        if (!res.ok) throw new ErroDjen(`DJEN respondeu ${res.status}`, res.status);
        return res.json();
      }
    });
    // A fila segue mesmo se este pedido falhar.
    fila = tarefa.catch(() => undefined);
    return tarefa;
  }

  return {
    async consultar(q, o = {}) {
      const maxPaginas = o.maxPaginas ?? 10;
      const itens: ItemDjen[] = [];
      let total = 0;
      for (let pagina = 1; pagina <= maxPaginas; pagina++) {
        const j = (await obter(urlDaConsulta(q, pagina, base))) as { count?: number; items?: ItemDjen[] } | null;
        const lote = Array.isArray(j?.items) ? j!.items : [];
        total = Number(j?.count ?? lote.length) || 0;
        itens.push(...lote);
        if (lote.length < POR_PAGINA || itens.length >= total) return { itens, total, truncado: false };
      }
      return { itens, total, truncado: itens.length < total };
    },
  };
}

const ENTIDADES: Record<string, string> = {
  Aacute: "Á", aacute: "á", Acirc: "Â", acirc: "â", Atilde: "Ã", atilde: "ã", Agrave: "À", agrave: "à",
  Eacute: "É", eacute: "é", Ecirc: "Ê", ecirc: "ê", Iacute: "Í", iacute: "í", Oacute: "Ó", oacute: "ó",
  Ocirc: "Ô", ocirc: "ô", Otilde: "Õ", otilde: "õ", Uacute: "Ú", uacute: "ú", Uuml: "Ü", uuml: "ü",
  Ccedil: "Ç", ccedil: "ç", ordm: "º", ordf: "ª", sect: "§", deg: "°", ndash: "–", mdash: "—",
  laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", hellip: "…",
};

/** O teor sem HTML (alguns tribunais mandam o texto com tags). */
export function textoLimpo(texto: string | undefined | null): string {
  return (texto ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    // Alguns tribunais (o eproc do TJSP) mandam os acentos como entidade HTML.
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTIDADES[n] ?? m)
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d)))
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/** Cancelada pelo tribunal: o teor vira o motivo, e estes campos mudam. */
export function cancelada(item: ItemDjen): boolean {
  return Boolean(item.data_cancelamento || item.motivo_cancelamento || item.ativo === false);
}

/**
 * Texto do tribunal que vai na mensagem ao dono: uma linha, curta, sem link, sem marcação que
 * quebre o Markdown e sem nada que se leia como comando do Teo ("ok 12", "feito 3"). O teor vem de
 * fora (tribunal, e de quem peticionou antes): é dado, nunca instrução, e a mensagem fica no
 * diálogo, que o agente lê depois.
 */
export function saidaSegura(s: string | null | undefined, max: number): string {
  const t = (s ?? "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[*_`~[\]]/g, "")
    .replace(/\b(ok|envia|descarta|veta|ajusta|confirma|feito|ignora|resolvi|adia|responde|cobra|fora|volta|esquece|autonomia)\s+#?[a-z]?\d+\b/gi, "[…]")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

// ─── Número CNJ (Res. CNJ 65/2008): NNNNNNN-DD.AAAA.J.TR.OOOO ───────────────────────────────

/** Só os 20 dígitos, ou null se não houver 20. */
export function soDigitos(numero: string): string | null {
  const d = numero.replace(/\D/g, "");
  return d.length === 20 ? d : null;
}

/** "1117369-18.2025.8.11.0041". */
export function formatarCnj(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  if (d.length !== 20) return digitos;
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16, 20)}`;
}

/** O número com máscara: o da API, ou montado dos dígitos. */
export function processoDe(item: ItemDjen): string {
  if (item.numeroprocessocommascara) return item.numeroprocessocommascara;
  const d = soDigitos(String(item.numero_processo ?? ""));
  return d ? formatarCnj(d) : String(item.numero_processo ?? "sem número");
}

const UF_ESTADUAL: Record<string, string> = {
  "01": "AC", "02": "AL", "03": "AP", "04": "AM", "05": "BA", "06": "CE", "07": "DF", "08": "ES", "09": "GO",
  "10": "MA", "11": "MT", "12": "MS", "13": "MG", "14": "PA", "15": "PB", "16": "PR", "17": "PE", "18": "PI",
  "19": "RJ", "20": "RN", "21": "RS", "22": "RO", "23": "RR", "24": "SC", "25": "SE", "26": "SP", "27": "TO",
};
const UFS = new Set(Object.values(UF_ESTADUAL));

/** TRT de uma UF só; os que juntam duas (8, 10, 11, 14) ficam sem UF. */
const UF_DO_TRT: Record<number, string> = {
  1: "RJ", 2: "SP", 3: "MG", 4: "RS", 5: "BA", 6: "PE", 7: "CE", 9: "PR", 12: "SC", 13: "PB", 15: "SP", 16: "MA",
  17: "ES", 18: "GO", 19: "AL", 20: "SE", 21: "RN", 22: "PI", 23: "MT", 24: "MS",
};

/**
 * A UF do tribunal (TJPE → PE, TRT6 → PE). Federal e superior ficam sem UF: um TRF cobre vários
 * estados e não sai no recorte da seccional, então para o aviso contam como "fora".
 */
export function ufDoTribunal(sigla: string | null | undefined): string | null {
  const s = (sigla ?? "").toUpperCase();
  const tj = s.match(/^TJ([A-Z]{2})$/);
  if (tj && UFS.has(tj[1])) return tj[1];
  const trt = s.match(/^TRT-?(\d{1,2})$/);
  if (trt) return UF_DO_TRT[Number(trt[1])] ?? null;
  return null;
}

// ─── Inscrições na OAB do dono ("PE:33226") ─────────────────────────────────────────────

export interface Oab {
  uf: string;
  numero: string;
}

/** "PE:33226" (aceita "PE 33226", "33226/PE", "oab/pe 33.226"); null se não for UF + número. */
export function lerOab(texto: unknown): Oab | null {
  const t = String(texto ?? "")
    .toUpperCase()
    .replace(/^OAB\s*[/-]?\s*/, "")
    .trim();
  let uf: string;
  let bruto: string;
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^([A-Z]{2})\s*[:/\s-]\s*([\d.]+[A-Z]?)$/))) [uf, bruto] = [m[1], m[2]];
  else if ((m = t.match(/^([\d.]+[A-Z]?)\s*[:/\s-]\s*([A-Z]{2})$/))) [uf, bruto] = [m[2], m[1]];
  else return null;
  const numero = bruto.replace(/\./g, "").replace(/^0+(?=\d)/, "");
  if (!UFS.has(uf) || !/^\d{1,7}[A-Z]?$/.test(numero)) return null;
  return { uf, numero };
}

export const oabEmTexto = (o: Oab) => `${o.uf}:${o.numero}`;

/**
 * Lista de inscrições (do corpo do PUT ou de TEO_OABS "PE:33226,CE:1234"). Devolve as válidas sem
 * repetir e as que não passaram, para a tela dizer qual está errada. No máximo 5.
 */
export function lerOabs(v: unknown): { oabs: Oab[]; invalidas: string[] } {
  const brutas = (Array.isArray(v) ? v.map(String) : String(v ?? "").split(/[,;\n]+/)).map((x) => x.trim()).filter(Boolean);
  const oabs: Oab[] = [];
  const invalidas: string[] = [];
  for (const b of brutas) {
    const o = lerOab(b);
    if (!o) invalidas.push(b);
    else if (!oabs.some((x) => x.uf === o.uf && x.numero === o.numero)) oabs.push(o);
  }
  return { oabs: oabs.slice(0, 5), invalidas };
}

// ─── O ato, sem IA ──────────────────────────────────────────────────────────────────────

/**
 * O que a comunicação é, por regra (sem modelo, para não gastar): pelo tipo do documento e pelo
 * começo do teor. É só o rótulo do aviso; o dono confere no PJe.
 */
export function classificarAto(item: Pick<ItemDjen, "tipoDocumento" | "tipoComunicacao" | "texto">): string {
  const doc = (item.tipoDocumento ?? "").toLowerCase();
  const teor = textoLimpo(item.texto).slice(0, 800).toLowerCase();
  const tudo = `${doc} ${teor}`;
  if (/ac[óo]rd[ãa]o/.test(doc)) return "Acórdão";
  if (/senten[çc]a/.test(doc)) return "Sentença";
  if (/pauta|sess[ãa]o de julgamento/.test(tudo)) return "Pauta de julgamento";
  if (/audi[êe]ncia/.test(tudo) && /(designa|redesigna|pauta|fica marcad|dia \d)/.test(tudo)) return "Audiência";
  if (/decis[ãa]o/.test(doc)) return "Decisão";
  if (/despacho/.test(doc)) return "Despacho";
  if (/ato ordinat[óo]rio/.test(tudo)) return "Ato ordinatório";
  if (/\bedital\b/.test(tudo)) return "Edital";
  if (/cita[çc][ãa]o|cite-se/.test(tudo)) return "Citação";
  if (/julgo (procedente|improcedente|extint)/.test(teor)) return "Sentença";
  if (/defiro|indefiro/.test(teor)) return "Decisão";
  if (item.tipoDocumento?.trim()) return saidaSegura(item.tipoDocumento, 40);
  return "Comunicação";
}
