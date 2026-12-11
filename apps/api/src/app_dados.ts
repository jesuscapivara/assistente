import { orcamentosSemResposta } from "./orcamentos.js";
import type { Db } from "./db.js";
import * as repo from "./repo.js";

/**
 * Dados das telas novas do KoreOS Teo (28/11/2026), em JSON, no lugar do painel de quatro
 * abas. Desenho combinado com o Lucas: o site serve a três momentos e só a eles —
 * o primeiro uso (ligar tudo), o "Agora" (resolver em um toque o que precisa do dono) e
 * a confiança (Pessoas para corrigir o que o Teo entendeu, Atividade para ver o que saiu
 * em nome dele). Nenhuma tela chama modelo; as ações reaproveitam as do painel antigo.
 */

export interface CartaoRascunho {
  id: number;
  jid: string;
  nome: string;
  texto: string;
  anexo: string | null;
  criado_em: Date;
  enviar_em: Date | null;
  automatico: boolean;
  risco: string | null;
  motivo_risco: string;
  ultima_dele: string | null;
}

/** O que precisa do dono agora, em ordem de urgência. Só dados: nada aqui chama modelo. */
export async function agora(db: Db, fuso: string, hoje = new Date()) {
  const rascunhos = await db.query<CartaoRascunho>(
    // O `id` que vai para a tela é o número curto (migration 026): os botões viram "ok N", como no chat.
    `SELECT r.codigo AS id, r.chat_jid AS jid, ${repo.NOME_SQL} AS nome, r.texto, a.nome AS anexo, r.criado_em, r.enviar_em,
            r.automatico, r.risco, r.motivo_risco,
            (SELECT m.texto FROM mensagens m WHERE m.chat_jid = r.chat_jid AND NOT m.de_mim ORDER BY m.enviada_em DESC LIMIT 1) AS ultima_dele
     FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid LEFT JOIN anexos a ON a.id = r.anexo_id
     WHERE r.status = 'aguardando' AND NOT c.excluido
     ORDER BY r.enviar_em NULLS LAST, r.id DESC LIMIT 20`,
  );
  const esperando = await repo.esperandoResposta(db, 0, 12);
  // O fim do dia no fuso do dono: o que vence hoje ou já venceu.
  const fimDoDia = new Date(new Date(hoje.toLocaleString("en-US", { timeZone: fuso })).setHours(23, 59, 59, 999) + (hoje.getTime() - new Date(hoje.toLocaleString("en-US", { timeZone: fuso })).getTime()));
  const compromissos = (await repo.compromissosAbertos(db, fimDoDia)).filter((k) => k.quando && k.responsavel !== "contato").slice(0, 12);
  const respostas = await db.query<{ id: number; nome: string; jid: string; motivo: string; respondido_em: Date; texto: string | null }>(
    `SELECT v.id, ${repo.NOME_SQL} AS nome, c.jid, v.motivo, v.respondido_em,
            (SELECT m.texto FROM mensagens m WHERE m.chat_jid = v.chat_jid AND NOT m.de_mim ORDER BY m.enviada_em DESC LIMIT 1) AS texto
     FROM vigias v JOIN contatos c ON c.jid = v.chat_jid
     WHERE v.respondido_em > now() - interval '24 hours' AND NOT c.excluido
     ORDER BY v.respondido_em DESC LIMIT 8`,
  );
  const aguardo = (await repo.aguardandoDeles(db)).slice(0, 8).map((c) => ({ jid: c.jid, nome: repo.nomeDe(c), o_que: c.aguardando, desde: c.aguardando_desde }));
  const pausada = (await db.query("SELECT 1 FROM estado WHERE chave = 'autonomia:pausada' AND valor = '1'")).rowCount ? true : false;
  // Orçamento ou proposta do dono sem resposta (orcamentos.ts, sem IA).
  const orcamentos = (await orcamentosSemResposta(db, 3, hoje)).slice(0, 6);
  return {
    rascunhos: rascunhos.rows,
    esperando: esperando.map((e) => ({ jid: e.jid, nome: e.nome, ultima: e.ultima, quando: e.quando, situacao: e.situacao })),
    compromissos: compromissos.map((k) => ({ id: k.codigo, jid: k.chat_jid, descricao: k.descricao, quando: k.quando, nome: k.contato_nome })),
    respostas: respostas.rows,
    aguardo,
    orcamentos: orcamentos.map((o) => ({ jid: o.jid, nome: o.nome, quando: o.quando, dias: o.dias, trecho: o.trecho })),
    pausada,
  };
}

