/**
 * Conversa nova e contato salvo (pedido do Lucas, 08/12/2026: "o Teo precisa conseguir criar
 * novas conversas, inclusive com contatos que não estejam salvos, e salvar se o usuário pedir").
 *
 * - Conversa nova: `preparar_mensagem` aceita um número que ainda não tem conversa. O Teo
 *   confere no WhatsApp se o número existe (e qual jid ele usa: no Brasil, número antigo vem sem o
 *   9) e cria o contato no banco. O envio segue o caminho de sempre (sim do dono, executarEnvio),
 *   e a trava dos "frios" do anti_disparo.ts conta essa pessoa.
 * - Salvar: no Teo (o nome, para as ferramentas acharem), no Google Contatos e no Outlook da
 *   Microsoft, os que estiverem ligados com permissão de escrita. A agenda do celular não dá: a
 *   API do WhatsApp (Evolution GO) não grava contato; o dono salva à mão.
 */
import type { Db } from "./db.js";
import type { Google } from "./google.js";
import type { Microsoft } from "./ferramentas_microsoft.js";
import { MARCA } from "./marca.js";
import * as repo from "./repo.js";
import type { Evolution } from "./whatsapp/evolution.js";

/**
 * O número escrito pelo dono, só dígitos com o código do país; null se não parece telefone.
 * Com 10 ou 11 dígitos (DDD + número, o jeito de escrever no Brasil), põe o 55 na frente.
 */
export function numeroDoTexto(texto: string): string | null {
  const t = texto.trim();
  if (!/^\+?[\d\s().-]+$/.test(t)) return null;
  const d = t.replace(/\D/g, "");
  if (/^\d{10,11}$/.test(d) && !t.startsWith("+")) return `55${d}`;
  return /^\d{12,15}$/.test(d) ? d : null;
}

/** +55 65 99684-5831, para o dono reconhecer o número que vai receber. */
export function numeroLegivel(numero: string): string {
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(numero);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${numero}`;
}

/**
 * O contato de um número, criado se ainda não existe. Confere no WhatsApp antes: número sem
 * WhatsApp não vira conversa (o envio falharia, e o rascunho ficaria esperando à toa).
 */
export async function contatoDoNumero(db: Db, evolution: Evolution | undefined, numero: string): Promise<{ contato: repo.Contato; novo: boolean } | string> {
  const jaTem = await repo.lerContato(db, await repo.resolverJid(db, `${numero}@s.whatsapp.net`));
  if (jaTem) return jaTem.excluido ? `Essa conversa está fora do ${MARCA.nome} (excluída pelo dono).` : { contato: jaTem, novo: false };
  let jid = `${numero}@s.whatsapp.net`;
  if (evolution?.verificarNumero) {
    const achado = await evolution.verificarNumero(numero).catch((err: Error) => `!${String(err.message ?? err).slice(0, 150)}`);
    if (achado?.startsWith("!")) return `Não consegui conferir o número no WhatsApp agora (${achado.slice(1)}). Tente de novo em instantes.`;
    if (!achado) return `O número ${numeroLegivel(numero)} não tem WhatsApp. Confira o número com o dono.`;
    jid = achado;
    // O WhatsApp pode devolver o jid sem o 9: se esse já tem conversa, é ela.
    const existente = await repo.lerContato(db, await repo.resolverJid(db, jid));
    if (existente) return existente.excluido ? `Essa conversa está fora do ${MARCA.nome} (excluída pelo dono).` : { contato: existente, novo: false };
  }
  return { contato: await repo.garantirContato(db, jid, { grupo: false }), novo: true };
}

/** Onde dá para gravar contato, pelas permissões da conexão. */
export interface ContasDeContato {
  google?: { api: Google["api"]; conta?: string; grava: boolean };
  microsoft?: { api: Microsoft["api"]; conta?: string; grava: boolean };
}

/** `contacts` (escrita), e não só `contacts.readonly`. Conexão sem escopos é a do assistente antigo. */
export const googleGravaContato = (escopos: string[]) => !escopos.length || escopos.includes("https://www.googleapis.com/auth/contacts");
export const microsoftGravaContato = (escopos: string[]) => !escopos.length || escopos.some((e) => /^Contacts\.ReadWrite/i.test(e));

/**
 * Salva no Teo, no Google e na Microsoft. Devolve uma linha por lugar, para o dono saber onde
 * ficou e onde não; a agenda do celular sempre vem como pendência dele.
 */
export async function salvarContato(db: Db, contas: ContasDeContato, contato: repo.Contato, nome: string): Promise<string> {
  const numero = contato.jid.split("@")[0];
  const fone = `+${numero}`;
  const linhas: string[] = [];
  await db.query("UPDATE contatos SET nome = $2, atualizado_em = now() WHERE jid = $1", [contato.jid, nome]);
  linhas.push(`✅ ${MARCA.nome}: "${nome}" (${numeroLegivel(numero)}).`);

  const g = contas.google;
  if (!g) linhas.push("➖ Google: não está ligado.");
  else if (!g.grava) linhas.push("➖ Google: ligado só com leitura de contatos; para gravar, a conexão precisa da permissão de escrita.");
  else
    try {
      await g.api("https://people.googleapis.com/v1/people:createContact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names: [{ givenName: nome }], phoneNumbers: [{ value: fone, type: "mobile" }] }),
      });
      linhas.push(`✅ Google Contatos${g.conta ? ` (${g.conta})` : ""}.`);
    } catch (err) {
      linhas.push(`⚠️ Google: não gravou (${String((err as Error).message ?? err).slice(0, 120)}).`);
    }

  const m = contas.microsoft;
  if (!m) linhas.push("➖ Microsoft: não está ligada.");
  else if (!m.grava) linhas.push("➖ Microsoft: ligada sem permissão de gravar contatos.");
  else
    try {
      await m.api("/me/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ givenName: nome, mobilePhone: fone }),
      });
      linhas.push(`✅ Outlook${m.conta ? ` (${m.conta})` : ""}.`);
    } catch (err) {
      linhas.push(`⚠️ Microsoft: não gravou (${String((err as Error).message ?? err).slice(0, 120)}).`);
    }

  linhas.push(`📱 Agenda do celular: o ${MARCA.nome} não consegue salvar lá (o WhatsApp não deixa). Salve à mão: ${nome}, ${numeroLegivel(numero)}.`);
  return linhas.join("\n");
}
