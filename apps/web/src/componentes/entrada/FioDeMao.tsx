"use client";

import { useMemo } from "react";
import { cn } from "ui";

/**
 * O fio da marca (ML-08): uma linha de mão que atravessa a tela, nunca reta de régua
 * (decisão 17 da marca). Desenha-se uma vez ao abrir; quem pede menos movimento vê
 * o fio já desenhado (CSS `.entrada-fio`, em `kore.css`).
 */
export function FioDeMao({
  semente = 37,
  className,
}: {
  semente?: number;
  className?: string;
}) {
  const d = useMemo(() => {
    let s = semente;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647 - 0.5;
    };
    let caminho = "M0 7";
    for (let x = 12; x <= 1000; x += 12)
      caminho += ` L${x} ${(7 + rnd() * 1.6).toFixed(2)}`;
    return caminho;
  }, [semente]);

  return (
    <svg
      viewBox="0 0 1000 14"
      preserveAspectRatio="none"
      aria-hidden
      className={cn(
        "entrada-fio block h-3.5 w-full overflow-visible",
        className,
      )}
    >
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
      />
    </svg>
  );
}