/** Números do "pronto" do primeiro uso: o que o Teo já leu e conhece. */
export async function numeros(db: Db) {
  const r = await db.query<{ mensagens: number; conversas: number; pessoas: number; fichas: number; esperando: number; compromissos: number }>(
    `SELECT (SELECT count(*)::int FROM mensagens) AS mensagens,
            (SELECT count(*)::int FROM contatos WHERE NOT excluido AND NOT promo AND NOT canal) AS conversas,
            (SELECT count(*)::int FROM contatos WHERE NOT excluido AND NOT grupo AND NOT sistema AND NOT canal) AS pessoas,
            (SELECT count(*)::int FROM contatos WHERE NOT excluido AND resumo <> '') AS fichas,
            (SELECT count(*)::int FROM contatos WHERE espera_resposta AND NOT grupo AND NOT excluido) AS esperando,
            (SELECT count(*)::int FROM compromissos WHERE status IN ('sugerido', 'confirmado')) AS compromissos`,
  );
  return r.rows[0];
}

const FILTROS: Record<string, string> = {
  todas: "TRUE",
  importantes: "c.importancia = 'importante'",
  clientes: "c.relacao = 'cliente'",
  esperando: "c.espera_resposta",
  silenciadas: "c.importancia = 'silenciar'",
  autonomia: "COALESCE(c.autonomia, -1) >= 1",
};

/** Lista de pessoas para a tela Pessoas: busca e filtros, com a última conversa. */
export async function pessoas(db: Db, o: { busca?: string; filtro?: string; limite?: number }) {
  const filtro = FILTROS[o.filtro ?? "todas"] ?? "TRUE";
  const busca = (o.busca ?? "").trim();
  const r = await db.query<{ jid: string; nome: string; relacao: string | null; resumo: string; importancia: string; autonomia: number | null; ultima: Date | null; espera_resposta: boolean }>(
    `SELECT c.jid, ${repo.NOME_SQL} AS nome, c.relacao, c.resumo, c.importancia, c.autonomia, c.espera_resposta,
            (SELECT max(m.enviada_em) FROM mensagens m WHERE m.chat_jid = c.jid) AS ultima
     FROM contatos c
     WHERE NOT c.excluido AND NOT c.grupo AND NOT c.sistema AND NOT c.canal AND NOT c.promo AND ${filtro}
       AND ($1 = '' OR ${repo.NOME_SQL} ILIKE '%' || $1 || '%' OR c.resumo ILIKE '%' || $1 || '%' OR c.assuntos_abertos ILIKE '%' || $1 || '%')
     ORDER BY ultima DESC NULLS LAST LIMIT $2`,
    [busca, Math.min(o.limite ?? 60, 200)],
  );
  return r.rows;
}

/** A ficha completa de uma pessoa, para conferir e corrigir. */
export async function pessoa(db: Db, jid: string) {
  const c = await repo.lerContato(db, await repo.resolverJid(db, jid));
  if (!c || c.excluido) return null;
  const [datas, mudancas, compromissos, ultimas, enviados] = await Promise.all([
    db.query<{ descricao: string; mes: number; dia: number }>("SELECT descricao, mes, dia FROM datas WHERE chat_jid = $1 ORDER BY mes, dia", [c.jid]),
    db.query<{ descricao: string; criado_em: Date }>("SELECT descricao, criado_em FROM mudancas WHERE chat_jid = $1 ORDER BY criado_em DESC LIMIT 5", [c.jid]),
    db.query<{ id: number; descricao: string; quando: Date | null; responsavel: string; status: string }>(
      "SELECT codigo AS id, descricao, quando, responsavel, status FROM compromissos WHERE chat_jid = $1 AND status IN ('sugerido', 'confirmado') ORDER BY quando NULLS LAST",
      [c.jid],
    ),
    repo.ultimasMensagens(db, c.jid, 6),
    db.query<{ n: number }>("SELECT count(*)::int AS n FROM rascunhos WHERE chat_jid = $1 AND status = 'enviado'", [c.jid]),
  ]);
  return {
    jid: c.jid,
    nome: repo.nomeDe(c),
    grupo: c.grupo,
    relacao: c.relacao,
    resumo: c.resumo,
    tom: c.tom,
    assuntos_abertos: c.assuntos_abertos,
    situacao: c.situacao,
    aguardando: c.aguardando,
    fatos: c.memoria
      .split("\n")
      .map((x) => x.replace(/^-\s*/, "").trim())
      .filter(Boolean),
    importancia: c.importancia,
    autonomia: c.autonomia,
    cadencia_dias: c.cadencia_dias,
    datas: datas.rows,
    mudancas: mudancas.rows,
    compromissos: compromissos.rows,
    ultimas: ultimas.map((m) => ({ de_mim: m.de_mim, texto: m.texto, enviada_em: m.enviada_em })),
    enviados_pelo_teo: enviados.rows[0].n,
  };
}

