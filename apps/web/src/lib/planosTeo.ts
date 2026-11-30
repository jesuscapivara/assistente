/**
 * Os planos do Teo como a tela mostra (o preço vem da API, `apps/api/src/planos.ts`; aqui fica o
 * texto e o visual). O anual custa 10 mensais: 2 meses grátis.
 */
export type IdPlano = "solo" | "duo" | "completo";
export type Ciclo = "mensal" | "anual";

export interface PlanoDoCatalogo {
  id: IdPlano;
  nome: string;
  disponivel: boolean;
  mensal_centavos: number;
  anual_centavos: number;
  /** Promoção do admin (a API manda; null sem promoção). O plano continua o mesmo, só o preço muda. */
  promocao?: { mensal_centavos: number | null; anual_centavos: number | null; rotulo: string | null } | null;
}

/** O preço que vale hoje: o promocional, se houver. */
export function precoComPromocao(p: PlanoDoCatalogo, ciclo: Ciclo): number {
  const promo = ciclo === "anual" ? p.promocao?.anual_centavos : p.promocao?.mensal_centavos;
  const cheio = ciclo === "anual" ? p.anual_centavos : p.mensal_centavos;
  return promo && promo < cheio ? promo : cheio;
}

/** Igual ao da API: o site usa antes de a pessoa entrar. */
export const CATALOGO_PADRAO: PlanoDoCatalogo[] = [
  { id: "solo", nome: "Solo", disponivel: true, mensal_centavos: 3900, anual_centavos: 39000 },
  { id: "duo", nome: "Duo", disponivel: false, mensal_centavos: 6900, anual_centavos: 69000 },
  { id: "completo", nome: "Completo", disponivel: true, mensal_centavos: 19700, anual_centavos: 197000 },
];

// Texto do lançamento (copy-squad, 30/11/2026): sem "agente" nem "MCP"; o plano se escolhe pelo que a pessoa já usa.
export const TEXTO_DO_PLANO: Record<IdPlano, { frase: string; paraQuem: string; itens: string[] }> = {
  solo: {
    frase: "O Teo junto do ChatGPT ou do Claude que você já usa.",
    paraQuem: "Para quem já usa ChatGPT ou Claude",
    itens: ["1 WhatsApp", "Você pergunta pelo ChatGPT ou pelo Claude que já tem", "Avisos no grupo 🤖 Teo, com notificação", "Agenda, e-mail e arquivos na mesma memória"],
  },
  duo: {
    frase: "Empresa e pessoal, cada um no seu lugar.",
    paraQuem: "Para quem tem dois WhatsApps",
    itens: ["2 WhatsApps: empresa e pessoal", "Tudo do Solo nos dois números", "A mesma pessoa reconhecida nos dois"],
  },
  completo: {
    frase: "Converse com o Teo direto no WhatsApp.",
    paraQuem: "Para quem não usa IA nenhuma",
    itens: ["Não precisa de ChatGPT nem de Claude", "Pergunte no grupo 🤖 Teo, por texto ou áudio", "Uso generoso por dia, que você acompanha na tela", "Avisos, agenda e arquivos, como no Solo"],
  },
};

export const reais = (centavos: number, casas = 0) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: casas, maximumFractionDigits: casas });

/** O que aparece grande no card: no anual, quanto sai por mês. */
export function precoNoCard(p: PlanoDoCatalogo, ciclo: Ciclo): { grande: string; pequeno: string; riscado: string | null; rotulo: string | null } {
  const v = precoComPromocao(p, ciclo);
  const cheio = ciclo === "anual" ? p.anual_centavos : p.mensal_centavos;
  const promo = v < cheio;
  const rotulo = promo ? (p.promocao?.rotulo ?? "Promoção") : null;
  if (ciclo === "mensal") return { grande: reais(v), pequeno: "/mês", riscado: promo ? reais(cheio) : null, rotulo };
  return { grande: reais(Math.round(v / 12), 2), pequeno: `/mês · ${reais(v)} por ano`, riscado: promo ? reais(Math.round(cheio / 12), 2) : null, rotulo };
}
