/**
 * Lembretes do onboarding (onboarding.ts): agente de IA não ligado e conta sem WhatsApp.
 * O banco do produto com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { emailDeCadastro, lembretesDoOnboarding, proximoPassoDoAgente, type DepsOnboarding } from "../src/onboarding.js";
import type { Plano } from "../src/planos.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const H = 3600_000;

describe("textos do onboarding", () => {
  it("o próximo passo cobra o agente no Solo e só sugere no Completo", () => {
    expect(proximoPassoDoAgente("solo", "https://teo.x")).toMatch(/Falta 1 passo[\s\S]*https:\/\/teo\.x\/comecar/);
    expect(proximoPassoDoAgente("completo", "https://teo.x")).not.toMatch(/Falta/);
  });
  it("o e-mail diz se falta assinar", () => {
    expect(emailDeCadastro(0, "Ana Lima", "https://teo.x", false).texto).toMatch(/^Ana,[\s\S]*Falta assinar/);
    expect(emailDeCadastro(1, "", "https://teo.x", true).texto).toMatch(/Falta conectar o seu WhatsApp/);
  });
});

describe.skipIf(!URL_TESTE)("lembretes do onboarding com banco", () => {
  let db: Db;
  let avisos: { id: string; texto: string }[] = [];
  let emails: { para: string; assunto: string }[] = [];
  const planos = new Map<string, Plano>();

  const deps = (agora: Date): DepsOnboarding => ({
    db,
    origem: "https://teo.x",
    plano: async (id) => planos.get(id) ?? "solo",
    temAcesso: async () => true,
    avisar: async (id, texto) => (avisos.push({ id, texto }), true),
    enviarEmail: async (e) => void emails.push(e),
    log: { info: () => undefined, warn: () => undefined },
    agora,
  });

  async function conta(id: string, criadoHa: number) {
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt") VALUES ($1, 'Ana Lima', $1 || '@x.com', true, $2)`, [
      id,
      new Date(Date.now() - criadoHa),
    ]);
    await db.query("INSERT INTO assinaturas (usuario_id, isento, status) VALUES ($1, true, 'ativa') ON CONFLICT (usuario_id) DO NOTHING", [id]);
  }
  async function conectado(id: string, usuario: string, conectadoHa: number) {
    await db.query(
      `INSERT INTO assistentes (id, user_id, nome, numero, esquema, senha_db, token_instancia, webhook_token, instancia, porta, estado, conectado_em, grupo_teo, grupo_pronto_em)
       VALUES ($1, $2, 'Ana', '5565999990000', $3, 'x', 'x', 'x', $4, $5, 'conectado', $6, '1@g.us', now())`,
      [id, usuario, `a_${id.padEnd(12, "0")}`, `teo-${id}`, 4000 + (Number.parseInt(id, 36) % 900), new Date(Date.now() - conectadoHa)],
    );
  }

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    avisos = [];
    emails = [];
    planos.clear();
    await db.query(`TRUNCATE "user" CASCADE`);
  });

  it("agente: lembra em 2 h, 24 h e 72 h, uma vez cada, e para quando liga", async () => {
    await conta("u1", 5 * H);
    await conectado("a1", "u1", 3 * H);
    await lembretesDoOnboarding(deps(new Date()));
    await lembretesDoOnboarding(deps(new Date()));
    expect(avisos).toHaveLength(1);
    expect(avisos[0].texto).toMatch(/\/comecar/);
    // 24 h depois da conexão: o segundo.
    await lembretesDoOnboarding(deps(new Date(Date.now() + 22 * H)));
    expect(avisos).toHaveLength(2);
    // Ligou o agente: não lembra mais.
    await db.query("INSERT INTO mcp_clientes (client_id, nome, redirect_uris) VALUES ('c', 'Claude', '{}') ON CONFLICT DO NOTHING").catch(() => undefined);
    await db.query(
      "INSERT INTO mcp_tokens (assistente_id, client_id, rotulo, token_hash, expira_em, refresh_hash, refresh_expira_em) VALUES ('a1', 'c', 'Claude', 'h', now() + interval '1 day', 'r', now() + interval '1 day')",
    );
    await lembretesDoOnboarding(deps(new Date(Date.now() + 80 * H)));
    expect(avisos).toHaveLength(2);
  });

  it("agente: no Completo não lembra (o Teo responde sozinho)", async () => {
    await conta("u2", 5 * H);
    await conectado("a2", "u2", 3 * H);
    planos.set("u2", "completo");
    await lembretesDoOnboarding(deps(new Date()));
    expect(avisos).toHaveLength(0);
  });

  it("cadastro sem WhatsApp: e-mail em 1 h e 24 h, e nada para quem conectou", async () => {
    await conta("u3", 2 * H);
    await conta("u4", 2 * H);
    await conectado("a4", "u4", 1 * H);
    await lembretesDoOnboarding(deps(new Date()));
    await lembretesDoOnboarding(deps(new Date()));
    expect(emails.map((e) => e.para)).toEqual(["u3@x.com"]);
    await lembretesDoOnboarding(deps(new Date(Date.now() + 23 * H)));
    expect(emails).toHaveLength(2);
    await lembretesDoOnboarding(deps(new Date(Date.now() + 99 * H)));
    expect(emails).toHaveLength(2);
  });
});
