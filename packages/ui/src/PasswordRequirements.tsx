"use client";

import { Check, X } from "lucide-react";
import { checkPasswordRequirements } from "./lib/politica-senha";
import { cn } from "./lib/utils";

type Props = {
  password: string;
  className?: string;
};

/**
 * Checklist dos requisitos de senha, validado a cada tecla.
 *
 * Antes as regras só apareciam como mensagem de erro do servidor, uma por vez, depois do
 * submit: a pessoa corrigia o comprimento, tentava de novo, e só então descobria que
 * faltava um número. Mostrar a lista inteira com o estado de cada item transforma isso
 * numa checagem única.
 *
 * O ícone acompanha a cor de propósito: cor sozinha não é sinal acessível para quem não
 * distingue verde de vermelho.
 */
export function PasswordRequirements({ password, className }: Props) {
  const requisitos = checkPasswordRequirements(password);
  /**
   * Campo intocado fica neutro. Pintar cinco itens de vermelho antes de a pessoa digitar
   * qualquer coisa acusa um erro que ela ainda não cometeu.
   */
  const jaDigitou = password.length > 0;

  return (
    <ul
      className={cn("m-0 flex list-none flex-col gap-1 p-0", className)}
      // `polite` para não interromper a digitação a cada caractere.
      aria-live="polite"
    >
      {requisitos.map(({ id, label, ok }) => (
        <li
          key={id}
          className={cn(
            "flex items-center gap-1.5 text-xs transition-colors",
            ok && "text-[var(--kore-success)]",
            !ok && jaDigitou && "text-[var(--kore-danger)]",
            !ok && !jaDigitou && "text-[var(--color-text-tertiary)]",
          )}
        >
          {ok ? (
            <Check size={14} aria-hidden className="shrink-0" />
          ) : (
            <X size={14} aria-hidden className="shrink-0" />
          )}
          <span>{label}</span>
          <span className="sr-only">{ok ? ": requisito atendido" : ": requisito pendente"}</span>
        </li>
      ))}
    </ul>
  );
}

export default PasswordRequirements;
