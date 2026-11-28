"use client";
import { Check } from "lucide-react";
import { cn } from "./lib/utils";

/*
 * Visual Kore (S2-03, revisto em 01/10/2026): a caixa nativa do navegador era o
 * ponto mais "template" do sistema. No Kore o `<input>` continua lá (teclado,
 * leitor de tela e formulário funcionam igual), mas desenhado: caixa de 18px,
 * raio 5px, preenchida no acento com o visto por cima. No clássico, nativo.
 */
export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
  className = "",
  // style aceito mas ignorado
  style: _s,
  ...props
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-2 text-sm cursor-pointer select-none",
        "text-[var(--color-text-primary)]",
        "kore:gap-2.5 kore:text-[14px] kore:text-[var(--text-strong)]",
        disabled && "cursor-not-allowed opacity-50 kore:opacity-60",
        className
      )}
    >
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className={cn(
            "peer w-4 h-4 rounded border-[var(--color-border)]",
            "accent-[var(--color-primary)]",
            "cursor-pointer",
            "kore:m-0 kore:h-[18px] kore:w-[18px] kore:appearance-none kore:rounded-[5px]",
            "kore:border kore:border-[var(--line-strong)] kore:bg-[var(--surface-raised)] kore:shadow-(--shadow-field)",
            "kore:transition-[background-color,border-color,box-shadow] kore:duration-[var(--dur-fast)]",
            "kore:hover:border-[var(--text-faint)]",
            "kore:checked:border-[var(--accent)] kore:checked:bg-[var(--accent)] kore:checked:shadow-none",
            "kore:focus-visible:outline-none kore:focus-visible:shadow-(--halo) kore:focus-visible:border-[var(--accent)]",
            disabled && "cursor-not-allowed"
          )}
          {...props}
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute inset-0 m-auto hidden h-3 w-3 text-[var(--surface-raised)] opacity-0 transition-opacity kore:block peer-checked:opacity-100"
        />
      </span>
      {label}
    </label>
  );
}

export default Checkbox;
