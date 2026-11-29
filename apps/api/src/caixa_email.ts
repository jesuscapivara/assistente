import type { Db } from "./db.js";
import type { Email, Google } from "./google.js";
import * as repo from "./repo.js";
import { dispararEvento } from "./webhook_saida.js";
import { MARCA } from "./marca.js";

/**
 * E-mail por encaminhamento (28/11/2026). O Teo deixou de pedir o Gmail ao Google: os escopos
 * do Gmail são restritos e a verificação exige avaliação de segurança paga. Quem lê, procura,
 * rascunha e envia e-mail é o agente da pessoa, pelo conector do Gmail dele (Claude, ChatGPT).
 * O Teo recebe uma cópia do que chega (filtro de encaminhamento no Gmail para o endereço da
 * pessoa em mail.koreos.pro) só para lembrar e avisar: pessoa importante, resposta vigiada e o
 * resumo do dia. Nada daqui envia e-mail.
 */

export const SEM_GMAIL =
  `O ${MARCA.nome} não acessa o seu Gmail diretamente. Para ler, rascunhar ou enviar e-mail, use o conector do Gmail do seu agente (Claude ou ChatGPT).`;

export interface EmailRecebido {
  id: string;
  de: string;
  para: string;
  assunto: string;
  data: Date;
  texto: string;
  messageId: string;
  emResposta: string;
  referencias: string;
  caixa?: string;
}

export interface DepsCaixa {
  db: Db;
  avisar(texto: string): Promise<void>;
  log?: (o: object, txt: string) => void;
}

/** O Google ligado tem o Gmail autorizado? Conexões antigas ainda têm. */
export const temGmail = (escopos: string[]) => escopos.some((e) => /\/auth\/gmail\.|mail\.google\.com/.test(e));

const recorte = (t: string) => (t.length > 400 ? `${t.slice(0, 400)}…` : t);
const enderecoDe = (de: string) => (/<([^>]+)>/.exec(de)?.[1] ?? de).trim().toLowerCase();
/** Assunto sem "Re:", "RES:", "Fwd:", "ENC:" e espaços, para casar a resposta com o vigia. */
export const assuntoBase = (s: string) =>
  s
    .replace(/^\s*((re|res|fw|fwd|enc|tr|aw|wg)\s*(\[\d+\])?\s*:\s*)+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

function comoEmail(r: { id: string; de: string; para: string; assunto: string; texto: string; data: Date; message_id: string }): Email {
  const texto = r.texto ?? "";
  return {
    id: r.id,
    threadId: r.id,
    de: r.de,
    para: r.para,
    assunto: r.assunto,
    data: new Date(r.data),
    trecho: texto.replace(/\s+/g, " ").slice(0, 200),
    corpo: texto,
    naoLido: true,
    messageId: r.message_id,
  };
}

/**
 * Busca no estilo do Gmail sobre a caixa encaminhada: entende `newer_than:Nd`, `from:(a OR b)`,
 * termos entre aspas e palavras soltas. `in:sent` não tem o que achar (só chega o que entra).
 */
export async function buscarNaCaixa(db: Db, busca: string, max = 10): Promise<Email[]> {
  if (/\bin:sent\b/i.test(busca)) return [];
  const conds: string[] = [];
  const args: unknown[] = [];
  const dias = /newer_than:(\d+)d/i.exec(busca);
  if (dias) {
    args.push(Number(dias[1]));
    conds.push(`data > now() - make_interval(days => $${args.length})`);
  }
  const de = /from:\(([^)]*)\)|from:(\S+)/i.exec(busca);
  if (de) {
    const lista = (de[1] ?? de[2]).split(/\s+OR\s+|\s+/i).map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (lista.length) {
      args.push(lista.map((x) => `%${x}%`));
      conds.push(`lower(de) LIKE ANY ($${args.length})`);
    }
  }
  const resto = busca
    .replace(/from:\([^)]*\)|\b[a-z_]+:\S+/gi, " ")
    .match(/"[^"]+"|\S+/g);
  for (const termo of resto ?? []) {
    const t = termo.replace(/"/g, "").trim();
    if (t.length < 2 || /^(or|and)$/i.test(t)) continue;
    args.push(`%${t.toLowerCase()}%`);
    conds.push(`lower(de || ' ' || assunto || ' ' || texto) LIKE $${args.length}`);
  }
  args.push(Math.min(Math.max(max, 1), 50));
  const r = await db.query(
    `SELECT id, de, para, assunto, texto, data, message_id FROM emails_recebidos ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""}
     ORDER BY data DESC LIMIT $${args.length}`,
    args,
  );
  return r.rows.map(comoEmail);
}

