/**
 * A voz do Teo: como o dono quer ser tratado e respondido (onboarding "Como o Teo fala com você",
 * 29/11/2026). Vale para o agente de IA dele, que recebe isto nas instruções do MCP e na
 * ferramenta `sobre_o_dono`. Não muda o jeito de o dono escrever aos contatos (isso é o `perfil`).
 */
import type { Db } from "./db.js";
import { MARCA } from "./marca.js";

export const TONS = ["direto", "amigavel", "formal", "descontraido"] as const;
export const TAMANHOS = ["curto", "medio", "detalhado"] as const;
export const EMOJIS = ["nenhum", "poucos", "avontade"] as const;
export const FOCOS = ["clientes", "prazos", "dinheiro", "equipe", "familia", "golpes"] as const;

export interface Voz {
  apelido: string;
  trabalho: string;
  tom: (typeof TONS)[number];
  tamanho: (typeof TAMANHOS)[number];
  emojis: (typeof EMOJIS)[number];
  foco: (typeof FOCOS)[number][];
  sobre: string;
}

export const VOZ_PADRAO: Voz = { apelido: "", trabalho: "", tom: "amigavel", tamanho: "medio", emojis: "poucos", foco: [], sobre: "" };

const um = <T extends string>(lista: readonly T[], v: unknown, padrao: T): T => (lista.includes(v as T) ? (v as T) : padrao);
const texto = (v: unknown, max: number) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);

/** Confere e limpa o que veio da tela: valor fora da lista volta ao padrão, texto tem teto. */
export function vozValida(v: Partial<Record<keyof Voz, unknown>>): Voz {
  return {
    apelido: texto(v.apelido, 40),
    trabalho: texto(v.trabalho, 160),
    tom: um(TONS, v.tom, VOZ_PADRAO.tom),
    tamanho: um(TAMANHOS, v.tamanho, VOZ_PADRAO.tamanho),
    emojis: um(EMOJIS, v.emojis, VOZ_PADRAO.emojis),
    foco: Array.isArray(v.foco) ? [...new Set(v.foco.filter((f): f is Voz["foco"][number] => FOCOS.includes(f as never)))] : [],
    sobre: texto(v.sobre, 2000),
  };
}

export async function lerVoz(db: Db): Promise<(Voz & { atualizado_em: Date }) | null> {
  const r = await db.query<{ dados: Voz; atualizado_em: Date }>("SELECT dados, atualizado_em FROM voz WHERE id = 1");
  return r.rows[0] ? { ...vozValida(r.rows[0].dados), atualizado_em: r.rows[0].atualizado_em } : null;
}

export async function gravarVoz(db: Db, v: Partial<Record<keyof Voz, unknown>>): Promise<Voz> {
  const limpa = vozValida(v);
  await db.query(
    `INSERT INTO voz (id, dados) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET dados = EXCLUDED.dados, atualizado_em = now()`,
    [JSON.stringify(limpa)],
  );
  return limpa;
}

const COMO_TOM: Record<Voz["tom"], string> = {
  direto: "direto ao ponto, sem rodeio nem cerimônia",
  amigavel: "próximo e gentil, como um assistente de confiança",
  formal: "formal e cuidadoso, sem gírias",
  descontraido: "leve e descontraído, pode brincar de leve",
};
const COMO_TAMANHO: Record<Voz["tamanho"], string> = {
  curto: "respostas curtas: o essencial em até 3 linhas ou uma lista breve; detalhe só se ele pedir",
  medio: "respostas de tamanho médio: o essencial primeiro e um pouco de contexto",
  detalhado: "respostas detalhadas, com contexto, motivo e próximos passos",
};
const COMO_EMOJI: Record<Voz["emojis"], string> = {
  nenhum: "sem emojis",
  poucos: "no máximo um emoji quando ajudar a ler",
  avontade: "emojis à vontade",
};
export const NOME_DO_FOCO: Record<Voz["foco"][number], string> = {
  clientes: "clientes",
  prazos: "prazos e reuniões",
  dinheiro: "dinheiro e cobranças",
  equipe: "equipe",
  familia: "família",
  golpes: "golpes e mensagens suspeitas",
};

/** O texto que entra nas instruções do agente. Vazio sem voz configurada. */
export function vozEmInstrucoes(v: Voz | null): string {
  if (!v) return "";
  const linhas = [
    v.apelido ? `Chame o dono de ${v.apelido}.` : "",
    v.trabalho ? `O que ele faz: ${v.trabalho}.` : "",
    `Tom: ${COMO_TOM[v.tom]}. Tamanho: ${COMO_TAMANHO[v.tamanho]}. Emojis: ${COMO_EMOJI[v.emojis]}.`,
    v.foco.length ? `O que mais importa para ele (priorize ao resumir e ao avisar): ${v.foco.map((f) => NOME_DO_FOCO[f]).join(", ")}.` : "",
    v.sobre ? `O que ele contou sobre si:\n${v.sobre}` : "",
  ].filter(Boolean);
  return `\n\n# Como o dono quer ser respondido (ele escolheu no ${MARCA.nome}; vale acima do seu jeito padrão)\n${linhas.join("\n")}`;
}
