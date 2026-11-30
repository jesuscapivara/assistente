/**
 * Estudo das pessoas nos planos Solo e Duo do KoreOS Teo (Lucas, 29/11/2026): no onboarding, a
 * pessoa escolhe até 3 conversas (um cliente, um amigo e um familiar; ao menos uma, qualquer) e o
 * Teo estuda essas por conta dele, no modelo leve, com o retrato do dono tirado delas. O resto
 * das conversas é estudado pelo agente de IA da pessoa, pelo MCP (`conversas_para_estudar` e
 * `gravar_estudo`), na assinatura dela: a IA nossa fica só com o fundo mínimo.
 */
import { conhecerContato, estudarDono, type DepsConhecer } from "./conhecer.js";
import { gravarEstado, lerEstado, type Db } from "./db.js";
import * as repo from "./repo.js";

export type Papel = "cliente" | "amigo" | "familia";
export const PAPEIS: Papel[] = ["cliente", "amigo", "familia"];

/** Conversa que vale estudar: individual, de gente, com ao menos isto de mensagens. */
export const MINIMO_MENSAGENS = 6;

export interface Escolha {
  papel: Papel;
  jid: string;
}

const CHAVE = "estudo_escolhidas";

export async function escolhidas(db: Db): Promise<Escolha[]> {
  try {
    const l = JSON.parse((await lerEstado(db, CHAVE)) ?? "[]") as Escolha[];
    return Array.isArray(l) ? l.filter((e) => PAPEIS.includes(e.papel) && typeof e.jid === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Estuda as conversas escolhidas: a ficha de cada uma (com a relação que a pessoa disse) e o
 * retrato do dono só a partir delas. Devolve as fichas, para a tela mostrar o que o Teo entendeu.
 */
export async function estudarEscolhidas(deps: DepsConhecer, lista: Escolha[]) {
  const validas = lista.filter((e) => PAPEIS.includes(e.papel) && e.jid).slice(0, 3);
  // Ao menos uma, qualquer: quem usa o Teo só para a vida pessoal não tem cliente.
  if (!validas.length) throw new Error("Escolha ao menos uma conversa.");
  const jids = new Set<string>();
  const finais: Escolha[] = [];
  for (const e of validas) {
    const jid = await repo.resolverJid(deps.db, e.jid);
    const c = await repo.lerContato(deps.db, jid);
    if (!c || c.excluido || c.grupo || jids.has(jid)) continue;
    jids.add(jid);
    finais.push({ papel: e.papel, jid });
  }
  if (!finais.length) throw new Error("Não achei essas conversas.");
  await gravarEstado(deps.db, CHAVE, JSON.stringify(finais));
  for (const e of finais) {
    await conhecerContato(deps, e.jid).catch((err) => deps.log?.({ err: String(err) }, "ficha do estudo falhou"));
    // A relação que a pessoa disse vale mais que a que o modelo deduziu.
    await deps.db.query("UPDATE contatos SET relacao = $2, ficha_por = 'teo' WHERE jid = $1", [e.jid, e.papel]);
  }
  await estudarDono(deps, [...jids]).catch((err) => deps.log?.({ err: String(err) }, "retrato do estudo falhou"));
  return situacaoDoEstudo(deps.db);
}

/** O que a tela de Começar mostra: as escolhidas (com o que o Teo entendeu) e o progresso do resto. */
export async function situacaoDoEstudo(db: Db) {
  const lista = await escolhidas(db);
  const fichas = lista.length
    ? (
        await db.query<{ jid: string; nome: string; resumo: string; tom: string; ficha_em: Date | null }>(
          `SELECT jid, ${repo.NOME_SQL} AS nome, resumo, tom, ficha_em FROM contatos c WHERE jid = ANY($1)`,
          [lista.map((e) => e.jid)],
        )
      ).rows
    : [];
  const total = await db.query<{ total: number; estudadas: number; pelo_agente: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE c.ficha_em IS NOT NULL)::int AS estudadas,
            count(*) FILTER (WHERE c.ficha_por = 'agente')::int AS pelo_agente
       FROM contatos c
      WHERE NOT c.excluido AND NOT c.grupo AND NOT c.sistema AND NOT c.canal AND NOT c.promo
        AND (SELECT count(*) FROM mensagens m WHERE m.chat_jid = c.jid) >= $1`,
    [MINIMO_MENSAGENS],
  );
  const retrato = await db.query<{ criado_em: Date }>("SELECT criado_em FROM perfil WHERE tipo = 'gerado' AND ativo ORDER BY id DESC LIMIT 1");
  return {
    escolhidas: lista.map((e) => {
      const f = fichas.find((x) => x.jid === e.jid);
      return { papel: e.papel, jid: e.jid, nome: f?.nome ?? e.jid, resumo: f?.resumo ?? "", tom: f?.tom ?? "", estudada: Boolean(f?.ficha_em) };
    }),
    conversas: total.rows[0]?.total ?? 0,
    estudadas: total.rows[0]?.estudadas ?? 0,
    pelo_agente: total.rows[0]?.pelo_agente ?? 0,
    retrato: Boolean(retrato.rows[0]),
    prompt: promptDoEstudo(),
  };
}

/** O pedido que a pessoa cola (ou abre pronto) no agente dela para estudar o resto. */
export function promptDoEstudo(): string {
  return [
    "Use o Teo para estudar as minhas conversas do WhatsApp que ainda não foram estudadas.",
    "Chame conversas_para_estudar, leia cada conversa e grave a ficha de cada pessoa com gravar_estudo: quem ela é para mim, a relação, como eu escrevo para ela, o que está pendente entre nós e os fatos que valem lembrar.",
    "Faça em lotes até terminar (ou até eu pedir para parar) e, no fim, me diga quantas estudou e o que achou de mais importante.",
  ].join(" ");
}

/**
 * As próximas conversas para o agente da pessoa estudar: individuais, de gente, sem ficha ou com
 * conversa nova desde a ficha, as mais ativas primeiro. Devolve também quantas faltam.
 */
export async function conversasParaEstudar(db: Db, quantas: number): Promise<{ jids: string[]; faltam: number }> {
  const r = await db.query<{ jid: string; faltam: number }>(
    `SELECT c.jid, count(*) OVER ()::int AS faltam FROM contatos c
       JOIN mensagens m ON m.chat_jid = c.jid
      WHERE NOT c.excluido AND NOT c.grupo AND NOT c.sistema AND NOT c.canal AND NOT c.promo
        AND (c.ficha_em IS NULL OR m.enviada_em > c.ficha_em)
      GROUP BY c.jid
     HAVING (SELECT count(*) FROM mensagens x WHERE x.chat_jid = c.jid) >= $2
      ORDER BY count(*) DESC LIMIT $1`,
    [quantas, MINIMO_MENSAGENS],
  );
  return { jids: r.rows.map((x) => x.jid), faltam: r.rows[0]?.faltam ?? 0 };
}
