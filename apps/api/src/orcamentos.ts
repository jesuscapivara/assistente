/**
 * Orçamento sem resposta (Lucas, 29/11/2026: o Teo como "recuperador de venda"). Sem IA: o Teo
 * reconhece quando o dono mandou um orçamento, uma proposta ou um contrato (pela frase ou pelo nome
 * do arquivo) e a pessoa não respondeu nada depois disso. Passados alguns dias, avisa no grupo com
 * uma letra na pauta: "responde A" prepara o lembrete no tom do dono, e "resolvi A" tira da lista.
 */
import type { Db } from "./db.js";
import { gravarPauta, lerPauta, type Item } from "./pauta.js";
import * as repo from "./repo.js";

/** Mensagem do dono com cara de proposta: orçamento, proposta, contrato, valor em reais. */
export const PROPOSTA =
  "(or[cç]amento|proposta|contrato|investimento|honor[aá]rios|r\\$\\s?\\d|valor (fica|ficou|total|final|seria|é)|segue (o|a) (valor|pdf|arquivo|or[cç]amento|proposta))";

/**
 * A pessoa pediu preço ou proposta: é o que separa a negociação de verdade de um PDF qualquer
 * (29/11/2026: um PDF de proposta de outro cliente mandado como exemplo, e um "Sua proposta com o
 * Claude.pdf", viraram aviso errado só pelo nome do arquivo).
 */
export const PEDIDO_DE_PRECO =
  "(or[cç]amento|proposta|quanto (fica|custa|sai|cobra|seria|é|e)|qual (o|seria o) valor|valor (do|da|para|pra)|pre[cç]o|cota[cç][aã]o|me passa (o|um) valor|investimento)";

/** A mensagem do dono deixa claro, sozinha, que é proposta: a palavra e um valor em reais juntos. */
export const PROPOSTA_COM_VALOR = "(or[cç]amento|proposta|valor|investimento|honor[aá]rios|total).{0,60}r\\$\\s?\\d|r\\$\\s?\\d.{0,60}(or[cç]amento|proposta|total)";

/** Mais que isto sem resposta já é conversa esfriada (o radar cuida), não orçamento parado. */
const MAX_DIAS = 21;

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export interface OrcamentoParado {
  jid: string;
  nome: string;
  quando: Date;
  dias: number;
  trecho: string;
}

const curto = (t: string, n = 60) => {
  const x = (t || "").replace(/\s+/g, " ").trim();
  return x.length > n ? `${x.slice(0, n - 1)}…` : x;
};

/**
 * A última proposta de cada conversa individual, mandada entre `dias` e 21 dias atrás, sem
 * nenhuma mensagem da pessoa depois, numa negociação de verdade (ver `PEDIDO_DE_PRECO`). As mais
 * antigas primeiro. Melhor deixar passar um orçamento do que avisar errado.
 */
export async function orcamentosSemResposta(db: Db, dias = 3, agora = new Date()): Promise<OrcamentoParado[]> {
  const r = await db.query<{ jid: string; nome: string; quando: Date; texto: string }>(
    `SELECT DISTINCT ON (c.jid) c.jid, ${repo.NOME_SQL} AS nome, m.enviada_em AS quando, m.texto
       FROM mensagens m JOIN contatos c ON c.jid = m.chat_jid
      WHERE NOT c.excluido AND NOT c.grupo AND NOT c.sistema AND NOT c.canal AND NOT c.promo AND c.importancia <> 'silenciar'
        -- "Já resolvi" (ou resolvi pela letra) adia até a pessoa escrever de novo.
        AND (c.adiado_ate IS NULL OR c.adiado_ate <= $2)
        AND m.de_mim AND m.texto ~* $1
        AND m.enviada_em BETWEEN $2::timestamptz - make_interval(days => $6::int) AND $2::timestamptz - make_interval(days => $3::int)
        AND NOT EXISTS (SELECT 1 FROM mensagens x WHERE x.chat_jid = c.jid AND NOT x.de_mim AND x.enviada_em > m.enviada_em)
        -- Negociação de verdade: a pessoa pediu preço antes, ou a mensagem do dono traz a proposta com valor.
        AND (
          EXISTS (SELECT 1 FROM mensagens p WHERE p.chat_jid = c.jid AND NOT p.de_mim AND p.texto ~* $4
                    AND p.enviada_em BETWEEN m.enviada_em - interval '30 days' AND m.enviada_em)
          OR (m.tipo = 'texto' AND m.texto ~* $5)
        )
      ORDER BY c.jid, m.enviada_em DESC`,
    [PROPOSTA, agora, dias, PEDIDO_DE_PRECO, PROPOSTA_COM_VALOR, MAX_DIAS],
  );
  return r.rows
    .map((x) => ({
      jid: x.jid,
      nome: x.nome,
      quando: new Date(x.quando),
      dias: Math.floor((agora.getTime() - new Date(x.quando).getTime()) / 86400_000),
      trecho: curto(x.texto.replace(/^\[arquivo: ([^\]]+)\].*$/s, "$1")),
    }))
    .sort((a, b) => a.quando.getTime() - b.quando.getTime());
}

/**
 * O aviso do dia: só os orçamentos que ainda não foram avisados (um aviso por proposta). As letras
 * entram depois das que já estão na pauta, para não apagar o "responde A" do resumo da manhã.
 */
export async function avisarOrcamentos(deps: { db: Db; avisar(t: string): Promise<void> }, dias = 3, agora = new Date()): Promise<number> {
  const novos: OrcamentoParado[] = [];
  for (const o of await orcamentosSemResposta(deps.db, dias, agora)) {
    if (await repo.alertaNovo(deps.db, `orcamento:${o.jid}:${o.quando.toISOString()}`)) novos.push(o);
  }
  if (!novos.length) return 0;
  const pauta = await lerPauta(deps.db);
  const livres = [...LETRAS].filter((l) => !pauta.some((p) => p.letra === l));
  const itens: Item[] = novos.slice(0, livres.length).map((o, i) => ({ letra: livres[i], tipo: "orcamento", titulo: `${o.nome} (orçamento)`, jid: o.jid }));
  await gravarPauta(deps.db, [...pauta, ...itens]);
  const linhas = novos.slice(0, itens.length).map((o, i) => `*${itens[i].letra}.* ${o.nome} — há ${o.dias} dias: "${o.trecho}"`);
  await deps.avisar(
    `💼 *Orçamento sem resposta*\n${linhas.join("\n")}\n\n👉 *responde ${itens[0].letra}* prepara um lembrete gentil no seu tom; *resolvi ${itens[0].letra}* tira da lista.`,
  );
  return itens.length;
}
