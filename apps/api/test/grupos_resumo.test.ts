/**
 * Resumo dos grupos acompanhados: números do dia, citações do dono, compromissos anotados; as
 * duas linhas do modelo só com `resumir` e bastante conversa. Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { lerComando } from "../src/controle.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { respostaDoComandoGrupos, resumoDosGrupos } from "../src/grupos_resumo.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const OBRA = "120363000000000001@g.us";
const FAMILIA = "120363000000000002@g.us";
const QUIETO = "120363000000000003@g.us";
const SOLTO = "120363000000000004@g.us";

describe("comando", () => {
  it("grupos vira o comando", () => {
    expect(lerComando("grupos")).toEqual({ tipo: "grupos" });
    expect(lerComando("Resumo dos grupos")).toEqual({ tipo: "grupos" });
  });
});

describe.skipIf(!URL_TESTE)("resumo dos grupos", () => {
  let db: Db;
  let n = 0;
  const msg = (jid: string, quem: string | null, texto: string, horasAtras: number, tipo = "texto") =>
    db.query(
      `INSERT INTO mensagens (id, chat_jid, remetente_nome, de_mim, tipo, texto, enviada_em) VALUES ($1, $2, $3, $4, $5, $6, now() - make_interval(hours => $7::int))`,
      [`g${++n}`, jid, quem, quem === null, tipo, texto, horasAtras],
    );
  const deps = (resumir?: (g: string, c: string) => Promise<string>) => ({ db, fuso: "America/Sao_Paulo", dono: "Lucas", mencoes: ["Lucas", "5565999990000"], resumir });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    await db.query("TRUNCATE contatos, mensagens, compromissos RESTART IDENTITY CASCADE");
    await db.query(
      `INSERT INTO contatos (jid, nome, grupo, acompanhado) VALUES ($1, 'Obra do Largo', true, true), ($2, 'Família', true, true), ($3, 'Quieto', true, true), ($4, 'Solto', true, false)`,
      [OBRA, FAMILIA, QUIETO, SOLTO],
    );
  });

  it("números do dia, citações e compromissos; o grupo que cita o dono vem primeiro", async () => {
    await msg(FAMILIA, "Mãe", "bom dia!", 5);
    await msg(FAMILIA, "Tia", "almoço domingo?", 4);
    await msg(FAMILIA, "Mãe", "foto", 3, "imagem");
    await msg(OBRA, "João", "chegou o piso", 6);
    await msg(OBRA, "João", "Lucas, aprova o piso cinza?", 2);
    await msg(OBRA, "Ana", "[arquivo: planta.pdf]", 1, "documento");
    await msg(OBRA, null, "vou ver amanhã", 1);
    await msg(QUIETO, "X", "velha", 30);
    await msg(SOLTO, "Y", "Lucas?", 1);
    await db.query(`INSERT INTO compromissos (chat_jid, descricao, responsavel, status) VALUES ($1, 'aprovar o piso', 'eu', 'sugerido')`, [OBRA]);

    const r = await resumoDosGrupos(deps());
    expect(r.grupos).toBe(2);
    const [cabeca, obra] = r.texto.split("\n\n");
    expect(cabeca).toBe("👥 *Seus grupos hoje*");
    const l = obra.split("\n");
    expect(l[0]).toBe("*Obra do Largo* · 4 mensagens · 3 pessoas · 📎 1");
    expect(l[1]).toContain("Citaram você 1 vez:");
    expect(l[2]).toMatch(/João \(.+\): "Lucas, aprova o piso cinza\?"$/);
    expect(l[3]).toBe("📌 Anotei: aprovar o piso (#1)");
    expect(r.texto).toMatch(/\*Família\* · 3 mensagens · 2 pessoas · 📸 1/);
    expect(r.texto).not.toMatch(/Quieto|Solto/);
  });

  it("duas linhas do modelo só com resumir e bastante conversa", async () => {
    for (let i = 0; i < 12; i++) await msg(OBRA, "João", `assunto ${i}`, 2);
    await msg(FAMILIA, "Mãe", "oi", 2);
    const pedidos: string[] = [];
    const r = await resumoDosGrupos(deps(async (g) => (pedidos.push(g), "O piso chegou e falta aprovar.")));
    expect(pedidos).toEqual(["Obra do Largo"]);
    expect(r.texto).toMatch(/_O piso chegou e falta aprovar\._/);
  });

  it("comando: sem grupo acompanhado ou sem conversa, explica", async () => {
    expect(await respostaDoComandoGrupos(deps())).toMatch(/Nenhuma conversa nas últimas 24 h nos 3 grupos/);
    await db.query("UPDATE contatos SET acompanhado = false");
    expect(await respostaDoComandoGrupos(deps())).toMatch(/`acompanha <nome do grupo>`/);
  });
});
