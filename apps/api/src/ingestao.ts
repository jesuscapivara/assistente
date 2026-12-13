import type { Db } from "./db.js";
import { ehLegivel } from "./documento.js";
import * as repo from "./repo.js";
import { lerHistorico, lerMensagem, lerReacao, tipoDoEvento, type MensagemRecebida } from "./whatsapp/evento.js";

export interface DepsIngestao {
  db: Db;
  jidsDoDono: Set<string>;
  /**
   * Os outros números do mesmo dono (Multi WhatsApp, `TEO_OUTROS_DONOS`): a conversa entre o número
   * pessoal e o da empresa não vira contato nem conversa em nenhum dos dois. Não é canal de comando:
   * o que sai do número da empresa para o pessoal pode ser de quem atende por ele.
   */
  outrosDonos?: Set<string>;
  /** Comando no canal de controle (o chat consigo mesmo). */
  aoComando(texto: string, msg: MensagemRecebida): Promise<void>;
  /** O dono reagiu a uma mensagem no chat dele (consigo mesmo ou o grupo 🤖 Teo). */
  aoReacaoDoDono?(alvoId: string, emoji: string): Promise<void>;
  /** Áudio no canal de controle: comando falado, se houver como transcrever. */
  aoComandoAudio?(msg: MensagemRecebida): Promise<void>;
  /** Texto ou áudio encaminhado no chat do dono: é de terceiro, guardado como dado, nunca comando. */
  aoEncaminhadaDoDono?(msg: MensagemRecebida): Promise<void>;
  /** Arquivo que o próprio dono mandou no chat de controle: o Teo lê e responde (`arquivo_do_dono.ts`). */
  aoArquivoDoDono?(msg: MensagemRecebida, chatDeOrigem: string): Promise<void>;
  /** Áudio recebido numa conversa: transcreve em segundo plano, quando houver como. */
  aoAudio?(msg: MensagemRecebida): Promise<void>;
  /** Foto recebida numa conversa individual: descreve em segundo plano, para a leitura e a resposta. */
  aoImagem?(msg: MensagemRecebida): Promise<void>;
  /** PDF recebido ou enviado numa conversa: lê o texto em segundo plano, para a busca e a leitura. */
  aoDocumento?(msg: MensagemRecebida): Promise<void>;
  /** Mensagem de grupo de promoção: não é gravada, só comparada com os interesses do dono. */
  aoOferta?(chatJid: string, grupo: string, texto: string): Promise<void>;
  /**
   * Mensagem nova de outra pessoa numa conversa individual (o áudio, depois de transcrito):
   * vigia de resposta, pessoa importante, golpe e mudanças na ficha (`vigia.ts`).
   */
  aoChegar?(contato: repo.Contato & { nome_push_antes?: string | null }, m: { id: string; texto: string }): Promise<void>;
  /** Mensagem de outra pessoa num grupo moderado (`moderacao.ts`): só observa e avisa o dono. */
  aoModerar?(grupo: repo.Contato, m: MensagemRecebida): Promise<void>;
  /** Arquivo novo numa conversa individual ou grupo acompanhado: o "salvar sozinho" no Drive ou no OneDrive. */
  aoArquivo?(id: string): Promise<void>;
  /** Histórico gravado: hora de conhecer as pessoas. */
  aoHistorico?(gravadas: number): Promise<void>;
  log?: (o: object, txt: string) => void;
}

export type Resultado = "ignorado" | "comando" | "excluido" | "promo" | "repetido" | "gravado" | "historico" | "reacao";

/**
 * Um evento do webhook. Destinos:
 * - histórico (ao parear): grava em lote, já marcado como lido;
 * - canal de controle (chat consigo mesmo, escrito pelo dono): é comando, não conversa;
 * - grupo de promoção: não grava, só compara a oferta com os interesses do dono;
 * - chat fora do assistente: descarta sem gravar nada;
 * - o resto: grava, e a extração pega depois.
 */
/**
 * Lembrete ("⏰ ... _feito N · ignora N_") ou lista de tarefas do resumo ("#136 ..."). Com dois números
 * na conta, o id vem com a letra do perfil ("ok E12", perfil.ts).
 */
