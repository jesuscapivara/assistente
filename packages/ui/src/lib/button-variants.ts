import { cva } from "class-variance-authority";

/*
 * Visual Kore (S2-02, revisto em 01/10/2026). As classes `kore:` só valem sob
 * data-visual="kore"; o clássico sai idêntico.
 *
 * Hierarquia em quatro níveis, como nas referências:
 *   cheio    — primary (tinta), danger, success, warning: chapado, com sombra
 *   relevo   — secondary: branco sobre o fundo, contorno de sombra, sem borda cinza
 *   tonal    — outline-*, subtle: fundo suave na cor, texto na cor
 *   discreto — ghost, link
 * Os nomes antigos das variantes ficam (464 usos de `secondary`); o que muda é o
 * desenho por trás deles.
 */
const KORE_BASE = [
  "kore:rounded-[var(--radius-control)] kore:normal-case kore:tracking-normal kore:font-medium kore:gap-2",
  "kore:border kore:border-transparent kore:shadow-none kore:hover:shadow-none",
  "kore:transition-[background-color,box-shadow,transform,color] kore:duration-[var(--dur-fast)] kore:ease-[var(--ease-out)]",
  "kore:motion-safe:active:scale-[0.97]",
  "kore:focus-visible:ring-[var(--accent)] kore:focus-visible:ring-offset-[var(--surface-raised)]",
  // Desabilitado de verdade: contorno tracejado e texto apagado, não a cor com
  // opacidade. Continua com forma de botão sobre qualquer fundo.
  // `data-carregando` fica de fora: carregando mantém o desenho da variante.
  "kore:[&:disabled:not([data-carregando])]:opacity-100 kore:[&:disabled:not([data-carregando])]:bg-transparent",
  "kore:[&:disabled:not([data-carregando])]:bg-none kore:[&:disabled:not([data-carregando])]:text-[var(--text-faint)]",
  "kore:[&:disabled:not([data-carregando])]:shadow-none kore:[&:disabled:not([data-carregando])]:border-dashed kore:[&:disabled:not([data-carregando])]:border-[var(--line-strong)]",
  "kore:data-[carregando]:opacity-100 kore:data-[carregando]:cursor-wait",
].join(" ");

/** Botão cheio: chapado (sem degradê, como nas referências), sombra de botão, sobe 1px sob o mouse. */
const KORE_CHEIO =
  "kore:shadow-(--shadow-button) kore:hover:shadow-(--shadow-button) kore:motion-safe:hover:-translate-y-px kore:motion-safe:active:translate-y-0";

