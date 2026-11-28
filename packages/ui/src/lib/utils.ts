import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Tamanhos de fonte próprios do design system, declarados em `styles/tokens.css`
 * como `--text-*` e consumidos via `text-micro`, `text-caption`, etc.
 *
 * ─── Por que precisam ser declarados aqui ───────────────────────────────────
 *
 * O `tailwind-merge` resolve conflitos por grupo de classe usando uma tabela
 * estática. Ele conhece `text-xs`/`text-sm`/… como tamanho, mas não tem como
 * saber que `micro` também é um. Diante de um `text-*` desconhecido, o palpite
 * padrão é **cor** — então `cn("text-micro", "text-[var(--color-danger)]")`
 * classificava os dois como cor, e o último vencia: o tamanho era silenciosamente
 * descartado e o texto caía para os 16px herdados.
 *
 * Foi assim que as pílulas de "Atrasado" e "Prazo próximo" no quadro apareceram
 * gigantes, enquanto no cartão — onde as classes estão num literal único, sem
 * passar pelo merge — os mesmos 10px funcionavam. O sintoma só aparece quando
 * tamanho e cor chegam ao `cn()` em argumentos separados, o que torna a falha
 * difícil de atribuir olhando só o JSX.
 *
 * Registrar os tamanhos no grupo `font-size` resolve para todo o app, não só
 * para a tela que expôs o problema.
 */
const CUSTOM_FONT_SIZES = ["micro", "caption", "body-sm", "body-md"];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: CUSTOM_FONT_SIZES }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