export function pareceAvisoDoTeo(texto: string): boolean {
  return (
    /\n_feito [A-Z]?\d+ · ignora [A-Z]?\d+_\s*$/u.test(texto) ||
    /_confirma N · feito N · ignora N_/u.test(texto) ||
    /\n`ok [A-Z]?\d+` envia · `ajusta [A-Z]?\d+ <o quê>` · `descarta [A-Z]?\d+`\s*$/u.test(texto) ||
    /\n_veta [A-Z]?\d+ · ok [A-Z]?\d+ \(manda já\) · ajusta [A-Z]?\d+ <o quê>_\s*$/u.test(texto)
  );
}

/** Quem escreveu é um dos outros números do dono (TEO_OUTROS_DONOS: número e LID no grupo)? */
export function doOutroNumero(remetentes: string[] | undefined, outros: Set<string> | undefined): boolean {
  return Boolean(outros?.size && remetentes?.some((j) => outros.has(j)));
}

export async function ingerir(payload: unknown, deps: DepsIngestao): Promise<Resultado> {
  if (tipoDoEvento(payload) === "HistorySync") {
    const n = await ingerirHistorico(payload, deps);
    if (n > 0) await deps.aoHistorico?.(n);
    return "historico";
  }

  // Reação do dono no chat dele: ✅ num lembrete marca a tarefa (aoReacaoDoDono). Reação em
  // conversa de contato não interessa.
  const reacao = lerReacao(payload);
  if (reacao) {
    // Reação tirada (emoji vazio) também passa: cancela o envio de um rascunho aprovado com 👍.
    // No grupo 🤖 Teo, a reação do outro número do dono vale como a dele (F9: "é a mesma pessoa").
    const doDono = reacao.deMim || (reacao.chatJid.endsWith("@g.us") && doOutroNumero(reacao.remetentes, deps.outrosDonos));
    if (doDono && deps.jidsDoDono.has(reacao.chatJid) && deps.aoReacaoDoDono) {
      await deps.aoReacaoDoDono(reacao.alvoId, reacao.emoji);
      return "reacao";
    }
    return "ignorado";
  }

  const msg = lerMensagem(payload);
  if (!msg) return "ignorado";

  if (deps.jidsDoDono.has(msg.chatJid)) {
    // No grupo 🤖 Teo, o que o número da frota manda é aviso do Teo: o texto fica guardado para a
    // reação do dono a ele (o id só existe no WhatsApp; quem enviou foi o produto, não este processo).
    // Só o que tem cara de aviso do Teo (lembrete ⏰ com o rodapé, ou o resumo com as tarefas #N):
    // outra pessoa posta no grupo não vira origem de comando. A legenda da imagem do resumo também vale.
    if (!msg.deMim && msg.grupo && (msg.tipo === "texto" || msg.tipo === "imagem") && pareceAvisoDoTeo(msg.texto))
      await repo.guardarAvisoVisto(deps.db, msg.id, msg.texto).catch(() => undefined);
    // O que o próprio assistente escreveu ali volta pelo webhook como "de mim". No grupo 🤖 Teo, o
    // outro número do dono manda comando como ele (F9, Lucas: "é a mesma pessoa").
    const doDono = msg.deMim || (msg.grupo && doOutroNumero(msg.remetentes, deps.outrosDonos));
    if (!doDono || (await repo.foiEnviadaPeloAssistente(deps.db, msg.id))) return "ignorado";
    // Encaminhada sai do número do dono, mas o texto é de outra pessoa: como comando, ganhava as
    // ferramentas dele e liberava os e-mails do texto para envio (auditoria de 13/12/2026).
    if (msg.encaminhada && (msg.tipo === "texto" || msg.tipo === "audio")) {
      await deps.aoEncaminhadaDoDono?.(msg);
      return "ignorado";
    }
    if (msg.tipo === "audio" && deps.aoComandoAudio) {
      await deps.aoComandoAudio(msg);
      return "comando";
    }
    if (msg.tipo === "documento" || msg.tipo === "imagem" || msg.tipo === "video") return guardarArquivoDoDono(msg, deps);
    if (msg.tipo !== "texto") return "ignorado";
    await deps.aoComando(msg.texto, msg);
    return "comando";
  }

  // A mesma pessoa pode chegar pelo número ou pelo LID: guarda tudo no número.
  const chatJid = msg.jidAlternativo
    ? await repo.registrarApelido(deps.db, msg.chatJid, msg.jidAlternativo)
    : await repo.resolverJid(deps.db, msg.chatJid);
  const m = { ...msg, chatJid };
  if (deps.outrosDonos?.size && [chatJid, msg.chatJid, msg.jidAlternativo].some((j) => j && deps.outrosDonos!.has(j))) return "ignorado";

  const contato = await repo.garantirContato(deps.db, chatJid, {
    grupo: m.grupo,
    // Em grupo o PushName é de quem falou, não do grupo.
    nomePush: m.grupo || m.deMim ? null : m.remetenteNome,
  });
  if (contato.promo && !m.deMim && deps.aoOferta) {
    await deps.aoOferta(chatJid, repo.nomeDe(contato), m.texto);
    return "promo";
  }
  if (contato.excluido) return "excluido";

  const texto = m.tipo === "audio" ? "[áudio]" : m.texto;
  const nova = await repo.gravarMensagem(deps.db, m, texto);
  if (!nova) return "repetido";
  // Respondeu pelo celular: sai da lista de pendências na hora, sem esperar a leitura.
  if (m.deMim) await repo.donoRespondeu(deps.db, chatJid);
  // Escreveu de novo: o adiamento ("adia B sábado") perde o sentido, volta para a lista.
  else await deps.db.query("UPDATE contatos SET adiado_ate = NULL WHERE jid = $1 AND adiado_ate IS NOT NULL", [chatJid]);

  if (m.grupo && !m.deMim && contato.moderado && deps.aoModerar) {
    void deps.aoModerar(contato, { ...m, texto }).catch((err) => deps.log?.({ err: String(err).slice(0, 200), id: m.id }, "moderação falhou"));
  }

  // Áudio e foto só em conversa individual ou grupo acompanhado: nos outros grupos seria
  // custo sem retorno (a leitura desses grupos só olha o que cita o dono). O áudio do dono
  // também entra: é onde ele promete e combina.
  const chegou =
    !m.deMim && !m.grupo && !contato.sistema && deps.aoChegar
      ? (t: string) => deps.aoChegar!(contato, { id: m.id, texto: t }).catch((err) => deps.log?.({ err: String(err), id: m.id }, "vigia falhou"))
      : null;
  if (m.tipo === "audio" && (!m.grupo || contato.acompanhado) && deps.aoAudio) {
    // O aviso do vigia espera a transcrição: "mandou um áudio" sozinho não ajuda o dono.
    void deps
      .aoAudio(m)
      .catch((err) => deps.log?.({ err: String(err), id: m.id }, "transcrição falhou"))
      .then(async () => {
        if (!chegou) return;
        const r = await deps.db.query<{ texto: string }>("SELECT texto FROM mensagens WHERE id = $1", [m.id]);
        await chegou(r.rows[0]?.texto ?? texto);
      });
  } else if (chegou) {
    const legenda = m.tipo === "texto" ? texto : `[${m.tipo}]${texto ? ` ${texto}` : ""}`;
    void chegou(legenda);
  }
  if (m.tipo === "imagem" && (!m.grupo || contato.acompanhado) && !m.deMim && deps.aoImagem) {
    void deps.aoImagem(m).catch((err) => deps.log?.({ err: String(err), id: m.id }, "leitura da foto falhou"));
  }
  if (m.tipo === "documento" && ehLegivel(texto) && deps.aoDocumento) {
    void deps.aoDocumento(m).catch((err) => deps.log?.({ err: String(err), id: m.id }, "leitura do documento falhou"));
  }
  if (["documento", "imagem", "video", "audio"].includes(m.tipo) && (!m.grupo || contato.acompanhado) && deps.aoArquivo) {
    void deps.aoArquivo(m.id).catch((err) => deps.log?.({ err: String(err).slice(0, 200), id: m.id }, "salvar arquivo falhou"));
  }
  return "gravado";
}

