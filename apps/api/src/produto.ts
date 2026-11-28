/**
 * Ponto de entrada do KoreOS Teo, o produto (docs/planos/PLANO-PRODUTO-MULTI-TENANT.md).
 *
 * `index.ts` continua sendo o assistente de um dono só. Aqui sobe o que é do produto: o
 * login (F1) e, desde a F2, um assistente por pessoa, cada um num processo próprio que
 * roda o `index.ts` com o ambiente dela (ver `assistentes.ts`).
 */
import { randomBytes } from "node:crypto";
import { fromNodeHeaders } from "better-auth/node";
import { z } from "zod";
import {
  assistenteDoUsuario,
  criarAssistente,
  criarEvolutionAdmin,
  criarSupervisor,
  mudarEstado,
  normalizarNumero,
  apagarAssistente,
  tokenMcpDe,
  tokenPainelDe,
  webhookDe,
  type Assistente,
} from "./assistentes.js";
import { criarOAuth, ErroOAuth, metadadosDoRecurso, metadadosDoServidor } from "./oauth.js";
import { criarAuth } from "./auth.js";
import { criarCofre } from "./cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto } from "./db.js";
import { emailPeloResend, semEmail } from "./email.js";
import { criarServidor } from "./server.js";

const cfg = z
  .object({
    PORT: z.coerce.number().int().default(3100),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    URL_PUBLICA: z.string().url(),
    CADASTRO_PERMITIDO: z.string().default(""),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_REMETENTE: z.string().default("KoreOS Teo <teo@mail.koreos.pro>"),
    // WhatsApp (F2/F3). Sem a chave global, a tela de conectar avisa que não está pronto.
    EVOLUTION_API_URL: z.string().url().default("http://evolution:8080"),
    EVOLUTION_GLOBAL_API_KEY: z.string().optional(),
    HOST_INTERNO: z.string().default("api"),
    // App OAuth do Google da plataforma (agenda e Gmail de cada pessoa). Sem ele, o card some.
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
  })
  .parse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== "")));

const db = abrirDb(cfg.DATABASE_URL);
const aplicadas = await migrar(db, pastaMigracoesProduto);
const cofre = criarCofre(cfg.BETTER_AUTH_SECRET);
const origem = new URL(cfg.URL_PUBLICA).origin;

const auth = criarAuth({
  db,
  segredo: cfg.BETTER_AUTH_SECRET,
  urlPublica: cfg.URL_PUBLICA,
  cadastroPermitido: cfg.CADASTRO_PERMITIDO.split(",").filter((s) => s.trim()),
  enviarEmail: cfg.RESEND_API_KEY ? emailPeloResend(cfg.RESEND_API_KEY, cfg.EMAIL_REMETENTE) : semEmail,
  log: { warn: (o, m) => app.log.warn(o, m), error: (o, m) => app.log.error(o, m) },
});

// O webhook do produto não tem uso: cada assistente recebe o seu na porta dele.
const app = criarServidor({
  webhookToken: crypto.randomUUID() + crypto.randomUUID(),
  aoEvento: async () => {},
  auth: { handler: auth.handler, urlPublica: cfg.URL_PUBLICA },
});

const evolution = cfg.EVOLUTION_GLOBAL_API_KEY ? criarEvolutionAdmin(cfg.EVOLUTION_API_URL, cfg.EVOLUTION_GLOBAL_API_KEY) : null;
const supervisor = criarSupervisor({
  db,
  cofre,
  urlDoBanco: cfg.DATABASE_URL,
  evolutionUrl: cfg.EVOLUTION_API_URL,
  hostInterno: cfg.HOST_INTERNO,
  google: cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET ? { clientId: cfg.GOOGLE_CLIENT_ID, clientSecret: cfg.GOOGLE_CLIENT_SECRET } : undefined,
  log: { info: (o, m) => app.log.info(o, m), warn: (o, m) => app.log.warn(o, m), error: (o, m) => app.log.error(o, m) },
});

// ─── Rotas do app (/api/teo/*): sessão do Better Auth e, no POST, a origem do Teo ───

