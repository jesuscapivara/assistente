/**
 * Só para desenvolvimento: sobe a API apenas com o login (sem Evolution, agenda nem
 * avisos), para testar as telas do app web no PC.
 *
 *   DATABASE_URL=postgres://... CADASTRO_PERMITIDO=voce@exemplo.com npx tsx scripts/login-local.ts
 *
 * O e-mail de senha não sai: o link aparece no terminal. Recusa rodar em produção, onde
 * mostrar o link seria entregar a conta a quem lê o log.
 */
import { abrirDb, migrar, pastaMigracoesProduto } from "../src/db.js";
import { criarAuth } from "../src/auth.js";
import { criarServidor } from "../src/server.js";

if (process.env.NODE_ENV === "production") throw new Error("login-local.ts é só para desenvolvimento.");

const urlPublica = process.env.URL_PUBLICA ?? "http://localhost:3200";
const db = abrirDb(process.env.DATABASE_URL!);
await migrar(db, pastaMigracoesProduto);
const auth = criarAuth({
  db,
  segredo: process.env.BETTER_AUTH_SECRET ?? "segredo-so-de-desenvolvimento-com-32+",
  urlPublica,
  cadastroPermitido: (process.env.CADASTRO_PERMITIDO ?? "").split(",").filter((s) => s.trim()),
  enviarEmail: async (e) => {
    console.log(`\n[e-mail para ${e.para}] ${e.assunto}\n${e.texto}\n`);
  },
});
const app = criarServidor({ webhookToken: "w".repeat(20), aoEvento: async () => {}, auth: { handler: auth.handler, urlPublica } });
await app.listen({ port: Number(process.env.PORT ?? 3100), host: "127.0.0.1" });
