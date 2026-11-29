/**
 * Motor do mascote do Kore (CP-23): desenha num `<svg>` e anima com molas.
 *
 * Tudo é número com mola (olhos, corpo, órbita, cada satélite); a expressão e os
 * satélites só mudam os alvos. Um laço só (`requestAnimationFrame`) anima todos
 * os mascotes da página e para quando a aba some. Com `prefers-reduced-motion`,
 * desenha o estado final e não anima.
 *
 * Marca Limão (ML-13, 05/10/2026): o corpo é o limão (`limao.ts`). Inteiro em
 * repouso, fatiado quando o assistente abre, renasce da semente ao fechar e cresce
 * até o adulto no tempo da `lib/assistente/crescimento.ts`. Os satélites são gotas
 * em volta do inteiro e sementes em volta da fatia. Cores fixas da marca.
 */
import { EXPRESSOES, caminhoDoOlho, type NomeExpressao } from "./expressoes";
import { CorpoDoLimao, marcacaoDoLimao } from "./limao";
import { posicaoDoRenascer } from "./crescimento";

/** Gota (limão inteiro) e semente (fatia), em raio 1: o satélite escala pelo tamanho. */
const FORMA_GOTA = "M0 -1.6 C 0.9 -0.32, 1 0.56, 0 1.12 C -1 0.56, -0.9 -0.32, 0 -1.6Z";
const FORMA_SEMENTE = "M0 -1.6 C 1 -0.72, 1 0.88, 0 1.2 C -1 0.88, -1 -0.72, 0 -1.6Z";

export type Gravidade = "grave" | "atencao" | "decisao";

/** Um satélite: uma pendência do escritório (ou um dos três calmos, da marca). */
export type ItemSatelite = {
  id: string;
  gravidade?: Gravidade;
  /** volume, de 0 a 1: o tamanho da bolinha */
  peso?: number;
  /** lado do assunto, em graus (-90 é em cima) */
  ang?: number;
  /** tempo de espera, de 0 a 1: o comprimento da haste */
  dist?: number;
  rotulo?: string;
};

/**
 * A festa do "comemorando" (Lucas, 30/10/2026): o limão espreme a cada pulo e joga
 * sementes e gotinhas para o alto. Cada uma sobe girando, cai com a gravidade e some.
 */
type Particula = { el: SVGPathElement; x: number; y: number; vx: number; vy: number; rot: number; giro: number; esc: number; vida: number; dura: number };
const GRAVIDADE = 300;
/** No máximo isto de partículas vivas por mascote: a festa não vira tempestade. */
const MAX_PARTICULAS = 28;

type Mola = { alvo: number; x: number; vel: number };
const mola = (v: number): Mola => ({ alvo: v, x: v, vel: 0 });
function passo(m: Mola, dt: number, k = 190, c = 17) {
  const f = -k * (m.x - m.alvo) - c * m.vel;
  m.vel += f * dt;
  m.x += m.vel * dt;
}

const NS = "http://www.w3.org/2000/svg";
const CAMPOS_OLHO = ["x", "y", "w", "ht", "hb", "rot", "cr", "tl", "tr", "bl", "br", "sorri"] as const;
const CAMPOS_CORPO = ["sx", "sy", "rot", "dy", "dx", "pula", "treme"] as const;
const CAMPOS_ORB = ["r", "abre", "pulso"] as const;

/** Sempre três satélites na cor do escritório (a marca); as pendências somam a eles. */
const CALMOS: ItemSatelite[] = [
  { id: "calmo1", ang: -118, dist: 0.5 },
  { id: "calmo2", ang: 62, dist: 0.75 },
  { id: "calmo3", ang: 182, dist: 0.35 },
];

export const COR_DA_GRAVIDADE: Record<Gravidade, string> = {
  grave: "var(--state-bad, var(--color-danger))",
  atencao: "var(--state-warn, var(--color-warning))",
  decisao: "var(--state-info, var(--color-info))",
};

type Sat = {
  id: string;
  it: ItemSatelite;
  el: SVGPathElement;
  linha: SVGLineElement;
  x: Mola;
  y: Mola;
  /** a mola anda pela órbita (ângulo e raio em volta do corpo), não em linha reta (RL-17) */
  ang: Mola;
  rad: Mola;
  esc: Mola;
  destaque: Mola;
  saindo: boolean;
  tx: number;
  ty: number;
  rr: number;
};

type Ponte = { a: Sat; b: Sat; el: SVGLineElement; op: Mola; vida: number; morrendo: boolean };

export type OpcoesMotor = {
  /** lado do desenho em px */
  tamanho: number;
  rosto?: boolean;
  /** pisca e muda de cara sozinho */
  vivo?: boolean;
  /** sem as gotas e sementes em volta (o limão do login, ML-08) */
  semSatelites?: boolean;
  aoClicarSatelite?: (item: ItemSatelite) => void;
};

