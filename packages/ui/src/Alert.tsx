import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cva } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "./lib/utils";

/*
 * Visual Kore (S2-11): fundo suave do estado, sem borda, ícone à esquerda e o
 * título na cor do estado. No clássico o ícone não existe (`hidden`) e o
 * resto sai idêntico.
 */
const alertVariants = cva(
  [
    "flex flex-col gap-1 p-4 rounded-[var(--radius-md)] text-sm border",
    "kore:grid kore:grid-cols-[auto_1fr] kore:gap-x-3 kore:gap-y-0.5 kore:rounded-[12px] kore:border-transparent kore:px-4 kore:py-3.5",
    "kore:text-[14px] kore:leading-relaxed kore:text-[var(--text-strong)]",
  ].join(" "),
  {
    variants: {
      variant: {
        info: "border-[var(--alert-info-border)] bg-[var(--alert-info-bg)] text-[var(--alert-info-fg)] kore:bg-[var(--state-info-soft)]",
        success:
          "border-[var(--alert-success-border)] bg-[var(--alert-success-bg)] text-[var(--alert-success-fg)] kore:bg-[var(--state-ok-soft)]",
        warning:
          "border-[var(--alert-warning-border)] bg-[var(--alert-warning-bg)] text-[var(--alert-warning-fg)] kore:bg-[var(--state-warn-soft)]",
        error:
          "border-[var(--alert-error-border)] bg-[var(--alert-error-bg)] text-[var(--alert-error-fg)] kore:bg-[var(--state-bad-soft)]",
        danger:
          "border-[var(--alert-error-border)] bg-[var(--alert-error-bg)] text-[var(--alert-error-fg)] kore:bg-[var(--state-bad-soft)]",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

const KORE_ESTADO: Record<NonNullable<AlertProps["variant"]>, { icone: LucideIcon; cor: string }> = {
  info: { icone: Info, cor: "kore:text-[var(--state-info-text)]" },
  success: { icone: CheckCircle2, cor: "kore:text-[var(--state-ok-text)]" },
  warning: { icone: AlertTriangle, cor: "kore:text-[var(--state-warn-text)]" },
  error: { icone: XCircle, cor: "kore:text-[var(--state-bad-text)]" },
  danger: { icone: XCircle, cor: "kore:text-[var(--state-bad-text)]" },
};

export type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  variant?: "info" | "success" | "warning" | "error" | "danger";
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Aceito por compatibilidade; nenhuma tela usa e o Alert não fecha. */
  onClose?: () => void;
  style?: CSSProperties;
};

export function Alert({
  variant = "info",
  title,
  children,
  className = "",
  onClose: _onClose,
  style: _s,
  ...props
}: AlertProps) {
  const { icone: Icone, cor } = KORE_ESTADO[variant] ?? KORE_ESTADO.info;
  return (
    <div className={cn(alertVariants({ variant }), className)} {...props}>
      <span aria-hidden className={cn("hidden kore:row-span-2 kore:mt-[3px] kore:block", cor)}>
        <Icone size={16} />
      </span>
      {title && (
        <strong className={cn("text-base font-semibold kore:col-start-2 kore:text-[14px]", cor)}>{title}</strong>
      )}
      <div className="kore:col-start-2 kore:min-w-0">{children}</div>
    </div>
  );
}

export default Alert;