async function usuarioDa(req: { headers: Record<string, unknown> }) {
  const s = await auth.api.getSession({ headers: fromNodeHeaders(req.headers as never) }).catch(() => null);
  return s?.user ?? null;
}

/** POST só da própria página do Teo: o cookie sozinho não basta (CSRF). */
function origemConfere(req: { headers: Record<string, unknown> }): boolean {
  return String(req.headers.origin ?? "") === origem;
}

function publico(a: Assistente | null, extra: Record<string, unknown> = {}) {
  if (!a) return { estado: "nenhum", whatsappPronto: Boolean(evolution), ...extra };
  const painel = a.estado === "novo" ? null : `/painel/${tokenPainelDe(cofre, a.id)}`;
  const google = cfg.GOOGLE_CLIENT_ID ? { ligado: Boolean(a.google_refresh), email: a.google_email ?? null } : null;
  return { estado: a.estado, numero: a.numero, whatsappPronto: Boolean(evolution), painel, google, ...extra };
}

app.get("/api/teo/assistente", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  reply.header("Cache-Control", "no-store");
  const a = await assistenteDoUsuario(db, user.id);
  // Pareando: pergunta à Evolution se o código já foi digitado no celular.
  if (a && a.estado === "pareando" && evolution) {
    const s = await evolution.status(cofre.decifrar(a.token_instancia)).catch(() => null);
    if (s?.logado) {
      await mudarEstado(db, a.id, "conectado");
      return publico({ ...a, estado: "conectado" });
    }
  }
  return publico(a);
});

app.post<{ Body: { numero?: string } }>("/api/teo/assistente/conectar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  if (!evolution) return reply.code(503).send({ erro: "A conexão com o WhatsApp ainda não está ligada no servidor." });
  const numero = normalizarNumero(req.body?.numero);
  if (!numero) return reply.code(400).send({ erro: "Número inválido. Use DDD e número, como 51 99999-0000." });

  const a = await criarAssistente(db, cofre, user.id, user.name);
  if (a.estado === "conectado") return reply.code(409).send({ erro: "Seu WhatsApp já está conectado." });
  try {
    const token = cofre.decifrar(a.token_instancia);
    await evolution.criarInstancia(a.instancia, token);
    await evolution.conectar(token, webhookDe(a, cfg.HOST_INTERNO, cofre.decifrar(a.webhook_token)));
    const codigo = await evolution.parear(token, numero);
    await mudarEstado(db, a.id, "pareando", numero);
    // O processo já sobe agora: o histórico chega logo depois do código digitado.
    supervisor.parar(a.id);
    supervisor.iniciar({ ...a, numero, estado: "pareando" });
    return { ...publico({ ...a, numero, estado: "pareando" }), codigo };
  } catch (err) {
    req.log.error({ err: String(err).slice(0, 300), assistente: a.id }, "pareamento falhou");
    return reply.code(502).send({ erro: "O WhatsApp não respondeu agora. Tente de novo em instantes." });
  }
});

// Excluir a conta (LGPD): desliga, desconecta o WhatsApp e apaga tudo. Pede a palavra
// EXCLUIR no corpo, para um clique sem querer não apagar meses de memória.
app.post<{ Body: { confirmacao?: string } }>("/api/teo/conta/excluir", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  if (req.body?.confirmacao !== "EXCLUIR") return reply.code(400).send({ erro: "Digite EXCLUIR para confirmar." });
  const a = await assistenteDoUsuario(db, user.id);
  if (a) {
    supervisor.parar(a.id);
    if (evolution) await evolution.sair(cofre.decifrar(a.token_instancia)).catch(() => null);
    await apagarAssistente(db, a);
  }
  // Sessões, contas de login e o resto do Better Auth saem em cascata com o usuário.
  await db.query(`DELETE FROM "user" WHERE id = $1`, [user.id]);
  req.log.info({ assistente: a?.id ?? null }, "conta excluída a pedido da pessoa");
  return { ok: true };
});

// ─── Painel do assistente (F4): o de sempre, só para a pessoa logada ─────────────────

