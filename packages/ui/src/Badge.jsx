import { cva } from "class-variance-authority";
import { cn } from "./lib/utils";

const badgeVariants = cva(
  [
    "inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap",
    // Visual Kore (S2-06): a pill de estado da maquete. Dado, não frase:
    // DM Mono em caixa alta, raio pequeno, fundo suave e texto -text (AA).
    "kore:rounded-[var(--radius-small)] kore:[font-family:var(--font-data)] kore:font-normal kore:uppercase kore:tracking-[0.05em]",
  ].join(" "),
  {
    variants: {
      variant: {
        // Novos tokens semânticos
        default:  "bg-[var(--kore-slate-100)] text-[var(--kore-slate-600)] dark:bg-[var(--color-surface-hover)] dark:text-[var(--color-text-secondary)] kore:bg-[var(--surface-sunken)] kore:text-[var(--text-muted)]",
        primary:  "bg-[var(--color-primary-light)] text-[var(--color-primary)] kore:bg-[var(--accent-soft)] kore:text-[var(--accent-text)]",
        success:  "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 kore:bg-[var(--state-ok-soft)] kore:text-[var(--state-ok-text)]",
        warning:  "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 kore:bg-[var(--state-warn-soft)] kore:text-[var(--state-warn-text)]",
        danger:   "bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300 kore:bg-[var(--state-bad-soft)] kore:text-[var(--state-bad-text)]",
        info:     "bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 kore:bg-[var(--state-info-soft)] kore:text-[var(--state-info-text)]",
        // Aliases de compatibilidade com código legado
        neutral:  "bg-[var(--kore-slate-100)] text-[var(--kore-slate-600)] dark:bg-[var(--color-surface-hover)] dark:text-[var(--color-text-secondary)] kore:bg-[var(--surface-sunken)] kore:text-[var(--text-muted)]",
        error:    "bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300 kore:bg-[var(--state-bad-soft)] kore:text-[var(--state-bad-text)]",
        terracota:"bg-[var(--color-primary-light)] text-[var(--color-primary)] kore:bg-[var(--accent-soft)] kore:text-[var(--accent-text)]",
        revision: "bg-slate-100 text-slate-700 font-mono dark:bg-slate-800 dark:text-slate-300 kore:bg-[var(--surface-sunken)] kore:text-[var(--text-strong)] kore:normal-case kore:tracking-normal",
      },
      size: {
        sm: "px-2 py-0.5 text-xs kore:py-[3px] kore:text-[10.5px]",
        md: "px-2.5 py-1 text-xs kore:px-2 kore:py-[3px] kore:text-[11px]",
        lg: "px-3 py-1 text-sm kore:px-2.5 kore:text-[12px]",
      },
      dot: { true: "", false: "" },
    },
    defaultVariants: { variant: "default", size: "sm", dot: false },
  }
);

export function Badge({ variant, size, dot = false, className = "", children, ...props }) {
  return (
    <span className={cn(badgeVariants({ variant, size, dot }), className)} {...props}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

// Alias de compatibilidade (código legado usava export const)
export const Badge_ = Badge;
export default Badge;