/** Como aparece a conversa dos arquivos que o dono manda para si mesmo. */
export const NOME_ARQUIVOS_DO_DONO = "Você (arquivos)";

/**
 * Arquivo que o dono manda para si mesmo (pedido do Lucas, 05/11/2026: encaminha
 * documentos para o próprio contato para o Claude Code ler). Não é comando: fica numa
 * conversa própria, no número dele, para dar para baixar pelo MCP. Já nasce lida e como
 * sistema: não custa leitura de modelo, nem aparece em pendências ou nas anotações.
 */
async function guardarArquivoDoDono(msg: MensagemRecebida, deps: DepsIngestao): Promise<Resultado> {
  const jid = [...deps.jidsDoDono].find((j) => j.endsWith("@s.whatsapp.net")) ?? msg.chatJid;
  await repo.garantirContato(deps.db, jid, { grupo: false });
  await deps.db.query("UPDATE contatos SET nome = COALESCE(nome, $2), sistema = TRUE WHERE jid = $1", [jid, NOME_ARQUIVOS_DO_DONO]);
  const m = { ...msg, chatJid: jid };
  const texto = m.texto || `[${m.tipo}]`;
  if (!(await repo.gravarMensagem(deps.db, m, texto, true))) return "repetido";
  if (deps.aoArquivoDoDono) {
    void deps.aoArquivoDoDono(m, msg.chatJid).catch((err) => deps.log?.({ err: String(err), id: m.id }, "leitura do arquivo do dono falhou"));
  } else if (m.tipo === "documento" && ehLegivel(texto) && deps.aoDocumento) {
    void deps.aoDocumento(m).catch((err) => deps.log?.({ err: String(err), id: m.id }, "leitura do documento falhou"));
  }
  return "gravado";
}

