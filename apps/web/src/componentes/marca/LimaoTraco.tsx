import type { CSSProperties } from "react";
import { cn } from "ui";
import { TRACOS, type FormaDoLimao } from "./tracos";

export type AnimacaoDoTraco = "laco" | "uma-vez" | "parado";

export type LimaoTracoProps = {
  forma?: FormaDoLimao;
  /** lado (ou largura, na forma com fio) em px */
  tamanho?: number;
  /**
   * `laco`: desenha, segura, apaga e recomeça (carregando).
   * `uma-vez`: desenha e fica (abertura). `parado`: já desenhado.
   * Com "reduzir movimento" ligado, todos ficam parados (kore.css).
   */
  animacao?: AnimacaoDoTraco;
  /** espessura do traço; por omissão a do ícone, engrossada abaixo de 32 px */
  espessura?: number;
  /** duração de um ciclo, em segundos */
  duracao?: number;
  className?: string;
  style?: CSSProperties;
  /** texto para leitor de tela; sem ele, o desenho é decorativo */
  rotulo?: string;
};

/**
 * O limão em linha contínua do ícone v1 (Marca Limão, ML-15), animado só com CSS:
 * o traço tem `pathLength=1` e a animação anda o `stroke-dashoffset` de 1 a 0.
 * A cor é `currentColor`: quem usa decide (oliva no Kore, por exemplo).
 */
export function LimaoTraco({
  forma = "simples",
  tamanho = 24,
  animacao = "laco",
  espessura,
  duracao,
  className,
  style,
  rotulo,
}: LimaoTracoProps) {
  const t = TRACOS[forma];
  const [, , w, h] = t.viewBox.split(" ").map(Number);
  const altura = (tamanho * h) / w;
  const traco = espessura ?? (tamanho < 32 ? t.espessura * (forma === "simples" ? 2.4 : 3) : t.espessura * 1.4);
  return (
    <svg
      viewBox={t.viewBox}
      width={tamanho}
      height={altura}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={rotulo ? "img" : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : true}
      className={cn("kore-limao-traco", `kore-limao-traco--${animacao}`, className)}
      style={{ ...(duracao ? ({ "--limao-duracao": `${duracao}s` } as CSSProperties) : null), ...style }}
    >
      <path d={t.d} pathLength={1} strokeWidth={traco} />
    </svg>
  );
}
