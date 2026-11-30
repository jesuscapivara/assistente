/**
 * Expressões do mascote do Kore (CP-23).
 *
 * Desenhadas para este mascote: cada olho é um retângulo de cantos arredondados
 * descrito por números, e a expressão é só um alvo para esses números. O motor
 * leva os números até o alvo com mola, então trocar de expressão não troca o
 * desenho: o olho se deforma no caminho. Sem boca, sem brilho (decisões do
 * Lucas na maquete, 03/10/2026). Exceção (Lucas, 28/10/2026): sorrindo, feliz e
 * comemorando fecham o olho em arco ∩ (`sorri`), o sorriso universal do desenho;
 * só subir a base deixava o olho com cara de neutro.
 *
 * Maquete: `docs/design-system/maquetes-mascote-kore.html`.
 */

export type Olho = {
  /** posição do centro do olho, relativa ao centro do núcleo */
  x: number;
  y: number;
  /** meia largura */
  w: number;
  /** altura acima e abaixo do centro */
  ht: number;
  hb: number;
  /** inclinação do olho inteiro, em graus */
  rot: number;
  /** arredondamento dos cantos (0 a 1) */
  cr: number;
  /** pálpebra: quanto o canto de cima de fora (tl) e de dentro (tr) baixam */
  tl: number;
  tr: number;
  /** base: quanto os cantos de baixo sobem (sorriso nos olhos, sem fechar) */
  bl: number;
  br: number;
  /** sorriso nos olhos (0 a 1): o olho cheio fecha e vira um arco ∩ */
  sorri: number;
};

export type Corpo = { sx: number; sy: number; rot: number; dy: number; dx: number; pula: number; treme: number };
export type Orbita = { r: number; vel: number; abre: number; pulso: number };

export type NomeExpressao =
  | "neutro"
  | "piscando"
  | "sorrindo"
  | "ouvindo"
  | "pensando"
  | "concentrado"
  | "feliz"
  | "comemorando"
  | "curioso"
  | "surpreso"
  | "ops"
  | "semGraca"
  | "dormindo";

export type Expressao = { nome: string; quando: string; l: Olho; r: Olho; corpo: Corpo; orb: Orbita };

const E = (x: number, y: number, w: number, ht: number, hb: number, rot = 0, o: Partial<Olho> = {}): Olho => ({
  x,
  y,
  w,
  ht,
  hb,
  rot,
  cr: 0.92,
  tl: 0,
  tr: 0,
  bl: 0,
  br: 0,
  sorri: 0,
  ...o,
});

const par = (l: Olho, r: Olho, corpo: Partial<Corpo> = {}, orb: Partial<Orbita> = {}) => ({
  l,
  r,
  corpo: { sx: 1, sy: 1, rot: 0, dy: 0, dx: 0, pula: 0, treme: 0, ...corpo },
  orb: { r: 40, vel: 0.35, abre: 0, pulso: 0, ...orb },
});

/** Simétrico: o olho direito é o esquerdo espelhado (o canto de dentro continua de dentro). */
const sim = (x: number, y: number, w: number, ht: number, hb: number, rot = 0, corpo: Partial<Corpo> = {}, orb: Partial<Orbita> = {}, o: Partial<Olho> = {}) =>
  par(
    E(-x, y, w, ht, hb, rot, o),
    E(x, y, w, ht, hb, -rot, { ...o, tl: o.tr ?? 0, tr: o.tl ?? 0, bl: o.br ?? 0, br: o.bl ?? 0 }),
    corpo,
    orb,
  );

