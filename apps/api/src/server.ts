import { montarRaioX } from "./raio_x.js";
import type { EmailRecebido } from "./caixa_email.js";
import { timingSafeEqual } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import { lerPermissao, tratarMcp, type DepsMcp } from "./mcp.js";
import type { DisparoFora } from "./anti_disparo.js";
import { conferirLink } from "./arquivos_nuvem.js";
import { lerArquivoGuardado } from "./midia.js";
import { voltaSegura } from "./painel.js";
import * as dados from "./app_dados.js";
import type { Db } from "./db.js";

/** `X-Teo-Disparo-Fora` (base64 de JSON), que só o produto manda: o que os outros números da conta mandaram. */
function lerDisparoFora(bruto: unknown): DisparoFora | undefined {
  if (typeof bruto !== "string" || !bruto) return undefined;
  try {
    const j = JSON.parse(Buffer.from(bruto, "base64").toString("utf8")) as { conversas?: unknown; frios?: unknown };
    const conversas = Array.isArray(j.conversas) ? j.conversas.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
    const frios = Number.isInteger(j.frios) && (j.frios as number) >= 0 ? (j.frios as number) : 0;
    return { conversas, frios };
  } catch {
    return undefined;
  }
}

function tokenConfere(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** O WhatsApp aceita documento até ~100 MB; aqui o limite é menor, porque o anexo fica no banco. */
/** Corpo das rotas públicas (ver criarServidor). */
export const LIMITE_PADRAO = 1024 * 1024;
/** Arquivo subido pelo dono ou pelo agente: o teto de 64 MB do anexo (arquivos.ts). */
export const LIMITE_ARQUIVO = 64 * 1024 * 1024;
/** Evento da Evolution, só pela rede interna: o histórico do pareamento chega em eventos grandes. */
export const LIMITE_WEBHOOK = 100 * 1024 * 1024;

export const LIMITE_ANEXO = 64 * 1024 * 1024;

export function ocultarToken(url: string): string {
  return url
    .replace(/^\/(webhook|painel|midia)\/[^/?#]+/, "/$1/***")
    // Links temporários de arquivo: a assinatura no caminho vale como senha por 15 a 30 min.
    .replace(/^\/arquivo\/t\/[^/?#]+/, "/arquivo/t/***")
    .replace(/^\/t\/([^/?#]+)\/[^/?#]+/, "/t/$1/***")
    // O link de redefinir senha do login leva o token no caminho e, na volta, na consulta.
    .replace(/^\/api\/auth\/reset-password\/[^/?#]+/, "/api/auth/reset-password/***")
    // Webhook de e-mail recebido do Resend: o token no caminho é a senha da entrada.
    .replace(/^\/api\/teo\/resend\/entrada\/[^/?#]+/, "/api/teo/resend/entrada/***")
    // Eventos dos números da frota e do WhatsApp de avisos (rede interna): token no caminho.
    .replace(/^\/interno\/frota\/([^/?#]+)\/[^/?#]+/, "/interno/frota/$1/***")
    .replace(/^\/interno\/avisos-whatsapp\/[^/?#]+/, "/interno/avisos-whatsapp/***")
    .replace(/([?&]token=)[^&#]+/g, "$1***")
    // Volta do OAuth do Google e da Microsoft: o código vale uma vez, mas não precisa ir ao log.
    .replace(/([?&](?:code|state)=)[^&#]+/g, "$1***");
}

export interface OpcoesPainel {
  token: string;
  /** `aviso`: o resultado da última ação, mostrado uma vez no alto. `consulta`: aba e item abertos. */
  pagina(base: string, aviso: string, consulta: Record<string, string>): Promise<string>;
  acao(campos: Record<string, string>): Promise<string | void>;
  /** Dados das telas novas do KoreOS Teo (app_dados.ts), em JSON, com o mesmo token no cabeçalho. */
  dados?: { db: Db; fuso: string };
  /** Estudo das 3 conversas escolhidas no onboarding (estudo.ts). */
  estudo?: {
    situacao(): Promise<unknown>;
    estudar(lista: { papel: string; jid: string }[]): Promise<unknown>;
  };
}

/**
 * O webhook responde 200 na hora e processa depois: o engine espera pouco, e um
 * evento lento (áudio, comando que chama o Claude) não pode segurar os seguintes.
 * O painel só existe com PAINEL_TOKEN.
 */
export function criarServidor(opts: {
  webhookToken: string;
  aoEvento(payload: unknown): Promise<unknown>;
  painel?: OpcoesPainel;
  /** `aoUsar`: o agente da pessoa chamou o MCP (marca que há agente ligado; ver `atenderPedido`). */
  mcp?: { token: string; aoUsar?: () => void } & DepsMcp;
  /** Download dos arquivos das conversas, com o mesmo token do MCP no cabeçalho. */
  arquivos?: {
    token: string;
    baixar(id: string): Promise<{ buffer: Buffer; mimetype: string; nome: string } | null>;
    /** Guarda um arquivo para anexar a um rascunho; devolve o id do anexo. */
    receber?(a: { dados: Buffer; nome: string }): Promise<{ id: number; nome: string; mimetype: string }>;
  };
  /** Comandos vindos de fora (Telegram do Teo, WhatsApp de avisos), repassados pelo produto. */
  controle?: {
    token: string;
    aoTexto(texto: string): Promise<void>;
    aoAudio(a: { buffer: Buffer; mimetype: string }): Promise<void>;
    /** E-mail encaminhado ao Teo, que o produto recebeu pelo Resend (`caixa_email.ts`). */
    aoEmail?(e: EmailRecebido): Promise<void>;
  };
  /** Login do KoreOS Teo (Better Auth). Sem ele, /api/auth não existe. */
  auth?: { handler(req: Request): Promise<Response>; urlPublica: string };
  /** Para onde vai o log (o produto passa um que copia para o registro.ts). Sem ele, o stdout. */
  logStream?: { write(linha: string): void };
}): FastifyInstance {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? "info",
      ...(opts.logStream ? { stream: opts.logStream } : {}),
      // O token do webhook e o do painel vão no caminho: não podem aparecer no log.
      serializers: {
        req: (req) => ({ method: req.method, url: ocultarToken(req.url) }),
      },
    },
    // 1 MB para tudo que é público: o corpo é lido antes de qualquer conferência de token, e
    // 100 MB em toda rota deixava poucos POSTs sem login esgotarem a memória (auditoria de
    // 13/12/2026). Quem precisa de mais pede na própria rota (LIMITE_*).
    bodyLimit: LIMITE_PADRAO,
  });
  const eventosEmAndamento = new Set<Promise<void>>();
  // Erro não tratado (banco fora, bug) não mostra a mensagem interna: o detalhe fica no log.
  app.setErrorHandler((err: { statusCode?: number; message?: string }, req, reply) => {
    const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    if (status >= 500) req.log.error({ err: String(err?.message ?? err).slice(0, 300) }, "erro não tratado");
    return reply.code(status).send(status >= 500 ? { erro: "Algo deu errado aqui. Tente de novo em instantes." } : { erro: err.message });
  });
  // Formulário do painel, sem dependência a mais.
  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string" }, (_req, corpo, feito) => {
    feito(null, Object.fromEntries(new URLSearchParams(String(corpo))));
  });

  app.get("/saude", async () => ({ ok: true }));

  // O cartão do resumo e os anexos aprovados, buscados pela Evolution na hora do envio (ver midia.ts).
  app.get<{ Params: { id: string } }>("/midia/:id", async (req, reply) => {
    const a = lerArquivoGuardado(req.params.id.replace(/\.[a-z0-9]+$/i, ""));
    if (!a) return reply.code(404).send();
    return reply.header("Cache-Control", "no-store").type(a.tipo).send(a.dados);
  });

  app.post<{ Params: { token: string } }>("/webhook/:token", { bodyLimit: LIMITE_WEBHOOK }, async (req, reply) => {
    if (!tokenConfere(req.params.token, opts.webhookToken)) return reply.code(401).send({ error: "unauthorized" });
    const payload = req.body;
    // A Evolution já recebeu o 200 e não manda de novo: no desligamento (troca de plano, deploy)
    // o onClose abaixo espera estes eventos, senão o db.end() derruba a mensagem no meio.
    const p = new Promise<void>((resolve) =>
      setImmediate(() => {
        opts
          .aoEvento(payload)
          .catch((err) => req.log.error({ err: String(err) }, "evento falhou"))
          .finally(resolve);
      }),
    );
    eventosEmAndamento.add(p);
    void p.finally(() => eventosEmAndamento.delete(p));
    return { ok: true };
  });
  app.addHook("onClose", async () => {
    // Teto de 2 min: um evento travado não pode segurar o processo velho para sempre. Era 15 s, e o
    // reinício logo depois do grupo 🤖 Teo ficar pronto cai na primeira leva de mensagens, que lê
    // áudio e foto e passa disso: o db.end() cortava os eventos no meio (conta nova, 11/12/2026).
    // O processo novo já sobe ao lado e recebe o que chega; este só termina o que tinha.
    await Promise.race([Promise.allSettled([...eventosEmAndamento]), new Promise((r) => setTimeout(r, 120_000).unref())]);
  });

  const painel = opts.painel;
  if (painel) {
    // Um dono só: o resultado da última ação fica aqui até a página recarregar. Na URL,
    // iria para o log com o nome das pessoas.
    let aviso = "";
    app.get<{ Params: { token: string }; Querystring: Record<string, string> }>("/painel/:token", async (req, reply) => {
      if (!tokenConfere(req.params.token, painel.token)) return reply.code(404).send();
      reply.header("Cache-Control", "no-store").header("X-Robots-Tag", "noindex").type("text/html; charset=utf-8");
      const mostrar = aviso;
      aviso = "";
      return painel.pagina(`/painel/${req.params.token}`, mostrar, req.query ?? {});
    });
    app.post<{ Params: { token: string }; Body: Record<string, string> }>("/painel/:token/acao", async (req, reply) => {
      if (!tokenConfere(req.params.token, painel.token)) return reply.code(404).send();
      aviso = (await painel.acao(req.body ?? {}).catch((err) => `Não deu certo: ${String(err).slice(0, 200)}`)) || "";
      // Volta para a mesma tela (aba, conversa ou ficha): recarregar não repete a ação.
      // `voltaSegura` só deixa passar a consulta das abas, nunca outro endereço.
      const volta = voltaSegura(req.body?.volta);
      return reply.redirect(`/painel/${req.params.token}${volta ? `?${volta}` : ""}`, 303);
    });
  }

  // Telas novas (KoreOS Teo): JSON para o site, pelo produto, com o token do painel no
  // cabeçalho. As ações são as mesmas do painel antigo.
  if (painel?.dados) {
    const { db, fuso } = painel.dados;
    const autorizado = (req: { headers: Record<string, unknown> }) => {
      const a = String(req.headers.authorization ?? "");
      return a.startsWith("Bearer ") && tokenConfere(a.slice(7).trim(), painel.token);
    };
    app.addHook("onRequest", async (req, reply) => {
      if (req.url.startsWith("/app/") && !autorizado(req)) return reply.code(401).send();
    });
    app.get("/app/agora", async () => dados.agora(db, fuso));
    app.get("/app/numeros", async () => dados.numeros(db));
    app.get<{ Querystring: { busca?: string; filtro?: string } }>("/app/pessoas", async (req) => dados.pessoas(db, req.query ?? {}));
    app.get<{ Params: { jid: string } }>("/app/pessoa/:jid", async (req, reply) => (await dados.pessoa(db, req.params.jid)) ?? reply.code(404).send());
    app.post<{ Params: { jid: string }; Body: Record<string, unknown> }>("/app/pessoa/:jid", async (req, reply) => {
      const b = req.body ?? {};
      const ok = await dados.corrigirPessoa(db, req.params.jid, {
        relacao: b.relacao === undefined ? undefined : (b.relacao as string | null),
        resumo: typeof b.resumo === "string" ? b.resumo : undefined,
        tom: typeof b.tom === "string" ? b.tom : undefined,
        fatos: Array.isArray(b.fatos) ? b.fatos.map(String) : undefined,
        importancia: typeof b.importancia === "string" ? b.importancia : undefined,
        cadencia_dias: b.cadencia_dias === undefined ? undefined : b.cadencia_dias === null ? null : Number(b.cadencia_dias),
      });
      return ok ? { ok: true } : reply.code(404).send();
    });
    app.get("/app/atividade", async () => dados.atividade(db));
    // Raio-X do WhatsApp (raio_x.ts), sem IA, para os cards do site.
    app.get("/app/raio-x", async () => montarRaioX(db));
    const estudo = painel.estudo;
    if (estudo) {
      app.get("/app/estudo", async () => estudo.situacao());
      app.post<{ Body: { escolhas?: unknown } }>("/app/estudo", async (req, reply) => {
        const lista = Array.isArray(req.body?.escolhas) ? (req.body.escolhas as { papel: string; jid: string }[]) : [];
        try {
          return await estudo.estudar(lista.map((e) => ({ papel: String(e?.papel ?? ""), jid: String(e?.jid ?? "") })));
        } catch (err) {
          return reply.code(400).send({ erro: err instanceof Error ? err.message : "Não deu para estudar agora." });
        }
      });
    }
    // Falha vira 500 com {erro} em texto simples: com 200 a tela mostrava "Não deu certo: Error: …"
    // como se fosse sucesso. O detalhe técnico fica no log.
    app.post<{ Body: Record<string, string> }>("/app/acao", async (req, reply) => {
      try {
        const r = await painel.acao(req.body ?? {});
        return { mensagem: r || "" };
      } catch (err) {
        req.log.warn({ err, acao: req.body?.acao }, "ação do app falhou");
        return reply.code(500).send({ erro: "Não deu certo agora. Tente de novo em instantes." });
      }
    });
  }

  const auth = opts.auth;
  if (auth) {
    // O Better Auth fala Fetch (Request/Response); o Fastify, não. A URL é montada sobre
    // a URL pública, e não sobre o Host recebido, para um Host forjado não mudar os links.
    const origem = new URL(auth.urlPublica).origin;
    app.route({
      method: ["GET", "POST"],
      url: "/api/auth/*",
      handler: async (req, reply) => {
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (v === undefined) continue;
          for (const item of Array.isArray(v) ? v : [String(v)]) headers.append(k, item);
        }
        const temCorpo = req.method !== "GET" && req.body !== undefined && req.body !== null;
        const resposta = await auth.handler(
          new Request(new URL(req.url, origem), {
            method: req.method,
            headers,
            body: temCorpo ? (typeof req.body === "string" ? req.body : JSON.stringify(req.body)) : undefined,
          }),
        );
        reply.code(resposta.status);
        // Set-Cookie vem um por cookie: o forEach do Headers juntaria tudo numa linha só.
        const cookies = resposta.headers.getSetCookie();
        resposta.headers.forEach((valor, chave) => {
          if (chave.toLowerCase() !== "set-cookie") reply.header(chave, valor);
        });
        if (cookies.length) reply.header("set-cookie", cookies);
        reply.header("Cache-Control", "no-store");
        return reply.send(resposta.body ? await resposta.text() : null);
      },
    });
  }

  const mcp = opts.mcp;
  if (mcp) {
    // O token vem no cabeçalho, não no caminho: o Claude Code manda `Authorization` e o
    // log do Fastify não registra cabeçalhos.
    app.post("/mcp", async (req, reply) => {
      const auth = String(req.headers.authorization ?? "");
      if (!auth.startsWith("Bearer ") || !tokenConfere(auth.slice(7).trim(), mcp.token)) {
        return reply.code(401).send({ error: "unauthorized" });
      }
      const corpo = req.body as any;
      mcp.aoUsar?.();
      // O produto diz o que a conexão do agente pode (ler, rascunhar, enviar); o token já
      // provou que quem chama é o produto ou o dono.
      const permissao = lerPermissao(req.headers["x-teo-permissao"]);
      // Multi WhatsApp: o produto conta o que os outros números mandaram (anti_disparo.ts, DisparoFora).
      const fora = lerDisparoFora(req.headers["x-teo-disparo-fora"]);
      const deps = fora ? { ...mcp, disparoFora: fora } : mcp;
      if (Array.isArray(corpo)) {
        const respostas = (await Promise.all(corpo.map((p) => tratarMcp(p, deps, permissao)))).filter(Boolean);
        return respostas.length ? reply.send(respostas) : reply.code(202).send();
      }
      const r = await tratarMcp(corpo, deps, permissao);
      return r ? reply.send(r) : reply.code(202).send();
    });
    // Sem sessão nem SSE: o GET (fluxo de eventos do servidor) não existe aqui.
    app.get("/mcp", async (_req, reply) => reply.code(405).header("Allow", "POST").send());
  }

  const controle = opts.controle;
  if (controle) {
    app.post<{ Body: { texto?: string; audio?: string; mimetype?: string } }>("/interno/comando", { bodyLimit: 16 * 1024 * 1024 }, async (req, reply) => {
      const auth = String(req.headers.authorization ?? "");
      if (!auth.startsWith("Bearer ") || !tokenConfere(auth.slice(7).trim(), controle.token)) return reply.code(401).send();
      const b = req.body ?? {};
      // Responde já: o comando pode levar minutos (agente, transcrição), e a resposta vai
      // para a pessoa pelo aviso, não por aqui.
      if (typeof b.texto === "string" && b.texto.trim()) void controle.aoTexto(b.texto.slice(0, 8000)).catch((err) => req.log.error({ err: String(err) }, "comando falhou"));
      else if (typeof b.audio === "string") void controle.aoAudio({ buffer: Buffer.from(b.audio, "base64"), mimetype: b.mimetype || "audio/ogg" }).catch(() => undefined);
      else return reply.code(400).send();
      return { ok: true };
    });
    app.post<{ Body: Record<string, unknown> }>("/interno/email", { bodyLimit: 40 * 1024 * 1024 }, async (req, reply) => {
      const auth = String(req.headers.authorization ?? "");
      if (!auth.startsWith("Bearer ") || !tokenConfere(auth.slice(7).trim(), controle.token)) return reply.code(401).send();
      if (!controle.aoEmail) return reply.code(404).send();
      const b = req.body ?? {};
      const txt = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
      if (!txt("id")) return reply.code(400).send();
      const data = new Date(txt("data"));
      await controle.aoEmail({
        id: txt("id"),
        de: txt("de"),
        para: txt("para"),
        assunto: txt("assunto"),
        texto: txt("texto"),
        messageId: txt("messageId"),
        emResposta: txt("emResposta"),
        referencias: txt("referencias"),
        caixa: txt("caixa"),
        data: Number.isNaN(data.getTime()) ? new Date() : data,
      });
      return { ok: true };
    });
  }

  const arquivos = opts.arquivos;
  if (arquivos) {
    const autorizado = (req: { headers: Record<string, unknown> }) => {
      const auth = String(req.headers.authorization ?? "");
      return auth.startsWith("Bearer ") && tokenConfere(auth.slice(7).trim(), arquivos.token);
    };
    // Upload em binário puro; o nome vai no cabeçalho X-Nome-Arquivo (codificado), não no
    // caminho, para não ir ao log.
    app.addContentTypeParser("application/octet-stream", { parseAs: "buffer", bodyLimit: LIMITE_ARQUIVO }, (_req, corpo, feito) => feito(null, corpo));
    app.post("/arquivo", async (req, reply) => {
      if (!autorizado(req)) return reply.code(401).send({ error: "unauthorized" });
      if (!arquivos.receber) return reply.code(404).send();
      const dados = req.body;
      if (!Buffer.isBuffer(dados) || !dados.length) return reply.code(400).send({ error: "mande o arquivo como application/octet-stream" });
      if (dados.length > LIMITE_ANEXO) return reply.code(413).send({ error: "arquivo acima de 64 MB" });
      let nome = "";
      try {
        nome = decodeURIComponent(String(req.headers["x-nome-arquivo"] ?? "")).trim();
      } catch {
        return reply.code(400).send({ error: "X-Nome-Arquivo mal codificado" });
      }
      if (!nome) return reply.code(400).send({ error: "falta o cabeçalho X-Nome-Arquivo" });
      try {
        return await arquivos.receber({ dados, nome });
      } catch (err) {
        return reply.code(413).send({ error: String((err as Error).message ?? err).slice(0, 200) });
      }
    });

    // Links temporários assinados (KoreOS Teo): abrem no celular, sem token no cabeçalho.
    // O produto repassa /t/<assistente>/<token> para cá. b = baixar, e = página de envio.
    app.get<{ Params: { token: string } }>("/arquivo/t/:token", async (req, reply) => {
      const l = conferirLink(arquivos.token, req.params.token);
      if (!l) return reply.code(410).type("text/html; charset=utf-8").send(paginaSimples("Este link expirou. Peça um novo ao seu agente."));
      if (l.tipo === "e") return reply.header("Cache-Control", "no-store").type("text/html; charset=utf-8").send(PAGINA_ENVIO);
      const a = await arquivos.baixar(l.ref).catch(() => undefined);
      if (a === null) return reply.code(404).type("text/html; charset=utf-8").send(paginaSimples("Arquivo não encontrado."));
      if (!a) return reply.code(502).type("text/html; charset=utf-8").send(paginaSimples("O WhatsApp não entregou o arquivo (pode ter expirado no celular)."));
      return reply
        .header("Cache-Control", "no-store")
        .header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(a.nome)}`)
        .type(a.mimetype || "application/octet-stream")
        .send(a.buffer);
    });
    app.post<{ Params: { token: string } }>("/arquivo/t/:token", async (req, reply) => {
      const l = conferirLink(arquivos.token, req.params.token);
      if (!l || l.tipo !== "e" || !arquivos.receber) return reply.code(410).send({ error: "link expirado" });
      const dados = req.body;
      if (!Buffer.isBuffer(dados) || !dados.length) return reply.code(400).send({ error: "arquivo vazio" });
      let nome = "";
      try {
        nome = decodeURIComponent(String(req.headers["x-nome-arquivo"] ?? "")).trim().slice(0, 200);
      } catch {
        /* nome padrão abaixo */
      }
      try {
        return await arquivos.receber({ dados, nome: nome || "arquivo" });
      } catch (err) {
        return reply.code(413).send({ error: String((err as Error).message ?? err).slice(0, 200) });
      }
    });
    // Token no cabeçalho, como o MCP: no caminho iria para o log.
    app.get<{ Params: { id: string } }>("/arquivo/:id", async (req, reply) => {
      if (!autorizado(req)) return reply.code(401).send({ error: "unauthorized" });
      const a = await arquivos.baixar(req.params.id).catch((err) => {
        req.log.warn({ err: String(err).slice(0, 200) }, "download do arquivo falhou");
        return undefined;
      });
      if (a === null) return reply.code(404).send({ error: "arquivo não encontrado" });
      if (!a) return reply.code(502).send({ error: "o WhatsApp não entregou o arquivo (pode ter expirado)" });
      return reply
        .header("Cache-Control", "no-store")
        .header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(a.nome)}`)
        .type(a.mimetype || "application/octet-stream")
        .send(a.buffer);
    });
  }

  return app;
}

function paginaSimples(texto: string): string {
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KoreOS Teo</title><body style="font-family:system-ui;max-width:28rem;margin:3rem auto;padding:0 1rem"><p>${texto}</p></body></html>`;
}

/**
 * Página do link de envio: a pessoa escolhe o arquivo no celular e ele sobe para a mesma
 * URL. Fica no Teo no máximo 30 min, esperando o sim do envio; depois some.
 */
const PAGINA_ENVIO = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Enviar arquivo · KoreOS Teo</title>
<body style="font-family:system-ui;max-width:28rem;margin:3rem auto;padding:0 1rem">
<h1 style="font-size:1.3rem">Enviar arquivo para o Teo</h1>
<p>Escolha o arquivo (até 64 MB). Ele fica no Teo por no máximo 30 minutos, só até a mensagem sair, e depois é apagado.</p>
<input id="f" type="file" multiple style="margin:1rem 0">
<p id="s"></p>
<script>
document.getElementById("f").addEventListener("change", async (e) => {
  const s = document.getElementById("s");
  const ids = [];
  for (const arq of e.target.files) {
    s.textContent = "Enviando " + arq.name + "…";
    // Sem rede (ou app que bloqueia o envio), o fetch rejeita: antes a página ficava em
    // "Enviando…" para sempre e a pessoa achava que tinha subido (08/12/2026).
    const r = await fetch(location.href, { method: "POST", headers: { "Content-Type": "application/octet-stream", "X-Nome-Arquivo": encodeURIComponent(arq.name) }, body: arq }).catch(() => null);
    if (!r) { s.textContent = "Não deu: " + arq.name + " não chegou ao Teo (sem conexão?). Tente de novo; se continuar, abra o link no navegador do celular."; return; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { s.textContent = "Não deu: " + (j.error || r.status); return; }
    ids.push("#" + j.id + " (" + j.nome + ")");
  }
  // Só textContent: o nome do arquivo pode vir de terceiro (documento recebido no WhatsApp) e,
  // como HTML, rodaria script logado no domínio do Teo (auditoria de 13/12/2026).
  s.textContent = "";
  const forte = document.createElement("strong");
  forte.textContent = "Recebido: " + ids.join(", ") + ".";
  s.append(forte, document.createElement("br"), "Volte ao seu agente e diga: anexe o arquivo " + ids.join(", ") + ".");
});
</script></body></html>`;
