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
  completo: { nome: "Completo", mensalCentavos: 19700, disponivel: true },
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
 * (como o PERFIL_FIXO de perfis.ts); o Fólio usa PLANO_FIXO=completo. Só vale explícito: sem ele,
 * mesmo com a cobrança desligada (o beta), cada um fica no plano da assinatura. Null: assinatura.
 */
export function planoFixoDaInstancia(planoFixo: string | undefined, cobrancaLigada: boolean): Plano | null {
  void cobrancaLigada;
  return ehPlano(planoFixo) ? planoFixo : null;
}

/*
 * Direitos de cada plano (como o planCapabilities e o planCatalog do KoreOS): o que o plano libera
 * (recursos) e quanto (limites). O pacote soma os recursos dele; o ajuste da conta (tabela
 * `direitos_conta`, editado no admin, como o TenantEntitlement do KoreOS) liga, desliga ou muda o
 * limite por cima de tudo. O resto do código consulta só `direitosDe`, nunca o nome do plano.
 */
export type Recurso = "teo_responde" | "cerebro_completo" | "dois_whatsapp";

export const RECURSOS: Record<Recurso, { nome: string; descricao: string }> = {
  teo_responde: { nome: "Teo responde no WhatsApp", descricao: "O Teo responde as perguntas no grupo, até o limite de uso; sem ele, vão para o agente da pessoa." },
  cerebro_completo: { nome: "Cérebro completo", descricao: "Retrato, rascunhos e respostas no modelo principal; sem ele, no modelo leve." },
  dois_whatsapp: { nome: "Segundo WhatsApp", descricao: "Um segundo número na mesma conta (plano Duo, em breve)." },
};

export const RECURSOS_DO_PLANO: Record<Plano, Recurso[]> = {
  solo: [],
  duo: ["dois_whatsapp"],
  completo: ["teo_responde", "cerebro_completo"],
};

/** O pacote "Teo responde no WhatsApp" (Solo e Duo). */
export const RECURSOS_DO_PACOTE: Recurso[] = ["teo_responde"];

/** Teto em dólares por janela das perguntas no grupo (franquia.ts mostra em %). */
export interface LimitesDoPlano {
  iaDiaUsd: number;
  iaSemanaUsd: number;
}

/**
 * Base do benchmark de 29/11/2026 (franquia.ts): no Completo, o dia dá ~70 perguntas difíceis e a
 * semana segura o pior caso em ~US$ 5 por mês. O pacote é 1/3 do Completo.
 */
export const LIMITES_DO_PLANO: Record<Plano, LimitesDoPlano> = {
  solo: { iaDiaUsd: 0.05, iaSemanaUsd: 0.2 },
  duo: { iaDiaUsd: 0.05, iaSemanaUsd: 0.2 },
  completo: { iaDiaUsd: 0.3, iaSemanaUsd: 1.2 },
};
export const LIMITES_COM_PACOTE: LimitesDoPlano = { iaDiaUsd: 0.1, iaSemanaUsd: 0.4 };

/** O ajuste de uma conta: recurso true/false liga ou desliga; limite substitui o do plano. */
export interface AjusteDeDireitos {
  recursos?: Partial<Record<Recurso, boolean>>;
  limites?: Partial<LimitesDoPlano>;
}

export interface Direitos {
  plano: Plano;
  pacote: boolean;
  recursos: Recurso[];
  limites: LimitesDoPlano;
}

export function ehRecurso(v: unknown): v is Recurso {
  return typeof v === "string" && v in RECURSOS;
}

export function direitosDe(plano: Plano, pacote: boolean, ajuste?: AjusteDeDireitos | null): Direitos {
  const comPacote = temPacote(plano, pacote);
  const recursos = new Set<Recurso>([...RECURSOS_DO_PLANO[plano], ...(comPacote ? RECURSOS_DO_PACOTE : [])]);
  for (const [r, ligado] of Object.entries(ajuste?.recursos ?? {})) {
    if (!ehRecurso(r)) continue;
    if (ligado === true) recursos.add(r);
    else if (ligado === false) recursos.delete(r);
  }
  const base = comPacote ? LIMITES_COM_PACOTE : LIMITES_DO_PLANO[plano];
  const limites: LimitesDoPlano = { ...base };
  for (const k of ["iaDiaUsd", "iaSemanaUsd"] as const) {
    const v = ajuste?.limites?.[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) limites[k] = v;
  }
  return { plano, pacote: comPacote, recursos: [...recursos], limites };
}

/** O que o plano inclui, para a tela de planos e o admin. */
export function recursosDoCatalogo() {
  return (Object.keys(PLANOS) as Plano[]).map((id) => ({ plano: id, recursos: RECURSOS_DO_PLANO[id], limites: LIMITES_DO_PLANO[id] }));
}