export const EXPRESSOES: Record<NomeExpressao, Expressao> = {
  neutro: { nome: "Neutro", quando: "Parado, esperando", ...sim(8.5, -2, 4.3, 5.6, 5.6) },
  piscando: { nome: "Piscando", quando: "A cada poucos segundos, sozinho", ...sim(8.5, -1, 4.6, 0.8, 0.8) },
  sorrindo: { nome: "Sorrindo", quando: "Ao abrir o painel e cumprimentar", ...sim(8.6, -2.5, 4.5, 5.6, 4.6, 0, { sy: 1.03, dy: -1 }, {}, { bl: 0.6, br: 1.6, sorri: 1 }) },
  ouvindo: { nome: "Ouvindo", quando: "Microfone ligado", ...sim(8.8, -2.5, 4.7, 6.4, 6.4, 0, { sy: 1.02 }, { pulso: 1, vel: 0.5 }, { cr: 0.98 }) },
  pensando: { nome: "Pensando", quando: "Buscando a resposta", ...par(E(-6, -5.5, 4.1, 5.2, 4.4, 0, { tr: 1.6 }), E(11, -5.5, 4.1, 5.2, 4.4, 0, { tl: 1.6 }), { rot: 7, dx: 1 }, { vel: 2.2, r: 37 }) },
  concentrado: { nome: "Concentrado", quando: "Fazendo algo por você", ...sim(8.2, 0, 4.4, 5, 4.4, 0, { sy: 0.98, dy: 1 }, { r: 33, vel: 1.1 }, { tl: 2.6, tr: 2.6, cr: 0.7 }) },
  feliz: { nome: "Feliz", quando: "Resposta pronta", ...sim(8.7, -2.8, 4.6, 5.8, 4.8, 0, { sy: 1.05, dy: -2 }, { r: 43 }, { bl: 1.2, br: 2.2, sorri: 1 }) },
  comemorando: { nome: "Comemorando", quando: "Algo concluído", ...sim(9, -3, 4.8, 6.2, 5, 0, { sy: 1.06, dy: -3, pula: 1 }, { r: 49, vel: 1.4, abre: 1 }, { bl: 1.4, br: 2.6, sorri: 1 }) },
  curioso: { nome: "Curioso", quando: "Precisa de um detalhe", ...par(E(-8.5, -2.5, 4.7, 6.4, 6.4, 0, { cr: 0.98 }), E(8.8, -2.5, 4.2, 5.2, 4.6, 0, { tl: 2.2, tr: 1, cr: 0.8 }), { rot: -10 }, { r: 41, vel: 0.5 }) },
  surpreso: { nome: "Surpreso", quando: "Novidade importante", ...sim(9, -3.5, 4.9, 7, 7, 0, { sy: 1.07, dy: -3 }, { r: 48, abre: 0.6 }, { cr: 1 }) },
  ops: { nome: "Ops", quando: "Erro, ou não entendeu", ...par(E(-9, -1, 4.4, 5.2, 4.6, 0, { tr: 2.4, cr: 0.8 }), E(8.4, -1.5, 4, 4.4, 4.4, 0, { tl: 0.6, cr: 0.9 }), { rot: 5, treme: 1 }, { r: 35, vel: 0.2 }) },
  semGraca: { nome: "Sem graça", quando: "Sem permissão, ou não deu", ...par(E(-9.5, 1, 4.3, 5, 4.6, 0, { tl: 2.4, cr: 0.85 }), E(7.5, 1, 4.3, 5, 4.6, 0, { tr: 2.4, cr: 0.85 }), { sy: 0.97, dy: 1.5, rot: -4 }, { r: 33, vel: 0.15 }) },
  dormindo: { nome: "Dormindo", quando: "Recolhido, ou sem uso há tempo", ...sim(8.4, 1.5, 4.6, 0.9, 0.9, 0, { sy: 0.95, dy: 2.5 }, { r: 30, vel: 0.06 }) },
};

/** Expressões que o mascote faz sozinho, parado, de vez em quando. */
export const EXPRESSOES_OCIOSAS: NomeExpressao[] = ["sorrindo", "curioso", "feliz", "pensando", "surpreso"];

/** Caminho SVG do olho: quadrilátero de cantos arredondados; a pálpebra é o lado de cima, que inclina. */
export function caminhoDoOlho({ w, ht, hb, cr, tl, tr, bl, br }: Pick<Olho, "w" | "ht" | "hb" | "cr" | "tl" | "tr" | "bl" | "br">) {
  const P: Array<[number, number]> = [
    [-w, -ht + tl],
    [w, -ht + tr],
    [w, hb - br],
    [-w, hb - bl],
  ];
  const raio = cr * Math.min(w, (ht + hb) / 2);
  let d = "";
  for (let i = 0; i < 4; i++) {
    const c = P[i];
    const a = P[(i + 3) % 4];
    const b = P[(i + 1) % 4];
    const la = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1;
    const lb = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
    const r = Math.min(raio, la / 2, lb / 2);
    const p1 = [c[0] + ((a[0] - c[0]) / la) * r, c[1] + ((a[1] - c[1]) / la) * r];
    const p2 = [c[0] + ((b[0] - c[0]) / lb) * r, c[1] + ((b[1] - c[1]) / lb) * r];
    d += `${i ? "L" : "M"}${p1[0].toFixed(2)} ${p1[1].toFixed(2)}Q${c[0].toFixed(2)} ${c[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return `${d}Z`;
}
