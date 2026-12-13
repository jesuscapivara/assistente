import type { Db } from "./db.js";
import { MARCA } from "./marca.js";
import type { Plano } from "./planos.js";

/**
 * Onboarding do KoreOS Teo (auditoria de 13/12/2026, depois do cadastro do João Júnior). É nos
 * primeiros dias que o cliente decide se fica ou pede o reembolso da garantia. Aqui ficam o
 * próximo passo das boas-vindas e os lembretes de quem parou no meio:
 * - pareado sem agente de IA (Solo e Duo): 3 de 7 pareados nunca ligaram, e sem o agente o Teo
 *   não responde nada;
 * - conta criada sem WhatsApp conectado: 2 de 10 cadastros pararam aí, sem ninguém chamá-los.
 */

/** Horas depois da conexão em que sai cada lembrete de ligar o agente. */
export const LEMBRETES_AGENTE_H = [2, 24, 72];
/** Horas depois do cadastro em que sai cada e-mail de "falta conectar o WhatsApp". */
export const LEMBRETES_CADASTRO_H = [1, 24];

export function proximoPassoDoAgente(plano: Plano, origem: string): string {
  if (plano === "completo")
    return `Quer ir além? Ligue também o seu agente de IA (Claude ou ChatGPT) ao ${MARCA.nome}, para pesquisar e escrever com as suas conversas à mão: ${origem}/comecar`;
  return `⚠️ *Falta 1 passo:* ligar o seu agente de IA (Claude ou ChatGPT) ao ${MARCA.nome}. É por ele que você me faz perguntas e pede textos. Leva 2 minutos: ${origem}/comecar`;
}

export function lembreteDoAgente(n: number, origem: string): string {
  const inicio =
    n === 0
      ? `Faltou só um passo para o ${MARCA.nome} trabalhar por você:`
      : n === 1
        ? `Ainda não vi o seu agente de IA ligado ao ${MARCA.nome}. Sem ele, eu guardo e aviso, mas não respondo às suas perguntas.`
        : `Último lembrete, prometo: o seu agente de IA ainda não está ligado ao ${MARCA.nome}.`;
  return `${inicio}\n\nLigue o Claude ou o ChatGPT em ${origem}/comecar (leva 2 minutos). Se travar em algum ponto, me conte aqui o que apareceu.`;
}

export function emailDeCadastro(n: number, nome: string, origem: string, pagou: boolean): { assunto: string; texto: string } {
  const primeiro = (nome || "").trim().split(/\s+/)[0] || "Olá";
  const passo = pagou
    ? "Falta conectar o seu WhatsApp: é um código que você digita no celular, leva 1 minuto."
    : "Falta assinar e conectar o seu WhatsApp: o código no celular leva 1 minuto.";
  const assunto = n === 0 ? `Falta 1 minuto para o ${MARCA.nome} começar` : `O ${MARCA.nome} ainda está esperando o seu WhatsApp`;
  const texto = `${primeiro}, a sua conta do ${MARCA.nome} está criada, mas ele ainda não começou a trabalhar.\n\n${passo} Assim que conectar, o ${MARCA.nome} lê as suas conversas e passa a avisar o que precisa de você.\n\nContinue de onde parou: ${origem}/comecar\n\nSe algo deu errado no caminho, é só responder este e-mail.`;
  return { assunto, texto };
}

export interface DepsOnboarding {
  db: Pick<Db, "query">;
  origem: string;
  plano(usuarioId: string): Promise<Plano>;
  temAcesso(usuarioId: string): Promise<boolean>;
  /** Entrega ao dono pelos canais de aviso (grupo 🤖 Teo primeiro). Devolve se algum canal recebeu. */
  avisar(assistenteId: string, texto: string): Promise<boolean>;
  enviarEmail(e: { para: string; assunto: string; texto: string }): Promise<void>;
  log: { warn(o: object, m: string): void; info(o: object, m: string): void };
  agora?: Date;
}

/** Uma rodada dos lembretes. Idempotente: cada lembrete é reservado no banco antes de sair. */
export async function lembretesDoOnboarding(d: DepsOnboarding): Promise<void> {
  const agora = d.agora ?? new Date();

  // 1. Pareado, com o grupo pronto e sem agente: só no Solo e no Duo (no Completo, o Teo responde).
  const semAgente = await d.db.query<{ id: string; user_id: string; n: number; conectado_em: Date }>(
    `SELECT a.id, a.user_id, a.lembrete_agente_n AS n, a.conectado_em FROM assistentes a
      WHERE a.principal AND a.estado = 'conectado' AND a.grupo_pronto_em IS NOT NULL AND a.lembrete_agente_n < $1
        AND NOT EXISTS (SELECT 1 FROM mcp_tokens t JOIN assistentes x ON x.id = t.assistente_id WHERE x.user_id = a.user_id AND t.revogado_em IS NULL)`,
    [LEMBRETES_AGENTE_H.length],
  );
  for (const a of semAgente.rows) {
    const horas = LEMBRETES_AGENTE_H[a.n]!;
    if (!a.conectado_em || agora.getTime() - new Date(a.conectado_em).getTime() < horas * 3600_000) continue;
    if ((await d.plano(a.user_id).catch(() => "completo" as Plano)) === "completo") continue;
    const vez = await d.db.query(
      "UPDATE assistentes SET lembrete_agente_n = lembrete_agente_n + 1, lembrete_agente_em = now() WHERE id = $1 AND lembrete_agente_n = $2 RETURNING id",
      [a.id, a.n],
    );
    if (!vez.rowCount) continue;
    const ok = await d.avisar(a.id, lembreteDoAgente(a.n, d.origem)).catch(() => false);
    d.log.info({ assistente: a.id, lembrete: a.n + 1, entregue: ok }, "onboarding: lembrete do agente");
  }

  // 2. Conta criada e sem WhatsApp conectado: e-mail em 1 h e 24 h.
  const parados = await d.db.query<{ id: string; nome: string; email: string; n: number; criado: Date }>(
    `SELECT u.id, u.name AS nome, u.email, s.lembrete_cadastro_n AS n, u."createdAt" AS criado
       FROM "user" u JOIN assinaturas s ON s.usuario_id = u.id
      WHERE s.lembrete_cadastro_n < $1 AND s.status <> 'cancelada'
        AND NOT EXISTS (SELECT 1 FROM assistentes a WHERE a.user_id = u.id AND a.estado = 'conectado')`,
    [LEMBRETES_CADASTRO_H.length],
  );
  for (const u of parados.rows) {
    const horas = LEMBRETES_CADASTRO_H[u.n]!;
    if (agora.getTime() - new Date(u.criado).getTime() < horas * 3600_000) continue;
    const vez = await d.db.query(
      "UPDATE assinaturas SET lembrete_cadastro_n = lembrete_cadastro_n + 1, lembrete_cadastro_em = now() WHERE usuario_id = $1 AND lembrete_cadastro_n = $2 RETURNING usuario_id",
      [u.id, u.n],
    );
    if (!vez.rowCount) continue;
    const pagou = await d.temAcesso(u.id).catch(() => false);
    const e = emailDeCadastro(u.n, u.nome, d.origem, pagou);
    await d
      .enviarEmail({ para: u.email, ...e })
      .then(() => d.log.info({ usuario: u.id, lembrete: u.n + 1 }, "onboarding: e-mail de cadastro parado"))
      .catch((err) => d.log.warn({ usuario: u.id, err: String(err).slice(0, 200) }, "onboarding: e-mail de cadastro falhou"));
  }
}
