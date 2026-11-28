/**
 * Ponto de entrada do KoreOS Teo, o produto (docs/planos/PLANO-PRODUTO-MULTI-TENANT.md).
 *
 * `index.ts` continua sendo o assistente de um dono só. Aqui sobe o que é do produto: o
 * login (F1) e, desde a F2, um assistente por pessoa, cada um num processo próprio que
 * roda o `index.ts` com o ambiente dela (ver `assistentes.ts`).
 */
import { fromNodeHeaders } from "better-auth/node";
import { z } from "zod";
import {
  assistenteDoUsuario,
  criarAssistente,
  criarEvolutionAdmin,
  criarSupervisor,
  mudarEstado,
  normalizarNumero,
  webhookDe,
  type Assistente,
} from "./assistentes.js";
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
  return { estado: a.estado, numero: a.numero, whatsappPronto: Boolean(evolution), ...extra };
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
