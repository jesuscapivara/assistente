"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { EXPRESSOES, caminhoDoOlho, type NomeExpressao, type Olho } from "@/componentes/mascote/expressoes";

/**
 * A abertura do site (pedido do Lucas, 29/11/2026): os dois limões da marca numa história.
 * O limão inteiro se prepara, é riscado e estala em duas metades (com suco); cada metade
 * gira e vira uma fatia, um lado e o outro do mesmo limão. As fatias conversam, como
 * agentes resolvendo o problema da pessoa, e depois voltam a fechar o limão inteiro.
 * Os olhos seguem o mouse, como no mascote. Corpo, folha, gomos e olhos são os do
 * mascote (`componentes/mascote`); o diálogo é o mesmo exemplo do card ao lado.
 * Com "reduzir movimento", fica o limão inteiro parado.
 */

type Lado = "e" | "d";
type Fala = { lado: Lado; texto: string };
type Quadro = {
  /** o traço do corte risca o limão */
  faca: boolean;
  /** as metades do limão inteiro se afastaram */
  cortado: boolean;
  /** cada metade girou e virou fatia */
  fatias: boolean;
  inteiro: NomeExpressao;
  e: NomeExpressao;
  d: NomeExpressao;
  fala: Fala | null;
  digitando: boolean;
};

const INICIO: Quadro = { faca: false, cortado: false, fatias: false, inteiro: "neutro", e: "neutro", d: "neutro", fala: null, digitando: false };

/** O roteiro: [ms desde o início do ciclo, o que muda]. */
const ROTEIRO: Array<[number, Partial<Quadro>]> = [
  [0, INICIO],
  [1300, { inteiro: "concentrado" }],
  [1800, { faca: true }],
  [2150, { cortado: true }],
  [2400, { faca: false }],
  [2650, { fatias: true, e: "surpreso", d: "surpreso" }],
  [3400, { e: "curioso", d: "neutro" }],
  [3900, { fala: { lado: "e", texto: "Quem tá esperando resposta?" }, digitando: true, d: "ouvindo" }],
  [4500, { digitando: false }],
  [6400, { fala: { lado: "d", texto: "A Carla, desde quinta." }, digitando: true, e: "ouvindo", d: "neutro" }],
  [7000, { digitando: false }],
  [8800, { fala: null, e: "pensando", d: "curioso" }],
  [9600, { fala: { lado: "e", texto: "Preparo o rascunho?" }, digitando: true }],
  [10200, { digitando: false, e: "neutro" }],
  [11900, { fala: { lado: "d", texto: "Pronto. Só falta o seu sim." }, digitando: true, d: "concentrado" }],
  [12500, { digitando: false, d: "sorrindo", e: "sorrindo" }],
  [14700, { fala: null, e: "neutro", d: "neutro" }],
  [15300, { fatias: false }],
  [16000, { cortado: false, inteiro: "feliz" }],
  [17800, { inteiro: "neutro" }],
];
const CICLO = 20000;

