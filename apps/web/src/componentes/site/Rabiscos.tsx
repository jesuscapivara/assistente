"use client";

import { useEffect } from "react";

/*
 * Linha à mão da marca (rabisco e fio), portada da maquete v2.
 *
 * Desenha, dentro de `.kore`:
 *   - `[data-rb="sub|risca|check|circ"]`: sublinhado, risco, check e círculo;
 *   - `svg.liga[data-de][data-para]`: a ligação entre duas coisas ligadas no
 *     produto (nunca enfeite), com `data-arco` opcional;
 *   - `svg.liga[data-fio]` + `svg.ponta` irmão: o traço que continua o limão,
 *     passa por trás da tela e volta por cima dela com a ponta da seta.
 *
 * Tremor determinístico (semente fixa): o mesmo desenho a cada carga.
 */

type Pt = [number, number];

function semente(s: number) {
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function caminho(pts: Pt[]) {
  let d = "M" + pts[0][0].toFixed(1) + "," + pts[0][1].toFixed(1);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    d += " Q" + p[0].toFixed(1) + "," + p[1].toFixed(1) + " " + ((p[0] + q[0]) / 2).toFixed(1) + "," + ((p[1] + q[1]) / 2).toFixed(1);
  }
  const u = pts[pts.length - 1];
  return d + " L" + u[0].toFixed(1) + "," + u[1].toFixed(1);
}

function svgDe(el: HTMLElement) {
  let s = el.querySelector<SVGSVGElement>(":scope>svg.rbsvg");
  if (!s) {
    s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", "rbsvg");
    s.setAttribute("aria-hidden", "true");
    el.appendChild(s);
  }
  return s;
}

function cabeca(u: Pt, v: Pt, s: number) {
  const ang = Math.atan2(u[1] - v[1], u[0] - v[0]);
  const p1: Pt = [u[0] - s * Math.cos(ang - 0.5), u[1] - s * Math.sin(ang - 0.5)];
  const p2: Pt = [u[0] - s * Math.cos(ang + 0.5), u[1] - s * Math.sin(ang + 0.5)];
  return " M" + p1[0].toFixed(1) + "," + p1[1].toFixed(1) + " L" + u[0].toFixed(1) + "," + u[1].toFixed(1) + " L" + p2[0].toFixed(1) + "," + p2[1].toFixed(1);
}