app.route<{ Params: { token: string; "*": string } }>({
  method: ["GET", "POST"],
  url: "/painel/:token/*",
  handler: painelDoAssistente,
});
app.route<{ Params: { token: string; "*": string } }>({
  method: ["GET", "POST"],
  url: "/painel/:token",
  handler: painelDoAssistente,
});

async function painelDoAssistente(
  req: { headers: Record<string, unknown>; params: { token: string }; method: string; url: string; body?: unknown },
  reply: import("fastify").FastifyReply,
) {
  const user = await usuarioDa(req);
  if (!user) return reply.redirect(`/entrar?volta=${encodeURIComponent(req.url.split("?")[0]!)}`, 303);
  const a = await assistenteDoUsuario(db, user.id);
  // O token do caminho tem de ser o do assistente desta pessoa: sem isso, 404 (não 403,
  // para não confirmar que o endereço existe).
  if (!a || req.params.token !== tokenPainelDe(cofre, a.id)) return reply.code(404).send();
  if (req.method === "POST" && !origemConfere(req)) return reply.code(403).send();
  if (!supervisor.rodando(a.id)) return reply.code(503).type("text/html; charset=utf-8").send("O seu assistente não está ligado agora.");
  const corpo = req.method === "POST" ? new URLSearchParams((req.body ?? {}) as Record<string, string>).toString() : undefined;
  const r = await fetch(`http://127.0.0.1:${a.porta}${req.url}`, {
    method: req.method,
    headers: corpo ? { "Content-Type": "application/x-www-form-urlencoded" } : {},
    body: corpo,
    redirect: "manual",
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!r) return reply.code(502).send();
  reply.code(r.status);
  for (const h of ["content-type", "location", "cache-control", "x-robots-tag"]) {
    const v = r.headers.get(h);
    if (v) reply.header(h, v);
  }
  return reply.send(Buffer.from(await r.arrayBuffer()));
}

// ─── Google da pessoa (F4): agenda e Gmail ───────────────────────────────────────

const ESCOPOS_GOOGLE = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.compose",
];
const voltaDoGoogle = `${origem}/api/teo/google/volta`;
const COOKIE_ESTADO = origem.startsWith("https://") ? "__Host-teo.google_estado" : "teo.google_estado";

function lerCookie(req: { headers: Record<string, unknown> }, nome: string): string | null {
  for (const parte of String(req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nome) return decodeURIComponent(v.join("="));
  }
  return null;
}

app.get("/api/teo/google/conectar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.redirect("/entrar?volta=%2Finicio", 303);
  if (!cfg.GOOGLE_CLIENT_ID) return reply.code(404).send();
  const a = await assistenteDoUsuario(db, user.id);
  if (!a || a.estado === "novo") return reply.redirect("/inicio", 303);
  // O estado amarra a volta a este navegador (CSRF do OAuth): cookie só do host, 10 min.
  const estado = randomBytes(24).toString("base64url");
  reply.header(
    "Set-Cookie",
    `${COOKIE_ESTADO}=${estado}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${origem.startsWith("https://") ? "; Secure" : ""}`,
  );
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: cfg.GOOGLE_CLIENT_ID,
    redirect_uri: voltaDoGoogle,
    response_type: "code",
    access_type: "offline",
    // consent: garante o refresh token mesmo para quem já tinha autorizado antes.
    prompt: "consent",
    scope: ESCOPOS_GOOGLE.join(" "),
    state: estado,
  }).toString();
  return reply.redirect(u.toString(), 303);
});

