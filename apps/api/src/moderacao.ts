/**
 * Moderador dos grupos (pedido do Lucas, 10/12/2026; docs/planos/PLANO-MODERADOR-GRUPOS.md).
 *
 * Fase 1, modo observação: o Teo não apaga nem remove ninguém. Mensagem suspeita num grupo
 * moderado vira ocorrência e aviso ao dono, que responde `spam N` ou `não era N`. Essas
 * avaliações medem quanto o robô erra antes de ele poder agir sozinho (fase 2).
 *
 * Tudo por regra, sem modelo: spam em grupo tem cara fixa (convite, wa.me, link, telefone,
 * frase de venda), e custo é requisito do Lucas. O medo dele é punir quem não deve, por isso
 * as isenções vêm antes das regras: o dono, admin, quem já conversa com o dono e quem já
 * participa do grupo nunca são suspeitos.
 */
import type { Db } from "./db.js";
import * as repo from "./repo.js";
import type { InfoDoGrupo } from "./whatsapp/evolution.js";

/** Domínios que nunca contam como "link de fora" (o próprio produto). */
export const DOMINIOS_PERMITIDOS = ["koreos.pro"];

/** Mensagens anteriores no grupo, sem ocorrência, para a pessoa contar como participante. */
export const MENSAGENS_DE_VETERANO = 3;

const FRASES_DE_VENDA: RegExp[] = [
  /chama\s+(no|na)\s+(privado|pv|dm|inbox|direct)/i,
  /me\s+chama\s+(no|na)\s+/i,
  /link\s+na\s+bio/i,
  /teste\s+gr[aá]tis/i,
  /\bcupom\b/i,
  /\bdesconto/i,
  /\bpromo[cç][aã]o\b/i,
  /\d+\s*%\s*off\b/i,
  /\bclique\b/i,
  /\bconhe[cç]a\s+(o|a|os|as|nosso|nossa)\b/i,
  /\bganhe\b/i,
  /renda\s+extra/i,
  /\bvagas?\s+limitadas?\b/i,
  /\bsaiba\s+mais\b/i,
];

const LINK = /\b(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com\.br|net\.br|org\.br|com|net|org|io|app|site|online|store|shop|ai|co|me|ly|br|link|info|biz))(?:\/[^\s]*)?/gi;
const TELEFONE = /(?:\+?55[\s-]?)?\(?\b\d{2}\)?[\s-]?9?\d{4}[\s-]\d{4}\b/;

function dominioPermitido(host: string): boolean {
  const h = host.toLowerCase();
  return DOMINIOS_PERMITIDOS.some((d) => h === d || h.endsWith(`.${d}`));
}

/**
 * Por que a mensagem parece propaganda. Vazio = não parece. Um sinal forte basta; frase de venda
 * sozinha não (alguém pode comentar "pegaram desconto?"), só duas ou mais juntas.
 */
