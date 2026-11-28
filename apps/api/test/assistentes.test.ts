/**
 * KoreOS Teo (F2): um assistente por pessoa. Regras puras (número, cofre, ambiente do
 * processo) e, com Postgres (DATABASE_URL_TESTE), o isolamento: o usuário do banco de um
 * assistente não lê o schema de outro nem o login.
 */
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ambienteDoAssistente, criarAssistente, normalizarNumero, urlDoAssistente, type Assistente } from "../src/assistentes.js";
import { criarCofre } from "../src/cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const cofre = criarCofre("segredo-de-teste-com-mais-de-32-caracteres");

describe("assistentes: regras", () => {
  it("normaliza o número com DDI e recusa o que não é telefone", () => {
    expect(normalizarNumero("(51) 99999-0000")).toBe("5551999990000");
    expect(normalizarNumero("+55 51 99999-0000")).toBe("5551999990000");
    expect(normalizarNumero("5133330000")).toBe("555133330000");
    expect(normalizarNumero("123")).toBeNull();
    expect(normalizarNumero("")).toBeNull();
  });

  it("o cofre devolve o que guardou e recusa dado adulterado", () => {
    const c = cofre.cifrar("token-da-instancia");
    expect(c).not.toContain("token-da-instancia");
    expect(cofre.decifrar(c)).toBe("token-da-instancia");
    const [v, iv, tag, dados] = c.split(".");
    expect(() => cofre.decifrar([v, iv, tag, Buffer.from("x").toString("base64") + dados].join("."))).toThrow();
    expect(() => criarCofre("outro-segredo-com-mais-de-32-caracteres!").decifrar(c)).toThrow();
  });

  it("o processo do assistente recebe só o dele, nada do produto", () => {
    const a = {
      id: "abc123abc123",
      nome: "Ana Souza",
      numero: "5551999990000",
      esquema: "a_abc123abc123",
      senha_db: cofre.cifrar("senha-db"),
      token_instancia: cofre.cifrar("tok-inst"),
      webhook_token: cofre.cifrar("tok-webhook-1234567"),
      porta: 3101,
    } as Assistente;
    const env = ambienteDoAssistente(
      a,
      { cofre, urlDoBanco: "postgres://produto:segredo@db:5432/assistente", evolutionUrl: "http://evolution:8080", hostInterno: "api" },
      { PATH: "/bin", ANTHROPIC_API_KEY: "sk-x", BETTER_AUTH_SECRET: "nao", RESEND_API_KEY: "nao", EVOLUTION_GLOBAL_API_KEY: "nao" },
    );
    expect(env.DATABASE_URL).toBe("postgres://a_abc123abc123:senha-db@db:5432/assistente");
    expect(env.PGOPTIONS).toBe("-c search_path=a_abc123abc123");
    expect(env.WEBHOOK_URL_PUBLICA).toBe("http://api:3101/webhook/tok-webhook-1234567");
    expect(env.DONO_NUMERO).toBe("5551999990000");
    expect(env.DONO_NOME).toBe("Ana");
    expect(env.ANTHROPIC_API_KEY).toBe("sk-x");
    expect(Object.keys(env)).not.toContain("BETTER_AUTH_SECRET");
    expect(Object.keys(env)).not.toContain("RESEND_API_KEY");
    expect(Object.keys(env)).not.toContain("EVOLUTION_GLOBAL_API_KEY");
  });
});

describe.skipIf(!URL_TESTE)("assistentes: isolamento no Postgres", () => {
  let db: Db;
  let ana: Assistente;
  let bia: Assistente;
  const abrirComo = (a: Assistente) =>
    new pg.Pool({ connectionString: urlDoAssistente(URL_TESTE!, a.esquema, cofre.decifrar(a.senha_db)), max: 1 });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    // Usuários de rodadas anteriores (o DROP SCHEMA não leva os papéis).
    const velhos = await db.query<{ rolname: string }>("SELECT rolname FROM pg_roles WHERE rolname ~ '^a_[0-9a-f]{12}$'");
    for (const { rolname } of velhos.rows) {
      await db.query(`DROP SCHEMA IF EXISTS ${rolname} CASCADE`);
      await db.query(`DROP ROLE ${rolname}`);
    }
    await migrar(db, pastaMigracoesProduto);
    for (const [id, email] of [["u1", "ana@x.com"], ["u2", "bia@x.com"]]) {
      await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $1, $2, true)`, [id, email]);
    }
    ana = await criarAssistente(db, cofre, "u1", "Ana");
    bia = await criarAssistente(db, cofre, "u2", "Bia");
  });

  afterAll(async () => {
    await db?.end();
  });

  it("cada um tem schema, porta e usuário próprios; criar de novo devolve o mesmo", async () => {
    expect(ana.esquema).not.toBe(bia.esquema);
    expect(new Set([ana.porta, bia.porta]).size).toBe(2);
    expect((await criarAssistente(db, cofre, "u1", "Ana")).id).toBe(ana.id);
  });

  it("o assistente cria e lê as tabelas dele, mas não as do outro nem o login", async () => {
    const pa = abrirComo(ana);
    const pb = abrirComo(bia);
    try {
      await pa.query("CREATE TABLE contatos (jid TEXT PRIMARY KEY, nome TEXT)");
      await pa.query("INSERT INTO contatos VALUES ('5551@s.whatsapp.net', 'Cliente da Ana')");
      expect((await pa.query("SELECT nome FROM contatos")).rows[0].nome).toBe("Cliente da Ana");

      // A Bia, sem tabela própria, não cai na da Ana.
      await expect(pb.query("SELECT * FROM contatos")).rejects.toThrow(/does not exist/);
      await expect(pb.query(`SELECT * FROM ${ana.esquema}.contatos`)).rejects.toThrow(/permission denied/);
      await expect(pb.query(`SELECT * FROM public."user"`)).rejects.toThrow(/permission denied/);
      await expect(pb.query(`SELECT * FROM public.assistentes`)).rejects.toThrow(/permission denied/);
    } finally {
      await pa.end();
      await pb.end();
    }
  });
});
