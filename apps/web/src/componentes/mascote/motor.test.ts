// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { MotorMascote } from "./motor";
import { EXPRESSOES, type NomeExpressao } from "./expressoes";

function svg() {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  document.body.appendChild(el);
  return el as SVGSVGElement;
}

/** Sorteio repetível (mulberry32): o mesmo `Math.random` em toda execução. */
function semente(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * RL-19 (16/10/2026): o motor custa ~1 ms por quadro no jsdom, e o CI roda com cobertura
 * (`vitest run --coverage`), que deixa cada quadro de 2 a 6 vezes mais lento numa máquina
 * de dois núcleos. Com 30 s por teste, três casos de órbita estouraram e o de desempenho
 * mediu 18,9 s contra o teto de 3 s. Por isso:
 * - a medição de tempo só roda sem cobertura (`VITEST_COVERAGE`, ligado no vitest.config);
 * - os casos de órbita assentam em 200 quadros, e o RL-16 faz um ciclo "surpreso → neutro",
 *   não dois. Conferido contra o motor de antes do RL-16 (a44fb019) e do RL-17 (00574e23):
 *   os dois casos continuam reprovando o motor antigo (com 150 quadros no "comemorando"
 *   o RL-17 deixava de reprovar: os 250 ficam);
 * - um caso por ângulo pedido, e teto folgado para o arquivo inteiro, no `describe`: os
 *   casos leves também passam dos 5 s padrão no CI (RL-19b: "crescendo" levou 3,5 s).
 */
const COM_COBERTURA = process.env.VITEST_COVERAGE === "1";
/** Teto por caso (ms). No CI com cobertura o caso mais lento levou 18,5 s (run 38952926101). */
const TETO = 120_000;
/** Quadros para a constelação entrar pelo núcleo e assentar no neutro. */
const ASSENTA = 200;

/** Limão sem cara mudando sozinha, com sete pendências pedidas no mesmo lado (cabem cinco). */
function limaoComSete(ang: number, dist: number) {
  vi.stubGlobal("requestAnimationFrame", () => 0);
  const el = svg();
  const m = new MotorMascote(el, { tamanho: 68, vivo: false });
  m.satelites(Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, gravidade: "atencao" as const, peso: 1, ang, dist, rotulo: `P${i}` })));
  return { el, m };
}

const satelitesDe = (el: SVGSVGElement) => [...el.querySelectorAll(".msc-sats path")] as SVGElement[];

/** Menor folga (px) entre dois satélites quaisquer; negativa quando um encosta no outro. */
function menorFolga(sats: SVGElement[]) {
  const cs = sats.map((c) => [+c.dataset.x!, +c.dataset.y!, +c.dataset.r!]);
  let menor = Infinity;
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) menor = Math.min(menor, Math.hypot(cs[i][0] - cs[j][0], cs[i][1] - cs[j][1]) - cs[i][2] - cs[j][2]);
  return menor;
}