export function motivosDeSuspeita(texto: string): string[] {
  const t = texto ?? "";
  const motivos: string[] = [];
  if (/chat\.whatsapp\.com\//i.test(t)) motivos.push("convite para outro grupo");
  if (/whatsapp\.com\/channel\//i.test(t)) motivos.push("convite para canal");
  if (/\bwa\.me\/|api\.whatsapp\.com\/send/i.test(t)) motivos.push("link para chamar no WhatsApp");
  const externos = new Set<string>();
  for (const m of t.matchAll(LINK)) {
    const host = m[1].toLowerCase();
    if (/whatsapp\.com$|wa\.me$/.test(host) || dominioPermitido(host)) continue;
    externos.add(host);
  }
  if (externos.size) motivos.push(`link de fora (${[...externos].slice(0, 3).join(", ")})`);
  if (TELEFONE.test(t)) motivos.push("telefone para contato");
  const frases = FRASES_DE_VENDA.filter((r) => r.test(t)).length;
  if (frases >= 2) motivos.push("frases de propaganda");
  return motivos;
}

export interface DepsModeracao {
  db: Db;
  /** Admins do grupo; sem isto (Evolution fora), ninguém é isento por ser admin. */
  infoDoGrupo?(grupo: string): Promise<InfoDoGrupo>;
  avisar(texto: string): Promise<void>;
  log?: (o: object, txt: string) => void;
}

const ADMINS_VALIDADE_MS = 10 * 60 * 1000;
const cacheAdmins = new Map<string, { em: number; jids: Set<string> }>();

/** Só para os testes: esquece os admins guardados. */
export function esquecerAdmins(): void {
  cacheAdmins.clear();
}

async function adminsDoGrupo(deps: DepsModeracao, grupo: string): Promise<Set<string>> {
  const c = cacheAdmins.get(grupo);
  if (c && Date.now() - c.em < ADMINS_VALIDADE_MS) return c.jids;
  const jids = new Set<string>();
  if (deps.infoDoGrupo) {
    try {
      const info = await deps.infoDoGrupo(grupo);
      for (const p of info.participantes) if (p.admin || p.dono) jids.add(await repo.resolverJid(deps.db, p.jid));
    } catch (err) {
      // Sem a lista, ninguém fica isento por ser admin: o pior caso é um aviso a mais ao dono,
      // nunca uma punição (a fase 1 não pune).
      deps.log?.({ err: String(err).slice(0, 200), grupo }, "moderação: admins do grupo indisponíveis");
      return jids;
    }
  }
  cacheAdmins.set(grupo, { em: Date.now(), jids });
  return jids;
}

/**
 * Por que o autor nunca é suspeito, ou null. O dono não chega aqui (a ingestão não modera o
 * que ele manda).
 */
export async function motivoDeIsencao(deps: DepsModeracao, grupo: string, autor: string | null, mensagemId: string): Promise<string | null> {
  if (!autor) return null;
  const jid = await repo.resolverJid(deps.db, autor);
  const autores = [...new Set([autor, jid])];
  if ((await adminsDoGrupo(deps, grupo)).has(jid)) return "admin";
  const conhecido = await deps.db.query(
    "SELECT 1 FROM contatos c WHERE c.jid = $1 AND NOT c.grupo AND EXISTS (SELECT 1 FROM mensagens m WHERE m.chat_jid = c.jid)",
    [jid],
  );
  if (conhecido.rowCount) return "conversa com o dono";
  const r = await deps.db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM mensagens m
      WHERE m.chat_jid = $1 AND m.remetente_jid = ANY($2::text[]) AND m.id <> $3
        AND NOT EXISTS (SELECT 1 FROM moderacao_ocorrencias o WHERE o.mensagem_id = m.id AND o.avaliacao IS DISTINCT FROM 'nao_era')`,
    [grupo, autores, mensagemId],
  );
  if ((r.rows[0]?.n ?? 0) >= MENSAGENS_DE_VETERANO) return "já participa do grupo";
  return null;
}

export interface MensagemDeGrupo {
  id: string;
  texto: string;
  remetenteJid: string | null;
  remetenteNome: string | null;
}

/**
 * Confere uma mensagem nova de grupo moderado. Devolve o número da ocorrência quando é suspeita
 * (e o dono foi avisado), ou null. Nunca apaga nem remove: é a fase 1.
 */
export async function moderarMensagem(deps: DepsModeracao, grupo: repo.Contato, m: MensagemDeGrupo): Promise<number | null> {
  if (!grupo.grupo || !grupo.moderado) return null;
  const motivos = motivosDeSuspeita(m.texto);
  if (!motivos.length) return null;
  if (await motivoDeIsencao(deps, grupo.jid, m.remetenteJid, m.id)) return null;
  const trecho = m.texto.replace(/\s+/g, " ").trim().slice(0, 200);
  // Uma ocorrência por mensagem: o webhook pode repetir o evento, e o aviso não pode dobrar.
  const r = await deps.db.query<{ id: number }>(
    `INSERT INTO moderacao_ocorrencias (grupo_jid, mensagem_id, autor_jid, autor_nome, trecho, motivos)
     VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (mensagem_id) DO NOTHING RETURNING id`,
    [grupo.jid, m.id, m.remetenteJid, m.remetenteNome, trecho, motivos],
  );
  const id = r.rows[0]?.id;
  if (!id) return null;
  const autor = m.remetenteNome?.trim() || telefoneLegivel(m.remetenteJid);
  await deps.avisar(
    `🛡️ *Possível spam* em ${repo.nomeDe(grupo)} (#${id})\n` +
      `${autor}: "${trecho}"\n` +
      `Motivo: ${motivos.join(", ")}.\n` +
      `Modo observação: não apaguei nada.\n` +
      `\`spam ${id}\` · \`não era ${id}\``,
  );
  return id;
}

function telefoneLegivel(jid: string | null): string {
  if (!jid) return "Alguém";
  const n = jid.split("@")[0];
  return jid.endsWith("@s.whatsapp.net") ? `+${n}` : "Alguém (número oculto)";
}

/** `spam N` / `não era N`: o dono diz se o robô acertou. */
export async function avaliarOcorrencia(db: Db, id: number, avaliacao: "spam" | "nao_era"): Promise<string> {
  const r = await db.query<{ grupo: string }>(
    `UPDATE moderacao_ocorrencias o SET avaliacao = $2, avaliada_em = now()
       FROM contatos c WHERE o.id = $1 AND c.jid = o.grupo_jid
     RETURNING ${repo.NOME_SQL} AS grupo`,
    [id, avaliacao],
  );
  if (!r.rowCount) return `Não achei a ocorrência #${id}.`;
  return avaliacao === "spam"
    ? `Anotado: #${id} era spam (${r.rows[0].grupo}).`
    : `Anotado: #${id} não era spam. Essa pessoa conta como participante daqui para frente.`;
}

/** Liga ou desliga a moderação de um grupo. */
export async function moderarGrupo(db: Db, jid: string, sim: boolean): Promise<boolean> {
  const r = await db.query("UPDATE contatos SET moderado = $2 WHERE jid = $1 AND grupo AND NOT excluido", [jid, sim]);
  return (r.rowCount ?? 0) > 0;
}

export interface Ocorrencia {
  id: number;
  grupo: string;
  autor: string;
  trecho: string;
  motivos: string[];
  avaliacao: "spam" | "nao_era" | null;
  criada_em: Date;
}

/** Ocorrências recentes e a conta de acertos, para decidir quando passar à fase 2. */
export async function relatorioDaModeracao(db: Db, opcoes: { grupo?: string; limite?: number } = {}): Promise<{
  moderados: string[];
  ocorrencias: Ocorrencia[];
  spam: number;
  naoEra: number;
  semAvaliacao: number;
}> {
  const moderados = (
    await db.query<{ nome: string }>(`SELECT ${repo.NOME_SQL} AS nome FROM contatos c WHERE c.moderado AND c.grupo AND NOT c.excluido ORDER BY 1`)
  ).rows.map((x) => x.nome);
  const filtro = opcoes.grupo ? "WHERE o.grupo_jid = $2" : "";
  const params: unknown[] = [opcoes.limite ?? 20];
  if (opcoes.grupo) params.push(opcoes.grupo);
  const ocorrencias = (
    await db.query<Ocorrencia>(
      `SELECT o.id, ${repo.NOME_SQL} AS grupo, COALESCE(o.autor_nome, o.autor_jid, '') AS autor, o.trecho, o.motivos, o.avaliacao, o.criada_em
         FROM moderacao_ocorrencias o JOIN contatos c ON c.jid = o.grupo_jid ${filtro}
        ORDER BY o.criada_em DESC LIMIT $1`,
      params,
    )
  ).rows;
  const contas = await db.query<{ spam: number; nao_era: number; sem: number }>(
    `SELECT count(*) FILTER (WHERE avaliacao = 'spam')::int AS spam,
            count(*) FILTER (WHERE avaliacao = 'nao_era')::int AS nao_era,
            count(*) FILTER (WHERE avaliacao IS NULL)::int AS sem
       FROM moderacao_ocorrencias o ${opcoes.grupo ? "WHERE o.grupo_jid = $1" : ""}`,
    opcoes.grupo ? [opcoes.grupo] : [],
  );
  const c = contas.rows[0] ?? { spam: 0, nao_era: 0, sem: 0 };
  return { moderados, ocorrencias, spam: c.spam, naoEra: c.nao_era, semAvaliacao: c.sem };
}
