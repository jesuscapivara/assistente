import { randomInt } from "node:crypto";
import webpush from "web-push";
import type { Cofre } from "./cofre.js";
import type { Db } from "./db.js";
import { criarTelegram } from "./telegram.js";
import { lerMensagem } from "./whatsapp/evento.js";
import { criarEvolution } from "./whatsapp/evolution.js";

/**
 * Central de avisos do KoreOS Teo (28/11/2026). O WhatsApp não notifica mensagem da própria
 * conta, então o aviso no chat consigo mesmo chegava mudo. O assistente de cada pessoa
 * entrega o aviso aqui, e a central escolhe o canal que toca:
 * 1. Telegram do Teo (um bot da plataforma; a pessoa liga pelo /start com código);
 * 2. notificação do site (PWA instalado na tela inicial, Web Push);
 * 3. WhatsApp do KoreOS, de reserva: um número da plataforma que só manda avisos para quem
 *    pediu (a pessoa escreve "ativar CÓDIGO" primeiro), com teto por pessoa e total e fila
 *    com intervalo, para não parecer disparo.
 * Sem nenhum, o assistente volta ao chat consigo mesmo. Os comandos que a pessoa manda pelo
 * Telegram (ou pelo WhatsApp do KoreOS) voltam ao assistente dela.
 */

export type Canal = "grupo" | "telegram" | "push" | "whatsapp";

/**
 * Aviso que pede ação do dono: no grupo 🤖 Teo ele vem com menção, que toca mesmo com o grupo
 * silenciado (pedido do Lucas, 11/12/2026). Resumo, rotina e resposta ao que ele acabou de pedir
 * vão sem, senão a menção vira barulho e perde o efeito. Reconhecido pelas marcas fixas de cada
 * aviso: o rodapé do rascunho (rascunho.ts, autonomia.ts), a resposta vigiada e a pessoa
 * importante (vigia.ts), o golpe, o prazo e o lembrete (proativo.ts).
 */
export function pedeAcao(texto: string): boolean {
  return [
    /`ok [A-Z]?\d+` envia/, // rascunho esperando o ok
    /_veta [A-Z]?\d+ · /, // autonomia: sai sozinho se ninguém vetar
    /💬 \*[^*]+\* respondeu/, // conversa vigiada
    /📧 Resposta no e-mail/,
    /⭐/, // pessoa importante (e a que espera resposta)
    /pode ser golpe/,
    /🔔 \*Vence/, // prazo de amanhã
    /⏰ .*_feito [A-Z]?\d+/s, // lembrete na hora
    /📅 Em \d+ min/, // reunião daqui a pouco
    /se desconectou do/, // WhatsApp caiu: sem reconectar, o Teo para
  ].some((re) => re.test(texto));
}

export interface OpcoesCentral {
  db: Db;
  cofre: Cofre;
  urlPublica: string;
  telegram?: { token: string; bot: string };
  vapid?: { publica: string; privada: string; contato: string };
  evolutionUrl: string;
  /** Repassa ao assistente da pessoa o que ela mandou (texto ou áudio). */
  encaminhar(assistenteId: string, m: { texto: string } | { audio: Buffer; mimetype: string }): Promise<void>;
  log: { info(o: object, m: string): void; warn(o: object, m: string): void };
  fetcher?: typeof fetch;
  /**
   * O grupo "🤖 Teo" da pessoa, pelo número da frota (frota.ts). Vem antes dos outros canais:
   * toca no WhatsApp, onde a pessoa já está. False: sem grupo, número fora ou teto.
   */
  porGrupo?(assistenteId: string, texto: string, mencionar?: boolean): Promise<boolean>;
  /** O grupo e o número do Teo da pessoa, para a tela de avisos. */
  grupoDe?(assistenteId: string): Promise<{ ligado: boolean; numero: string | null; erro: string | null }>;
}

