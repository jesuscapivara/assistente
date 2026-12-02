/**
 * Multi WhatsApp, F2 (docs/planos/PLANO-MULTI-WHATSAPP.md): o ciclo de vida dos perfis. Ao descer de
 * plano, o segundo número para e o principal continua; o mesmo WhatsApp não fica em dois perfis; a
 * vaga da VM conta números; o painel do admin não duplica a conta; a exclusão apaga a instância.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  apagarAssistente,
  type Estado,
  criarAssistente,
  criarEvolutionAdmin,
  criarPerfil,
  limiteDeNumeros,
  mudarEstado,
  numeroEmOutroPerfil,
  planoDosPerfis,
} from "../src/assistentes.js";
import { criarCobranca } from "../src/cobranca.js";
import { criarCofre } from "../src/cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { registrarNumero } from "../src/indicacao.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const cofre = criarCofre("segredo-de-teste-com-mais-de-32-caracteres");

describe("perfis: o que roda", () => {
  const p = (id: string, principal: boolean, ordem: number, estado: Estado = "conectado") => ({ id, principal, ordem, estado });
  const perfis = [p("p", true, 0), p("e", false, 1), p("x", false, 2, "parado")];

  it("cabendo e com acesso, roda quem está conectado ou pareando; parado não sobe", () => {
    const r = planoDosPerfis(perfis, { limite: 3, acesso: true, rodando: () => false });
    expect(r.rodar.map((a) => a.id)).toEqual(["p", "e"]);
    expect(r.parar).toEqual([]);
    expect(r.fora).toEqual([]);
  });

  it("ao descer de plano, o segundo número para e o principal continua", () => {
    const r = planoDosPerfis(perfis, { limite: 1, acesso: true, rodando: (id) => id !== "x" });
    expect(r.rodar.map((a) => a.id)).toEqual(["p"]);
    expect(r.parar.map((a) => a.id)).toEqual(["e"]);
    expect(r.fora.map((a) => a.id)).toEqual(["e", "x"]);
  });

  it("sem acesso, tudo que roda para (e nada sobe)", () => {
    const r = planoDosPerfis(perfis, { limite: 2, acesso: false, rodando: () => true });
    expect(r.rodar).toEqual([]);
    expect(r.parar.map((a) => a.id)).toEqual(["p", "e", "x"]);
  });

  it("a Evolution apaga a instância pelo id que acha pelo nome; instância que sumiu não é erro", async () => {
    const chamadas: string[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      chamadas.push(`${init?.method ?? "GET"} ${new URL(url).pathname}`);
      if (url.endsWith("/instance/all")) return Response.json({ data: [{ id: "uuid-1", name: "teo_abc" }] });
      return Response.json({ message: "ok" });
    }) as unknown as typeof fetch;
    const evo = criarEvolutionAdmin("http://evo:8080/", "global", fetcher);
    await evo.apagarInstancia("teo_abc");
    await evo.apagarInstancia("teo_sumiu");
    expect(chamadas).toEqual(["GET /instance/all", "DELETE /instance/delete/uuid-1", "GET /instance/all"]);
  });
});

describe.skipIf(!URL_TESTE)("perfis: ciclo de vida no Postgres", () => {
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

  it("limite de números: o plano, o ajuste do admin e os extras; a troca é conferida antes", async () => {
    expect(await limiteDeNumeros(db, "u1")).toBe(1); // sem assinatura: Solo
    await db.query("INSERT INTO assinaturas (usuario_id, isento, status, plano) VALUES ('u1', true, 'ativa', 'duo')");
    expect(await limiteDeNumeros(db, "u1")).toBe(2);
    expect(await limiteDeNumeros(db, "u1", "solo")).toBe(1);
    await db.query("UPDATE assinaturas SET numeros_extras = 1 WHERE usuario_id = 'u1'");
    expect(await limiteDeNumeros(db, "u1", "solo")).toBe(2);
    await db.query(`INSERT INTO direitos_conta (usuario_id, recursos, limites) VALUES ('u1', '{}', '{"numeros": 3}')`);
    expect(await limiteDeNumeros(db, "u1")).toBe(4);
    await db.query("DELETE FROM direitos_conta WHERE usuario_id = 'u1'");
    await db.query("UPDATE assinaturas SET numeros_extras = 0 WHERE usuario_id = 'u1'");
  });

  it("o mesmo WhatsApp não fica em dois perfis da conta (com ou sem o 9º dígito)", async () => {
    const p = await criarAssistente(db, cofre, "u1", "Ana");
    await mudarEstado(db, p.id, "conectado", "5565999990001");
    const e = await criarPerfil(db, cofre, "u1", { nome: "Empresa", limite: 2 });
    expect(await numeroEmOutroPerfil(db, "u1", "556599990001", e.id)).toBe(true);
    expect(await numeroEmOutroPerfil(db, "u1", "5565999990002", e.id)).toBe(false);
    // O próprio perfil não conta, nem outra conta (essa é a regra de `numeroEmOutraConta`).
    expect(await numeroEmOutroPerfil(db, "u1", "5565999990001", p.id)).toBe(false);
    expect(await numeroEmOutroPerfil(db, "u2", "5565999990001", null)).toBe(false);
    // O número real que o assistente informa passa pela mesma trava.
    expect(await registrarNumero(db, "u1", "5565999990001", e.id)).toEqual({ ok: false, motivo: "outro_perfil" });
    expect(await registrarNumero(db, "u1", "5565999990001", p.id)).toMatchObject({ ok: true });
  });

  it("a vaga conta números: a conta com dois perfis ligados ocupa duas", async () => {
    await db.query("INSERT INTO assinaturas (usuario_id, isento, status) VALUES ('u2', false, 'ativa')");
    const c = (vagas: number) =>
      criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada: true, fetcher: (async () => Response.json({})) as unknown as typeof fetch, vagas });
    // u1: principal conectado e Empresa ainda nova (não ocupa); u2 sem assistente ocupa uma.
    expect(await c(5).vagasRestantes()).toBe(3);
    const e = (await db.query<{ id: string }>("SELECT id FROM assistentes WHERE user_id = 'u1' AND NOT principal")).rows[0]!;
    await mudarEstado(db, e.id, "pareando", "5565999990002");
    expect(await c(5).vagasRestantes()).toBe(2);
    // A própria pessoa não conta contra ela mesma.
    expect(await c(5).vagasRestantes("u1")).toBe(4);
  });

  it("o painel do admin mostra a conta uma vez, com os perfis dela", async () => {
    const c = criarCobranca({ db, apiKey: "k", apiUrl: "https://asaas.exemplo/v3", precoCentavos: 3900, testeDias: 0, garantiaDias: 7, ligada: true, fetcher: (async () => Response.json({})) as unknown as typeof fetch });
    const painel = (await c.painel()) as { contas: Array<{ id: string; whatsapp: string; perfis: Array<{ perfil: string; principal: boolean }> }> };
    const ana = painel.contas.filter((x) => x.id === "u1");
    expect(ana).toHaveLength(1);
    expect(ana[0]!.whatsapp).toBe("conectado");
    expect(ana[0]!.perfis.map((p) => [p.perfil, p.principal])).toEqual([["Pessoal", true], ["Empresa", false]]);
  });

  it("apagar um perfil leva o schema, o papel e a linha; o principal e o resto da conta ficam", async () => {
    const e = (await db.query<{ id: string; esquema: string }>("SELECT id, esquema FROM assistentes WHERE user_id = 'u1' AND NOT principal")).rows[0]!;
    await apagarAssistente(db, e);
    expect((await db.query("SELECT 1 FROM pg_namespace WHERE nspname = $1", [e.esquema])).rowCount).toBe(0);
    expect((await db.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [e.esquema])).rowCount).toBe(0);
    expect((await db.query<{ n: number }>("SELECT count(*)::int AS n FROM assistentes WHERE user_id = 'u1'")).rows[0]!.n).toBe(1);
  });
});
