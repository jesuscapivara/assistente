/**
 * Gera o SQL das tabelas do Better Auth a partir da configuração de `src/auth.ts`.
 * Uso (com um Postgres vazio): DATABASE_URL=... npx tsx scripts/gerar-sql-login.ts
 * Rode de novo quando mudar plugin ou campo do Better Auth, e grave a diferença numa
 * migration nova: o runner de `src/db.ts` aplica cada arquivo uma vez só.
 */
import { getMigrations } from "better-auth/db/migration";
import { abrirDb } from "../src/db.js";
import { criarAuth } from "../src/auth.js";

const db = abrirDb(process.env.DATABASE_URL!);
const auth = criarAuth({
  db,
  segredo: "x".repeat(32),
  urlPublica: "https://teo.koreos.pro",
  cadastroPermitido: [],
  enviarEmail: async () => {},
});
const { compileMigrations } = await getMigrations(auth.options);
console.log(await compileMigrations());
await db.end();