/**
 * O Google da pessoa sem o Gmail: o resto (agenda, Drive, Docs...) segue igual, e as leituras
 * de e-mail passam a vir da caixa encaminhada. Rascunhar e enviar não existem mais aqui.
 */
export function comCaixaEncaminhada(g: Google, db: Db): Google {
  return {
    ...g,
    porEncaminhamento: true,
    emails: (busca, max) => buscarNaCaixa(db, busca, max),
    async email(id) {
      const r = await db.query("SELECT id, de, para, assunto, texto, data, message_id FROM emails_recebidos WHERE id = $1 OR message_id = $1", [id]);
      if (!r.rows[0]) throw new Error(`E-mail não encontrado entre os encaminhados ao ${MARCA.nome}.`);
      return comoEmail(r.rows[0]);
    },
    rascunhoEmail: async () => {
      throw new Error(SEM_GMAIL);
    },
    enviarEmail: async () => {
      throw new Error(SEM_GMAIL);
    },
  };
}

/**
 * Chegou um e-mail encaminhado: guarda e avisa o que importa, por regra (sem modelo).
 * Devolve falso quando já tinha chegado (o Resend pode repetir o webhook).
 */
export async function receberEmail(deps: DepsCaixa, e: EmailRecebido): Promise<boolean> {
  const ins = await deps.db.query(
    `INSERT INTO emails_recebidos (id, message_id, em_resposta, referencias, de, para, assunto, texto, data, caixa)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (id) DO NOTHING`,
    [
      e.id.slice(0, 200),
      e.messageId.slice(0, 500),
      e.emResposta.slice(0, 500),
      e.referencias.slice(0, 4000),
      e.de.slice(0, 500),
      e.para.slice(0, 2000),
      e.assunto.slice(0, 500),
      e.texto.slice(0, 50_000),
      e.data,
      (e.caixa ?? "").slice(0, 300),
    ],
  );
  if (!ins.rowCount) return false;
  // Guarda um ano, como as mensagens.
  await deps.db.query("DELETE FROM emails_recebidos WHERE data < now() - interval '365 days'");

  const endereco = enderecoDe(e.de);
  const trecho = recorte(e.texto.replace(/\s+/g, " ").trim());

  // Resposta a um e-mail vigiado: pelo Message-ID citado ou pelo mesmo assunto.
  const vigias = await deps.db.query<{ id: number; email_conversa: string; email_assunto: string }>(
    "SELECT id, email_conversa, email_assunto FROM vigias WHERE origem = 'email' AND respondido_em IS NULL AND expira_em > now()",
  );
  const citados = `${e.emResposta} ${e.referencias}`;
  const base = assuntoBase(e.assunto);
  for (const v of vigias.rows) {
    const porId = v.email_conversa.startsWith("msg:") && v.email_conversa.length > 4 && citados.includes(v.email_conversa.slice(4));
    const porAssunto = Boolean(base) && assuntoBase(v.email_assunto) === base;
    if (!porId && !porAssunto) continue;
    await deps.db.query("UPDATE vigias SET respondido_em = now() WHERE id = $1", [v.id]);
    await deps.avisar(`📧 Resposta no e-mail "${v.email_assunto}" — ${e.de}:\n> ${trecho}`);
    void dispararEvento(deps.db, "resposta_email", { assunto: v.email_assunto, de: e.de, trecho }, deps.log);
  }

  // Pessoa importante que escreveu por e-mail: avisa como no WhatsApp.
  const imp = await deps.db.query<{ nome: string }>(
    `SELECT ${repo.NOME_SQL} AS nome FROM contatos c
     WHERE c.importancia = 'importante' AND NOT c.excluido AND EXISTS (SELECT 1 FROM unnest(c.emails) x WHERE lower(x) = $1) LIMIT 1`,
    [endereco],
  );
  const nome = imp.rows[0]?.nome;
  if (nome && (await repo.alertaNovo(deps.db, `importante_email:${e.id}`))) {
    await deps.avisar(`⭐📧 *${nome}* mandou e-mail: "${e.assunto}"\n> ${trecho}`);
    void dispararEvento(deps.db, "importante", { contato: nome, email: e.assunto, trecho }, deps.log);
  }
  return true;
}
