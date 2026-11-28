import type { HTMLAttributes } from "react";
import { cn } from "ui";

/*
 * Copiado de ro7/vm/frontend/src/components/ui/Panel.tsx. `Panel` é o nome do `Card`
 * para código novo: o mesmo componente, em relevo sobre o fundo tingido. `Layer` é a
 * camada translúcida (barra que fica por cima do conteúdo): sem sombra nem raio.
 */
export {
  Card as Panel,
  CardBody as PanelBody,
  CardHeader as PanelHeader,
  CardTitle as PanelTitle,
  CardSubtitle as PanelSubtitle,
} from "ui";

export function Layer({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("bg-[var(--surface-layer)] backdrop-blur-md", className)} {...props} />;
}
