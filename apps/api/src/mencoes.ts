/**
 * Menção de verdade em grupo (pedido do Lucas, 11/12/2026). O WhatsApp só marca alguém quando o
 * texto traz "@<dígitos do jid>" e o envio diz quem é (mentionedJid); o celular troca os dígitos
 * pelo nome. O rascunho que o dono aprova traz "@Vinicius": sem isto, saía como texto comum (o #380
 * para o grupo, 11/12/2026).
 *
 * Na hora do envio para grupo, cada "@Nome" é procurado entre os participantes pelo nome que o dono
 * conhece (a ficha) e pelo do perfil. Só vira menção quando acha uma pessoa só; senão o texto fica
 * como está. "@todos" marca o grupo inteiro. "@" seguido de número vale como o número. Fora de grupo
 * nada muda (e-mail no texto, "@realtga" de rede social).
 */
import type { Db } from "./db.js";
import * as repo from "./repo.js";
import type { Evolution, Mencoes, ParticipanteDoGrupo } from "./whatsapp/evolution.js";

export interface TextoComMencoes {
  texto: string;
  mencoes: Mencoes;
  /** Os nomes marcados com "@" que não deram uma pessoa só no grupo (para avisar o dono). */
  semPessoa: string[];
  /** Os que viraram menção, com o nome achado. */
  marcados: string[];
}

const TODOS = new Set(["todos", "todas", "all", "everyone", "galera", "pessoal"]);

/** Sem acento e minúsculo, para "@vinícius" achar "Vinicius". */
export function normalizar(t: string): string {
  return t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** O jid que o grupo usa na menção: o LID, quando o grupo informa, senão o número. */
function jidDaMencao(p: Pick<ParticipanteDoGrupo, "jid" | "lid">): string {
  return p.lid || p.jid;
}

/**
 * Troca "@Nome" e "@número" pela menção. `nomes` dá, para cada participante, os nomes pelos quais
 * o dono o chamaria (o da ficha e o do perfil). Função pura: o banco e a Evolution ficam em
 * `mencoesNoGrupo`.
 */
export function resolverMencoes(texto: string, participantes: { p: ParticipanteDoGrupo; nomes: string[] }[]): TextoComMencoes {
  const jids: string[] = [];
  const semPessoa: string[] = [];
  const marcados: string[] = [];
  let todos = false;
  // "@" no começo ou depois de espaço/pontuação: e-mail (fulano@gmail.com) não entra.
  const re = /(^|[\s(\[{"'“,;:])@([\p{L}\p{N}][\p{L}\p{N}_.-]*)(\s+[\p{Lu}][\p{L}]+)?/gu;
  const saida = texto.replace(re, (inteiro, antes: string, alvo: string, proxima: string | undefined) => {
    const limpo = alvo.replace(/[.-]+$/, "");
    const sobra = alvo.slice(limpo.length);
    if (TODOS.has(normalizar(limpo))) {
      todos = true;
      return inteiro;
    }
    // "@65999990000" ou "@5565999990000": o número de alguém do grupo, ou o número como foi escrito.
    if (/^\d{8,15}$/.test(limpo)) {
      const p = participantes.find(({ p }) => p.jid.split("@")[0].endsWith(limpo) || (p.lid ?? "").split("@")[0] === limpo);
      const jid = p ? jidDaMencao(p.p) : `${limpo}@s.whatsapp.net`;
      jids.push(jid);
      marcados.push(p?.nomes[0] ?? limpo);
      return `${antes}@${jid.split("@")[0]}${sobra}${proxima ?? ""}`;
    }
    const alvoN = normalizar(limpo);
    const palavras = (n: string) => normalizar(n).split(/\s+/).filter(Boolean);
    let achados = participantes.filter(({ nomes }) => nomes.some((n) => palavras(n)[0] === alvoN || normalizar(n) === alvoN));
    let usouProxima = false;
    // Dois Vinicius no grupo: "@Vinicius Souza" desempata pela palavra seguinte.
    if (achados.length > 1 && proxima) {
      const segunda = normalizar(proxima.trim());
      const filtrados = achados.filter(({ nomes }) => nomes.some((n) => palavras(n).slice(1).some((w) => w.startsWith(segunda))));
      if (filtrados.length === 1) {
        achados = filtrados;
        usouProxima = true;
      }
    }
    if (achados.length !== 1) {
      semPessoa.push(limpo);
      return inteiro;
    }
    const jid = jidDaMencao(achados[0].p);
    if (!jids.includes(jid)) jids.push(jid);
    marcados.push(achados[0].nomes[0] ?? limpo);
    return `${antes}@${jid.split("@")[0]}${sobra}${usouProxima ? "" : (proxima ?? "")}`;
  });
  return { texto: saida, mencoes: { jids, todos }, semPessoa, marcados };
}

/** O texto pronto para o grupo, lendo os participantes na Evolution e os nomes nas fichas. */
export async function mencoesNoGrupo(db: Db, evolution: Pick<Evolution, "infoDoGrupo">, grupo: string, texto: string): Promise<TextoComMencoes> {
  const nada: TextoComMencoes = { texto, mencoes: {}, semPessoa: [], marcados: [] };
  if (!grupo.endsWith("@g.us") || !/(^|[\s(\[{"'“,;:])@[\p{L}\p{N}]/u.test(texto)) return nada;
  const info = await evolution.infoDoGrupo(grupo);
  const participantes = await Promise.all(
    info.participantes.map(async (p) => {
      const nomes: string[] = [];
      for (const jid of [p.jid, p.lid].filter((x): x is string => Boolean(x))) {
        const c = await repo.lerContato(db, await repo.resolverJid(db, jid)).catch(() => null);
        if (c) for (const n of [c.nome, c.nome_push, repo.nomeDe(c)]) if (n && !nomes.includes(n)) nomes.push(n);
      }
      return { p, nomes };
    }),
  );
  return resolverMencoes(texto, participantes);
}
