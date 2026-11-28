import { CASCA_D, LIMAO_INTEIRA, LIMAO_MEIA, LIMAO_SIMPLES, SEMENTES_D } from "./limaoPaths";

const VARIANTES = {
  inteira: { ...LIMAO_INTEIRA, traco: 0.9 },
  simples: { ...LIMAO_SIMPLES, traco: 1.6 },
  meia: { ...LIMAO_MEIA, traco: 0.9 },
} as const;

export type LimaoVariante = keyof typeof VARIANTES;

/**
 * O limão da marca (ícone v1), desenhado em `currentColor`.
 * A cor vem do pai (`color`), nunca de hex no componente.
 */
export function Limao({ variante = "inteira", className }: { variante?: LimaoVariante; className?: string }) {
  const v = VARIANTES[variante];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={v.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={v.traco}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {v.d.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/**
 * Casca em lima e sementes em salmão, sem contorno, meio ponto fora de
 * registro (decisão do Lucas na maquete v2, 06/10/2026). Vai atrás do limão.
 */
export function LimaoPolpa() {
  return (
    <svg className="polpa" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path transform="translate(.5 .5)" d={CASCA_D} fillRule="evenodd" fill="var(--lima)" />
      <g transform="translate(.55 .45)">
        {SEMENTES_D.map((d) => (
          <path key={d} d={d} fill="currentColor" />
        ))}
      </g>
    </svg>
  );
}