describe("MotorMascote (CP-23)", { timeout: TETO }, () => {
  // O sorteio fixo não vaza para o caso seguinte, nem quando uma conferência falha.
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function limaoComTres() {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 68 });
    m.satelites([
      { id: "a", gravidade: "grave", peso: 1, ang: -92, dist: 1, rotulo: "A" },
      { id: "b", gravidade: "atencao", peso: 0.8, ang: -92, dist: 1, rotulo: "B" },
      { id: "c", gravidade: "decisao", peso: 0.5, ang: -92, dist: 1, rotulo: "C" },
    ]);
    return { el, m };
  }

  it("desenha o limão, olhos e os três satélites da marca", () => {
    const { el, m } = limaoComTres();
    for (let i = 0; i < 60; i++) m.passo(0.016);
    expect(el.querySelectorAll(".msc-sats path").length).toBe(6); // três da marca e três pendências
    expect(el.querySelector(".msc-ol")?.getAttribute("d")).toMatch(/^M/);
    m.destruir();
  });

  // Tempo de relógio só vale sem cobertura: com ela, o v8 mede a si mesmo (RL-19).
  it.skipIf(COM_COBERTURA)("anima mil quadros sem travar (só sem cobertura)", () => {
    const { m } = limaoComTres();
    const t0 = Date.now();
    for (let i = 0; i < 1000; i++) m.passo(0.016);
    expect(Date.now() - t0).toBeLessThan(3000);
    m.destruir();
  });

  // Um caso por ângulo pedido: cada um com o próprio teto (RL-19).
  const LADOS = [[0, 0.5], [-92, 1], [48, 0.1]] as const;

  it.each(LADOS)("nenhum satélite sobrepõe outro em nenhum quadro, com cinco pendências no mesmo lado (ang %s, dist %s); a sexta em diante não entra", (ang, dist) => {
    // RL-13: sem semente e com a cara mudando sozinha (`vivo`), o resultado dependia do
    // sorteio: um "surpreso" no meio da conta fazia um satélite atravessar o grupo (RL-16,
    // corrigido no motor e coberto abaixo). Aqui o assunto é o arranjo; a semente deixa o teste igual em
    // toda execução.
    const sorteio = vi.spyOn(Math, "random").mockImplementation(semente(20261016));
    const { el, m } = limaoComSete(ang, dist);
    let menor = Infinity;
    for (let q = 0; q < 2 * ASSENTA; q++) {
      m.passo(0.016);
      if (q < ASSENTA) continue; // depois de entrar pelo núcleo
      const sats = satelitesDe(el);
      expect(sats.length).toBe(8);
      menor = Math.min(menor, menorFolga(sats));
    }
    expect(menor).toBeGreaterThan(0);
    m.destruir();
    sorteio.mockRestore();
  });

  it.each(LADOS)("RL-16: no \"surpreso\" com as pendências no mesmo lado (ang %s, dist %s), nenhum satélite atravessa o grupo", (ang, dist) => {
    // A órbita do "surpreso" abre o leque (`abre`) e aumenta o raio: o maior vão entre os
    // pedidos mudava de lugar, a varredura começava por outro satélite e um deles pulava
    // para o outro lado do grupo; a mola o levava em linha reta por dentro (até -6,4 px).
    const sorteio = vi.spyOn(Math, "random").mockImplementation(semente(20261016));
    const { el, m } = limaoComSete(ang, dist);
    for (let q = 0; q < ASSENTA; q++) m.passo(0.016); // assenta no neutro
    const sats = satelitesDe(el);
    let menor = Infinity;
    for (const nome of ["surpreso", "neutro"] as const) {
      m.expressao(nome);
      for (let q = 0; q < 200; q++) {
        m.passo(0.016);
        menor = Math.min(menor, menorFolga(sats));
      }
    }
    expect(satelitesDe(el)).toHaveLength(sats.length);
    expect(menor).toBeGreaterThan(0);
    m.destruir();
    sorteio.mockRestore();
  });

  it.each(LADOS)("RL-17: a constelação girando (\"comemorando\") e voltando ao lugar não encosta um satélite no outro (ang %s, dist %s)", (ang, dist) => {
    // Com a mola em x e y, o giro rápido fazia cada satélite cortar a corda por dentro da
    // órbita, e o grupo encolhia até se sobrepor (até -14 px). A mola anda pela órbita.
    const sorteio = vi.spyOn(Math, "random").mockImplementation(semente(20261016));
    const { el, m } = limaoComSete(ang, dist);
    for (let q = 0; q < ASSENTA; q++) m.passo(0.016);
    const sats = satelitesDe(el);
    let menor = Infinity;
    for (const nome of ["comemorando", "neutro"] as const) {
      m.expressao(nome);
      for (let q = 0; q < 250; q++) {
        m.passo(0.016);
        menor = Math.min(menor, menorFolga(sats));
      }
    }
    expect(satelitesDe(el)).toHaveLength(sats.length);
    expect(menor).toBeGreaterThan(0);
    m.destruir();
    sorteio.mockRestore();
  });

  it("troca todas as expressões e volta, e o satélite resolvido sai pelo núcleo", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 68 });
    for (const nome of Object.keys(EXPRESSOES) as NomeExpressao[]) {
      m.expressao(nome);
      for (let i = 0; i < 30; i++) m.passo(0.016);
    }
    m.satelites([{ id: "x", gravidade: "grave", rotulo: "X" }]);
    for (let i = 0; i < 60; i++) m.passo(0.016);
    expect(el.querySelectorAll(".msc-sats path").length).toBe(4);
    m.satelites([]);
    for (let i = 0; i < 200; i++) m.passo(0.016);
    expect(el.querySelectorAll(".msc-sats path").length).toBe(3);
    m.destruir();
  });

  it("sorrindo, feliz e comemorando fecham o olho em arco; neutro volta ao olho cheio", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 68, vivo: false });
    const arco = el.querySelector(".msc-al") as SVGPathElement;
    const olho = el.querySelector(".msc-ol") as SVGPathElement;
    for (let i = 0; i < 30; i++) m.passo(0.016);
    expect(Number(arco.getAttribute("opacity"))).toBe(0);
    expect(olho.getAttribute("opacity")).toBe("1");
    for (const nome of ["sorrindo", "feliz", "comemorando"] as NomeExpressao[]) {
      m.expressao(nome);
      for (let i = 0; i < 90; i++) m.passo(0.016);
      expect(Number(arco.getAttribute("opacity"))).toBe(1);
      expect(olho.getAttribute("opacity")).toBe("0");
      expect(arco.getAttribute("d")).toMatch(/^M.*C/);
    }
    m.expressao("neutro");
    for (let i = 0; i < 90; i++) m.passo(0.016);
    expect(Number(arco.getAttribute("opacity"))).toBe(0);
    expect(olho.getAttribute("opacity")).toBe("1");
    m.destruir();
  });

  it("ML-13: abrir com o limão adulto corta (vira a fatia) e fechar faz renascer até o estágio do relógio", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 96 });
    m.crescimento(null);
    expect(el.querySelector(".msc-inteiro")?.getAttribute("opacity") ?? "1").toBe("1");
    m.abrir(true);
    for (let i = 0; i < 130; i++) m.passo(0.016); // ~2 s: o corte leva 1,6 s
    expect(el.querySelector(".msc-fatia")?.getAttribute("opacity")).toBe("1");
    expect(el.querySelector(".msc-inteiro")?.getAttribute("opacity")).toBe("0");
    // cortado há 3 min: ao fechar, renasce e para no botão (sem o limão ainda)
    m.crescimento(3);
    m.fechar();
    for (let i = 0; i < 400; i++) m.passo(0.016);
    expect(el.querySelector(".msc-botao")?.getAttribute("opacity")).toBe("1");
    expect(el.querySelector(".msc-inteiro")?.getAttribute("opacity")).toBe("0");
    // passou dos 5 min: volta a ser o limão adulto
    m.crescimento(5.5);
    for (let i = 0; i < 300; i++) m.passo(0.016);
    expect(el.querySelector(".msc-inteiro")?.getAttribute("opacity")).toBe("1");
    expect(el.querySelector(".msc-semente")?.getAttribute("opacity")).toBe("0");
    m.destruir();
  });

  it("ML-13: crescendo, abrir não corta (só acorda)", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 96 });
    m.crescimento(1);
    m.abrir(false);
    for (let i = 0; i < 130; i++) m.passo(0.016);
    expect(el.querySelector(".msc-fatia")?.getAttribute("opacity")).not.toBe("1");
    m.destruir();
  });

  it("ML-08: o limão do login fica sem satélites e sua suco sem pendência grave", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 160, semSatelites: true });
    m.passo(0.016);
    expect((el.querySelector(".msc-sats") as SVGGElement).style.display).toBe("none");
    const suor = () => Number(el.querySelector(".msc-suor")?.getAttribute("opacity") ?? 0);
    expect(suor()).toBe(0);
    m.suar(true);
    let viu = 0;
    for (let i = 0; i < 40; i++) {
      m.passo(0.016);
      viu = Math.max(viu, suor());
    }
    expect(viu).toBeGreaterThan(0);
    m.suar(false);
    m.passo(0.016);
    expect(suor()).toBe(0);
    m.destruir();
  });

  // Lucas, 30/10/2026: comemorando espreme e joga sementes e gotinhas para o alto.
  it("comemorando explode sementes para cima e joga mais a cada pulo", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 68, vivo: false, semSatelites: true });
    const festa = () => [...el.querySelectorAll(".msc-festa path")];
    m.expressao("comemorando");
    expect(festa().length).toBeGreaterThanOrEqual(10);
    m.passo(0.016);
    // sobem: a primeira leva sai do alto do limão para cima
    const ys = festa().map((p) => Number(/translate\([^ ]+ ([^)]+)\)/.exec(p.getAttribute("transform") ?? "")?.[1]));
    expect(ys.every((y) => y < 0)).toBe(true);
    for (let i = 0; i < 150; i++) m.passo(0.016); // 2,4 s: passou a explosão, seguem os pulos
    expect(festa().length).toBeGreaterThan(0);
    m.expressao("neutro");
    for (let i = 0; i < 120; i++) m.passo(0.016);
    expect(festa().length).toBe(0);
    m.destruir();
  });

  it("com movimento reduzido, comemorando não joga sementes", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const el = svg();
    const m = new MotorMascote(el, { tamanho: 68, vivo: false, semSatelites: true });
    m.expressao("comemorando");
    expect(el.querySelectorAll(".msc-festa path").length).toBe(0);
    m.destruir();
  });
});
