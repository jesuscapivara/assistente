/**
 * Raio-X do WhatsApp (Lucas, 29/11/2026: o "uau" nos primeiros minutos, para a pessoa sentir o
 * valor antes de pensar na garantia). Sem IA: só consultas e regras sobre o que já está gravado,
 * porque no Solo e no Duo a leitura com IA só roda nas mensagens novas. O que a leitura já
 * concluiu (quem espera resposta, compromissos, quem esfriou pela cadência) entra primeiro; o
 * resto vem do histórico:
 * - sem resposta sua: a última mensagem da conversa, dos últimos 14 dias, é da outra pessoa;
 * - você disse que ia fazer: mensagens suas dos últimos 7 dias com cara de promessa;
 * - esfriaram: conversas que eram ativas e pararam há mais de 30 dias.
 * Os itens sem resposta ganham letra na pauta: "responde A" e "resolvi A" valem na hora.
 */
import { gravarEstado, lerEstado, type Db } from "./db.js";
import { gravarPauta, type Item } from "./pauta.js";
import { radar } from "./proativo.js";
import * as repo from "./repo.js";

/** Frases de promessa do dono ("te mando", "vou ver", "amanhã eu"…). */
const PROMESSA =
  "(te\\s+(mando|envio|passo|ligo|retorno|aviso|falo|chamo)|vou\\s+(te\\s+)?(mandar|enviar|ver|verificar|olhar|conferir|providenciar|fazer|resolver|ligar|passar|retornar)|fico\\s+de|(amanh[aã]|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|semana que vem|mais tarde|depois)\\s+eu\\s|deixa comigo|pode deixar)";

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export interface RaioX {
  mensagens_30d: number;
  conversas_30d: number;
  sem_resposta: { jid: string; nome: string; dias: number; ultima: string; letra: string }[];
  sem_resposta_total: number;
  promessas: { jid: string; nome: string; texto: string; quando: Date }[];
  esfriaram: { jid: string; nome: string; dias: number }[];
  aguardando: { nome: string; texto: string }[];
  /** O que o Teo não lê: grupos sem acompanhar, silenciadas, conversas tiradas. */
  nao_vejo?: { fora: number; grupos: number; silenciadas: number };
}

const curto = (t: string, n = 70) => {
  const x = (t || "").replace(/\s+/g, " ").trim();
  return x.length > n ? `${x.slice(0, n - 1)}…` : x;
};
const diasDesde = (d: Date, agora: Date) => Math.max(0, Math.floor((agora.getTime() - new Date(d).getTime()) / 86400_000));

const GENTE = "NOT c.excluido AND NOT c.grupo AND NOT c.sistema AND NOT c.canal AND NOT c.promo";

export async function montarRaioX(db: Db, agora = new Date()): Promise<RaioX> {
  const [numeros, semResposta, promessas, compromissos, sumidosCadencia, sumidosHistorico, aguardo] = await Promise.all([
    db.query<{ mensagens: number; conversas: number }>(
      `SELECT count(*)::int AS mensagens, count(DISTINCT m.chat_jid)::int AS conversas
         FROM mensagens m JOIN contatos c ON c.jid = m.chat_jid
        WHERE ${GENTE} AND m.enviada_em > $1::timestamptz - interval '30 days'`,
      [agora],
    ),
    db.query<{ jid: string; nome: string; texto: string; quando: Date; espera: boolean }>(
      `SELECT c.jid, ${repo.NOME_SQL} AS nome, u.texto, u.enviada_em AS quando, c.espera_resposta AS espera
         FROM contatos c
         JOIN LATERAL (SELECT texto, tipo, enviada_em, de_mim FROM mensagens WHERE chat_jid = c.jid ORDER BY enviada_em DESC LIMIT 1) u ON TRUE
        WHERE ${GENTE} AND c.importancia <> 'silenciar' AND (c.adiado_ate IS NULL OR c.adiado_ate <= $1)
          AND NOT u.de_mim AND u.enviada_em > $1::timestamptz - interval '14 days'
        ORDER BY c.espera_resposta DESC, u.enviada_em ASC`,
      [agora],
    ),
    db.query<{ jid: string; nome: string; texto: string; quando: Date }>(
      `SELECT DISTINCT ON (c.jid) c.jid, ${repo.NOME_SQL} AS nome, m.texto, m.enviada_em AS quando
         FROM mensagens m JOIN contatos c ON c.jid = m.chat_jid
        WHERE ${GENTE} AND m.de_mim AND m.tipo = 'texto' AND m.enviada_em > $1::timestamptz - interval '7 days'
          AND m.texto ~* $2 AND ${repo.NAO_FOI_RASCUNHO}
        ORDER BY c.jid, m.enviada_em DESC`,
      [agora, PROMESSA],
    ),
    repo.compromissosAbertos(db),
    radar(db, 5).catch(() => []),
    db.query<{ jid: string; nome: string; ultima: Date }>(
      `SELECT c.jid, ${repo.NOME_SQL} AS nome, u.enviada_em AS ultima
         FROM contatos c
         JOIN LATERAL (SELECT enviada_em FROM mensagens WHERE chat_jid = c.jid ORDER BY enviada_em DESC LIMIT 1) u ON TRUE
        WHERE ${GENTE} AND c.importancia <> 'silenciar'
          AND u.enviada_em BETWEEN $1::timestamptz - interval '150 days' AND $1::timestamptz - interval '30 days'
          AND (SELECT count(*) FROM mensagens x WHERE x.chat_jid = c.jid) >= 20
        ORDER BY (SELECT count(*) FROM mensagens x WHERE x.chat_jid = c.jid) DESC
        LIMIT 5`,
      [agora],
    ),
    repo.aguardandoDeles(db),
  ]);

  const sem = semResposta.rows.slice(0, 6).map((x, i) => ({ jid: x.jid, nome: x.nome, dias: diasDesde(x.quando, agora), ultima: curto(x.texto), letra: LETRAS[i] }));

  // Promessas: as anotadas pela leitura (do dono) primeiro, depois as achadas pela frase.
  const anotadas = compromissos
    .filter((k) => k.responsavel === "eu")
    .slice(0, 4)
    .map((k) => ({ jid: k.chat_jid, nome: k.contato_nome ?? "", texto: curto(k.descricao), quando: k.quando ?? agora }));
  const achadas = promessas.rows
    .filter((p) => !anotadas.some((a) => a.jid === p.jid))
    .sort((a, b) => new Date(b.quando).getTime() - new Date(a.quando).getTime())
    .map((p) => ({ jid: p.jid, nome: p.nome, texto: curto(p.texto), quando: p.quando }));

  const esfriaram = [
    ...sumidosCadencia.map((x) => ({ jid: x.jid, nome: x.nome, dias: x.dias })),
    ...sumidosHistorico.rows.map((x) => ({ jid: x.jid, nome: x.nome, dias: diasDesde(x.ultima, agora) })),
  ]
    .filter((x, i, l) => l.findIndex((y) => y.jid === x.jid) === i)
    .slice(0, 4);

  return {
    mensagens_30d: numeros.rows[0]?.mensagens ?? 0,
    conversas_30d: numeros.rows[0]?.conversas ?? 0,
    sem_resposta: sem,
    sem_resposta_total: semResposta.rows.length,
    promessas: [...anotadas, ...achadas].slice(0, 4),
    esfriaram,
    aguardando: aguardo.slice(0, 3).map((c) => ({ nome: repo.nomeDe(c), texto: curto(c.aguardando ?? "", 60) })),
  };
}

