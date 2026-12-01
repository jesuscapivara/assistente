/**
 * Multi WhatsApp, F1 (docs/planos/PLANO-MULTI-WHATSAPP.md): uma conta com vários perfis, cada um
 * um assistente. Regras puras e, com Postgres (DATABASE_URL_TESTE), o banco: o principal de sempre
 * fica igual, o limite do plano vale mesmo com duas criações ao mesmo tempo, a porta não colide e o
 * perfil de outra conta nunca é devolvido.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  assistenteDoPerfil,
  assistenteDoUsuario,
  assistentesDoUsuario,
  criarAssistente,
  criarPerfil,
  ErroDePerfil,
  letraDoPerfil,
  perfisQueCabem,
} from "../src/assistentes.js";
import { criarCofre } from "../src/cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { direitosDe, numerosDaConta } from "../src/planos.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const cofre = criarCofre("segredo-de-teste-com-mais-de-32-caracteres");

describe("perfis: regras", () => {
  it("números por plano: Solo 1, Duo 2, Completo 2; o pacote não muda; o extra soma até o teto", () => {
    expect(direitosDe("solo", false).limites.numeros).toBe(1);
    expect(direitosDe("solo", true).limites.numeros).toBe(1);
    expect(direitosDe("duo", false).limites.numeros).toBe(2);
    expect(direitosDe("completo", false).limites.numeros).toBe(2);
    expect(numerosDaConta(direitosDe("solo", false), 1)).toBe(2);
    expect(numerosDaConta(direitosDe("duo", false), 99)).toBe(5);
    // O admin libera um número a mais por ajuste; lixo no ajuste não vale.
    expect(direitosDe("solo", false, { limites: { numeros: 2 } }).limites.numeros).toBe(2);
    expect(direitosDe("solo", false, { limites: { numeros: 0 } }).limites.numeros).toBe(1);
    expect(direitosDe("solo", false, { limites: { numeros: 1.5 } }).limites.numeros).toBe(1);
  });

  it("letra do perfil: a inicial sem acento; repetida, a próxima livre", () => {
    expect(letraDoPerfil("Empresa", ["P"])).toBe("E");
    expect(letraDoPerfil("Ótica", ["P"])).toBe("O");
    expect(letraDoPerfil("Pessoal 2", ["P"])).toBe("A");
    expect(letraDoPerfil("123", ["P", "A"])).toBe("B");
  });

  it("ao descer de plano, o principal nunca fica de fora", () => {
    const perfis = [
      { id: "e", principal: false, ordem: 1 },
      { id: "x", principal: false, ordem: 2 },
      { id: "p", principal: true, ordem: 0 },
    ];
    expect(perfisQueCabem(perfis, 1).map((p) => p.id)).toEqual(["p"]);
    expect(perfisQueCabem(perfis, 2).map((p) => p.id)).toEqual(["p", "e"]);
    expect(perfisQueCabem(perfis, 0).map((p) => p.id)).toEqual(["p"]);
  });
});

describe.skipIf(!URL_TESTE)("perfis: no Postgres", () => {
  let db: Db;

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    const velhos = await db.query<{ rolname: string }>("SELECT rolname FROM pg_roles WHERE rolname ~ '^a_[0-9a-f]{12}$'");
    for (const { rolname } of velhos.rows) {
      await db.query(`DROP SCHEMA IF EXISTS ${rolname} CASCADE`);
      await db.query(`DROP ROLE ${rolname}`);
    }
    await migrar(db, pastaMigracoesProduto);
    for (const [id, email] of [["u1", "ana@x.com"], ["u2", "bia@x.com"], ["u3", "cris@x.com"]]) {
      await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $1, $2, true)`, [id, email]);
    }
  });

  afterAll(async () => {
    await db?.end();
  });

  it("o assistente de sempre vira o perfil principal Pessoal (P), e criar de novo devolve o mesmo", async () => {
    const a = await criarAssistente(db, cofre, "u1", "Ana");
    expect(a).toMatchObject({ principal: true, perfil_nome: "Pessoal", perfil_letra: "P", ordem: 0 });
    expect((await criarAssistente(db, cofre, "u1", "Ana")).id).toBe(a.id);
    expect((await assistenteDoUsuario(db, "u1"))?.id).toBe(a.id);
  });

  it("segundo número: outro assistente, outro schema, porta e instância próprios, letra E", async () => {
    const principal = (await assistenteDoUsuario(db, "u1"))!;
    const e = await criarPerfil(db, cofre, "u1", { nome: "Empresa", limite: 2 });
    expect(e).toMatchObject({ principal: false, perfil_nome: "Empresa", perfil_letra: "E", ordem: 1 });
    expect(e.esquema).not.toBe(principal.esquema);
    expect(e.porta).not.toBe(principal.porta);
    expect(e.instancia).not.toBe(principal.instancia);
    // O "assistente da pessoa" de antes continua sendo o principal.
    expect((await assistenteDoUsuario(db, "u1"))?.id).toBe(principal.id);
    expect((await assistentesDoUsuario(db, "u1")).map((x) => x.perfil_letra)).toEqual(["P", "E"]);
    // O schema do novo existe e é dele.
    const s = await db.query("SELECT 1 FROM information_schema.schemata WHERE schema_name = $1", [e.esquema]);
    expect(s.rowCount).toBe(1);
  });

  it("passar do limite do plano é recusado e não deixa schema órfão", async () => {
    const antes = (await db.query("SELECT count(*)::int AS n FROM information_schema.schemata WHERE schema_name ~ '^a_'")).rows[0].n;
    await expect(criarPerfil(db, cofre, "u1", { nome: "Terceiro", limite: 2 })).rejects.toMatchObject({ codigo: "LIMITE" });
    const depois = (await db.query("SELECT count(*)::int AS n FROM information_schema.schemata WHERE schema_name ~ '^a_'")).rows[0].n;
    expect(depois).toBe(antes);
  });

  it("nome repetido (sem diferenciar caixa) é recusado; sem principal também", async () => {
    await expect(criarPerfil(db, cofre, "u1", { nome: "empresa", limite: 5 })).rejects.toMatchObject({ codigo: "NOME_REPETIDO" });
    await expect(criarPerfil(db, cofre, "u3", { nome: "Empresa", limite: 2 })).rejects.toBeInstanceOf(ErroDePerfil);
  });

  it("duas criações ao mesmo tempo não passam do limite nem colidem na porta", async () => {
    await criarAssistente(db, cofre, "u2", "Bia");
    const r = await Promise.allSettled([
      criarPerfil(db, cofre, "u2", { nome: "Loja", limite: 2 }),
      criarPerfil(db, cofre, "u2", { nome: "Obra", limite: 2 }),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(r.filter((x) => x.status === "rejected")).toHaveLength(1);
    const perfis = await assistentesDoUsuario(db, "u2");
    expect(perfis).toHaveLength(2);
    const portas = (await db.query<{ porta: number }>("SELECT porta FROM assistentes")).rows.map((x) => x.porta);
    expect(new Set(portas).size).toBe(portas.length);
  });

  it("perfil de outra conta nunca é devolvido; sem id, o principal; id torto, nada", async () => {
    const [p1, e1] = await assistentesDoUsuario(db, "u1");
    expect((await assistenteDoPerfil(db, "u1", e1.id))?.id).toBe(e1.id);
    expect((await assistenteDoPerfil(db, "u1"))?.id).toBe(p1.id);
    expect(await assistenteDoPerfil(db, "u2", e1.id)).toBeNull();
    expect(await assistenteDoPerfil(db, "u1", "'; DROP TABLE x; --")).toBeNull();
  });

  it("o banco não aceita dois principais na mesma conta", async () => {
    const e1 = (await assistentesDoUsuario(db, "u1"))[1];
    await expect(db.query("UPDATE assistentes SET principal = true WHERE id = $1", [e1.id])).rejects.toThrow();
  });
});