const MOTORES = new Set<MotorMascote>();
let laco = 0;
let ultimo = 0;
function quadro(agora: number) {
  const dt = Math.min(0.033, (agora - ultimo) / 1000 || 0.016);
  ultimo = agora;
  if (!document.hidden) MOTORES.forEach((m) => m.passo(dt));
  laco = MOTORES.size ? requestAnimationFrame(quadro) : 0;
}
function ligarLaco() {
  if (laco || typeof window === "undefined") return;
  ultimo = performance.now();
  laco = requestAnimationFrame(quadro);
}

export class MotorMascote {
  private svg: SVGSVGElement;
  private opts: Required<Omit<OpcoesMotor, "aoClicarSatelite">> & Pick<OpcoesMotor, "aoClicarSatelite">;
  private uid: string;
  private corpo: SVGGElement;
  private sombra: SVGEllipseElement;
  private olhos: { l: SVGPathElement | null; r: SVGPathElement | null };
  private arcos: { l: SVGPathElement | null; r: SVGPathElement | null } = { l: null, r: null };
  private gLinhas: SVGGElement;
  private gSats: SVGGElement;
  private gPontes: SVGGElement;
  private m: { l: Record<string, Mola>; r: Record<string, Mola>; corpo: Record<string, Mola>; orb: Record<string, Mola> };
  private velOrb: number;
  private exp: NomeExpressao;
  private t = Math.random() * 10;
  private giro = 0;
  private piscaEm = 1.5 + Math.random() * 3;
  private pisca = mola(1);
  private olhar = { x: mola(0), y: mola(0) };
  private lista: Sat[] = [];
  private pontes: Ponte[] = [];
  private proximaPonte = 0.6;
  private ociosoEm = 6 + Math.random() * 4;
  private voltaDoOcioso = 0;
  private parado: boolean;
  private limao!: CorpoDoLimao;
  private gRosto!: SVGGElement;
  /** corte: 0 inteiro → 1 fatia, e o alvo */
  private corte = { t: 0, alvo: 0, abrindo: false };
  /** renascer/crescimento: posição 0 (fatia) → 1 (adulto); null fora dele */
  private renasce: number | null = null;
  private minutosDoCorte: number | null = null;
  private expAntesDoCorte: NomeExpressao | null = null;
  private acordaEm = 0;
  /** sua suco sem pendência grave (senha errada no login, ML-08) */
  private suando = false;
  private gFesta!: SVGGElement;
  private festa: Particula[] = [];
  /** o último quique contado (meio período do pulo), para soltar sementes uma vez por pulo */
  private quique = -1;

  constructor(svg: SVGSVGElement, opts: OpcoesMotor, expressao: NomeExpressao = "neutro") {
    this.svg = svg;
    this.opts = { rosto: true, vivo: true, semSatelites: false, ...opts };
    this.uid = `msc${Math.random().toString(36).slice(2, 9)}`;
    this.parado = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const e = EXPRESSOES[expressao];
    this.exp = expressao;
    this.m = { l: {}, r: {}, corpo: {}, orb: {} };
    for (const lado of ["l", "r"] as const) for (const c of CAMPOS_OLHO) this.m[lado][c] = mola(e[lado][c]);
    for (const c of CAMPOS_CORPO) this.m.corpo[c] = mola(e.corpo[c]);
    for (const c of CAMPOS_ORB) this.m.orb[c] = mola(e.orb[c]);
    this.velOrb = e.orb.vel;

    const id = this.uid;
    const rosto = this.opts.rosto;
    // Cor: o acento do escritório no Kore, o primário no clássico
    svg.setAttribute("viewBox", "-62 -62 124 124");
    svg.style.overflow = "visible";
    svg.innerHTML = `
      <defs>
        <filter id="${id}h" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
      </defs>
      <ellipse class="msc-sombra" cx="0" cy="40" rx="17" ry="3.6" fill="black" opacity=".18" filter="url(#${id}h)"/>
      <g class="msc-pontes"></g><g class="msc-linhas"></g><g class="msc-sats"></g>
      <g class="msc-corpo">
        <g class="msc-limao" transform="scale(${rosto ? 0.5 : 0.44})">${marcacaoDoLimao(id)}</g>
        ${rosto ? `<g class="msc-rosto"><path class="msc-ol" style="fill:var(--mascote-olho)"/><path class="msc-or" style="fill:var(--mascote-olho)"/><path class="msc-al" fill="none" stroke-linecap="round" style="stroke:var(--mascote-olho)"/><path class="msc-ar" fill="none" stroke-linecap="round" style="stroke:var(--mascote-olho)"/></g>` : ""}
      </g>
      <g class="msc-festa"></g>`;
    this.corpo = svg.querySelector(".msc-corpo") as SVGGElement;
    this.gFesta = svg.querySelector(".msc-festa") as SVGGElement;
    this.limao = new CorpoDoLimao(svg.querySelector(".msc-limao") as SVGGElement, svg);
    this.gRosto = svg.querySelector(".msc-rosto") as SVGGElement;
    this.sombra = svg.querySelector(".msc-sombra") as SVGEllipseElement;
    this.olhos = { l: svg.querySelector(".msc-ol"), r: svg.querySelector(".msc-or") };
    this.arcos = { l: svg.querySelector(".msc-al"), r: svg.querySelector(".msc-ar") };
    this.gLinhas = svg.querySelector(".msc-linhas") as SVGGElement;
    this.gSats = svg.querySelector(".msc-sats") as SVGGElement;
    this.gPontes = svg.querySelector(".msc-pontes") as SVGGElement;
    // Marca Limão (Lucas, 05/10/2026): as gotas e sementes flutuam soltas, sem a haste
    // até o corpo e sem as pontes entre elas. O tamanho e o lado continuam dizendo
    // o peso e o assunto; a espera segue no raio da órbita.
    this.gLinhas.style.display = "none";
    this.gPontes.style.display = "none";
    if (this.opts.semSatelites) this.gSats.style.display = "none";
    this.satelites([]);
    MOTORES.add(this);
    if (this.parado) this.desenharParado();
    else ligarLaco();
  }

