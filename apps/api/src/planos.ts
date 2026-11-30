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

/**
 * Pacote "Teo responde no WhatsApp" (Lucas, 29/11/2026): adicional do Solo e do Duo. O Teo
 * responde as perguntas no grupo no modelo leve, com 1/3 do uso do Completo (franquia.ts). No
 * Completo já está incluído; no anual, também sai a 10 mensais.
 */
export const PACOTE_IA = { nome: "Teo responde no WhatsApp", mensalCentavos: 2900 };

export function precoDoPacote(ciclo: Ciclo): number {
  return ciclo === "anual" ? PACOTE_IA.mensalCentavos * MESES_PAGOS_NO_ANUAL : PACOTE_IA.mensalCentavos;
}

/** O pacote só vale fora do Completo (lá já está incluído). */
export function temPacote(plano: Plano, pacote: boolean): boolean {
  return pacote && plano !== "completo";
}

/** O valor da assinatura no Asaas: o plano mais o pacote, se houver. */
export function valorDaAssinatura(plano: Plano, ciclo: Ciclo, pacote: boolean): number {
  return precoCentavos(plano, ciclo) + (temPacote(plano, pacote) ? precoDoPacote(ciclo) : 0);
}

export function receitaMensalComPacote(plano: Plano, ciclo: Ciclo, pacote: boolean): number {
  const total = valorDaAssinatura(plano, ciclo, pacote);
  return ciclo === "anual" ? Math.round(total / 12) : total;
}

/**
 * O plano que vale para todo mundo na instância, por cima da assinatura. PLANO_FIXO no .env manda
 * (como o PERFIL_FIXO de perfis.ts). Sem ele e com a cobrança desligada (TEO_COBRANCA=0, o Fólio e
 * o beta), ninguém assina nada: todo mundo fica no Completo, a IA da instância responde no grupo e
 * a leitura não é em lote. Null: cada um no plano da assinatura.
 */
export function planoFixoDaInstancia(planoFixo: string | undefined, cobrancaLigada: boolean): Plano | null {
  if (ehPlano(planoFixo)) return planoFixo;
  return cobrancaLigada ? null : "completo";
}