const CORPO = "M-46 2 C -46 -25, -23 -42, 0 -42 C 23 -42, 46 -25, 46 2 C 46 27, 25 42, 0 42 C -25 42, -46 27, -46 2Z";
/** Os gomos da fatia, iguais aos de `marcacaoDoLimao` do mascote (espaço de raio 50). */
const GOMOS = Array.from({ length: 8 }, (_, i) => {
  const a0 = -Math.PI / 2 + (i * Math.PI) / 4 + 0.08;
  const a1 = -Math.PI / 2 + ((i + 1) * Math.PI) / 4 - 0.08;
  const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M${pt(29, a0)}L${pt(41, a0)}A41 41 0 0 1 ${pt(41, a1)}L${pt(29, a1)}A29 29 0 0 0 ${pt(29, a0)}Z`;
});
const GOTA = "M0 -4 C 2.6 0, 2.6 3.2, 0 4.6 C -2.6 3.2, -2.6 0, 0 -4Z";
/** O espirro do corte: [y de saída, deslocamento x, deslocamento y, giro]. */
const GOTAS: Array<[number, number, number, number]> = [
  [-22, -30, -34, -40], [-6, -38, -12, -70], [12, -26, 6, -20],
  [-26, 28, -36, 50], [-4, 40, -16, 80], [14, 24, 4, 30],
];

// Onde ficam as fatias e o tamanho delas (raio 50 do mascote em escala).
const FATIA_X = 52;
const FATIA_ESC = 0.8;
const METADE_X = 15;

/** Um olho do mascote, no lugar (cx, cy), com o olhar deslocado (dx, dy). */
function OlhoVivo({ o, esc, cx, cy, dx, dy }: { o: Olho; esc: number; cx: number; cy: number; dx: number; dy: number }) {
  // fechando para o sorriso ∩: o olho cheio some e nasce o arco, como no motor
  const s = o.sorri >= 0.85 ? 1 : 0;
  const cheio = 1 - s;
  const d = caminhoDoOlho({
    w: o.w,
    ht: Math.max(0.45, o.ht * cheio),
    hb: Math.max(0.45, o.hb * cheio),
    cr: o.cr,
    tl: o.tl * cheio,
    tr: o.tr * cheio,
    bl: o.bl * cheio,
    br: o.br * cheio,
  });
  const aw = o.w * 0.92;
  const transform = `translate(${(cx + o.x * esc + dx).toFixed(2)}px, ${(cy + o.y * esc + dy).toFixed(2)}px) rotate(${o.rot}deg) scale(${esc})`;
  return (
    <g className="tc-olho" style={{ transform }}>
      <path d={d} fill="var(--kp-n-900)" opacity={1 - s} className="tc-d" />
      <path
        d={`M${-aw} 1.8C${-aw} ${1.8 - aw * 1.25} ${aw} ${1.8 - aw * 1.25} ${aw} 1.8`}
        fill="none"
        stroke="var(--kp-n-900)"
        strokeWidth={2.7}
        strokeLinecap="round"
        opacity={s}
        className="tc-arco"
      />
    </g>
  );
}

type Olhar = { x: number; y: number };

function Olhos({ exp, esc, cx, cy, olhar, piscando }: { exp: NomeExpressao; esc: number; cx: number; cy: number; olhar: Olhar; piscando: boolean }) {
  const e = EXPRESSOES[piscando && exp !== "dormindo" ? "piscando" : exp];
  return (
    <>
      <OlhoVivo o={e.l} esc={esc} cx={cx} cy={cy} dx={olhar.x} dy={olhar.y} />
      <OlhoVivo o={e.r} esc={esc} cx={cx} cy={cy} dx={olhar.x} dy={olhar.y} />
    </>
  );
}

function Balao({ fala, digitando }: { fala: Fala | null; digitando: boolean }) {
  if (!fala) return null;
  const texto = digitando ? "" : fala.texto;
  const largura = digitando ? 34 : Math.max(40, texto.length * 4.55 + 18);
  const cx = fala.lado === "e" ? -FATIA_X : FATIA_X;
  // o balão fica sobre quem fala, sem sair do quadro
  const x = Math.min(118 - largura, Math.max(-118, cx - largura / 2));
  const y = -78;
  return (
    <g key={`${fala.lado}${fala.texto}`} className={`tc-balao tc-balao-${fala.lado}`}>
      <path d={`M${cx - 5} ${y + 19} L${cx} ${y + 27} L${cx + 5} ${y + 19}Z`} className="tc-balao-fundo" />
      <rect x={x} y={y} width={largura} height={20} rx={10} className="tc-balao-fundo" />
      {digitando ? (
        <g className="tc-digitando">
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={x + 10 + i * 7} cy={y + 10} r={2.1} style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </g>
      ) : (
        <text x={x + largura / 2} y={y + 13.6} textAnchor="middle" className="tc-texto">
          {texto}
        </text>
      )}
    </g>
  );
}

/**
 * Uma metade do limão inteiro: estala para o lado no corte e, ao virar fatia, fecha
 * girando (só depois que a fatia começa a nascer no mesmo lugar, e o contrário na volta).
 */
function Metade({ lado, q }: { lado: Lado; q: Quadro }) {
  const sinal = lado === "e" ? -1 : 1;
  const afastada = q.cortado ? `translate(${sinal * METADE_X}px, 0px) rotate(${sinal * 4}deg)` : "translate(0px, 0px) rotate(0deg)";
  const gira: CSSProperties = { transform: `scaleX(${q.fatias ? 0 : 1})`, transitionDelay: q.fatias ? "0s" : ".28s" };
  return (
    <g className="tc-metade" style={{ transform: afastada }}>
      <g className="tc-gira" style={gira}>
        <g clipPath={`url(#tc-${lado})`}>
          {lado === "d" ? (
            <g>
              <path d="M3 -41 q2 -8 6 -11" fill="none" strokeWidth={3.2} strokeLinecap="round" stroke="var(--kp-brand-600)" />
              <path d="M8 -50 C 18 -66, 36 -64, 40 -55 C 30 -48, 17 -47, 8 -50Z" fill="var(--kp-brand-600)" />
            </g>
          ) : null}
          <path d={CORPO} fill="var(--kp-brand-400)" stroke="var(--kp-brand-700)" strokeWidth={1.5} />
          {/* a polpa aparece na borda do corte quando a metade estala */}
          <ellipse cx={0} cy={1} rx={6} ry={38} fill="color-mix(in srgb, var(--kp-brand-400) 45%, var(--kp-n-0))" stroke="var(--kp-brand-700)" strokeWidth={1.2} className="tc-corte" style={{ opacity: q.cortado ? 1 : 0 }} />
        </g>
      </g>
    </g>
  );
}

/** A fatia de cada metade: nasce onde a metade estava, desliza para o lado e pousa. */
function Fatia({ lado, q, olhar, piscando }: { lado: Lado; q: Quadro; olhar: Olhar; piscando: boolean }) {
  const sinal = lado === "e" ? -1 : 1;
  const pouso = useRef<SVGGElement>(null);
  // pousa com um quique, uma vez, quando termina de deslizar
  useEffect(() => {
    if (!q.fatias || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    pouso.current?.animate(
      [
        { transform: "translateY(-7px) scale(.96, 1.05)" },
        { transform: "translateY(0px) scale(1.07, .92)", offset: 0.45 },
        { transform: "translateY(-1.5px) scale(.98, 1.02)", offset: 0.75 },
        { transform: "none" },
      ],
      { duration: 520, delay: 380, easing: "ease-out" },
    );
  }, [q.fatias]);
  const fala = q.fatias && q.fala?.lado === lado;
  // conversando, as fatias se olham; quietas, olham o mouse
  const conversando = q.fala !== null;
  const olharDaFatia = conversando ? { x: -sinal * 2.5, y: 0 } : olhar;
  const lugar: CSSProperties = {
    transform: q.fatias ? `translate(${sinal * FATIA_X}px, 2px) rotate(${-sinal * 5}deg)` : `translate(${sinal * METADE_X}px, 0px) rotate(0deg)`,
    transitionDelay: q.fatias ? ".12s" : "0s",
  };
  const gira: CSSProperties = { transform: `scaleX(${q.fatias ? 1 : 0})`, transitionDelay: q.fatias ? ".12s" : "0s" };
  return (
    <g className="tc-fatia" style={lugar}>
      <g className="tc-gira" style={gira}>
        <g ref={pouso} className="tc-pouso">
         <g className={fala ? "tc-fala" : undefined}>
          <g transform={`scale(${FATIA_ESC})`}>
            <circle r={50} fill="var(--kp-brand-600)" />
            <circle r={45} fill="var(--kp-n-0)" />
            {GOMOS.map((d) => (
              <path key={d} d={d} fill="var(--kp-brand-400)" />
            ))}
            <circle r={27} fill="var(--kp-n-0)" />
            <circle r={50} fill="none" stroke="var(--kp-brand-700)" strokeWidth={1.5} />
            <Olhos exp={q[lado]} esc={1.45} cx={0} cy={0} olhar={olharDaFatia} piscando={piscando} />
          </g>
         </g>
        </g>
      </g>
    </g>
  );
}

export function TeoConversa({ className }: { className?: string }) {
  const [q, setQ] = useState<Quadro>(INICIO);
  const [piscando, setPiscando] = useState(false);
  const [olhar, setOlhar] = useState<Olhar>({ x: 0, y: 0 });
  // cada corte e cada fechamento ganham uma chave nova, para as animações de uma vez recomeçarem
  const [vez, setVez] = useState(0);
  const ref = useRef<SVGSVGElement>(null);
  const inteiro = useRef<SVGGElement>(null);
  // ao fechar de novo, o limão dá um "pop" (as metades batem e ele estufa)
  useEffect(() => {
    if (q.cortado || vez === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    inteiro.current?.animate(
      [
        { transform: "none" },
        { transform: "scale(.9, 1.08)", offset: 0.3 },
        { transform: "scale(1.06, .95)", offset: 0.6 },
        { transform: "none" },
      ],
      { duration: 560, delay: 380, easing: "ease-out" },
    );
  }, [q.cortado, vez]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let timers: Array<ReturnType<typeof setTimeout>> = [];
    const ciclo = () => {
      timers = ROTEIRO.map(([ms, muda]) =>
        setTimeout(() => {
          setQ((a) => ({ ...a, ...muda }));
          if ("cortado" in muda) setVez((v) => v + 1);
        }, ms),
      );
      timers.push(setTimeout(ciclo, CICLO));
    };
    ciclo();
    return () => timers.forEach(clearTimeout);
  }, []);

  // pisca sozinho, de vez em quando, como o mascote
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let t: ReturnType<typeof setTimeout>;
    const agenda = () => {
      t = setTimeout(() => {
        setPiscando(true);
        t = setTimeout(() => {
          setPiscando(false);
          agenda();
        }, 130);
      }, 2400 + Math.random() * 2600);
    };
    agenda();
    return () => clearTimeout(t);
  }, []);

  // os olhos seguem o mouse, como no mascote: mais perto, mais o olhar se desloca
  useEffect(() => {
    let quadro = 0;
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const vx = e.clientX - (r.left + r.width / 2);
        const vy = e.clientY - (r.top + r.height * 0.55);
        const dist = Math.hypot(vx, vy) || 1;
        const forca = Math.min(1, dist / 260) * 4.5;
        setOlhar({ x: (vx / dist) * forca, y: (vy / dist) * forca * 0.75 });
      });
    };
    const sair = () => setOlhar({ x: 0, y: 0 });
    window.addEventListener("pointermove", mover, { passive: true });
    document.addEventListener("pointerleave", sair);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerleave", sair);
    };
  }, []);

  const antecipa = q.inteiro === "concentrado" && !q.cortado;
  return (
    <svg ref={ref} viewBox="-120 -86 240 140" className={`teo-conversa ${className ?? ""}`} aria-hidden="true">
      <defs>
        <clipPath id="tc-e">
          <rect x={-60} y={-80} width={60.6} height={140} />
        </clipPath>
        <clipPath id="tc-d">
          <rect x={-0.6} y={-80} width={60.6} height={140} />
        </clipPath>
      </defs>
      <ellipse cx={0} cy={46} rx={q.fatias ? 96 : q.cortado ? 56 : 42} ry={3.2} className="tc-sombra" />
      {/* o limão inteiro: se prepara (encolhe) antes do corte e dá um "pop" ao fechar */}
      <g ref={inteiro} className="tc-inteiro">
        <g className="tc-antecipa" style={{ transform: antecipa ? "translateY(3px) scale(1.06, .93)" : "none" }}>
          <Metade lado="e" q={q} />
          <Metade lado="d" q={q} />
          <g className="tc-olhos" style={{ opacity: q.cortado ? 0 : 1 }}>
            <Olhos exp={q.inteiro} esc={2} cx={0} cy={0} olhar={olhar} piscando={piscando} />
          </g>
          {/* o risco do corte, de cima a baixo */}
          <path d="M0 -50 L0 48" pathLength={1} fill="none" stroke="var(--kp-brand-700)" strokeWidth={1.6} strokeLinecap="round" className="tc-risco" style={{ strokeDashoffset: q.faca ? 0 : 1, opacity: q.faca ? 1 : 0 }} />
        </g>
      </g>
      {q.cortado ? (
        <g key={`gotas${vez}`} aria-hidden>
          {GOTAS.map(([y, dx, dy, giro], i) => (
            <path
              key={i}
              d={GOTA}
              className="tc-gota"
              fill="var(--kp-brand-400)"
              stroke="var(--kp-brand-700)"
              strokeWidth={0.8}
              style={{ "--y": `${y}px`, "--dx": `${dx}px`, "--dy": `${dy}px`, "--giro": `${giro}deg` } as CSSProperties}
            />
          ))}
        </g>
      ) : null}
      <Fatia lado="e" q={q} olhar={olhar} piscando={piscando} />
      <Fatia lado="d" q={q} olhar={olhar} piscando={piscando} />
      <Balao fala={q.fatias ? q.fala : null} digitando={q.digitando} />
    </svg>
  );
}
