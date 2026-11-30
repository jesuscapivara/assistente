/**
 * O corpo do mascote limão (ML-13, maquete aprovada pelo Lucas em 05/10/2026:
 * `vm/docs/design-system/maquetes-mascote-limao.html`).
 *
 * Fechado é o limão inteiro (talo, folha, contorno de traço de mão). Ao abrir o
 * assistente com ele adulto, é cortado: antecipa, a faca deitada desce girando pelo
 * pulso e entra no limão, pausa, uma metade cai, espirra suco e surge a fatia. Ao
 * fechar, renasce da semente: a fatia vira semente, ela cai e racha, o caule sobe,
 * nasce o botão e o limão cresce e amadurece. O crescimento entre o corte e o adulto
 * é o da `lib/assistente/crescimento.ts`.
 *
 * Desenhado num espaço de 100 (o da maquete) dentro de um grupo em escala 0,5, para
 * caber no lugar do núcleo antigo (raio 24 no `motor.ts`). Cores fixas da marca, por
 * token: o mascote não segue a cor do escritório (decisão do Lucas, 05/10/2026).
 */

const NS = "http://www.w3.org/2000/svg";
const CORPO = "M-46 2 C -46 -25, -23 -42, 0 -42 C 23 -42, 46 -25, 46 2 C 46 27, 25 42, 0 42 C -25 42, -46 27, -46 2Z";

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const quique = (t: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

/** Contorno de traço de mão: reamostra o caminho e treme na normal, com semente fixa. */
function deMao(d: string, semente: number, amp: number): string {
  if (typeof document === "undefined") return d;
  const tmp = document.createElementNS(NS, "svg");
  tmp.setAttribute("width", "0");
  tmp.setAttribute("height", "0");
  tmp.style.position = "absolute";
  document.body.appendChild(tmp);
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", d);
  tmp.appendChild(p);
  try {
    if (typeof p.getTotalLength !== "function") return d;
    const L = p.getTotalLength();
    if (!L) return d;
    const n = Math.round(L / 3);
    let s = semente;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647 - 0.5;
    };
    let a = 0;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= n; i++) {
      const q = p.getPointAtLength((L * i) / n);
      const q2 = p.getPointAtLength(Math.min(L, (L * i) / n + 0.5));
      const nx = -(q2.y - q.y);
      const ny = q2.x - q.x;
      const m = Math.hypot(nx, ny) || 1;
      a = a * 0.75 + rnd() * amp;
      pts.push([q.x + (nx / m) * a, q.y + (ny / m) * a]);
    }
    let out = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      out += `Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    return `${out}Z`;
  } finally {
    tmp.remove();
  }
}

/**
 * O contorno de mão do limão inteiro, o mesmo da marcação (mesma semente): a tela de
 * entrada o desenha com o fio antes de o mascote ganhar cor (ML-08).
 */
export function contornoDoLimao(): string {
  return deMao(CORPO, 911, 0.55);
}

/** Marcação do corpo (dentro de `<g class="msc-limao">`). `id` evita colisão de clipPath. */
export function marcacaoDoLimao(id: string): string {
  let gomos = "";
  for (let i = 0; i < 8; i++) {
    const a0 = -Math.PI / 2 + (i * Math.PI) / 4 + 0.08;
    const a1 = -Math.PI / 2 + ((i + 1) * Math.PI) / 4 - 0.08;
    const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    gomos += `<path class="msc-gomo" d="M${pt(29, a0)}L${pt(41, a0)}A41 41 0 0 1 ${pt(41, a1)}L${pt(29, a1)}A29 29 0 0 0 ${pt(29, a0)}Z" style="fill:var(--msc-lima)"/>`;
  }
  const corpoInteiro = deMao(CORPO, 911, 0.55);
  const corpoFatia = deMao("M-50 0 A50 50 0 1 1 50 0 A50 50 0 1 1 -50 0Z", 487, 0.45);
  const metade = (lado: "e" | "d") => `
    <g class="msc-metade" clip-path="url(#${id}${lado})">
      <path d="M46 2 q9 0 10 -3.5 q-1 -3.5 -10 -3.5Z M-46 2 q-8 0 -9 3.5 q1 3.5 9 3.5Z" style="fill:var(--msc-fruto, var(--msc-lima))"/>
      <path d="${CORPO}" style="fill:var(--msc-fruto, var(--msc-lima))"/>
      <path d="${corpoInteiro}" fill="none" stroke-width="1.5" stroke-linecap="round" style="stroke:var(--msc-contorno)"/>
      <ellipse class="msc-face-corte" cx="0" cy="2" rx="5" ry="40" opacity="0" style="fill:var(--msc-polpa)"/>
    </g>`;
  const gotas = Array.from({ length: 6 }, () => `<path class="msc-suco" d="M0 -4 C 2.6 0, 2.6 3.2, 0 4.6 C -2.6 3.2, -2.6 0, 0 -4Z" opacity="0" stroke-width=".8" style="fill:var(--msc-lima);stroke:var(--msc-contorno)"/>`).join("");
  return `
    <defs>
      <clipPath id="${id}e"><rect x="-120" y="-120" width="120.6" height="240"/></clipPath>
      <clipPath id="${id}d"><rect x="-0.6" y="-120" width="120.6" height="240"/></clipPath>
    </defs>
    <g class="msc-rastro" opacity="0" fill="none" stroke-width="1.4" stroke-linecap="round" style="stroke:var(--msc-contorno)"><path/><path/><path/></g>
    <g class="msc-faca" opacity="0">
      <path d="M0 0 Q 18 5 40 4 L112 4 L112 -12 L16 -12 Q 5 -10 0 0Z" stroke-width="1.5" stroke-linejoin="round" style="fill:var(--msc-lamina);stroke:var(--msc-contorno)"/>
      <path d="M3 1 Q 18 4.2 40 3 L110 3" fill="none" stroke-width="1.2" style="stroke:var(--msc-albedo)"/>
      <rect x="112" y="-15" width="6" height="22" rx="2" stroke-width="1" style="fill:var(--msc-bolster);stroke:var(--msc-contorno)"/>
      <rect x="118" y="-13" width="36" height="18" rx="6" stroke-width="1.2" style="fill:var(--msc-cabo);stroke:var(--msc-contorno)"/>
      <circle cx="128" cy="-4" r="1.7" style="fill:var(--msc-lima)"/><circle cx="143" cy="-4" r="1.7" style="fill:var(--msc-lima)"/>
    </g>
    <g class="msc-semente" opacity="0">
      <path class="msc-casca-e" d="M0 -9 C -6 -3, -6 6, 0 10 L0 -9Z" stroke-width="1.3" stroke-linejoin="round" style="fill:var(--msc-semente);stroke:var(--msc-contorno)"/>
      <path class="msc-casca-d" d="M0 -9 C 6 -3, 6 6, 0 10 L0 -9Z" stroke-width="1.3" stroke-linejoin="round" style="fill:var(--msc-semente);stroke:var(--msc-contorno)"/>
    </g>
    <g class="msc-broto" opacity="0">
      <path class="msc-caule" d="M0 34 C 1 26, -2 18, 0 6" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="30" stroke-dashoffset="30" style="stroke:var(--msc-oliva)"/>
      <path class="msc-folha-e" d="M0 0 C -5 -7, -14 -7, -17 -2 C -11 2, -5 2, 0 0Z" style="fill:var(--msc-oliva)"/>
      <path class="msc-folha-d" d="M0 0 C 5 -7, 14 -7, 17 -2 C 11 2, 5 2, 0 0Z" style="fill:var(--msc-oliva)"/>
      <circle class="msc-botao" r="1" opacity="0" stroke-width="1.2" style="fill:var(--msc-oliva);stroke:var(--msc-contorno)"/>
    </g>
    <g class="msc-inteiro">
      ${metade("e")}${metade("d")}
      <g class="msc-folha">
        <path d="M3 -41 q2 -8 6 -11" fill="none" stroke-width="3.2" stroke-linecap="round" style="stroke:var(--msc-oliva)"/>
        <path d="M8 -50 C 18 -66, 36 -64, 40 -55 C 30 -48, 17 -47, 8 -50Z" style="fill:var(--msc-oliva)"/>
      </g>
    </g>
    <g class="msc-fatia" opacity="0">
      <circle r="50" style="fill:var(--msc-oliva)"/>
      <circle r="45" style="fill:var(--msc-albedo)"/>
      ${gomos}
      <circle r="27" style="fill:var(--msc-albedo)"/>
      <path d="${corpoFatia}" fill="none" stroke-width="1.5" style="stroke:var(--msc-contorno)"/>
    </g>
    <path class="msc-corte" d="M0 -44 L0 44" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="88" stroke-dashoffset="88" opacity="0" style="stroke:var(--msc-contorno)"/>
    <path class="msc-suor" d="M0 -6 C 4 0, 4 5, 0 7 C -4 5, -4 0, 0 -6Z" opacity="0" stroke-width="1.1" style="fill:var(--msc-lima);stroke:var(--msc-contorno)"/>
    ${gotas}`;
}

const SUCO: Array<[number, number]> = [[-1, -0.9], [-1.2, -0.2], [-0.8, 0.6], [1.1, -0.7], [1.3, 0.1], [0.9, 0.8]];

export type QuadroDoLimao = {
  /** posição do corte, 0 (inteiro) a 1 (fatia) */
  t: number;
  /** o corte está acontecendo agora (mostra faca e suco); falso ao desfazer sem animação */
  abrindo: boolean;
  /** renascer: 0 (fatia) a 1 (adulto); `null` = fora do renascer */
  u: number | null;
  /** o crescimento está no ritmo do relógio (sem quique no limão pequeno) */
  crescendo: boolean;
  /** pendência grave: o limão sua suco */
  sua: boolean;
  /** relógio em segundos, para as animações contínuas */
  relogio: number;
};

export type PoseDoRosto = { tx: number; ty: number; sx: number; sy: number; visivel: boolean; fechado: boolean };

/** Os elementos do corpo e o desenho de cada quadro. */
export class CorpoDoLimao {
  private q = <T extends Element>(sel: string) => this.raiz.querySelector(sel) as T;
  private qs = <T extends Element>(sel: string) => Array.from(this.raiz.querySelectorAll(sel)) as T[];
  constructor(private raiz: SVGGElement, private svg: SVGSVGElement) {}

  private get inteiro() { return this.q<SVGGElement>(".msc-inteiro"); }

  /** Desenha o quadro e devolve onde o rosto deve ficar (no espaço do motor). */
  desenhar(f: QuadroDoLimao): PoseDoRosto {
    const { t, abrindo } = f;
    const metades = this.qs<SVGGElement>(".msc-metade");
    const folha = this.q<SVGGElement>(".msc-folha");
    const fatia = this.q<SVGGElement>(".msc-fatia");
    const gomos = this.qs<SVGPathElement>(".msc-gomo");
    const faca = this.q<SVGGElement>(".msc-faca");
    const rastro = this.q<SVGGElement>(".msc-rastro");
    const corte = this.q<SVGPathElement>(".msc-corte");
    const suco = this.qs<SVGPathElement>(".msc-suco");

    // 1. corte: antecipa, golpe, pausa, separa, fatia
    const tGolpe = clamp((t - 0.13) / 0.13);
    const tSepara = clamp((t - 0.39) / 0.25);
    const tSobe = clamp((t - 0.39) / 0.16);
    const tFatia = clamp((t - 0.6) / 0.4);
    const vendoFaca = abrindo && t > 0.1 && t < 0.56;
    faca.setAttribute("opacity", vendoFaca ? String(1 - clamp((tSobe - 0.5) / 0.5)) : "0");
    const ang = 30 - suave(tGolpe) * 62 - suave(tSobe) * 22;
    const px = 100 - suave(tSobe) * 26;
    const py = -46 + suave(tGolpe) * 34 + suave(tSobe) * 46;
    faca.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${ang.toFixed(2)}) translate(-150 0)`);
    rastro.setAttribute("opacity", abrindo && tGolpe > 0.05 && tGolpe < 1 ? (0.75 * (1 - tGolpe * 0.6)).toFixed(2) : "0");
    Array.from(rastro.children).forEach((el, i) => {
      const raio = [118, 96, 74][i];
      const a0 = ((180 + 30) * Math.PI) / 180;
      const a1 = Math.min(a0 - 0.01, ((180 + Math.max(ang, -32) + 6) * Math.PI) / 180);
      const p = (an: number) => `${(px + Math.cos(an) * raio).toFixed(1)} ${(py + Math.sin(an) * raio).toFixed(1)}`;
      el.setAttribute("d", `M${p(a0)} A${raio} ${raio} 0 0 0 ${p(a1)}`);
    });
    corte.setAttribute("opacity", t > 0.13 && t < 0.62 ? String(1 - clamp((t - 0.5) / 0.12)) : "0");
    corte.setAttribute("stroke-dashoffset", String(88 * (1 - (abrindo ? tGolpe : clamp(t / 0.4)))));
    const cai = suave(tSepara);
    metades[1].setAttribute("transform", `translate(${(cai * 34).toFixed(1)} ${(cai * cai * 60).toFixed(1)}) rotate(${(cai * 38).toFixed(1)})`);
    metades[1].setAttribute("opacity", String(1 - clamp((tSepara - 0.5) / 0.5)));
    const virar = Math.max(0.001, 1 - suave(clamp(tSepara / 0.85)));
    metades[0].setAttribute("transform", `translate(${(-cai * 4).toFixed(1)} 0) scale(${virar.toFixed(3)} 1)`);
    this.qs<SVGEllipseElement>(".msc-face-corte").forEach((c) => c.setAttribute("opacity", tSepara > 0 && tSepara < 1 ? String(Math.sin(tSepara * Math.PI)) : "0"));
    folha.setAttribute("transform", `translate(${(cai * 30).toFixed(1)} ${(cai * cai * 50).toFixed(1)}) rotate(${(cai * 60).toFixed(1)})`);
    folha.setAttribute("opacity", String(1 - clamp((tSepara - 0.4) / 0.6)));
    this.inteiro.setAttribute("opacity", t >= 0.66 ? "0" : "1");
    suco.forEach((g, i) => {
      const tg = clamp((t - 0.38 - i * 0.012) / 0.3);
      if (!abrindo || tg <= 0 || tg >= 1) return g.setAttribute("opacity", "0");
      const [vx, vy] = SUCO[i];
      g.setAttribute("opacity", (1 - tg).toFixed(2));
      g.setAttribute("transform", `translate(${(vx * tg * 60).toFixed(1)} ${(vy * tg * 46 + tg * tg * 70).toFixed(1)}) rotate(${(vx * 40).toFixed(0)}) scale(${(1.1 - tg * 0.4).toFixed(2)})`);
    });
    const sf = tFatia > 0 ? Math.max(0.001, quique(tFatia)) : 0.001;
    fatia.setAttribute("opacity", tFatia > 0 ? "1" : "0");
    fatia.setAttribute("transform", `scale(${sf.toFixed(3)} ${(0.9 + 0.1 * Math.min(1, sf)).toFixed(3)})`);
    gomos.forEach((g, i) => {
      const ti = clamp((tFatia - i * 0.04) / 0.4);
      g.setAttribute("transform", `scale(${(0.4 + 0.6 * quique(ti)).toFixed(3)})`);
      g.setAttribute("opacity", String(ti));
    });
    let rosto: PoseDoRosto =
      t > 0.39 && t < 0.62
        ? { tx: -cai * 2, ty: 2, sx: virar, sy: 1, visivel: true, fechado: false }
        : t >= 0.62
          ? { tx: 0, ty: 0, sx: 0.82 * Math.min(1, sf), sy: 0.82 * Math.min(1, sf), visivel: tFatia > 0.2, fechado: false }
          : { tx: 0, ty: 2, sx: 1, sy: 1, visivel: true, fechado: false };

    // 2. renascer (ou crescimento entre o corte e o adulto)
    const semente = this.q<SVGGElement>(".msc-semente");
    const broto = this.q<SVGGElement>(".msc-broto");
    if (f.u == null) {
      semente.setAttribute("opacity", "0");
      broto.setAttribute("opacity", "0");
      this.inteiro.removeAttribute("transform");
      this.svg.style.removeProperty("--msc-fruto");
    } else {
      rosto = this.renascer(f.u, f.crescendo, fatia, gomos, folha, semente, broto);
    }

    // 3. pendência grave: sua suco (uma gota escorre do alto, à direita)
    const suor = this.q<SVGPathElement>(".msc-suor");
    if (f.sua && t < 0.1 && (f.u == null || f.u >= 1)) {
      const c = (f.relogio * 0.7) % 1;
      suor.setAttribute("opacity", c < 0.85 ? String(1 - c) : "0");
      suor.setAttribute("transform", `translate(34 ${(-14 + c * 26).toFixed(1)}) scale(${(1 + c * 0.3).toFixed(2)})`);
    } else suor.setAttribute("opacity", "0");
    return rosto;
  }

  private renascer(u: number, crescendo: boolean, fatia: SVGGElement, gomos: SVGPathElement[], folha: SVGGElement, semente: SVGGElement, broto: SVGGElement): PoseDoRosto {
    const fase = (a: number, b: number) => clamp((u - a) / (b - a));
    const uRecolhe = fase(0, 0.12), uCai = fase(0.1, 0.32), uRacha = fase(0.3, 0.4), uCaule = fase(0.38, 0.52);
    const uFolhas = fase(0.46, 0.58), uBotao = fase(0.54, 0.68), uCresce = fase(0.66, 1);
    fatia.setAttribute("opacity", String(1 - clamp((uRecolhe - 0.6) / 0.4)));
    fatia.setAttribute("transform", `scale(${(1 - suave(uRecolhe) * 0.82).toFixed(3)})`);
    gomos.forEach((g, i) => {
      const ti = clamp(uRecolhe * 1.6 - i * 0.08);
      g.setAttribute("opacity", String(1 - ti));
      g.setAttribute("transform", `scale(${(1 - ti * 0.6).toFixed(3)})`);
    });
    // a semente cai do miolo ao chão (y = 34) e quica duas vezes; a casca racha
    const q = uCai;
    const y = q < 0.5 ? (q / 0.5) ** 2 * 34 : q < 0.78 ? 34 - Math.sin(((q - 0.5) / 0.28) * Math.PI) * 12 : 34 - Math.sin(((q - 0.78) / 0.22) * Math.PI) * 4;
    const ginga = uRacha > 0 && uRacha < 0.6 ? Math.sin(uRacha * 40) * 8 * (1 - uRacha) : 0;
    semente.setAttribute("opacity", uCai > 0 || uRecolhe > 0.6 ? String(1 - clamp((uCresce - 0.2) / 0.2)) : "0");
    semente.setAttribute("transform", `translate(0 ${(uCai > 0 ? y : 0).toFixed(1)}) rotate(${(q * 300 + ginga).toFixed(1)}) scale(${(0.7 + 0.3 * clamp(uCai * 3)).toFixed(2)})`);
    const abre = suave(clamp((uRacha - 0.55) / 0.45));
    this.q(".msc-casca-e").setAttribute("transform", `translate(${(-abre * 5).toFixed(1)} ${(abre * 2).toFixed(1)}) rotate(${(-abre * 35).toFixed(1)} 0 10)`);
    this.q(".msc-casca-d").setAttribute("transform", `translate(${(abre * 5).toFixed(1)} ${(abre * 2).toFixed(1)}) rotate(${(abre * 35).toFixed(1)} 0 10)`);
    // o caule sobe, as folhinhas abrem e nasce o botão
    broto.setAttribute("opacity", uCaule > 0 ? String(1 - clamp((uCresce - 0.45) / 0.25)) : "0");
    this.q(".msc-caule").setAttribute("stroke-dashoffset", (30 * (1 - suave(uCaule))).toFixed(1));
    const fol = Math.max(0.001, quique(uFolhas));
    this.q(".msc-folha-e").setAttribute("transform", `translate(0 16) rotate(${(-20 + fol * 20).toFixed(1)}) scale(${fol.toFixed(3)})`);
    this.q(".msc-folha-d").setAttribute("transform", `translate(0 16) rotate(${(20 - fol * 20).toFixed(1)}) scale(${fol.toFixed(3)})`);
    const bt = quique(uBotao);
    const botao = this.q(".msc-botao");
    botao.setAttribute("opacity", uBotao > 0 && uCresce < 0.15 ? "1" : "0");
    botao.setAttribute("cy", (6 - bt * 4).toFixed(1));
    botao.setAttribute("r", (1 + bt * 8).toFixed(2));
    // o botão cresce até o adulto e amadurece de oliva para lima
    const c = uCresce > 0 ? (crescendo ? uCresce : quique(uCresce)) : 0;
    const esc = uCresce > 0 ? 0.2 + 0.8 * c : 0.001;
    this.inteiro.setAttribute("opacity", uCresce > 0 ? "1" : "0");
    this.inteiro.setAttribute("transform", `translate(0 ${(2 * (1 - c)).toFixed(1)}) scale(${Math.max(0.001, esc).toFixed(3)})`);
    const p = suave(clamp(uCresce / 0.8));
    this.svg.style.setProperty("--msc-fruto", `color-mix(in srgb, var(--msc-lima) ${(p * 100).toFixed(0)}%, var(--msc-oliva))`);
    const fl = clamp((uCresce - 0.7) / 0.3);
    folha.setAttribute("transform", `translate(6 -46) scale(${Math.max(0.001, quique(fl)).toFixed(3)}) translate(-6 46)`);
    folha.setAttribute("opacity", fl > 0 ? "1" : "0");
    // o rosto acompanha o limão que cresce, de olhos fechados até quase adulto
    return { tx: 0, ty: (2 * (1 - c)) * 0.5, sx: esc, sy: esc, visivel: uCresce > 0.25, fechado: u < 0.9 };
  }
}
