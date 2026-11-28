/**
 * Ponto de entrada do KoreOS Teo, o produto (docs/planos/PLANO-PRODUTO-MULTI-TENANT.md).
 *
 * `index.ts` continua sendo o assistente de um dono só, que roda na VM antiga. Este aqui
 * sobe o que o produto já tem e cresce a cada fase: hoje (F1) o login; na F2, o assistente
 * por conta; na F3, o WhatsApp de cada um. Separado para o produto não herdar o que é do
 * dono único (DONO_NUMERO, instância fixa da Evolution, avisos para um número só).
 */
import { z } from "zod";
import { criarAuth } from "./auth.js";
import { abrirDb, migrar } from "./db.js";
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
  })
  .parse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== "")));

const db = abrirDb(cfg.DATABASE_URL);
const aplicadas = await migrar(db);

const auth = criarAuth({
  db,
  segredo: cfg.BETTER_AUTH_SECRET,
  urlPublica: cfg.URL_PUBLICA,
  cadastroPermitido: cfg.CADASTRO_PERMITIDO.split(",").filter((s) => s.trim()),
  enviarEmail: cfg.RESEND_API_KEY ? emailPeloResend(cfg.RESEND_API_KEY, cfg.EMAIL_REMETENTE) : semEmail,
  log: { warn: (o, m) => app.log.warn(o, m), error: (o, m) => app.log.error(o, m) },
});

// O webhook da Evolution só ganha uso na F3; até lá, um segredo aleatório por subida.
const app = criarServidor({
  webhookToken: crypto.randomUUID() + crypto.randomUUID(),
  aoEvento: async () => {},
  auth: { handler: auth.handler, urlPublica: cfg.URL_PUBLICA },
});

app.log.info({ migracoes: aplicadas, email: Boolean(cfg.RESEND_API_KEY) }, "KoreOS Teo no ar");
await app.listen({ port: cfg.PORT, host: "0.0.0.0" });

for (const sinal of ["SIGTERM", "SIGINT"] as const) {
  process.on(sinal, async () => {
    await app.close();
    await db.end();
    process.exit(0);
  });
}
