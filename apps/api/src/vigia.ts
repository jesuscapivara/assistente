import type { Db } from "./db.js";
import { dataComAno } from "./formato.js";
import type { Google } from "./google.js";
import * as repo from "./repo.js";
import { dispararEvento } from "./webhook_saida.js";

/**
 * Vigia e avisos por regra, sem modelo (pesquisa de mercado de 28/11/2026, oportunidades
 * 1, 3, 6, 11 e 12). O MCP não acorda o agente da pessoa: quem avisa é o Teo, pelo canal
 * do dono (Telegram ou o chat consigo mesmo) e, se ela configurou, pelo webhook.
 * Tudo aqui é regra fixa de propósito: custo zero e nada de "cérebro" no servidor.
 */

export interface DepsVigia {
  db: Db;
  fuso: string;
  avisar(texto: string): Promise<void>;
  google?: Google;
  log?: (o: object, txt: string) => void;
}

/** Quanto tempo uma conversa fica vigiada sozinha depois de um envio. */
export const HORAS_VIGIA_ENVIO = 48;

export interface Vigia {
  id: number;
  chat_jid: string | null;
  email_conversa: string | null;
  email_mensagens: number | null;
  email_assunto: string;
  motivo: string;
  origem: "envio" | "agente" | "email";
  criado_em: Date;
  expira_em: Date;
  nome: string | null;
}

/**
 * Abre um vigia numa conversa. O do envio é um só por conversa (o novo renova o prazo);
 * o pedido pelo agente convive com ele, porque tem motivo e avisa o prazo vencido.
 */
export async function vigiarConversa(db: Db, jid: string, o: { origem: "envio" | "agente"; horas: number; motivo?: string }): Promise<number> {
  if (o.origem === "envio") {
    const r = await db.query<{ id: number }>(
      `UPDATE vigias SET expira_em = now() + make_interval(hours => $2), criado_em = now()
       WHERE chat_jid = $1 AND origem = 'envio' AND respondido_em IS NULL RETURNING id`,
      [jid, o.horas],
    );
    if (r.rows[0]) return r.rows[0].id;
  }
  const r = await db.query<{ id: number }>(
    `INSERT INTO vigias (chat_jid, origem, motivo, expira_em) VALUES ($1, $2, $3, now() + make_interval(hours => $4)) RETURNING id`,
    [jid, o.origem, (o.motivo ?? "").trim().slice(0, 300), o.horas],
  );
  return r.rows[0].id;
}

export async function vigiarEmail(db: Db, e: { conversa: string; mensagens: number; assunto: string; horas: number; motivo?: string }): Promise<number> {
  const r = await db.query<{ id: number }>(
    `INSERT INTO vigias (email_conversa, email_mensagens, email_assunto, origem, motivo, expira_em)
     VALUES ($1, $2, $3, 'email', $4, now() + make_interval(hours => $5)) RETURNING id`,
    [e.conversa, e.mensagens, e.assunto.slice(0, 200), (e.motivo ?? "").trim().slice(0, 300), e.horas],
  );
  return r.rows[0].id;
}

/** Vigias ainda abertos (sem resposta e no prazo), do mais antigo para o mais novo. */
export async function vigiasAbertos(db: Db): Promise<Vigia[]> {
  const r = await db.query<Vigia>(
    `SELECT v.id, v.chat_jid, v.email_conversa, v.email_mensagens, v.email_assunto, v.motivo, v.origem, v.criado_em, v.expira_em,
            CASE WHEN c.jid IS NULL THEN NULL ELSE ${repo.NOME_SQL} END AS nome
     FROM vigias v LEFT JOIN contatos c ON c.jid = v.chat_jid
     WHERE v.respondido_em IS NULL AND v.expira_em > now() AND (c.jid IS NULL OR NOT c.excluido)
     ORDER BY v.criado_em`,
  );
  return r.rows;
}

export async function pararVigia(db: Db, id: number): Promise<boolean> {
  const r = await db.query("UPDATE vigias SET respondido_em = now(), vencido_avisado = TRUE WHERE id = $1 AND respondido_em IS NULL", [id]);
  return (r.rowCount ?? 0) > 0;
}

// ─── Regras na chegada da mensagem ──────────────────────────────────────────────