const quando = (dias: number) => (dias === 0 ? "hoje" : dias === 1 ? "ontem" : `há ${dias} dias`);

/** O Raio-X para o WhatsApp: blocos curtos com emoji, letras para agir. */
export function raioXEmTexto(r: RaioX): string {
  const blocos = [`🔎 *Raio-X do seu WhatsApp*\nNos últimos 30 dias: *${r.mensagens_30d.toLocaleString("pt-BR")} mensagens* em *${r.conversas_30d} conversas*.`];
  if (r.sem_resposta.length) {
    blocos.push(
      [
        `⏳ *Ficaram sem resposta sua* (${r.sem_resposta_total})`,
        ...r.sem_resposta.map((x) => `*${x.letra}.* ${x.nome} — ${quando(x.dias)}: "${x.ultima}"`),
        r.sem_resposta_total > r.sem_resposta.length ? `_e mais ${r.sem_resposta_total - r.sem_resposta.length}_` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
  if (r.promessas.length) blocos.push([`🤝 *Você disse que ia fazer*`, ...r.promessas.map((p) => `• ${p.nome}: "${p.texto}"`)].join("\n"));
  if (r.aguardando.length) blocos.push([`📥 *Você espera deles*`, ...r.aguardando.map((a) => `• ${a.nome}: ${a.texto}`)].join("\n"));
  if (r.esfriaram.length) blocos.push([`❄️ *Esfriaram*`, ...r.esfriaram.map((e) => `• ${e.nome} — ${e.dias} dias sem conversa`)].join("\n"));
  if (r.sem_resposta.length === 0 && r.promessas.length === 0 && r.esfriaram.length === 0) {
    blocos.push("✨ Tudo em dia: ninguém esperando, nenhuma promessa solta. Daqui para frente eu aviso quando precisar de você.");
  } else if (r.sem_resposta.length) {
    blocos.push(`👉 Mande *responde ${r.sem_resposta[0].letra}* para eu preparar a resposta, ou *resolvi ${r.sem_resposta[0].letra}* para tirar da lista.`);
  }
  if (r.nao_vejo) {
    const nv = repo.oQueNaoVejoEmTexto(r.nao_vejo);
    if (nv) blocos.push(nv);
  }
  return blocos.join("\n\n");
}

/** Monta, grava as letras na pauta e devolve o texto. */
export async function raioXParaEnviar(db: Db, agora = new Date()): Promise<{ texto: string; raio: RaioX }> {
  const raio = { ...(await montarRaioX(db, agora)), nao_vejo: await repo.oQueNaoVejo(db).catch(() => undefined) };
  const itens: Item[] = raio.sem_resposta.map((x) => ({ letra: x.letra, tipo: "espera", titulo: x.nome, jid: x.jid }));
  if (itens.length) await gravarPauta(db, itens);
  return { texto: raioXEmTexto(raio), raio };
}

const CHAVE = "raio_x_enviado_em";

/** O primeiro Raio-X sai uma vez só por conta (depois, pelo comando "raio-x"). */
export async function primeiroRaioX(db: Db, avisar: (t: string) => Promise<void>): Promise<boolean> {
  if (await lerEstado(db, CHAVE)) return false;
  await gravarEstado(db, CHAVE, new Date().toISOString());
  const { texto } = await raioXParaEnviar(db);
  await avisar(texto);
  return true;
}
