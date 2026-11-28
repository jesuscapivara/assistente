"use client";

import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input, type InputProps } from "./Input";
import { cn } from "./lib/utils";

/** Mesmas props do `Input`, menos `type` — que é o que este componente controla. */
type PasswordInputProps = Omit<InputProps, "type">;

/**
 * Campo de senha com alternância de visibilidade.
 *
 * Digitar senha às cegas é a principal causa de "senha incorreta" em senha que estava
 * certa — e pior em senha nova, onde o erro só aparece no submit. O botão fica **dentro**
 * do campo para não competir com o layout de cada formulário.
 *
 * O estado começa sempre oculto e não é persistido: revelar é uma ação deliberada, por
 * campo e por sessão de digitação.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, disabled, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    const hintId = useId();

    return (
      <div className="relative">
        <Input
          {...props}
          ref={ref}
          type={visible ? "text" : "password"}
          disabled={disabled}
          aria-describedby={hintId}
          // Espaço à direita para o botão não cobrir o texto digitado.
          className={cn("pr-10", className)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          disabled={disabled}
          // O rótulo diz a AÇÃO, não o estado — é o que o leitor de tela anuncia ao focar.
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          className={cn(
            "absolute right-2 flex h-7 w-7 items-center justify-center rounded-md",
            "text-[var(--color-text-tertiary)] transition-colors",
            "hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-secondary)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]",
            "kore:rounded-[8px] kore:text-[var(--text-muted)] kore:hover:bg-[var(--surface-hover)] kore:hover:text-[var(--text-strong)] kore:focus-visible:ring-[var(--accent)]",
            "disabled:cursor-not-allowed disabled:opacity-50",
            // Alinha ao input, não ao container: `label` e `helperText` deslocariam o botão.
            props.label ? "top-[1.9rem]" : "top-1",
          )}
        >
          {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
        </button>
        <span id={hintId} className="sr-only">
          {visible ? "A senha está visível na tela." : "A senha está oculta."}
        </span>
      </div>
    );
  },
);

export default PasswordInput;
