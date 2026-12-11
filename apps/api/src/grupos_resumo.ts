/**
 * Resumo dos grupos acompanhados (`acompanha <grupo>`; Lucas, 29/11/2026). Sem IA, para todos os
 * planos: por grupo, mensagens e pessoas do dia, fotos e arquivos, onde citaram o dono (com o
 * trecho e a hora) e os compromissos anotados ali. No plano Completo (ou no assistente pessoal),
 * os grupos com bastante conversa ganham duas linhas escritas pelo modelo leve (`resumir`).
 */
import type { Db } from "./db.js";
import { linhas } from "./formato.js";
import * as repo from "./repo.js";

export interface DepsResumoGrupos {
  db: Db;
  fuso: string;
  dono: string;
  /** Como o dono é citado (nome, número, LID): as mesmas `mencoes` da leitura. */
  mencoes: string[];
  /** Completo: duas linhas do que rolou no grupo. Sem isto (Solo e Duo), só os números. */
  resumir?(grupo: string, conversa: string): Promise<string>;
}

/** A partir de quantas mensagens no dia o grupo ganha as duas linhas do modelo. */
const MINIMO_PARA_RESUMIR = 10;

const curto = (t: string, n = 80) => {
  const x = (t || "").replace(/\s+/g, " ").trim();
  return x.length > n ? `${x.slice(0, n - 1)}…` : x;
};

export async function resumoDosGrupos(deps: DepsResumoGrupos, agora = new Date()): Promise<{ texto: string; grupos: number; acompanhados: number }> {
  const desde = new Date(agora.getTime() - 24 * 3600_000);
  const acompanhados = (
    await deps.db.query<{ jid: string; nome: string }>(`SELECT c.jid, ${repo.NOME_SQL} AS nome FROM contatos c WHERE c.acompanhado AND c.grupo AND NOT c.excluido`)
  ).rows;
  if (!acompanhados.length) return { texto: "", grupos: 0, acompanhados: 0 };
  const termos = deps.mencoes.map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 3);
  const hora = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: deps.fuso, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);

  const blocos: { citado: number; total: number; texto: string }[] = [];
  for (const g of acompanhados) {
    const msgs = (
      await deps.db.query<repo.Mensagem>(
        `SELECT id, chat_jid, remetente_nome, de_mim, tipo, texto, enviada_em FROM mensagens
          WHERE chat_jid = $1 AND enviada_em BETWEEN $2 AND $3 ORDER BY enviada_em`,
        [g.jid, desde, agora],
      )
    ).rows;
    if (!msgs.length) continue;
    const pessoas = new Set(msgs.map((m) => (m.de_mim ? "__dono" : m.remetente_nome || "?"))).size;
    const fotos = msgs.filter((m) => m.tipo === "imagem").length;
    const arquivos = msgs.filter((m) => m.tipo === "documento").length;
    const audios = msgs.filter((m) => m.tipo === "audio").length;
    const citacoes = msgs.filter((m) => !m.de_mim && termos.some((t) => (m.texto || "").toLowerCase().includes(t)));
    const anotados = (
      await deps.db.query<{ id: number; codigo: number; descricao: string }>(
        "SELECT id, codigo, descricao FROM compromissos WHERE chat_jid = $1 AND criado_em >= $2 AND status IN ('sugerido', 'confirmado') ORDER BY id",
        [g.jid, desde],
      )
    ).rows;

    const numeros = [
      `${msgs.length} ${msgs.length === 1 ? "mensagem" : "mensagens"}`,
      `${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"}`,
      fotos ? `📸 ${fotos}` : "",
      arquivos ? `📎 ${arquivos}` : "",
      audios ? `🎙️ ${audios}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const linhasDoGrupo = [`*${g.nome}* · ${numeros}`];
    if (citacoes.length) {
      linhasDoGrupo.push(
        `🗣️ Citaram você ${citacoes.length === 1 ? "1 vez" : `${citacoes.length} vezes`}:`,
        ...citacoes.slice(-2).map((m) => `   ${m.remetente_nome || "alguém"} (${hora(new Date(m.enviada_em))}): "${curto(m.texto)}"`),
      );
    }
    for (const k of anotados.slice(0, 3)) linhasDoGrupo.push(`📌 Anotei: ${k.descricao} (#${k.codigo})`);
    if (deps.resumir && msgs.length >= MINIMO_PARA_RESUMIR) {
      const r = await deps.resumir(g.nome, linhas(msgs.slice(-120), deps.dono, g.nome, deps.fuso)).catch(() => "");
      if (r.trim()) linhasDoGrupo.push(`_${r.trim().replace(/\n+/g, " ")}_`);
    }
    blocos.push({ citado: citacoes.length, total: msgs.length, texto: linhasDoGrupo.join("\n") });
  }
  if (!blocos.length) return { texto: "", grupos: 0, acompanhados: acompanhados.length };
  // Onde citaram o dono primeiro; depois, o mais movimentado.
  blocos.sort((a, b) => b.citado - a.citado || b.total - a.total);
  return {
    texto: `👥 *Seus grupos hoje*\n\n${blocos.map((b) => b.texto).join("\n\n")}`,
    grupos: blocos.length,
    acompanhados: acompanhados.length,
  };
}

/** O aviso das 19h: só quando algum grupo acompanhado teve conversa. */
export async function avisarResumoDosGrupos(deps: DepsResumoGrupos & { avisar(t: string): Promise<void> }, agora = new Date()): Promise<number> {
  const r = await resumoDosGrupos(deps, agora);
  if (r.texto) await deps.avisar(r.texto);
  return r.grupos;
}

/** A resposta do comando "grupos", também quando não há o que mostrar. */
export async function respostaDoComandoGrupos(deps: DepsResumoGrupos, agora = new Date()): Promise<string> {
  const r = await resumoDosGrupos(deps, agora);
  if (r.texto) return r.texto;
  if (!r.acompanhados) return "👥 Você ainda não acompanha nenhum grupo. Para eu resumir um grupo todo dia: `acompanha <nome do grupo>`";
  return `👥 Nenhuma conversa nas últimas 24 h nos ${r.acompanhados} ${r.acompanhados === 1 ? "grupo" : "grupos"} que você acompanha.`;
}
