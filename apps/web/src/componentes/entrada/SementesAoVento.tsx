"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Sementes à deriva no lado da marca (ML-08, da direção C aprovada pelo Lucas em
 * 05/10/2026). Andam devagar; perto do mouse as mais próximas se ligam por um rabisco
 * de mão (nunca reta de régua). Ao entrar, todas correm para o limão (`juntar`).
 *
 * Um canvas só, no lado da marca; para quando a aba sai de foco; quem pede menos
 * movimento vê as sementes paradas. Cores pelos tokens (`--marca-limao` e
 * `--text-strong`), lidas do CSS: seguem o tema sem recriar nada.
 */
type Semente = {
  x: number;
  y: number;
  a: number;
  v: number;
  r: number;
  s: number;
  w: number;
  fx?: number;
  fy?: number;
};

export function SementesAoVento({
  alvo,
  juntar,
}: {
  alvo: RefObject<HTMLElement | null>;
  juntar: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const juntarRef = useRef(juntar);
  const juntouEm = useRef<number | null>(null);
  useEffect(() => {
    juntarRef.current = juntar;
    juntouEm.current = juntar ? performance.now() : null;
  }, [juntar]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    const cx = cv.getContext("2d");
    if (!cx) return undefined;
    const parado = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let W = 0;
    let H = 0;
    let lista: Semente[] = [];
    let seed = 9;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const medir = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = W < 600 ? 10 : 26;
      if (lista.length !== n) {
        seed = 9;
        lista = Array.from({ length: n }, () => ({
          x: rnd() * W,
          y: rnd() * H * 0.85,
          a: rnd() * 6.28,
          v: 0.1 + rnd() * 0.16,
          r: rnd() * 6.28,
          s: 4 + rnd() * 3.5,
          w: rnd() * 6.28,
        }));
      }
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(cv);

    let mx = -999;
    let my = -999;
    const mover = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
    };
    const sair = () => {
      mx = my = -999;
    };
    window.addEventListener("pointermove", mover, { passive: true });
    document.addEventListener("pointerleave", sair);

    const cores = () => {
      const st = getComputedStyle(cv);
      return {
        semente: st.getPropertyValue("--marca-limao").trim() || "currentColor",
        linha: st.getPropertyValue("--text-strong").trim() || "currentColor",
      };
    };
    const desenharSemente = (p: Semente, cor: string) => {
      cx.save();
      cx.translate(p.x, p.y);
      cx.rotate(p.r);
      cx.beginPath();
      cx.moveTo(0, -p.s);
      cx.bezierCurveTo(p.s * 0.75, -p.s * 0.2, p.s * 0.55, p.s * 0.9, 0, p.s);
      cx.bezierCurveTo(
        -p.s * 0.55,
        p.s * 0.9,
        -p.s * 0.75,
        -p.s * 0.2,
        0,
        -p.s,
      );
      cx.strokeStyle = cor;
      cx.globalAlpha = 0.6;
      cx.lineWidth = 1.3;
      cx.stroke();
      cx.restore();
    };
    const rabisco = (
      a: { x: number; y: number; w: number },
      b: { x: number; y: number; w: number },
      cor: string,
      t: number,
      alfa: number,
    ) => {
      cx.beginPath();
      cx.moveTo(a.x, a.y);
      for (let i = 1; i <= 12; i++) {
        const k = i / 12;
        cx.lineTo(
          a.x + (b.x - a.x) * k + Math.sin(k * 9 + t + a.w) * 1.6,
          a.y + (b.y - a.y) * k + Math.cos(k * 7 + t + b.w) * 1.6,
        );
      }
      cx.strokeStyle = cor;
      cx.globalAlpha = alfa;
      cx.lineWidth = 1.1;
      cx.lineCap = "round";
      cx.stroke();
      cx.globalAlpha = 1;
    };

    let laco = 0;
    const quadro = (agora: number) => {
      const { semente, linha } = cores();
      cx.clearRect(0, 0, W, H);
      const t = agora / 1000;
      // para onde correm: o centro do limão
      let ax = W * 0.75;
      let ay = H * 0.75;
      const el = alvo.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const c = cv.getBoundingClientRect();
        ax = r.left - c.left + r.width / 2;
        ay = r.top - c.top + r.height / 2;
      }
      const k =
        juntouEm.current !== null
          ? Math.min(1, (agora - juntouEm.current) / 900)
          : 0;
      const kk = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      for (const p of lista) {
        if (juntarRef.current && !parado) {
          if (p.fx === undefined) {
            p.fx = p.x;
            p.fy = p.y;
          }
          const raio = W < 600 ? 40 : 70;
          p.x = p.fx + (ax + Math.cos(p.w) * raio - p.fx) * kk;
          p.y =
            (p.fy ?? p.y) + (ay + Math.sin(p.w) * raio - (p.fy ?? p.y)) * kk;
        } else if (!parado) {
          p.fx = undefined;
          p.fy = undefined;
          p.x += Math.cos(p.a) * p.v;
          p.y += Math.sin(p.a) * p.v;
          p.r += 0.002;
          p.a += Math.sin(t + p.w) * 0.003;
          if (p.x < -20) p.x = W + 20;
          if (p.x > W + 20) p.x = -20;
          if (p.y < -20) p.y = H + 20;
          if (p.y > H + 20) p.y = -20;
        }
      }
      if (juntarRef.current && !parado) {
        for (const p of lista)
          rabisco(p, { x: ax, y: ay, w: 0 }, semente, t, 0.35 * kk);
      } else {
        const perto = lista
          .map((p) => ({ p, d: Math.hypot(p.x - mx, p.y - my) }))
          .filter((x) => x.d < 170)
          .sort((a, b) => a.d - b.d)
          .slice(0, 5)
          .map((x) => x.p);
        for (let i = 1; i < perto.length; i++)
          rabisco(perto[i - 1], perto[i], linha, t, 0.5);
      }
      for (const p of lista) desenharSemente(p, semente);
      if (!parado) laco = requestAnimationFrame(quadro);
    };
    const ligar = () => {
      cancelAnimationFrame(laco);
      laco = requestAnimationFrame(quadro);
    };
    const visibilidade = () => {
      if (document.hidden) cancelAnimationFrame(laco);
      else ligar();
    };
    document.addEventListener("visibilitychange", visibilidade);
    ligar();
    return () => {
      cancelAnimationFrame(laco);
      obs.disconnect();
      window.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerleave", sair);
      document.removeEventListener("visibilitychange", visibilidade);
    };
  }, [alvo]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