const DINHEIRO = /\b(pix|transfer[eê]ncia|transfere|transferir|dep[oó]sito|deposita|empr[eé]stimo|me empresta|empresta|boleto|chave)\b/i;
const PRESSA = /\b(urgente|urg[eê]ncia|agora|r[aá]pido|hoje ainda|preciso muito|socorro|emerg[eê]ncia)\b/i;
const NUMERO_NOVO =
  /\b(mudei|troquei|perdi|novo|nova)\b.{0,25}\b(n[uú]mero|whats(app)?|celular|zap|chip)\b|\b(esse|este) [eé] (o )?meu (n[uú]mero )?novo\b|\bsalva (esse|este) (n[uú]mero|contato)\b/i;
const LINK = /https?:\/\/\S+/i;
const EMPREGO = /\b(novo emprego|nova empresa|comecei a trabalhar|fui contratad[oa]|fui promovid[oa]|me demiti|fui demitid[oa])\b/i;
const CIDADE = /\bme mudei (para|pra) ([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÀ-ú]+(?: [A-ZÁÉÍÓÚÂÊÔÃÕ][\wÀ-ú]+)?)/;

export type Alerta = { tipo: "golpe" | "numero_novo"; motivo: string } | null;

/**
 * Padrão de golpe, só pelo texto e pelo histórico (nunca dado financeiro): número sem
 * histórico dizendo que é alguém conhecido, ou pedido de dinheiro com pressa e link.
 */
export function avaliarGolpe(texto: string, historico: number): Alerta {
  const t = texto.replace(/\s+/g, " ");
  const dinheiroComPressa = DINHEIRO.test(t) && PRESSA.test(t);
  if (historico <= 3) {
    if (NUMERO_NOVO.test(t) && DINHEIRO.test(t)) return { tipo: "golpe", motivo: "número sem histórico dizendo que trocou de número e falando de dinheiro" };
    if (NUMERO_NOVO.test(t)) return { tipo: "numero_novo", motivo: "número sem histórico dizendo que trocou de número" };
    if (dinheiroComPressa) return { tipo: "golpe", motivo: "número sem histórico pedindo dinheiro com pressa" };
    return null;
  }
  if (dinheiroComPressa && LINK.test(t)) return { tipo: "golpe", motivo: "pedido de dinheiro com pressa e link (a conta pode ter sido invadida)" };
  return null;
}

/** Mudanças na vida do contato que dá para perceber pelo texto. */
export function mudancasNoTexto(texto: string): { tipo: string; descricao: string }[] {
  const achadas: { tipo: string; descricao: string }[] = [];
  const t = texto.replace(/\s+/g, " ");
  if (NUMERO_NOVO.test(t)) achadas.push({ tipo: "numero", descricao: `disse que mudou de número: "${t.slice(0, 140)}"` });
  if (EMPREGO.test(t)) achadas.push({ tipo: "emprego", descricao: `falou de trabalho: "${t.slice(0, 140)}"` });
  const cidade = CIDADE.exec(t);
  if (cidade) achadas.push({ tipo: "cidade", descricao: `mudou-se para ${cidade[2]}` });
  return achadas;
}

// Cada linha do texto de terceiro sai citada ("> "): nenhuma delas fica parecendo linha do Teo,
// como o rodapé de rascunho (auditoria de 13/12/2026). O "> " da primeira linha está no aviso.
const recorte = (t: string) => (t.length > 400 ? `${t.slice(0, 400)}…` : t).replace(/\n/g, "\n> ");

/**
 * Mensagem nova de outra pessoa numa conversa individual (o áudio chega já transcrito).
 * Na ordem: a resposta que o dono esperava, a pessoa importante, o padrão de golpe e as
 * mudanças na ficha. Cada aviso uma vez (tabela `alertas`).
 */