app.get<{ Querystring: { code?: string; state?: string; error?: string } }>("/api/teo/google/volta", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.redirect("/entrar?volta=%2Finicio", 303);
  const estado = lerCookie(req, COOKIE_ESTADO);
  reply.header("Set-Cookie", `${COOKIE_ESTADO}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${origem.startsWith("https://") ? "; Secure" : ""}`);
  if (req.query.error) return reply.redirect("/inicio?google=cancelado", 303);
  if (!estado || estado !== req.query.state || !req.query.code || !cfg.GOOGLE_CLIENT_ID || !cfg.GOOGLE_CLIENT_SECRET) {
    return reply.redirect("/inicio?google=erro", 303);
  }
  const a = await assistenteDoUsuario(db, user.id);
  if (!a) return reply.redirect("/inicio", 303);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: req.query.code,
      client_id: cfg.GOOGLE_CLIENT_ID,
      client_secret: cfg.GOOGLE_CLIENT_SECRET,
      redirect_uri: voltaDoGoogle,
      grant_type: "authorization_code",
    }),
  }).catch(() => null);
  const t = (await r?.json().catch(() => null)) as { refresh_token?: string; id_token?: string } | null;
  if (!r?.ok || !t?.refresh_token) {
    req.log.warn({ status: r?.status, assistente: a.id }, "troca do código do Google falhou");
    return reply.redirect("/inicio?google=erro", 303);
  }
  // O e-mail vem no id_token (o Google acabou de entregá-lo por canal direto, sem precisar validar a assinatura).
  let email: string | null = null;
  try {
    email = JSON.parse(Buffer.from(String(t.id_token).split(".")[1] ?? "", "base64url").toString("utf8")).email ?? null;
  } catch {
    /* fica sem e-mail */
  }
  await db.query("UPDATE assistentes SET google_refresh = $2, google_email = $3, atualizado_em = now() WHERE id = $1", [
    a.id,
    cofre.cifrar(t.refresh_token),
    email,
  ]);
  // O processo lê o Google do ambiente: reinicia já ligado.
  supervisor.parar(a.id);
  const fresco = await assistenteDoUsuario(db, user.id);
  if (fresco) supervisor.iniciar(fresco);
  return reply.redirect("/inicio?google=ok", 303);
});

// ─── MCP com OAuth: claude.ai e Claude Code de qualquer lugar (F4) ──────────────────

const oauth = criarOAuth(db);

function erroOAuth(reply: { code(n: number): { send(o: unknown): unknown } }, err: unknown) {
  if (err instanceof ErroOAuth) return reply.code(err.status).send({ error: err.codigo, error_description: err.message });
  app.log.error({ err: String(err).slice(0, 300) }, "erro no OAuth do MCP");
  return reply.code(500).send({ error: "server_error", error_description: "Erro interno." });
}

for (const caminho of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
  app.get(caminho, async (_req, reply) => reply.header("Cache-Control", "public, max-age=300").send(metadadosDoRecurso(origem)));
}
for (const caminho of ["/.well-known/oauth-authorization-server", "/.well-known/oauth-authorization-server/mcp"]) {
  app.get(caminho, async (_req, reply) => reply.header("Cache-Control", "public, max-age=300").send(metadadosDoServidor(origem)));
}
app.post<{ Body: Record<string, unknown> }>("/oauth/register", async (req, reply) => {
  try {
    return reply.code(201).header("Cache-Control", "no-store").send(await oauth.registrar(req.body ?? {}));
  } catch (err) {
    return erroOAuth(reply, err);
  }
});
app.post<{ Body: Record<string, unknown> }>("/oauth/token", async (req, reply) => {
  reply.header("Cache-Control", "no-store");
  try {
    return await oauth.emitirToken(req.body ?? {}, req.headers.authorization);
  } catch (err) {
    return erroOAuth(reply, err);
  }
});
app.post<{ Body: Record<string, unknown> }>("/oauth/revoke", async (req, reply) => {
  await oauth.revogar(req.body?.token).catch(() => null);
  return reply.code(200).send({});
});

// Tela de consentimento (no web, /conectar-agente): quem pede e a decisão da pessoa.
app.get<{ Querystring: Record<string, string> }>("/api/teo/oauth/descrever", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  const a = await assistenteDoUsuario(db, user.id);
  const d = await oauth.descrever(req.query.client_id, req.query.redirect_uri);
  return { ...d, temAssistente: Boolean(a && a.estado !== "novo") };
});
app.post<{ Body: Record<string, unknown> }>("/api/teo/oauth/autorizar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await assistenteDoUsuario(db, user.id);
  if (!a || a.estado === "novo") return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes de ligar um agente." });
  try {
    return { redirecionar: await oauth.autorizar(a.id, req.body ?? {}) };
  } catch (err) {
    return erroOAuth(reply, err);
  }
});