/** Teto do WhatsApp do KoreOS: por pessoa por hora e total por hora. */
export const WHATSAPP_POR_PESSOA_HORA = 20;
export const WHATSAPP_TOTAL_HORA = 300;
const CHAVE_INSTANCIA = "avisos_whatsapp";

/** Sem 0/O, 1/I/L: o código é digitado à mão às vezes. */
const ALFABETO_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MAX_ERROS_CODIGO = 5;

const semMarcacao = (t: string) => t.replace(/[*_~`]/g, "").replace(/^> ?/gm, "");

export function criarCentralDeAvisos(o: OpcoesCentral) {
  const { db } = o;
  if (o.vapid) webpush.setVapidDetails(o.vapid.contato, o.vapid.publica, o.vapid.privada);

  // ─── WhatsApp do KoreOS ──────────────────────────────────────────────────────
  async function instancia(): Promise<{ nome: string; token: string; numero: string } | null> {
    const r = await db.query<{ valor: string }>("SELECT valor FROM produto_config WHERE chave = $1", [CHAVE_INSTANCIA]);
    if (!r.rows[0]) return null;
    return JSON.parse(o.cofre.decifrar(r.rows[0].valor)) as { nome: string; token: string; numero: string };
  }
  async function gravarInstancia(v: { nome: string; token: string; numero: string }) {
    await db.query(
      "INSERT INTO produto_config (chave, valor) VALUES ($1, $2) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor",
      [CHAVE_INSTANCIA, o.cofre.cifrar(JSON.stringify(v))],
    );
  }

  // Um envio de cada vez, com intervalo de 2 a 6 s: avisos de várias pessoas no mesmo
  // minuto não saem em rajada do mesmo número.
  let fila: Promise<unknown> = Promise.resolve();
  function naFila<T>(f: () => Promise<T>): Promise<T> {
    const p = fila.then(async () => {
      const r = await f();
      await new Promise((ok) => setTimeout(ok, 2000 + randomInt(4000)));
      return r;
    });
    fila = p.catch(() => undefined);
    return p;
  }

  async function porWhatsapp(assistenteId: string, numero: string, texto: string): Promise<boolean> {
    const inst = await instancia();
    if (!inst) return false;
    const r = await db.query<{ pessoa: number; total: number }>(
      `SELECT count(*) FILTER (WHERE assistente_id = $1)::int AS pessoa, count(*)::int AS total
       FROM avisos_whatsapp_enviados WHERE enviado_em > now() - interval '1 hour'`,
      [assistenteId],
    );
    if (r.rows[0].pessoa >= WHATSAPP_POR_PESSOA_HORA || r.rows[0].total >= WHATSAPP_TOTAL_HORA) {
      o.log.warn({ assistente: assistenteId }, "aviso pelo WhatsApp do KoreOS barrado pelo teto");
      return false;
    }
    const evo = criarEvolution(o.evolutionUrl, inst.token, o.fetcher);
    await naFila(() => evo.enviarTexto(`${numero}@s.whatsapp.net`, `🔔 ${texto}`.slice(0, 4000)));
    await db.query("INSERT INTO avisos_whatsapp_enviados (assistente_id) VALUES ($1)", [assistenteId]);
    return true;
  }

  // ─── Notificação do site ─────────────────────────────────────────────────────
  async function porPush(assistenteId: string, texto: string): Promise<boolean> {
    if (!o.vapid) return false;
    const r = await db.query<{ id: string; endpoint: string; p256dh: string; auth: string }>(
      "SELECT id::text, endpoint, p256dh, auth FROM push_inscricoes WHERE assistente_id = $1",
      [assistenteId],
    );
    let entregou = false;
    const limpo = semMarcacao(texto);
    const [titulo, ...resto] = limpo.split("\n");
    const corpo = JSON.stringify({ titulo: titulo.slice(0, 120) || "Teo", texto: resto.join("\n").trim().slice(0, 400), url: "/inicio" });
    for (const s of r.rows) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, corpo, { TTL: 3600 });
        entregou = true;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // Inscrição vencida ou revogada no aparelho: sai da lista.
        if (status === 404 || status === 410) await db.query("DELETE FROM push_inscricoes WHERE id = $1", [s.id]);
        else o.log.warn({ status, assistente: assistenteId }, "notificação do site falhou");
      }
    }
    return entregou;
  }

  // ─── Telegram ────────────────────────────────────────────────────────────────
  async function porTelegram(chatId: string, texto: string, png?: Buffer): Promise<boolean> {
    if (!o.telegram) return false;
    const t = criarTelegram(o.telegram.token, chatId, o.fetcher);
    if (png) await t.enviarFoto(png, texto);
    else await t.enviarTexto(texto);
    return true;
  }

  /** Erros de código por chat ou número (em memória: reiniciar zera, e o código vence em 15 min). */
  const tentativas = new Map<string, { erros: number; ate: number }>();
  /**
   * Multi WhatsApp (F4): os canais de aviso são da conta e moram no perfil principal (grupo 🤖 Teo,
   * Telegram, notificação do site, WhatsApp do KoreOS). Um perfil secundário entrega e liga canais
   * por ele; sem principal (conta antiga, dado faltando), vale o próprio id.
   */
  async function ancora(assistenteId: string): Promise<{ id: string; nome: string; perfis: number }> {
    const r = await db.query<{ ancora: string | null; nome: string | null; perfis: number }>(
      `SELECT (SELECT p.id FROM assistentes p WHERE p.user_id = a.user_id AND p.principal LIMIT 1) AS ancora, a.perfil_nome AS nome,
              (SELECT count(*)::int FROM assistentes x WHERE x.user_id = a.user_id AND x.estado IN ('pareando', 'conectado')) AS perfis
         FROM assistentes a WHERE a.id = $1`,
      [assistenteId],
    );
    const x = r.rows[0];
    return { id: x?.ancora ?? assistenteId, nome: x?.nome ?? "", perfis: x?.perfis ?? 1 };
  }

  const central = {
    ancora,
    /**
     * Entrega um aviso. Devolve os canais que receberam; vazio = o assistente usa o chat consigo mesmo.
     * `doPerfil`: o aviso veio do processo de um número; com dois ou mais na conta, ganha o nome do
     * perfil na frente ("[Empresa] ..."), porque todos chegam pelos mesmos canais.
     */
    async entregar(id: string, a: { texto: string; png?: Buffer }, opcoes: { doPerfil?: boolean } = {}): Promise<Canal[]> {
      const anc = await ancora(id);
      const assistenteId = anc.id;
      if (opcoes.doPerfil && anc.perfis >= 2 && anc.nome) a = { ...a, texto: `[${anc.nome}] ${a.texto}` };
      const r = await db.query<{ telegram_chat_id: string | null; aviso_whatsapp: string | null }>(
        "SELECT telegram_chat_id, aviso_whatsapp FROM assistentes WHERE id = $1",
        [assistenteId],
      );
      const d = r.rows[0];
      if (!d) return [];
      if (o.porGrupo && (await o.porGrupo(assistenteId, a.texto, pedeAcao(a.texto)).catch((err) => (o.log.warn({ err: String(err).slice(0, 200) }, "aviso pelo grupo falhou"), false))))
        return ["grupo"];
      if (d.telegram_chat_id && (await porTelegram(d.telegram_chat_id, a.texto, a.png).catch((err) => (o.log.warn({ err: String(err).slice(0, 200) }, "aviso pelo Telegram falhou"), false))))
        return ["telegram"];
      const canais: Canal[] = [];
      if (await porPush(assistenteId, a.texto)) canais.push("push");
      if (d.aviso_whatsapp && (await porWhatsapp(assistenteId, d.aviso_whatsapp, a.texto).catch((err) => (o.log.warn({ err: String(err).slice(0, 200) }, "aviso pelo WhatsApp do KoreOS falhou"), false))))
        canais.push("whatsapp");
      return canais;
    },

    async situacao(id: string) {
      const assistenteId = (await ancora(id)).id;
      const r = await db.query<{ telegram_chat_id: string | null; aviso_whatsapp: string | null; aparelhos: number }>(
        `SELECT a.telegram_chat_id, a.aviso_whatsapp, (SELECT count(*)::int FROM push_inscricoes p WHERE p.assistente_id = a.id) AS aparelhos
         FROM assistentes a WHERE a.id = $1`,
        [assistenteId],
      );
      const inst = await instancia().catch(() => null);
      const grupo = o.grupoDe ? await o.grupoDe(assistenteId).catch(() => null) : null;
      return {
        grupo: { disponivel: Boolean(o.grupoDe), ligado: Boolean(grupo?.ligado), numero: grupo?.numero ?? null, erro: grupo?.erro ?? null },
        telegram: { disponivel: Boolean(o.telegram), ligado: Boolean(r.rows[0]?.telegram_chat_id), bot: o.telegram?.bot ?? null },
        push: { disponivel: Boolean(o.vapid), chave: o.vapid?.publica ?? null, aparelhos: r.rows[0]?.aparelhos ?? 0 },
        whatsapp: { disponivel: Boolean(inst), ligado: Boolean(r.rows[0]?.aviso_whatsapp), numero: inst?.numero ?? null },
      };
    },

    /**
     * Código de 10 letras e números, válido por 15 min, para ligar um canal. Era de 6 dígitos: com
     * todos os clientes no mesmo espaço e sem limite de chutes, um chat qualquer acertaria o código
     * de alguém e passaria a receber os avisos e mandar comandos como se fosse o dono.
     */
    async gerarCodigo(id: string, canal: "telegram" | "whatsapp"): Promise<string> {
      const assistenteId = (await ancora(id)).id;
      await db.query("DELETE FROM avisos_codigos WHERE expira_em < now() OR (assistente_id = $1 AND canal = $2)", [assistenteId, canal]);
      for (;;) {
        const codigo = Array.from({ length: 10 }, () => ALFABETO_CODIGO[randomInt(ALFABETO_CODIGO.length)]).join("");
        const r = await db.query("INSERT INTO avisos_codigos (codigo, assistente_id, canal, expira_em) VALUES ($1, $2, $3, now() + interval '15 minutes') ON CONFLICT DO NOTHING", [
          codigo,
          assistenteId,
          canal,
        ]);
        if (r.rowCount) return codigo;
      }
    },

    /** `quem` é o chat ou o número que tenta: depois de 5 erros em 30 min, nem confere mais. */
    async consumirCodigo(codigo: string, canal: "telegram" | "whatsapp", quem = ""): Promise<string | null> {
      const chave = `${canal}:${quem}`;
      const t = tentativas.get(chave);
      if (t && t.ate > Date.now() && t.erros >= MAX_ERROS_CODIGO) return null;
      const r = await db.query<{ assistente_id: string }>(
        "DELETE FROM avisos_codigos WHERE codigo = $1 AND canal = $2 AND expira_em > now() RETURNING assistente_id",
        [codigo.trim().toUpperCase(), canal],
      );
      const id = r.rows[0]?.assistente_id ?? null;
      if (id) tentativas.delete(chave);
      else tentativas.set(chave, { erros: (t && t.ate > Date.now() ? t.erros : 0) + 1, ate: Date.now() + 30 * 60_000 });
      return id;
    },

    /** Se este chat ou número já errou demais (para nem responder: cada resposta gasta o número). */
    bloqueadoPorErros(canal: "telegram" | "whatsapp", quem: string): boolean {
      const t = tentativas.get(`${canal}:${quem}`);
      return Boolean(t && t.ate > Date.now() && t.erros >= MAX_ERROS_CODIGO);
    },

    async inscreverPush(id: string, s: { endpoint: string; keys: { p256dh: string; auth: string } }, aparelho: string) {
      const assistenteId = (await ancora(id)).id;
      await db.query(
        `INSERT INTO push_inscricoes (assistente_id, endpoint, p256dh, auth, aparelho) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (endpoint) DO UPDATE SET assistente_id = EXCLUDED.assistente_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
        [assistenteId, s.endpoint, s.keys.p256dh, s.keys.auth, aparelho.slice(0, 120)],
      );
    },

    async desligar(id: string, canal: Canal) {
      const assistenteId = (await ancora(id)).id;
      if (canal === "telegram") await db.query("UPDATE assistentes SET telegram_chat_id = NULL WHERE id = $1", [assistenteId]);
      if (canal === "whatsapp") await db.query("UPDATE assistentes SET aviso_whatsapp = NULL WHERE id = $1", [assistenteId]);
      if (canal === "push") await db.query("DELETE FROM push_inscricoes WHERE assistente_id = $1", [assistenteId]);
    },

    instancia,
    gravarInstancia,

    /**
     * O bot do Teo, por long polling (a VM não precisa expor porta). /start CÓDIGO liga o
     * chat à pessoa; dali em diante, o que ela escreve ou fala vai para o assistente dela.
     * Chat que não está ligado só recebe a instrução: nunca vira comando.
     */
    ouvirTelegram(): () => void {
      if (!o.telegram) return () => undefined;
      const tg = o.telegram;
      const api = `https://api.telegram.org/bot${tg.token}`;
      const f = o.fetcher ?? fetch;
      let ativo = true;
      let offset = 0;
      let falhasSeguidas = 0;
      const responder = (chatId: string, texto: string) => criarTelegram(tg.token, chatId, o.fetcher).enviarTexto(texto).catch(() => undefined);
      void (async () => {
        while (ativo) {
          try {
            const res = await f(`${api}/getUpdates`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ offset, timeout: 50, allowed_updates: ["message"] }),
              signal: AbortSignal.timeout(65_000),
            });
            const j = (await res.json()) as { ok: boolean; result?: any[] };
            falhasSeguidas = 0;
            for (const u of j.result ?? []) {
              offset = u.update_id + 1;
              const m = u.message;
              const chatId = m?.chat?.id != null ? String(m.chat.id) : "";
              if (!chatId || m.chat.type !== "private") continue;
              const inicio = typeof m.text === "string" ? /^\/start(?:\s+([A-Za-z0-9]{6,12}))?/.exec(m.text) : null;
              if (inicio) {
                if (central.bloqueadoPorErros("telegram", chatId)) continue;
                const id = inicio[1] ? await central.consumirCodigo(inicio[1], "telegram", chatId) : null;
                if (!id) {
                  await responder(chatId, `Para receber os avisos do seu Teo aqui, abra ${o.urlPublica}/conexoes › Avisos › Telegram.`);
                  continue;
                }
                await db.query("UPDATE assistentes SET telegram_chat_id = NULL WHERE telegram_chat_id = $1", [chatId]);
                await db.query("UPDATE assistentes SET telegram_chat_id = $2 WHERE id = $1", [id, chatId]);
                await responder(chatId, "Pronto: os avisos do seu Teo chegam aqui. Você também pode responder e pedir por aqui, como no WhatsApp.");
                o.log.info({ assistente: id }, "Telegram de avisos ligado");
                continue;
              }
              const dono = await db.query<{ id: string }>("SELECT id FROM assistentes WHERE telegram_chat_id = $1", [chatId]);
              const assistente = dono.rows[0]?.id;
              if (!assistente) {
                await responder(chatId, `Este chat não está ligado a nenhum Teo. Abra ${o.urlPublica}/conexoes › Avisos › Telegram.`);
                continue;
              }
              // Encaminhada é texto de terceiro: não vira pedido do dono (auditoria de 13/12/2026).
              if (m.forward_origin || m.forward_from || m.forward_date) {
                await responder(chatId, "Encaminhada não vira pedido: me diga o que fazer com ela, escrevendo.");
                continue;
              }
              if (typeof m.text === "string") await o.encaminhar(assistente, { texto: m.text }).catch((err) => o.log.warn({ err: String(err).slice(0, 200) }, "comando pelo Telegram falhou"));
              else if (m.voice?.file_id || m.audio?.file_id) {
                const arq = m.voice ?? m.audio;
                const g = (await (await f(`${api}/getFile`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file_id: arq.file_id }) })).json()) as {
                  result?: { file_path: string };
                };
                if (!g.result) continue;
                const b = await f(`https://api.telegram.org/file/bot${tg.token}/${g.result.file_path}`, { signal: AbortSignal.timeout(60_000) });
                await o.encaminhar(assistente, { audio: Buffer.from(await b.arrayBuffer()), mimetype: arq.mime_type ?? "audio/ogg" }).catch(() => undefined);
              }
            }
          } catch (err) {
            // A conexão longa cai sozinha de tempos em tempos (rede da VM, ~60 por dia) e a próxima volta
            // do ponto em que parou: só vira aviso quando falha seguido, que aí é o Telegram fora mesmo.
            if (++falhasSeguidas >= 3)
              o.log.warn({ err: String(err).replace(tg.token, "***").slice(0, 200), seguidas: falhasSeguidas }, "Telegram do Teo: leitura falhou, tento de novo");
            await new Promise((r) => setTimeout(r, 10_000));
          }
        }
      })();
      return () => {
        ativo = false;
      };
    },

    /**
     * Webhook do número de avisos: "ativar CÓDIGO" liga o número de quem escreveu; quem
     * já está ligado pode responder e pedir por ali também. O resto é ignorado.
     */
    async webhookWhatsapp(payload: unknown): Promise<void> {
      const m = lerMensagem(payload);
      if (!m || m.deMim || m.grupo || m.tipo !== "texto") return;
      const numero = (m.jidAlternativo && m.jidAlternativo.endsWith("@s.whatsapp.net") ? m.jidAlternativo : m.chatJid).split("@")[0];
      if (!/^\d{10,15}$/.test(numero)) return;
      const ativar = /^\s*ativar\s+([A-Za-z0-9]{6,12})\s*$/i.exec(m.texto);
      const inst = await instancia();
      if (!inst) return;
      const evo = criarEvolution(o.evolutionUrl, inst.token, o.fetcher);
      if (ativar) {
        if (central.bloqueadoPorErros("whatsapp", numero)) return;
        const id = await central.consumirCodigo(ativar[1], "whatsapp", numero);
        if (!id) {
          await naFila(() => evo.enviarTexto(`${numero}@s.whatsapp.net`, "Código inválido ou vencido. Gere outro em teo.koreos.pro › Conexões › Avisos."));
          return;
        }
        await db.query("UPDATE assistentes SET aviso_whatsapp = NULL WHERE aviso_whatsapp = $1", [numero]);
        await db.query("UPDATE assistentes SET aviso_whatsapp = $2 WHERE id = $1", [id, numero]);
        await naFila(() => evo.enviarTexto(`${numero}@s.whatsapp.net`, "Pronto: os avisos do seu Teo chegam por aqui. Salve este contato para não perder nenhum."));
        o.log.info({ assistente: id }, "WhatsApp de avisos ligado");
        return;
      }
      const dono = await db.query<{ id: string }>("SELECT id FROM assistentes WHERE aviso_whatsapp = $1", [numero]);
      if (dono.rows[0]) await o.encaminhar(dono.rows[0].id, { texto: m.texto }).catch(() => undefined);
    },
  };
  return central;
}

export type CentralDeAvisos = ReturnType<typeof criarCentralDeAvisos>;