const TRACO = (w: number) => `" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function desenhar(el: HTMLElement, i: number) {
  const tipo = el.dataset.rb;
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (!w || !h) return;
  const r = semente(17 + i * 31);
  let pts: Pt[] = [];
  let n: number;
  if (tipo === "sub") {
    n = Math.max(8, Math.round(w / 22));
    for (let k = 0; k <= n; k++) pts.push([-4 + (k * (w + 8)) / n, h * 0.98 + (r() - 0.5) * 4 + Math.sin(k / 1.7) * 1.4]);
  } else if (tipo === "risca") {
    n = Math.max(6, Math.round(w / 24));
    for (let k = 0; k <= n; k++) pts.push([-6 + (k * (w + 12)) / n, h * 0.55 + (r() - 0.5) * 5 - (k / n) * 6]);
  } else if (tipo === "check") {
    pts = [[-18, h * 0.5], [-12, h * 0.5 + 6], [-10, h * 0.82], [-2, h * 0.15]];
  } else if (tipo === "circ") {
    const cx = w / 2, cy = h / 2, rx = w / 2 + 10, ry = h / 2 + 6;
    n = 36;
    for (let k = 0; k <= n + 3; k++) {
      const a = -0.4 + (k / n) * Math.PI * 2.08;
      pts.push([cx + Math.cos(a) * (rx + (r() - 0.5) * 5), cy + Math.sin(a) * (ry + (r() - 0.5) * 4)]);
    }
  } else return;
  const s = svgDe(el);
  s.setAttribute("viewBox", "0 0 " + w + " " + h);
  s.innerHTML = '<path d="' + caminho(pts) + TRACO(3);
}

function ligar(sv: SVGSVGElement, i: number) {
  const box = sv.parentElement;
  const a = document.getElementById(sv.dataset.de ?? "");
  const b = document.getElementById(sv.dataset.para ?? "");
  if (!box || !a || !b) return;
  const R = box.getBoundingClientRect(), A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
  if (!R.width) return;
  let ax = A.left + A.width / 2 - R.left, ay = A.top + A.height / 2 - R.top;
  let bx = B.left + B.width / 2 - R.left, by = B.top + B.height / 2 - R.top;
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  const sa = Math.min(A.width, A.height) / 2, sb = Math.min(B.width, B.height) / 2;
  ax += (dx / len) * sa; ay += (dy / len) * sa; bx -= (dx / len) * (sb + 6); by -= (dy / len) * (sb + 6);
  const r = semente(91 + i * 13), n = Math.max(8, Math.round(len / 40)), pts: Pt[] = [];
  const mx = -dy / len, my = dx / len;
  const arc = sv.dataset.arco != null ? Number(sv.dataset.arco) : Math.min(60, len * 0.18) * (i % 2 ? 1 : -1);
  for (let k = 0; k <= n; k++) {
    const t = k / n, bend = Math.sin(Math.PI * t) * arc;
    pts.push([ax + dx * t * (1 - (sa + sb) / len) + mx * bend + (r() - 0.5) * 3, ay + dy * t * (1 - (sa + sb) / len) + my * bend + (r() - 0.5) * 3]);
  }
  sv.setAttribute("viewBox", "0 0 " + R.width + " " + R.height);
  sv.innerHTML = '<path d="' + caminho(pts) + cabeca(pts[pts.length - 1], pts[pts.length - 2], 9) + TRACO(2.6);
}

/** Fio: sai do fim do traço do limão para a esquerda e chega pela esquerda no alvo. */
function fio(sv: SVGSVGElement, i: number) {
  const box = sv.parentElement;
  const a = document.getElementById(sv.dataset.de ?? "");
  const b = document.getElementById(sv.dataset.para ?? "");
  if (!box || !a || !b) return;
  const R = box.getBoundingClientRect(), A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
  if (!R.width) return;
  const ax = A.left - R.left, ay = A.top - R.top, bx = B.left - R.left - 4, by = B.top - R.top;
  const o = 120;
  const c1: Pt = [bx - o * 1.25, ay + 20], c2: Pt = [bx - o, by];
  const r = semente(53 + i * 7), pts: Pt[] = [], n = 26;
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t, j = k === 0 || k === n ? 0 : (r() - 0.5) * 2.4;
    pts.push([
      u * u * u * ax + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * bx + j,
      u * u * u * ay + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * by + j,
    ]);
  }
  sv.setAttribute("viewBox", "0 0 " + R.width + " " + R.height);
  sv.innerHTML = '<path d="' + caminho(pts) + TRACO(2.4);
  // o trecho que entra na tela passa por cima dela, com a ponta
  const pt = sv.nextElementSibling as SVGSVGElement | null;
  if (pt && pt.classList.contains("ponta") && b.parentElement) {
    const tl = b.parentElement.getBoundingClientRect().left - R.left;
    let k0 = 0;
    for (let q = 0; q < pts.length; q++) if (pts[q][0] < tl - 1) k0 = q;
    pt.setAttribute("viewBox", "0 0 " + R.width + " " + R.height);
    pt.innerHTML = '<path d="' + caminho(pts.slice(k0)) + cabeca(pts[n], pts[n - 1], 10) + TRACO(2.4);
  }
}

function desenharTudo() {
  document.querySelectorAll<HTMLElement>(".kore [data-rb]").forEach(desenhar);
  document.querySelectorAll<SVGSVGElement>(".kore svg.liga").forEach((s, i) => (s.dataset.fio ? fio(s, i) : ligar(s, i)));
}

export function Rabiscos() {
  useEffect(() => {
    let quadro = 0;
    const agenda = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(desenharTudo);
    };
    agenda();
    document.fonts?.ready.then(agenda).catch(() => {});
    window.addEventListener("load", agenda);
    const ro = "ResizeObserver" in window ? new ResizeObserver(agenda) : null;
    ro?.observe(document.body);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("load", agenda);
      ro?.disconnect();
    };
  }, []);
  return null;
}