/** Variantes do botão Kore — módulo sem "use client" para uso em Server Components e links. */
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2",
    "font-semibold tracking-wide uppercase whitespace-nowrap",
    "rounded-[var(--radius-md)]",
    "transition-colors duration-[var(--duration-fast)]",
    "focus-visible:outline-none focus-visible:ring-2",
    // Mesma razão do `secondary`: o anel de foco em --color-primary
    // desaparecia no escuro, e o foco de teclado é acessibilidade.
    "focus-visible:ring-[var(--color-text-primary)] focus-visible:ring-offset-2",
    "disabled:opacity-60 disabled:pointer-events-none",
    "cursor-pointer select-none",
    KORE_BASE,
  ].join(" "),
  {
    variants: {
      variant: {
        primary: [
          "bg-[var(--color-primary)] text-[var(--color-text-inverse)] hover:bg-[var(--color-primary-hover)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)]",
          "kore:bg-[var(--action-primary-bg)] kore:text-[var(--action-primary-fg)] kore:hover:bg-[var(--action-primary-bg)]",
          KORE_CHEIO,
        ].join(" "),
        /*
         * `--color-text-primary`, e não `--color-primary`, para texto e borda.
         *
         * `--color-primary` é o preto da marca e **não é redefinido no tema
         * escuro**: ficava o azul-ardósia quase preto sobre uma superfície quase preta. Medido na
         * barra do cronograma: **1,01:1** — o botão existia, ocupava espaço, e
         * o rótulo era invisível. No claro os dois valores são praticamente o
         * mesmo tom (dois quase pretos), então esta troca não muda o que
         * já se via; só passa a funcionar no escuro.
         *
         * Custo assumido: um escritório que configure cor de marca própria
         * deixa de a ver na borda dos botões secundários. O botão primário
         * continua a carregá-la, e um rótulo ilegível é pior do que um
         * contorno neutro.
         */
        secondary: [
          "bg-transparent border-2 border-[var(--color-text-primary)] text-[var(--color-text-primary)] hover:bg-[var(--color-text-primary)] hover:text-[var(--color-bg)]",
          // Relevo: branco sobre o fundo, contorno de sombra em vez de borda cinza
          "kore:border kore:border-transparent kore:bg-[var(--surface-raised)] kore:text-[var(--text-strong)] kore:shadow-(--shadow-button-soft)",
          "kore:hover:bg-[var(--surface-hover)] kore:hover:text-[var(--text-strong)] kore:hover:shadow-(--shadow-button-soft)",
        ].join(" "),
        /* Mesmo problema e mesma correção do `secondary` acima. */
        "outline-primary": [
          "bg-transparent border-2 border-[var(--color-text-primary)] text-[var(--color-text-primary)] hover:bg-[color-mix(in_srgb,var(--color-text-primary)_10%,transparent)]",
          // Tonal no acento do escritório
          "kore:border kore:border-transparent kore:bg-[var(--action-tonal-bg)] kore:text-[var(--action-tonal-fg)] kore:hover:bg-[var(--action-tonal-bg)] kore:hover:shadow-(--shadow-button-soft)",
        ].join(" "),
        "outline-success": [
          "bg-transparent border-2 border-[var(--kore-success)] text-[var(--kore-success)] hover:bg-[color-mix(in_srgb,var(--kore-success)_12%,transparent)]",
          "kore:border kore:border-transparent kore:bg-[var(--state-ok-soft)] kore:text-[var(--state-ok-text)] kore:hover:bg-[var(--state-ok-soft)] kore:hover:shadow-(--shadow-button-soft)",
        ].join(" "),
        "outline-warning": [
          "bg-transparent border-2 border-[var(--kore-warning)] text-amber-900 hover:bg-[color-mix(in_srgb,var(--kore-warning)_14%,transparent)]",
          "kore:border kore:border-transparent kore:bg-[var(--state-warn-soft)] kore:text-[var(--state-warn-text)] kore:hover:bg-[var(--state-warn-soft)] kore:hover:shadow-(--shadow-button-soft)",
        ].join(" "),
        ghost: [
          "bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-primary)]",
          "kore:text-[var(--text-muted)] kore:hover:bg-[var(--surface-hover)] kore:hover:text-[var(--text-strong)]",
        ].join(" "),
        /*
         * Ação secundária leve, sem caixa alta (CRM, 2026-09-12).
         *
         * O `secondary` é contorno preto de 2px: bom para uma ação por tela, pesado
         * quando uma ficha tem cinco. `subtle` é borda clara sobre a superfície. O
         * `normal-case` vence o `uppercase` da base porque `Button` e os links
         * passam o resultado por `cn` (tailwind-merge).
         */
        subtle: [
          "bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)] normal-case tracking-normal font-medium shadow-[var(--shadow-xs)] hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-strong)]",
          // Tonal neutro
          "kore:bg-[var(--action-neutral-bg)] kore:border-[var(--line-subtle)] kore:text-[var(--action-neutral-fg)] kore:hover:bg-[var(--surface-hover)] kore:hover:border-[var(--line-subtle)]",
        ].join(" "),
        danger: [
          "bg-[var(--kore-danger)] text-white hover:bg-red-700 shadow-[var(--shadow-sm)]",
          "kore:bg-[var(--action-danger-bg)] kore:text-[var(--action-danger-fg)] kore:hover:bg-[var(--action-danger-bg)]",
          KORE_CHEIO,
        ].join(" "),
        success: [
          "bg-[var(--kore-success)] text-white hover:bg-emerald-700 shadow-[var(--shadow-sm)]",
          "kore:bg-[var(--action-success-bg)] kore:text-[var(--action-success-fg)] kore:hover:bg-[var(--action-success-bg)]",
          KORE_CHEIO,
        ].join(" "),
        warning: [
          "bg-[var(--kore-warning)] text-black hover:bg-amber-600 shadow-[var(--shadow-sm)]",
          "kore:bg-[var(--action-warning-bg)] kore:text-[var(--action-warning-fg)] kore:hover:bg-[var(--action-warning-bg)]",
          KORE_CHEIO,
        ].join(" "),
        info: [
          "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] shadow-[var(--shadow-sm)]",
          "kore:bg-[var(--action-primary-bg)] kore:text-[var(--action-primary-fg)] kore:hover:bg-[var(--action-primary-bg)]",
          KORE_CHEIO,
        ].join(" "),
        link: [
          "text-[var(--color-primary)] underline-offset-4 hover:underline p-0 h-auto",
          "kore:text-[var(--accent-text)] kore:rounded-[4px] kore:motion-safe:active:scale-100",
        ].join(" "),
      },
      size: {
        sm: "h-8  px-4 text-xs kore:px-3.5 kore:text-[13px]",
        md: "h-9  px-6 text-sm kore:h-[var(--size-control)] kore:px-4 kore:text-[13.5px]",
        lg: "h-11 px-8 text-base kore:px-6 kore:text-[15px]",
        xl: "h-12 px-8 text-base kore:px-7 kore:text-[15px]",
        icon: "h-9 w-9 text-sm kore:h-[var(--size-control)] kore:w-[var(--size-control)] kore:px-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);