export async function aoChegarMensagem(
  deps: DepsVigia,
  contato: repo.Contato & { nome_push_antes?: string | null },
  m: { id: string; texto: string; enviadaEm?: Date },
): Promise<void> {
  const { db } = deps;
  const nome = repo.nomeDe(contato);
  const texto = m.texto.trim() || "[mensagem]";

  // 1. Resposta vigiada: fecha todos os vigias abertos da conversa e avisa uma vez.
  const fechados = await db.query<{ id: number; motivo: string; origem: string }>(
    `UPDATE vigias SET respondido_em = now() WHERE chat_jid = $1 AND respondido_em IS NULL AND expira_em > now()
     RETURNING id, motivo, origem`,
    [contato.jid],
  );
  if (fechados.rows.length && (await repo.alertaNovo(db, `resposta:${m.id}`))) {
    const motivo = fechados.rows.map((v) => v.motivo).filter(Boolean)[0];
    await deps.avisar(`💬 *${nome}* respondeu${motivo ? ` (${motivo})` : ""}:\n> ${recorte(texto)}`);
    void dispararEvento(db, "resposta", { contato: nome, jid: contato.jid, texto, motivo: motivo ?? "" }, deps.log);
  } else if (contato.importancia === "importante") {
    // 2. Pessoa importante: avisa a qualquer mensagem, mas no máximo uma a cada 20 min
    // (quem manda cinco mensagens seguidas não vira cinco avisos).
    const janela = Math.floor(Date.now() / (20 * 60_000));
    if (await repo.alertaNovo(db, `importante:${contato.jid}:${janela}`)) {
      await deps.avisar(`⭐ *${nome}*:\n> ${recorte(texto)}`);
      void dispararEvento(db, "importante", { contato: nome, jid: contato.jid, texto }, deps.log);
    }
  }

  // 3. Golpe e número novo: só pelo padrão do texto, e só aviso ao dono (nunca resposta).
  const historico = (
    await db.query<{ n: number }>("SELECT count(*)::int AS n FROM mensagens WHERE chat_jid = $1 AND NOT de_mim", [contato.jid])
  ).rows[0].n;
  const alerta = avaliarGolpe(texto, historico);
  if (alerta && (await repo.alertaNovo(db, `golpe:${m.id}`))) {
    await deps.avisar(
      alerta.tipo === "golpe"
        ? `⚠️ *Cuidado, pode ser golpe* — ${nome}: ${alerta.motivo}.\n> ${recorte(texto)}\nAntes de qualquer coisa, confirme com a pessoa por outro meio (ligação ou o número antigo).`
        : `⚠️ *${nome}* diz que é um número novo e não há conversa anterior com ele.\n> ${recorte(texto)}\nConfirme por outro meio antes de salvar ou responder.`,
    );
    void dispararEvento(db, "golpe", { contato: nome, jid: contato.jid, texto, motivo: alerta.motivo }, deps.log);
  }

  // 4. Mudanças na vida do contato: vão para a lista de novidades dos contatos.
  if (historico > 3) {
    for (const x of mudancasNoTexto(texto)) {
      await db.query("INSERT INTO mudancas (chat_jid, tipo, descricao, mensagem_id) VALUES ($1, $2, $3, $4)", [contato.jid, x.tipo, x.descricao, m.id]);
    }
  }
  if (contato.nome_push_antes && contato.nome_push && contato.nome_push_antes !== contato.nome_push) {
    await db.query("INSERT INTO mudancas (chat_jid, tipo, descricao, mensagem_id) VALUES ($1, 'nome', $2, $3)", [
      contato.jid,
      `trocou o nome no WhatsApp de "${contato.nome_push_antes}" para "${contato.nome_push}"`,
      m.id,
    ]);
  }
}

// ─── Regras de tempo (rodam a cada minuto, cada uma no seu passo) ───────────────

/** Vigia pedido pelo agente que venceu sem resposta: avisa uma vez. O do envio vence calado. */
export async function vigiasVencidos(deps: DepsVigia): Promise<number> {
  const r = await deps.db.query<{ id: number; motivo: string; origem: string; email_assunto: string; nome: string | null; criado_em: Date }>(
    `UPDATE vigias v SET vencido_avisado = TRUE
     FROM vigias x LEFT JOIN contatos c ON c.jid = x.chat_jid
     WHERE v.id = x.id AND v.respondido_em IS NULL AND NOT v.vencido_avisado AND v.expira_em <= now() AND v.origem IN ('agente', 'email')
     RETURNING v.id, v.motivo, v.origem, v.email_assunto, v.criado_em, CASE WHEN c.jid IS NULL THEN NULL ELSE ${repo.NOME_SQL} END AS nome`,
  );
  for (const v of r.rows) {
    const quem = v.origem === "email" ? `O e-mail "${v.email_assunto}"` : `*${v.nome ?? "?"}*`;
    await deps.avisar(
      `⏳ ${quem} ainda não ${v.origem === "email" ? "teve resposta" : "respondeu"} (vigiando desde ${dataComAno(new Date(v.criado_em), deps.fuso)})${v.motivo ? `: ${v.motivo}` : "."}`,
    );
    void dispararEvento(deps.db, "vigia_vencido", { vigia: v.id, contato: v.nome, assunto: v.email_assunto, motivo: v.motivo }, deps.log);
  }
  return r.rows.length;
}

