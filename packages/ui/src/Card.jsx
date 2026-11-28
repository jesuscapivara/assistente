import { cva } from "class-variance-authority";
import { cn } from "./lib/utils";

const cardVariants = cva(
  [
    "bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-xl)] overflow-hidden flex flex-col",
    // Visual Kore (S2-07): o painel da maquete, em relevo sobre o fundo tingido, sem borda
    "kore:bg-[var(--surface-raised)] kore:border-transparent kore:rounded-[var(--radius-panel)]",
  ].join(" "),
  {
    variants: {
      shadow: {
        none: "",
        xs:   "shadow-[var(--shadow-xs)] kore:shadow-(--shadow-layer)",
        sm:   "shadow-[var(--shadow-sm)] kore:shadow-(--shadow-layer)",
        md:   "shadow-[var(--shadow-md)] kore:shadow-(--shadow-layer)",
      },
      hoverable: {
        true:  "transition-shadow duration-[var(--duration-base)] hover:shadow-[var(--shadow-md)] cursor-pointer kore:hover:shadow-(--shadow-dialog)",
        false: "",
      },
      padding: {
        none: "",
        sm:   "p-4",
        md:   "p-6",
        lg:   "p-8",
      },
    },
    defaultVariants: { shadow: "sm", hoverable: false, padding: "none" },
  }
);

export function Card({
  shadow = "sm",
  hoverable = false,
  padding = "none",
  className,
  onClick,
  ...props
}) {
  return (
    <div
      className={cn(cardVariants({ shadow, hoverable, padding }), className)}
      onClick={onClick}
      {...props}
    />
  );
}

export function CardBody({ className, ...props }) {
  return <div className={cn("p-6 flex-1 kore:p-5", className)} {...props} />;
}

export function CardHeader({ className, stacked = false, ...props }) {
  return (
    <div
      className={cn(
        "px-6 py-4 border-b border-[var(--color-border)] flex kore:border-transparent kore:px-5 kore:pt-4 kore:pb-1",
        // stacked: título, subtítulo e ações empilham verticalmente (respiro Apple);
        // padrão: linha horizontal com ação à direita.
        stacked
          ? "flex-col items-stretch justify-start gap-2"
          : "items-center justify-between",
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }) {
  return (
    <h3
      className={cn("text-base font-semibold text-[var(--color-text-primary)] mb-1 kore:text-[length:var(--fs-heading)] kore:font-semibold kore:tracking-[-0.005em] kore:text-[var(--text-strong)]", className)}
      {...props}
    />
  );
}

export function CardSubtitle({ className, ...props }) {
  return (
    <p
      className={cn("text-sm text-[var(--color-text-secondary)] mb-4 kore:text-[13px] kore:text-[var(--text-muted)]", className)}
      {...props}
    />
  );
}

// Subcomponents attachment para compatibilidade com código existente
Card.Body     = CardBody;
Card.Header   = CardHeader;
Card.Title    = CardTitle;
Card.Subtitle = CardSubtitle;

export default Card;
