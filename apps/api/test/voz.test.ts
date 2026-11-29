/**
 * A voz do Teo (onboarding "Como o Teo fala com você", 29/11/2026): o que a tela manda é
 * conferido, vira instrução do agente e chega pelo MCP (com DATABASE_URL_TESTE para o banco).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { tratarMcp } from "../src/mcp.js";
import { gravarVoz, lerVoz, vozEmInstrucoes, vozValida } from "../src/voz.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe("voz: regras", () => {
  it("valor fora da lista volta ao padrão; foco só aceita o que existe; texto tem teto", () => {
    const v = vozValida({ tom: "grosso", tamanho: "curto", emojis: 3, foco: ["clientes", "hack", "clientes"], apelido: "x".repeat(99), sobre: "  oi  " });
    expect(v).toMatchObject({ tom: "amigavel", tamanho: "curto", emojis: "poucos", foco: ["clientes"], sobre: "oi" });
    expect(v.apelido).toHaveLength(40);
  });

  it("vira instrução clara para o agente", () => {
    const t = vozEmInstrucoes(vozValida({ apelido: "Lucas", trabalho: "engenheiro civil", tom: "direto", tamanho: "curto", emojis: "nenhum", foco: ["prazos", "golpes"], sobre: "Tenho obra em Cuiabá." }));
    expect(t).toContain("Chame o dono de Lucas.");
    expect(t).toContain("direto ao ponto");
    expect(t).toContain("até 3 linhas");
    expect(t).toContain("sem emojis");
    expect(t).toContain("prazos e reuniões, golpes e mensagens suspeitas");
    expect(t).toContain("Tenho obra em Cuiabá.");
    expect(vozEmInstrucoes(null)).toBe("");
  });
});

describe.skipIf(!URL_TESTE)("voz: banco e MCP", () => {
  let db: Db;
  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());

  it("grava, lê e o agente recebe nas instruções e em sobre_o_dono", async () => {
    expect(await lerVoz(db)).toBeNull();
    await gravarVoz(db, { apelido: "Lu", tom: "formal", tamanho: "detalhado" });
    await gravarVoz(db, { apelido: "Lucas", tom: "direto", tamanho: "curto" });
    expect(await lerVoz(db)).toMatchObject({ apelido: "Lucas", tom: "direto", tamanho: "curto" });

    const deps = { db, dono: "Lucas", fuso: "America/Sao_Paulo" };
    const antes = process.env.TEO_PRODUTO;
    process.env.TEO_PRODUTO = "1";
    try {
      const ini = (await tratarMcp({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, deps)) as any;
      expect(ini.result.instructions).toContain("Chame o dono de Lucas.");
    } finally {
      process.env.TEO_PRODUTO = antes;
    }
    const r = (await tratarMcp({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "sobre_o_dono", arguments: {} } }, deps, "ler")) as any;
    expect(r.result.content[0].text).toContain("respostas curtas");
  });
});