/**
 * E-mails vigiados: o fio do Gmail ganhou mensagem que não é do dono (sem o rótulo SENT)?
 * A cada 5 minutos, uma chamada por fio aberto.
 */
export async function emailsVigiados(deps: DepsVigia, agora = new Date()): Promise<number> {
  // Sem o Gmail nos escopos (o produto), a resposta chega pela caixa encaminhada (receberEmail):
  // chamar a API do Gmail daria 403. index.ts já não agenda isto nesse caso; aqui fica a garantia.
  if (!deps.google || deps.google.porEncaminhamento || agora.getMinutes() % 5 !== 0) return 0;
  const abertos = (await vigiasAbertos(deps.db)).filter((v) => v.email_conversa);
  let respondidos = 0;
  for (const v of abertos) {
    try {
      const fio = (await deps.google.api(
        `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(v.email_conversa!)}?format=metadata&metadataHeaders=From`,
      )) as { messages?: { labelIds?: string[]; snippet?: string; payload?: { headers?: { name: string; value: string }[] } }[] };
      const msgs = fio.messages ?? [];
      const novas = msgs.slice(v.email_mensagens ?? 0).filter((x) => !(x.labelIds ?? []).includes("SENT"));
      if (!novas.length) continue;
      const ultima = novas[novas.length - 1];
      const de = ultima.payload?.headers?.find((h) => h.name.toLowerCase() === "from")?.value ?? "alguém";
      await deps.db.query("UPDATE vigias SET respondido_em = now() WHERE id = $1", [v.id]);
      await deps.avisar(`📧 Resposta no e-mail "${v.email_assunto}" — ${de}:\n> ${recorte(ultima.snippet ?? "")}`);
      void dispararEvento(deps.db, "resposta_email", { assunto: v.email_assunto, de, trecho: ultima.snippet ?? "" }, deps.log);
      respondidos++;
    } catch (err) {
      deps.log?.({ err: String(err).slice(0, 200), vigia: v.id }, "vigia de e-mail falhou");
    }
  }
  return respondidos;
}

/** Quanto uma pessoa importante pode esperar o dono antes do aviso. */
export const HORAS_IMPORTANTE_ESPERANDO = 3;

/**
 * Pessoa importante esperando resposta do dono há mais de 3 horas: avisa uma vez por
 * mensagem dela. A cada 15 minutos.
 */
export async function importantesEsperando(deps: DepsVigia, agora = new Date()): Promise<number> {
  if (agora.getMinutes() % 15 !== 0) return 0;
  const r = await deps.db.query<{ jid: string; nome: string; id: string; texto: string; enviada_em: Date }>(
    `SELECT c.jid, ${repo.NOME_SQL} AS nome, u.id, u.texto, u.enviada_em
     FROM contatos c
     JOIN LATERAL (SELECT id, texto, enviada_em, de_mim FROM mensagens WHERE chat_jid = c.jid ORDER BY enviada_em DESC LIMIT 1) u ON TRUE
     WHERE c.importancia = 'importante' AND NOT c.grupo AND NOT c.excluido AND NOT c.sistema AND NOT u.de_mim
       -- "Esperando resposta" é a leitura da conversa, não "a última é dele"; e o que o dono
       -- resolveu, ignorou ou adiou pela letra não volta a avisar.
       AND c.espera_resposta AND (c.adiado_ate IS NULL OR c.adiado_ate <= $1::timestamptz)
       AND u.enviada_em < $1::timestamptz - make_interval(hours => $2) AND u.enviada_em > $1::timestamptz - interval '3 days'`,
    [agora, HORAS_IMPORTANTE_ESPERANDO],
  );
  let n = 0;
  for (const x of r.rows) {
    if (!(await repo.alertaNovo(deps.db, `importante_esperando:${x.id}`))) continue;
    const horas = Math.floor((agora.getTime() - new Date(x.enviada_em).getTime()) / 3600_000);
    await deps.avisar(`⭐ *${x.nome}* espera sua resposta há ${horas} h:\n> ${recorte(x.texto || "[mensagem]")}`);
    n++;
  }
  return n;
}