const RELACOES = new Set(["cliente", "fornecedor", "parceiro", "familia", "amigo", "colega", "outro"]);

/**
 * Correção direta da ficha pelo dono (a tela Pessoas). Vale acima do que a leitura
 * concluiu: o dono sabe quem é quem. Fato removido sai da memória.
 */
export async function corrigirPessoa(
  db: Db,
  jid: string,
  f: { relacao?: string | null; resumo?: string; tom?: string; fatos?: string[]; importancia?: string; cadencia_dias?: number | null },
): Promise<boolean> {
  const c = await repo.lerContato(db, jid);
  if (!c || c.excluido) return false;
  const relacao = f.relacao === undefined ? c.relacao : f.relacao && RELACOES.has(f.relacao) ? f.relacao : null;
  const importancia = f.importancia && ["importante", "normal", "silenciar"].includes(f.importancia) ? f.importancia : c.importancia;
  const cadencia = f.cadencia_dias === undefined ? c.cadencia_dias : f.cadencia_dias && f.cadencia_dias >= 1 && f.cadencia_dias <= 365 ? Math.round(f.cadencia_dias) : null;
  const memoria = f.fatos === undefined ? c.memoria : f.fatos.map((x) => x.trim()).filter(Boolean).slice(0, 60).map((x) => `- ${x.slice(0, 300)}`).join("\n");
  await db.query(
    `UPDATE contatos SET relacao = $2, resumo = $3, tom = $4, memoria = $5, importancia = $6, cadencia_dias = $7, atualizado_em = now() WHERE jid = $1`,
    [jid, relacao, (f.resumo ?? c.resumo).slice(0, 600), (f.tom ?? c.tom).slice(0, 600), memoria, importancia, cadencia],
  );
  return true;
}

/** O que saiu em nome do dono e o que o agente fez, mais novo primeiro. */
export async function atividade(db: Db, limite = 60) {
  const enviados = await db.query<{ id: number; nome: string; jid: string; texto: string; decidido_em: Date; automatico: boolean; pedido: string; canal: boolean }>(
    `SELECT r.id, ${repo.NOME_SQL} AS nome, c.jid, r.texto, r.decidido_em, r.automatico, r.pedido, c.canal
     FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid
     WHERE r.status = 'enviado' AND r.decidido_em IS NOT NULL ORDER BY r.decidido_em DESC LIMIT $1`,
    [limite],
  );
  const acoes = await db
    .query<{ ferramenta: string; resumo: string; permissao: string; ok: boolean; criado_em: Date }>(
      "SELECT ferramenta, resumo, permissao, ok, criado_em FROM acoes_agente ORDER BY id DESC LIMIT $1",
      [limite],
    )
    .catch(() => ({ rows: [] as { ferramenta: string; resumo: string; permissao: string; ok: boolean; criado_em: Date }[] }));
  // Por onde saiu: autonomia (sozinho), agente (MCP) ou o ok do dono.
  const caminho = (x: { automatico: boolean; pedido: string }) =>
    x.automatico ? "autonomia" : /claude code|agente|mcp/i.test(x.pedido) ? "agente" : "seu ok";
  return {
    enviados: enviados.rows.map((x) => ({ id: x.id, nome: x.nome, jid: x.jid, texto: x.texto, quando: x.decidido_em, caminho: x.canal ? "canal" : caminho(x) })),
    acoes: acoes.rows,
  };
}
