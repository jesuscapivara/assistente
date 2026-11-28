"use client";
import { forwardRef, useId } from "react";
import { cn } from "./lib/utils";
import { KORE_AJUDA, KORE_CAMPO, KORE_CAMPO_COMPACTO, KORE_CAMPO_ERRO, KORE_ERRO_TEXTO, KORE_ROTULO } from "./lib/field-variants";

export const Input = forwardRef(function Input(
  {
    label,
    /** Asterisco vermelho ao lado do rótulo (campo obrigatório na UI). */
    requiredMark = false,
    error,
    helperText,
    fullWidth = false,
    className = "",
    // containerStyle/style aceitos mas ignorados (migrado para Tailwind)
    containerStyle: _cs,
    style: _s,
    disabled,
    value,
    type,
    id,
    "aria-describedby": descritoPor,
    "aria-invalid": invalidoPeloChamador,
    /** CP-58: 32 px e pílula, para barra de cabeçalho (só no Kore). */
    compacto = false,
    ...props
  },
  ref
) {
  const isControlled = value !== undefined;
  const inputValue = type === "file" ? undefined : value;
  // Id único por instância: derivar do rótulo repetia o id em dois campos de mesmo rótulo
  // (U-636, U-707) e o clique no segundo rótulo focava o primeiro campo.
  const idGerado = useId();
  const inputId = id || idGerado;
  const idDoErro = `${inputId}-erro`;
  const descritoPorFinal = [descritoPor, error ? idDoErro : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", fullWidth && "w-full")}>
      {label && (
        <label
          htmlFor={inputId}
          className={cn("text-sm font-medium text-[var(--color-text-primary)]", KORE_ROTULO)}
        >
          <span>{label}</span>
          {requiredMark ? (
            <span className={cn("text-red-600", KORE_ERRO_TEXTO)} aria-hidden="true">
              {" "}
              *
            </span>
          ) : null}
        </label>
      )}

      <input
        ref={ref}
        id={inputId}
        type={type}
        aria-invalid={error ? true : invalidoPeloChamador}
        aria-describedby={descritoPorFinal}
        disabled={disabled}
        className={cn(
          "flex h-9 rounded-[var(--radius-md)]",
          "border border-[var(--color-border)] bg-[var(--color-surface)]",
          "px-3 py-1 text-sm text-[var(--color-text-primary)]",
          "placeholder:text-[var(--color-text-tertiary)]",
          "focus-visible:outline-none focus-visible:ring-2",
          "focus-visible:ring-[var(--color-primary)] focus-visible:border-[var(--color-primary)]",
          "hover:border-[var(--color-border-strong)]",
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-[var(--color-surface-hover)]",
          "transition-colors duration-[var(--duration-fast)]",
          KORE_CAMPO,
          compacto && KORE_CAMPO_COMPACTO,
          error && cn("border-red-500 focus-visible:ring-red-500", KORE_CAMPO_ERRO),
          fullWidth ? "w-full" : "w-auto",
          className
        )}
        {...(type !== "file" && isControlled && { value: inputValue ?? "" })}
        {...props}
      />

      {error && (
        <p id={idDoErro} className={cn("text-xs text-red-600", KORE_ERRO_TEXTO)}>
          {error}
        </p>
      )}
      {!error && helperText && (
        <p className={cn("text-xs text-[var(--color-text-tertiary)]", KORE_AJUDA)}>{helperText}</p>
      )}
    </div>
  );
});

Input.displayName = "Input";
export default Input;
