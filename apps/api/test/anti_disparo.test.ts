/**
 * Trava contra disparo em massa: a semelhança sem banco; a recusa no envio e no MCP contra
 * um Postgres de verdade, com DATABASE_URL_TESTE (sem ela, essa parte pula).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_FRIOS_DIA, motivoDeDisparo, PARECIDO, semelhanca } from "../src/anti_disparo.js";
import { executarEnvio } from "../src/controle.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import * as repo from "../src/repo.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const MODELO = "Oi {n}, tudo bem? Estamos com uma promoção especial de reforma este mês, chama aqui que eu te passo os valores.";

describe("semelhança de texto", () => {
  it("pega o mesmo modelo com o nome trocado e não confunde mensagens diferentes", () => {
    expect(semelhanca(MODELO.replace("{n}", "João"), MODELO.replace("{n}", "Maria"))).toBeGreaterThanOrEqual(PARECIDO);
    expect(semelhanca("Oi João, a medição da obra ficou para quinta às 15h, pode ser?", "Maria, mandei o orçamento revisado por e-mail agora há pouco.")).toBeLessThan(PARECIDO);
  });
});

describe.skipIf(!URL_TESTE)("disparo em massa no envio", () => {
  let db: Db;
  let enviadas: string[] = [];
  let avisos: string[] = [];
  const deps = () => ({
    db,
    evolution: { enviarTexto: async (d: string) => (enviadas.push(d), `E${enviadas.length}`), enviarArquivo: async () => null } as never,
    avisar: async (t: string) => void avisos.push(t),
  });
  const jid = (i: number) => `55519000000${String(i).padStart(2, "0")}@s.whatsapp.net`;
  async function pessoa(i: number, escreveu = true) {
    await repo.garantirContato(db, jid(i), { grupo: false, nomePush: `P${i}` });
    if (escreveu)
      await db.query("INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em, extraida) VALUES ($1, $2, FALSE, 'texto', 'oi', now() - interval '2 days', TRUE)", [`in${i}`, jid(i)]);
  }
  async function mandar(i: number, texto: string) {
    const id = await repo.criarRascunho(db, jid(i), texto, "teste");
    return executarEnvio(deps(), (await repo.lerRascunho(db, id))!);
  }

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    enviadas = [];
    avisos = [];
    await db.query("TRUNCATE contatos, mensagens, rascunhos, vigias, alertas RESTART IDENTITY CASCADE");
  });

  it("o mesmo texto sai para 3 pessoas e a quarta é barrada, mesmo com o ok", async () => {
    for (let i = 1; i <= 4; i++) await pessoa(i);
    for (let i = 1; i <= 3; i++) expect(await mandar(i, MODELO.replace("{n}", `P${i}`))).toBe(true);
    expect(await mandar(4, MODELO.replace("{n}", "P4"))).toBe(false);
    expect(enviadas).toHaveLength(3);
    expect(avisos.at(-1)).toMatch(/não faz disparo em massa/);
    expect((await db.query("SELECT status FROM rascunhos WHERE chat_jid = $1", [jid(4)])).rows[0].status).toBe("descartado");
  });

  it("textos curtos e mensagens diferentes não contam", async () => {
    for (let i = 1; i <= 6; i++) await pessoa(i);
    for (let i = 1; i <= 6; i++) expect(await mandar(i, "Bom dia, obrigado!")).toBe(true);
  });

  it("limita mensagens a quem nunca escreveu", async () => {
    for (let i = 1; i <= MAX_FRIOS_DIA + 1; i++) await pessoa(i, false);
    const assuntos = ["Medição da laje marcada", "Boleto da cobertura chegou", "Projeto elétrico revisado ontem", "Visita técnica amanhã cedo", "Orçamento do telhado pronto"];
    for (let i = 1; i <= MAX_FRIOS_DIA; i++) expect(await mandar(i, assuntos[i - 1])).toBe(true);
    expect(await motivoDeDisparo(db, jid(MAX_FRIOS_DIA + 1), "Outro assunto qualquer")).toMatch(/nunca escreveram/);
  });

  it("o que está preparado esperando também conta (a lista montada antes de mandar)", async () => {
    for (let i = 1; i <= 4; i++) await pessoa(i);
    for (let i = 1; i <= 3; i++) await repo.criarRascunho(db, jid(i), MODELO.replace("{n}", `P${i}`), "teste");
    expect(await motivoDeDisparo(db, jid(4), MODELO.replace("{n}", "P4"))).toMatch(/3 outras conversas/);
  });
});