// /mcp: o token diz de quem é; a chamada vai para o MCP do processo daquela pessoa.
const avisoDe401 = `Bearer resource_metadata="${origem}/.well-known/oauth-protected-resource"`;
app.post("/mcp", async (req, reply) => {
  const id = await oauth.assistenteDoToken(req.headers.authorization);
  if (!id) return reply.code(401).header("WWW-Authenticate", avisoDe401).send({ error: "invalid_token" });
  const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
  if (!a || !supervisor.rodando(a.id)) {
    return reply.code(503).send({ jsonrpc: "2.0", error: { code: -32000, message: "O seu assistente não está ligado agora. Confira o WhatsApp em teo.koreos.pro." }, id: null });
  }
  const r = await fetch(`http://127.0.0.1:${a.porta}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}` },
    body: JSON.stringify(req.body ?? null),
    signal: AbortSignal.timeout(120_000),
  }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200), assistente: a.id }, "MCP do assistente não respondeu");
    return null;
  });
  if (!r) return reply.code(502).send({ jsonrpc: "2.0", error: { code: -32000, message: "O assistente não respondeu." }, id: null });
  reply.code(r.status).header("Content-Type", r.headers.get("content-type") ?? "application/json");
  return reply.send(await r.text());
});
app.get("/mcp", async (_req, reply) => reply.code(405).header("Allow", "POST").send());

// /arquivo: baixar e subir arquivos das conversas, com o mesmo token do /mcp (os scripts
// do dono usam). Vai para o /arquivo do processo da pessoa.
app.addContentTypeParser("application/octet-stream", { parseAs: "buffer", bodyLimit: 64 * 1024 * 1024 }, (_req, corpo, feito) => feito(null, corpo));

async function arquivoDoAssistente(
  req: { headers: Record<string, unknown>; method: string; url: string; body?: unknown; log: { warn(o: object, m: string): void } },
  reply: import("fastify").FastifyReply,
) {
  const id = await oauth.assistenteDoToken(req.headers.authorization);
  if (!id) return reply.code(401).header("WWW-Authenticate", avisoDe401).send({ error: "invalid_token" });
  const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
  if (!a || !supervisor.rodando(a.id)) return reply.code(503).send({ error: "assistente desligado" });
  const cabecalhos: Record<string, string> = { Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}` };
  for (const h of ["content-type", "x-nome-arquivo"]) {
    const v = req.headers[h];
    if (typeof v === "string") cabecalhos[h] = v;
  }
  const r = await fetch(`http://127.0.0.1:${a.porta}${req.url}`, {
    method: req.method,
    headers: cabecalhos,
    body: req.method === "POST" && Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : undefined,
    signal: AbortSignal.timeout(120_000),
  }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200) }, "arquivo do assistente não respondeu");
    return null;
  });
  if (!r) return reply.code(502).send();
  reply.code(r.status);
  for (const h of ["content-type", "content-disposition", "cache-control"]) {
    const v = r.headers.get(h);
    if (v) reply.header(h, v);
  }
  return reply.send(Buffer.from(await r.arrayBuffer()));
}
app.post("/arquivo", arquivoDoAssistente);
app.get("/arquivo/:id", arquivoDoAssistente);

app.log.info({ migracoes: aplicadas, email: Boolean(cfg.RESEND_API_KEY), whatsapp: Boolean(evolution) }, "KoreOS Teo no ar");
await app.listen({ port: cfg.PORT, host: "0.0.0.0" });
const n = await supervisor.iniciarTodos();
app.log.info({ assistentes: n }, "assistentes iniciados");

for (const sinal of ["SIGTERM", "SIGINT"] as const) {
  process.on(sinal, async () => {
    supervisor.pararTodos();
    await app.close();
    await db.end();
    process.exit(0);
  });
}