// ─── E-mail (pesquisa de mercado, item 7) ─────────────────────────────────────────

/**
 * E-mail que o dono mandou e ficou sem resposta entra sozinho na fila de "esperando
 * resposta", como o WhatsApp: a cada 30 min, olha os enviados dos últimos 3 dias. Vigia
 * de 5 dias que só avisa a resposta (vence calado). E-mail para mais de 5 pessoas é aviso
 * geral, não conversa: fica de fora.
 */
export async function emailsEnviadosSemResposta(deps: DepsVigia, agora = new Date()): Promise<number> {
  // Os enviados e o fio só existem no Gmail: sem ele nos escopos, nada a fazer (e nada de 403).
  if (!deps.google || deps.google.porEncaminhamento || agora.getMinutes() % 30 !== 0) return 0;
  const enviados = await deps.google.emails("in:sent newer_than:3d", 30).catch(() => []);
  let novos = 0;
  const vistos = new Set<string>();
  for (const e of enviados) {
    if (vistos.has(e.threadId)) continue;
    vistos.add(e.threadId);
    if ((e.para.match(/@/g) ?? []).length > 5) continue;
    const ja = await deps.db.query("SELECT 1 FROM vigias WHERE email_conversa = $1", [e.threadId]);
    if (ja.rowCount) continue;
    const fio = await deps.google
      .api<{ messages?: { labelIds?: string[] }[] }>(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(e.threadId)}?format=minimal`)
      .catch(() => null);
    const msgs = fio?.messages ?? [];
    // Só quando a última palavra é do dono: se já responderam, não há o que esperar.
    if (!msgs.length || !(msgs[msgs.length - 1].labelIds ?? []).includes("SENT")) continue;
    await deps.db.query(
      `INSERT INTO vigias (email_conversa, email_mensagens, email_assunto, origem, motivo, expira_em, vencido_avisado)
       VALUES ($1, $2, $3, 'email', '', now() + interval '5 days', TRUE)`,
      [e.threadId, msgs.length, e.assunto.slice(0, 200)],
    );
    novos++;
  }
  return novos;
}

/** Pessoa importante que escreveu por e-mail: avisa como no WhatsApp. A cada 5 min. */
export async function importantesPorEmail(deps: DepsVigia, agora = new Date()): Promise<number> {
  if (!deps.google || agora.getMinutes() % 5 !== 0) return 0;
  const r = await deps.db.query<{ nome: string; emails: string[] }>(
    `SELECT ${repo.NOME_SQL} AS nome, c.emails FROM contatos c WHERE c.importancia = 'importante' AND NOT c.excluido AND cardinality(c.emails) > 0`,
  );
  if (!r.rows.length) return 0;
  const deQuem = new Map<string, string>();
  for (const x of r.rows) for (const e of x.emails) deQuem.set(e.toLowerCase(), x.nome);
  const busca = `newer_than:1d in:inbox from:(${[...deQuem.keys()].slice(0, 30).join(" OR ")})`;
  const chegaram = await deps.google.emails(busca, 10).catch(() => []);
  let n = 0;
  for (const e of chegaram) {
    const endereco = /<([^>]+)>/.exec(e.de)?.[1]?.toLowerCase() ?? e.de.toLowerCase();
    const nome = deQuem.get(endereco);
    if (!nome || !(await repo.alertaNovo(deps.db, `importante_email:${e.id}`))) continue;
    await deps.avisar(`⭐📧 *${nome}* mandou e-mail: "${e.assunto}"\n> ${recorte(e.trecho)}`);
    void dispararEvento(deps.db, "importante", { contato: nome, email: e.assunto, trecho: e.trecho }, deps.log);
    n++;
  }
  return n;
}