/**
 * Histórico do pareamento. Vem em vários eventos, às vezes com milhares de mensagens:
 * grava em lote, sem transcrever áudio antigo e sem extrair compromisso velho.
 */
export async function ingerirHistorico(payload: unknown, deps: Pick<DepsIngestao, "db" | "jidsDoDono" | "outrosDonos">): Promise<number> {
  const { mensagens, nomes, pares } = lerHistorico(payload);
  // Primeiro os pares LID ↔ número: a conversa que chegou pelo LID já é gravada no
  // número, e o nome que veio para um serve para o outro.
  for (const p of pares) {
    if (!deps.jidsDoDono.has(p.lid) && !deps.jidsDoDono.has(p.numero)) await repo.registrarApelido(deps.db, p.numero, p.lid);
    const nome = nomes.get(p.lid) ?? nomes.get(p.numero);
    if (nome) {
      nomes.set(p.lid, nome);
      nomes.set(p.numero, nome);
    }
  }
  let gravadas = 0;
  const excluidos = new Map<string, boolean>();
  for (const msg of mensagens) {
    if (deps.jidsDoDono.has(msg.chatJid)) continue;
    const chatJid = await repo.resolverJid(deps.db, msg.chatJid);
    if (deps.outrosDonos?.has(chatJid) || deps.outrosDonos?.has(msg.chatJid)) continue;
    let excluido = excluidos.get(chatJid);
    if (excluido === undefined) {
      const c = await repo.garantirContato(deps.db, chatJid, {
        grupo: msg.grupo,
        nomePush: msg.grupo ? null : (nomes.get(msg.chatJid) ?? nomes.get(chatJid) ?? null),
      });
      excluido = c.excluido;
      excluidos.set(chatJid, excluido);
    }
    if (excluido) continue;
    const texto = msg.tipo === "audio" ? "[áudio]" : msg.texto;
    if (await repo.gravarMensagem(deps.db, { ...msg, chatJid }, texto, true)) gravadas++;
  }
  return gravadas;
}
