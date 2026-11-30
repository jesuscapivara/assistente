/**
 * Medição do site: visita, clique e cadastro por origem, assinatura pelo primeiro pagamento, sem dado
 * pessoal e com teto por visitante. Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { dominioDe, funil, registrarEvento } from "../src/medicao.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe("dominioDe", () => {
  it("guarda só o domínio, sem caminho nem parâmetros", () => {
    expect(dominioDe("https://www.linkedin.com/feed/?email=ana@x.com")).toBe("linkedin.com");
    expect(dominioDe("l.instagram.com")).toBe("l.instagram.com");
    expect(dominioDe("não é url")).toBeNull();
    expect(dominioDe(42)).toBeNull();
  });
});

describe.skipIf(!URL_TESTE)("medição do site", () => {
  let db: Db;
  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    await db.query(`TRUNCATE "user" CASCADE`);
    await db.query("TRUNCATE medicao");
    await db.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt") VALUES
         ('a', 'Ana', 'ana@x.com', true, now()), ('b', 'Bruno', 'bruno@x.com', true, now())`,
    );
  });

  const v1 = "visitante-0001";
  const v2 = "visitante-0002";
  const v3 = "visitante-0003";

  it("monta o funil por origem, com a assinatura vinda do primeiro pagamento", async () => {
    const meta = { origem: "Meta", meio: "cpc", campanha: "remarketing-1" };
    expect(await registrarEvento(db, { visitante: v1, evento: "visita", caminho: "/?utm_source=meta", ...meta }, null)).toBe(true);
    await registrarEvento(db, { visitante: v1, evento: "cta", ...meta }, null);
    await registrarEvento(db, { visitante: v1, evento: "cadastro", ...meta }, "a");
    await registrarEvento(db, { visitante: v2, evento: "visita", referencia: "https://www.linkedin.com/feed/" }, null);
    await registrarEvento(db, { visitante: v2, evento: "cadastro" }, "b");
    await registrarEvento(db, { visitante: v3, evento: "visita" }, null);
    await db.query("INSERT INTO assinaturas (usuario_id, status, primeiro_pagamento_em) VALUES ('a', 'ativa', now())");
    // O isento não conta como assinatura.
    await db.query("INSERT INTO assinaturas (usuario_id, status, isento, primeiro_pagamento_em) VALUES ('b', 'ativa', true, now())");

    const f = await funil(db, 30);
    expect(f.total).toEqual({ visitantes: 3, cliques: 1, cadastros: 2, assinaturas: 1 });
    const porOrigem = Object.fromEntries(f.linhas.map((l) => [l.origem, l]));
    expect(porOrigem.meta).toMatchObject({ campanha: "remarketing-1", visitantes: 1, cliques: 1, cadastros: 1, assinaturas: 1 });
    expect(porOrigem["linkedin.com"]).toMatchObject({ visitantes: 1, cadastros: 1, assinaturas: 0 });
    expect(porOrigem.direto).toMatchObject({ visitantes: 1, cadastros: 0 });
    // O caminho fica sem a query (pode levar dado na URL).
    const c = await db.query<{ caminho: string }>("SELECT caminho FROM medicao WHERE evento = 'visita' AND visitante = $1", [v1]);
    expect(c.rows[0].caminho).toBe("/");
  });

  it("recusa evento desconhecido, visitante inválido, cadastro sem conta e cadastro repetido", async () => {
    expect(await registrarEvento(db, { visitante: v1, evento: "compra" }, null)).toBe(false);
    expect(await registrarEvento(db, { visitante: "x", evento: "visita" }, null)).toBe(false);
    expect(await registrarEvento(db, { visitante: "<script>alert(1)</script>", evento: "visita" }, null)).toBe(false);
    expect(await registrarEvento(db, { visitante: v1, evento: "cadastro" }, null)).toBe(false);
    expect(await registrarEvento(db, { visitante: v1, evento: "cadastro" }, "a")).toBe(true);
    expect(await registrarEvento(db, { visitante: v2, evento: "cadastro" }, "a")).toBe(false);
    // A conta só vai no cadastro: a visita continua anônima mesmo com sessão.
    await registrarEvento(db, { visitante: v1, evento: "visita" }, "a");
    const r = await db.query("SELECT 1 FROM medicao WHERE evento = 'visita' AND usuario_id IS NOT NULL");
    expect(r.rowCount).toBe(0);
  });

  it("para de gravar quando um visitante passa do teto do dia", async () => {
    await db.query(
      "INSERT INTO medicao (visitante, evento) SELECT $1, 'visita' FROM generate_series(1, 300)",
      [v1],
    );
    expect(await registrarEvento(db, { visitante: v1, evento: "visita" }, null)).toBe(false);
    expect(await registrarEvento(db, { visitante: v2, evento: "visita" }, null)).toBe(true);
  });
});