  destruir() {
    MOTORES.delete(this);
  }

  set aoClicarSatelite(fn: OpcoesMotor["aoClicarSatelite"]) {
    this.opts.aoClicarSatelite = fn;
  }

  /** Os satélites: sempre os três calmos, mais um por pendência (até cinco), na ordem recebida. */
  satelites(itens: ItemSatelite[]) {
    const lista = [...CALMOS, ...itens.slice(0, 5)];
    const vivos = new Set(lista.map((i) => i.id));
    for (const s of this.lista) if (!vivos.has(s.id)) { s.saindo = true; s.esc.alvo = 0; }
    for (const it of lista) {
      let s = this.lista.find((x) => x.id === it.id && !x.saindo);
      if (!s) {
        const el = document.createElementNS(NS, "path") as SVGPathElement;
        const linha = document.createElementNS(NS, "line") as SVGLineElement;
        linha.setAttribute("stroke-linecap", "round");
        this.gLinhas.appendChild(linha);
        this.gSats.appendChild(el);
        const novo: Sat = { id: it.id, it, el, linha, x: mola(0), y: mola(0), ang: mola(Number.NaN), rad: mola(0), esc: mola(0), destaque: mola(0), saindo: false, tx: 0, ty: 0, rr: 0 };
        novo.esc.alvo = 1;
        el.addEventListener("click", (ev) => {
          if (!novo.it.rotulo || !this.opts.aoClicarSatelite) return;
          ev.stopPropagation();
          this.opts.aoClicarSatelite(novo.it);
        });
        el.addEventListener("mouseenter", () => (novo.destaque.alvo = novo.it.rotulo ? 1 : 0));
        el.addEventListener("mouseleave", () => (novo.destaque.alvo = 0));
        this.lista.push(novo);
        s = novo;
      }
      s.it = it;
      const cor = it.gravidade ? COR_DA_GRAVIDADE[it.gravidade] : null;
      s.el.style.fill = cor || "var(--msc-sat)";
      s.el.style.cursor = it.rotulo && this.opts.aoClicarSatelite ? "pointer" : "";
      s.linha.style.stroke = cor || "var(--msc-oliva)";
      // título nativo: o assunto ao passar o mouse
      s.el.replaceChildren();
      if (it.rotulo) {
        const t = document.createElementNS(NS, "title");
        t.textContent = it.rotulo;
        s.el.appendChild(t);
      }
    }
    if (this.parado) this.desenharParado();
  }

  /**
   * Abrir o assistente. Com o limão adulto ele é cortado; crescendo, só acorda (um
   * pulinho): só o adulto é cortado (decisão do Lucas, 05/10/2026).
   */
  abrir(cortar: boolean) {
    if (cortar) {
      this.corte.alvo = 1;
      this.corte.abrindo = true;
      this.renasce = null;
      this.expAntesDoCorte = this.exp;
      this.expressao("concentrado"); // antecipa: aperta os olhos
    } else this.acordaEm = this.t;
    if (this.parado) {
      this.corte.t = this.corte.alvo;
      this.desenharParado();
    }
  }

  /** Já fatiado, sem animação (o mascote que nasce com o painel aberto). */
  fatiaDireto() {
    this.corte = { t: 1, alvo: 1, abrindo: false };
    this.renasce = null;
    if (this.parado) this.desenharParado();
  }

  /** Fechar: se estava cortado, renasce da semente; senão nada muda. */
  fechar() {
    if (this.corte.alvo !== 1) return;
    this.corte = { t: 0, alvo: 0, abrindo: false };
    this.renasce = 0;
    if (this.expAntesDoCorte) this.expressao(this.expAntesDoCorte);
    this.expAntesDoCorte = null;
    if (this.parado) {
      this.renasce = posicaoDoRenascer(this.minutosDoCorte);
      this.desenharParado();
    }
  }

  /** Minutos desde o último corte (`null` = nunca cortado: adulto). */
  crescimento(minutos: number | null) {
    const primeira = this.minutosDoCorte === null && this.renasce === null;
    this.minutosDoCorte = minutos;
    const alvo = posicaoDoRenascer(minutos);
    if (alvo < 1 && this.corte.alvo === 0 && this.renasce === null) {
      // quem nasce no meio do crescimento (outra tela, outro aparelho) já começa no estágio
      this.renasce = primeira ? alvo : 0.3;
    }
    if (this.parado && this.renasce !== null) {
      this.renasce = alvo;
      this.desenharParado();
    }
  }

