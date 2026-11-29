/**
 * Planos do KoreOS Teo (Lucas, 29/11/2026; roadmap em docs/planos/ROADMAP-PLANOS-E-CANAL.md).
 * Mensal ou anual; o anual custa 10 mensais (2 meses grátis). O Duo depende do segundo WhatsApp
 * por conta, que ainda não existe: aparece como "em breve" e não pode ser contratado.
 */
export type Plano = "solo" | "duo" | "completo";
export type Ciclo = "mensal" | "anual";

export const PLANOS: Record<Plano, { nome: string; mensalCentavos: number; disponivel: boolean }> = {
  solo: { nome: "Solo", mensalCentavos: 3900, disponivel: true },
  duo: { nome: "Duo", mensalCentavos: 6900, disponivel: false },
  completo: { nome: "Completo", mensalCentavos: 13900, disponivel: true },
};

/** Meses pagos no anual: 12 com 2 de presente. */
export const MESES_PAGOS_NO_ANUAL = 10;

export function ehPlano(v: unknown): v is Plano {
  return v === "solo" || v === "duo" || v === "completo";
}

export function ehCiclo(v: unknown): v is Ciclo {
  return v === "mensal" || v === "anual";
}

export function precoCentavos(plano: Plano, ciclo: Ciclo): number {
  const m = PLANOS[plano].mensalCentavos;
  return ciclo === "anual" ? m * MESES_PAGOS_NO_ANUAL : m;
}

/** Quanto entra por mês (o anual dividido em 12), para a receita do admin. */
export function receitaMensalCentavos(plano: Plano, ciclo: Ciclo): number {
  return ciclo === "anual" ? Math.round(precoCentavos(plano, ciclo) / 12) : precoCentavos(plano, ciclo);
}

/** O catálogo que a tela de assinar mostra. */
export function catalogo() {
  return (Object.keys(PLANOS) as Plano[]).map((id) => ({
    id,
    nome: PLANOS[id].nome,
    disponivel: PLANOS[id].disponivel,
    mensal_centavos: precoCentavos(id, "mensal"),
    anual_centavos: precoCentavos(id, "anual"),
  }));
}