  /** Suar suco por um motivo que não é pendência (a senha errada do login). */
  suar(ligado: boolean) {
    this.suando = ligado;
    if (this.parado) this.desenharParado();
  }

  destacar(id: string | null) {
    for (const s of this.lista) s.destaque.alvo = s.id === id ? 1 : 0;
  }

  expressao(nome: NomeExpressao) {
    if (nome === this.exp) return;
    const e = EXPRESSOES[nome];
    this.exp = nome;
    for (const lado of ["l", "r"] as const) for (const c of CAMPOS_OLHO) this.m[lado][c].alvo = e[lado][c];
    for (const c of CAMPOS_CORPO) this.m.corpo[c].alvo = e.corpo[c];
    for (const c of CAMPOS_ORB) this.m.orb[c].alvo = e.orb[c];
    this.velOrb = e.orb.vel;
    // um susto no corpo a cada troca: amassa e volta com a mola
    this.m.corpo.sy.vel -= 1.6;
    this.m.corpo.sx.vel += 1.2;
    // comemorando: espreme e explode as sementes de uma vez
    if (nome === "comemorando" && !this.parado && this.opts.rosto) {
      this.espremer(1.6);
      this.lancar(12, 1.2);
    }
    if (this.parado) this.desenharParado();
  }

  /** Olhar para um ponto (coordenadas da tela); `null` volta ao centro. */
  olharPara(px: number | null, py?: number) {
    if (px === null || py === undefined) {
      this.olhar.x.alvo = 0;
      this.olhar.y.alvo = 0;
      return;
    }
    const r = this.svg.getBoundingClientRect();
    const nx = (px - (r.left + r.width / 2)) / Math.max(120, r.width * 2);
    const ny = (py - (r.top + r.height / 2)) / Math.max(120, r.height * 2);
    this.olhar.x.alvo = Math.max(-1, Math.min(1, nx)) * 3.2;
    this.olhar.y.alvo = Math.max(-1, Math.min(1, ny)) * 2.6;
  }

  private desenharParado() {
    for (const g of ["l", "r", "corpo", "orb"] as const) for (const k in this.m[g]) this.m[g][k].x = this.m[g][k].alvo;
    for (const s of this.lista) s.esc.x = s.esc.alvo;
    this.passo(0, true);
  }

  passo(dt: number, estatico = false) {
    this.t += dt;
    if (!estatico) {
      for (const g of ["l", "r", "corpo", "orb"] as const) for (const k in this.m[g]) passo(this.m[g][k], dt);
      passo(this.olhar.x, dt, 120, 16);
      passo(this.olhar.y, dt, 120, 16);
      this.vida(dt);
    }
    const C = this.m.corpo;
    const O = this.m.orb;
    const pula = C.pula.x * Math.abs(Math.sin(this.t * 6)) * -5;
    const treme = C.treme.x * Math.sin(this.t * 38) * 1.2 * Math.max(0, 1 - ((this.t * 1.4) % 1.6));
    const resp = estatico ? 0 : Math.sin(this.t * 2.1) * 0.012;
    const cx = C.dx.x + treme;
    const cy = C.dy.x + pula;
    // corte (1,6 s) e renascer (3,6 s); o crescimento segue o relógio do corte
    if (!estatico) {
      const c = this.corte;
      c.t = c.alvo > c.t ? Math.min(c.alvo, c.t + dt / 1.6) : Math.max(c.alvo, c.t - dt / 1.6);
      if (c.alvo === 1 && c.t > 0.26 && c.t < 0.3 && this.exp !== "surpreso") this.expressao("surpreso"); // a pausa: "ué?"
      if (c.alvo === 1 && c.t >= 1 && this.expAntesDoCorte && this.exp === "surpreso") this.expressao(this.expAntesDoCorte);
      if (this.renasce !== null) {
        const alvo = posicaoDoRenascer(this.minutosDoCorte);
        const passoR = dt / 3.6;
        this.renasce = this.renasce < alvo ? Math.min(alvo, this.renasce + passoR) : Math.max(alvo, this.renasce - passoR);
        if (this.renasce >= 1) this.renasce = null;
      }
    }
    const tc = this.corte.t;
    const antecipa = this.corte.abrindo && tc < 0.4 ? Math.sin(Math.min(1, tc / 0.13) * (Math.PI / 2)) * (1 - Math.min(1, Math.max(0, (tc - 0.13) / 0.13))) : 0;
    const desdeAcordar = this.t - this.acordaEm;
    const pulinho = this.acordaEm && desdeAcordar < 0.6 ? -Math.sin((desdeAcordar / 0.6) * Math.PI) * 5 : 0;
    this.corpo.setAttribute("transform", `translate(${cx.toFixed(2)} ${(cy + antecipa * 2.5 + pulinho).toFixed(2)}) rotate(${C.rot.x.toFixed(2)}) scale(${(C.sx.x - resp + antecipa * 0.08).toFixed(3)} ${(C.sy.x + resp - antecipa * 0.12).toFixed(3)})`);
    this.svg.style.setProperty("--msc-sat", tc > 0.5 ? "var(--msc-lima)" : "var(--msc-oliva)");
    const grave = this.lista.some((x) => !x.saindo && x.it.gravidade === "grave");
    const pose = this.limao.desenhar({ t: tc, abrindo: this.corte.abrindo, u: this.renasce, crescendo: this.minutosDoCorte !== null && this.minutosDoCorte < 5, sua: (grave || this.suando) && this.opts.rosto, relogio: this.t });
    if (this.gRosto) {
      this.gRosto.setAttribute("transform", `translate(${pose.tx.toFixed(2)} ${pose.ty.toFixed(2)}) scale(${Math.max(0.001, pose.sx).toFixed(3)} ${Math.max(0.001, pose.sy).toFixed(3)})`);
      this.gRosto.setAttribute("opacity", pose.visivel ? "1" : "0");
    }
    if (pose.fechado) this.pisca.alvo = 0.06;
    this.sombra.setAttribute("rx", String(17 - pula * 0.5));
    if (!estatico) this.passoDaFesta(dt, cx, cy);

    // satélites: cada um no lado do seu assunto, com a haste do tamanho da espera.
    // Pensando ou comemorando, a constelação gira; ao relaxar, volta para o lugar.
    if (this.exp === "pensando" || this.exp === "comemorando") this.giro += Math.max(0, this.velOrb - 0.4) * 60 * dt;
    else this.giro += (Math.round(this.giro / 360) * 360 - this.giro) * Math.min(1, dt * 2.5);
    const ativos = this.lista.filter((x) => !x.saindo);
    const n = Math.max(1, ativos.length);
    // 1) desejo de cada satélite: ângulo (lado do assunto) e raio (haste pela espera)
    type Alvo = { sat: Sat; a: number; r: number; ordem: number; chave: number };
    const alvos: Alvo[] = [];
    for (const sat of this.lista) {
      const i = Math.max(0, ativos.indexOf(sat));
      const it = sat.it;
      const peso = it.peso ?? 0.35;
      const grave = it.gravidade === "grave" ? 1 : 0;
      const base = it.ang ?? (i * 360) / n - 90;
      // o balanço é do grupo inteiro (mesma fase para todos): oscila sem mudar os vãos
      // nem a ordem; com fase por bolinha, vizinhas trocavam de lugar e se atravessavam
      const balanco = Math.sin(this.t * 0.7) * 6;
      const a = ((base + balanco + this.giro + O.abre.x * (i - (n - 1) / 2) * 10) * Math.PI) / 180;
      const r = O.r.x * (0.9 + (it.dist ?? 0.6) * 0.62) * (1 + O.pulso.x * 0.09 * Math.sin(this.t * 7 + i * 1.3));
      if (!estatico) {
        passo(sat.esc, dt, 120, 14);
        passo(sat.destaque, dt, 160, 16);
      }
      const pulsa = grave * Math.max(0, Math.sin(this.t * 5 + i)) * 1.3;
      sat.rr = Math.max(0, (4.4 + peso * 3.2 + pulsa + sat.destaque.x * 2.2 + O.pulso.x * Math.max(0, Math.sin(this.t * 7 + i * 1.3)) * 1.2) * Math.min(1, sat.esc.x * 1.2));
      if (sat.saindo) {
        sat.tx = Math.cos(a) * r * sat.esc.x;
        sat.ty = Math.sin(a) * r * sat.esc.x;
      } else alvos.push({ sat, a, r, ordem: i, chave: (base * Math.PI) / 180 });
    }
    // 2) ninguém sobrepõe ninguém. Em volta da órbita, na ordem dos ângulos, cada
    // vizinho precisa de um vão do tamanho das duas bolinhas mais a folga. Empurrar
    // pares no plano não convergia quando muitos assuntos queriam o mesmo lado.
    const FOLGA = 4;
    const minRaio = (s: Sat) => 24 + s.rr + 6; // fora do núcleo
    for (const x of alvos) x.r = Math.max(x.r, minRaio(x.sat));
    if (alvos.length > 1) {
      // Ângulo exato para a CORDA entre os dois centros valer a soma dos raios mais
      // a folga. Usar o arco (d / r) dava um vão menor que o preciso quando as
      // bolinhas são grandes perto do núcleo, e duas se sobrepunham (até ~6 px).
      const precisa = (A: Alvo, B: Alvo) => {
        const d = A.sat.rr + B.sat.rr + FOLGA;
        const raio = Math.min(A.r, B.r);
        return 2 * Math.asin(Math.min(1, d / (2 * raio)));
      };
      // não cabe na volta: a órbita cresce até caber
      let soma = 0;
      for (let k = 0; k < alvos.length; k++) soma += precisa(alvos[k], alvos[(k + 1) % alvos.length]);
      if (soma > Math.PI * 2 * 0.98) {
        const f = soma / (Math.PI * 2 * 0.98);
        for (const x of alvos) x.r *= f;
      }
      // Varredura em ordem pela órbita, começando depois do maior vão entre os
      // desejos: cada um fica no seu ângulo ou logo depois do anterior, com o vão
      // que o par precisa. Em ordem não há troca de posição, então sempre assenta.
      const norm = (v: number) => ((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      // RL-16: a ordem em volta da órbita e o começo da varredura saem só do lado PEDIDO
      // (`chave`: o assunto, sem o leque `abre`, o balanço e o giro). Ordenar pelo ângulo
      // já com o leque fazia a ordem mudar com a expressão ("surpreso", "comemorando"):
      // o leque passava as pendências por cima de um calmo, e a mola que volta o leque a
      // zero passa do ponto e inverte o empate. Cada troca de ordem mandava um satélite
      // para o outro lado do grupo, e a mola o levava em linha reta por dentro dele.
      for (const x of alvos) x.chave = norm(x.chave);
      // ordem estável: pelo lado pedido e, no empate, pela ordem de chegada
      alvos.sort((A, B) => A.chave - B.chave || A.ordem - B.ordem);
      let inicio = 0;
      let maiorVao = -1;
      for (let k = 0; k < alvos.length; k++) {
        const ant = alvos[(k - 1 + alvos.length) % alvos.length];
        const vao = norm(alvos[k].chave - ant.chave) || (k === 0 ? Math.PI * 2 : 0);
        if (vao > maiorVao) {
          maiorVao = vao;
          inicio = k;
        }
      }
      const ord = [...alvos.slice(inicio), ...alvos.slice(0, inicio)];
      // o desejo de cada um, desenrolado em volta a partir do primeiro: a chave em ordem
      // crescente, mais o quanto o leque, o balanço e o giro o deslocam (de -180° a 180°)
      const meiaVolta = (v: number) => norm(v + Math.PI) - Math.PI;
      const desejo = ord.map((x) => ord[0].chave + norm(x.chave - ord[0].chave) + meiaVolta(x.a - x.chave));
      const pos = [...desejo];
      for (let k = 1; k < ord.length; k++) pos[k] = Math.max(desejo[k], pos[k - 1] + precisa(ord[k - 1], ord[k]));
      // o último ainda precisa do vão até o primeiro, dando a volta
      const sobra = pos[0] + Math.PI * 2 - pos[ord.length - 1] - precisa(ord[ord.length - 1], ord[0]);
      if (sobra < 0) {
        // não coube andando para a frente: distribui pelo vão mínimo, em volta inteira
        const vaos = ord.map((x, k) => precisa(x, ord[(k + 1) % ord.length]));
        const total = vaos.reduce((t, v) => t + v, 0);
        const escala = (Math.PI * 2) / total;
        for (let k = 1; k < ord.length; k++) pos[k] = pos[k - 1] + vaos[k - 1] * escala;
      }
      // desloca o grupo inteiro (os vãos não mudam) para ficar o mais perto possível dos lados pedidos
      let desvio = 0;
      for (let k = 0; k < ord.length; k++) desvio += pos[k] - desejo[k];
      desvio /= ord.length;
      for (let k = 0; k < ord.length; k++) ord[k].a = pos[k] - desvio;
    }
    for (const x of alvos) {
      x.sat.tx = Math.cos(x.a) * x.r * x.sat.esc.x;
      x.sat.ty = Math.sin(x.a) * x.r * x.sat.esc.x;
    }
    for (const sat of this.lista) {
      // RL-17: a mola anda em coordenadas polares em volta do corpo. Em x e y, quando a
      // constelação gira rápido ("comemorando", ou o giro voltando ao lugar), cada
      // satélite cortava a corda por dentro da órbita e encostava no vizinho.
      const raioAlvo = Math.hypot(sat.tx, sat.ty);
      const angPedido = Math.atan2(sat.ty, sat.tx);
      if (Number.isNaN(sat.ang.x)) sat.ang.x = angPedido; // nasce no núcleo, já no seu lado
      // o alvo é o mesmo ângulo, desenrolado para o lado mais perto de onde a mola está
      sat.ang.alvo = sat.ang.x + ((((angPedido - sat.ang.x + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      sat.rad.alvo = raioAlvo;
      if (estatico) {
        sat.ang.x = sat.ang.alvo;
        sat.rad.x = sat.rad.alvo;
      } else {
        passo(sat.ang, dt, 90, 12);
        passo(sat.rad, dt, 90, 12);
      }
      sat.x.x = cx + Math.cos(sat.ang.x) * sat.rad.x;
      sat.y.x = cy + Math.sin(sat.ang.x) * sat.rad.x;
      const rr = sat.rr;
      // posição também nos atributos de dados: o teste mede a sobreposição por eles
      sat.el.dataset.x = sat.x.x.toFixed(2);
      sat.el.dataset.y = sat.y.x.toFixed(2);
      sat.el.dataset.r = rr.toFixed(2);
      sat.el.setAttribute("d", tc > 0.5 ? FORMA_SEMENTE : FORMA_GOTA);
      const angulo = (Math.atan2(sat.y.x - cy, sat.x.x - cx) * 180) / Math.PI + 90;
      sat.el.setAttribute("transform", `translate(${sat.x.x.toFixed(2)} ${sat.y.x.toFixed(2)}) rotate(${angulo.toFixed(1)}) scale(${Math.max(0.001, rr).toFixed(3)})`);
      const dx = sat.x.x - cx;
      const dy = sat.y.x - cy;
      const d = Math.hypot(dx, dy) || 1;
      sat.linha.setAttribute("opacity", d > 25 ? String(0.5 + sat.destaque.x * 0.4) : "0");
      sat.linha.setAttribute("stroke-width", String(1.4 + sat.destaque.x * 0.8));
      sat.linha.setAttribute("x1", (cx + (dx / d) * 23).toFixed(2));
      sat.linha.setAttribute("y1", (cy + (dy / d) * 23).toFixed(2));
      sat.linha.setAttribute("x2", (sat.x.x - (dx / d) * rr).toFixed(2));
      sat.linha.setAttribute("y2", (sat.y.x - (dy / d) * rr).toFixed(2));
    }
    // pontes desligadas na Marca Limão (satélites soltos)
    for (const sat of [...this.lista]) {
      if (sat.saindo && sat.esc.x < 0.03) {
        sat.el.remove();
        sat.linha.remove();
        this.lista.splice(this.lista.indexOf(sat), 1);
      }
    }

    if (!this.opts.rosto) return;
    const ox = this.olhar.x.x;
    const oy = this.olhar.y.x;
    const fecha = this.pisca.x;
    for (const lado of ["l", "r"] as const) {
      const o = this.m[lado];
      const el = this.olhos[lado];
      if (!el) continue;
      // sorriso nos olhos: o olho cheio fecha como numa piscada e o arco ∩ nasce no lugar
      const s = Math.max(0, Math.min(1, o.sorri.x));
      const cheio = fecha * (1 - s);
      const ht = Math.max(0.45, o.ht.x * cheio);
      const hb = Math.max(0.45, o.hb.x * cheio);
      el.setAttribute("d", caminhoDoOlho({ w: o.w.x, ht, hb, cr: o.cr.x, tl: o.tl.x * cheio, tr: o.tr.x * cheio, bl: o.bl.x * cheio, br: o.br.x * cheio }));
      el.setAttribute("opacity", s > 0.85 ? "0" : "1");
      const pos = `translate(${(o.x.x + ox).toFixed(2)} ${(o.y.x + oy).toFixed(2)}) rotate(${o.rot.x.toFixed(2)})`;
      el.setAttribute("transform", pos);
      const arco = this.arcos[lado];
      if (arco) {
        // semicírculo deitado (∩): a cúbica com as alças na vertical arredonda o topo
        const aw = o.w.x * 0.92;
        const base = 1.8;
        const alca = base - aw * 1.25 * s;
        arco.setAttribute("d", `M${(-aw).toFixed(2)} ${base}C${(-aw).toFixed(2)} ${alca.toFixed(2)} ${aw.toFixed(2)} ${alca.toFixed(2)} ${aw.toFixed(2)} ${base}`);
        arco.setAttribute("stroke-width", "2.7");
        arco.setAttribute("opacity", Math.min(1, Math.max(0, (s - 0.15) / 0.5)).toFixed(3));
        arco.setAttribute("transform", pos);
      }
    }
  }

  /** Amassa o corpo de uma vez (o "espremer"): a mola devolve o esticão. */
  private espremer(forca: number) {
    this.m.corpo.sy.vel -= 2.2 * forca;
    this.m.corpo.sx.vel += 1.7 * forca;
  }

  /** Solta `n` sementes e gotinhas do alto do limão, num leque para cima. */
  private lancar(n: number, forca = 1) {
    for (let i = 0; i < n && this.festa.length < MAX_PARTICULAS; i++) {
      const el = document.createElementNS(NS, "path") as SVGPathElement;
      const semente = Math.random() < 0.7;
      el.setAttribute("d", semente ? FORMA_SEMENTE : FORMA_GOTA);
      el.setAttribute("stroke-width", ".35");
      el.setAttribute("stroke-linejoin", "round");
      el.style.fill = semente ? "var(--msc-semente)" : "var(--msc-lima)";
      el.style.stroke = "var(--msc-contorno, var(--msc-oliva))";
      this.gFesta.appendChild(el);
      // leque para cima: de -60° a +60° em volta da vertical
      const ang = ((-90 + (Math.random() * 2 - 1) * 60) * Math.PI) / 180;
      const v = (115 + Math.random() * 70) * forca;
      this.festa.push({
        el,
        x: (Math.random() * 2 - 1) * 6,
        y: -16,
        vx: Math.cos(ang) * v,
        vy: Math.sin(ang) * v,
        rot: Math.random() * 360,
        giro: (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 360),
        esc: semente ? 2.6 + Math.random() * 0.9 : 2.1 + Math.random() * 0.7,
        vida: 0,
        dura: 0.95 + Math.random() * 0.45,
      });
    }
  }

  /**
   * Comemorando: a cada pulo que toca o chão, espreme e solta mais sementes. As que
   * estão no ar sobem, giram, caem e somem; o grupo acompanha o limão (`cx`, `cy`).
   */
  private passoDaFesta(dt: number, cx: number, cy: number) {
    const comemora = this.exp === "comemorando" && this.opts.rosto && this.m.corpo.pula.x > 0.5;
    // o pulo é |sin(6t)|: toca o chão a cada π/6 s
    const q = Math.floor((this.t * 6) / Math.PI);
    if (comemora && q !== this.quique) {
      if (this.quique >= 0) {
        this.espremer(0.8);
        this.lancar(4 + Math.floor(Math.random() * 2));
      }
      this.quique = q;
    }
    if (!comemora) this.quique = -1;
    for (const p of this.festa) {
      p.vida += dt;
      p.vy += GRAVIDADE * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.giro * dt;
      const u = p.vida / p.dura;
      // aparece num estalo e some no fim da queda
      const op = u < 0.08 ? u / 0.08 : u > 0.7 ? Math.max(0, 1 - (u - 0.7) / 0.3) : 1;
      p.el.setAttribute("opacity", op.toFixed(2));
      p.el.setAttribute("transform", `translate(${(cx + p.x).toFixed(1)} ${(cy + p.y).toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${p.esc.toFixed(2)})`);
    }
    const vivas = this.festa.filter((p) => p.vida < p.dura);
    for (const p of this.festa) if (p.vida >= p.dura) p.el.remove();
    this.festa = vivas;
  }

  /** Piscar e, parado no neutro, mudar de cara de vez em quando. */
  private vida(dt: number) {
    const podePiscar = this.exp !== "dormindo" && this.exp !== "piscando";
    if (podePiscar) {
      this.piscaEm -= dt;
      if (this.piscaEm <= 0) {
        this.pisca.alvo = 0.06;
        if (this.piscaEm < -0.09) {
          this.pisca.alvo = 1;
          this.piscaEm = 2.2 + Math.random() * 3.5;
        }
      }
    } else this.pisca.alvo = 1;
    if (this.renasce !== null && this.renasce < 0.9) this.pisca.alvo = 0.06;
    passo(this.pisca, dt, 900, 40);
    if (!this.opts.vivo) return;
    if (this.voltaDoOcioso > 0) {
      this.voltaDoOcioso -= dt;
      if (this.voltaDoOcioso <= 0) this.expressao("neutro");
      return;
    }
    if (this.exp !== "neutro") return;
    this.ociosoEm -= dt;
    if (this.ociosoEm <= 0) {
      this.ociosoEm = 7 + Math.random() * 6;
      const opcoes: NomeExpressao[] = ["sorrindo", "curioso", "feliz", "pensando", "surpreso"];
      this.expressao(opcoes[Math.floor(Math.random() * opcoes.length)]);
      this.voltaDoOcioso = 2;
    }
  }

  /** Pontes entre satélites vizinhos: nascem de um para o outro, ficam e somem. */
  private passoDasPontes(dt: number) {
    const ativos = this.lista.filter((x) => !x.saindo && x.esc.x > 0.6);
    this.proximaPonte -= dt;
    const vivas = this.pontes.filter((p) => !p.morrendo).length;
    if (this.proximaPonte <= 0 && ativos.length >= 2 && vivas < Math.min(4, ativos.length - 1)) {
      this.proximaPonte = 0.3 + Math.random() * 0.9;
      let melhor: { a: Sat; b: Sat; d: number } | null = null;
      for (let k = 0; k < 3; k++) {
        const a = ativos[Math.floor(Math.random() * ativos.length)];
        const b = ativos[Math.floor(Math.random() * ativos.length)];
        if (a === b || this.pontes.some((p) => !p.morrendo && ((p.a === a && p.b === b) || (p.a === b && p.b === a)))) continue;
        const d = Math.hypot(a.x.x - b.x.x, a.y.x - b.y.x);
        if (!melhor || d < melhor.d) melhor = { a, b, d };
      }
      if (melhor) {
        const el = document.createElementNS(NS, "line") as SVGLineElement;
        el.setAttribute("stroke-linecap", "round");
        el.setAttribute("stroke-width", "1.4");
        el.style.stroke = melhor.a.it.gravidade ? COR_DA_GRAVIDADE[melhor.a.it.gravidade] : "var(--msc-oliva)";
        this.gPontes.appendChild(el);
        this.pontes.push({ a: melhor.a, b: melhor.b, el, op: mola(0), vida: 1.6 + Math.random() * 2.8, morrendo: false });
      }
    }
    for (const p of [...this.pontes]) {
      p.vida -= dt;
      if (p.vida <= 0 || p.a.saindo || p.b.saindo) p.morrendo = true;
      p.op.alvo = p.morrendo ? 0 : 1;
      passo(p.op, dt, 60, 11);
      const op = Math.max(0, Math.min(1, p.op.x));
      const f = p.morrendo ? 1 : op;
      const x1 = p.a.x.x;
      const y1 = p.a.y.x;
      p.el.setAttribute("x1", x1.toFixed(2));
      p.el.setAttribute("y1", y1.toFixed(2));
      p.el.setAttribute("x2", (x1 + (p.b.x.x - x1) * f).toFixed(2));
      p.el.setAttribute("y2", (y1 + (p.b.y.x - y1) * f).toFixed(2));
      p.el.setAttribute("opacity", (op * 0.62).toFixed(3));
      if (p.morrendo && p.op.x < 0.02) {
        p.el.remove();
        this.pontes.splice(this.pontes.indexOf(p), 1);
      }
    }
  }
}
