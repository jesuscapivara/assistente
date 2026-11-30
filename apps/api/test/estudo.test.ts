/**
 * Estudo das pessoas no Solo e no Duo: o Teo estuda as conversas escolhidas no onboarding (um
 * cliente obrigatório; amigo e familiar opcionais), e o agente da pessoa estuda o resto pelo MCP.
 * Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { estudarEscolhidas, promptDoEstudo, situacaoDoEstudo } from "../src/estudo.js";
import type { Ia } from "../src/ia.js";
import { criarServidor } from "../src/server.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const TOKEN = "t".repeat(40);
const CLIENTE = "5565911111111@s.whatsapp.net";
const AMIGO = "5565922222222@s.whatsapp.net";
const OUTRO = "5565933333333@s.whatsapp.net";
const GRUPO = "120363000000000001@g.us";

describe.skipIf(!URL_TESTE)("estudo das pessoas", () => {
  let db: Db;
  let fichas: string[] = [];
  let retratos = 0;
  const ia = {
    estruturar: async (_s: unknown, p: { conteudo: string }) => {
      fichas.push(p.conteudo.split("\n")[0]);
      return { relacao: "outro", resumo: "Pessoa da conversa", tom: "direto", assuntos_abertos: "", fatos: ["gosta de café"], datas: [] };
    },
    escrever: async () => (retratos++, "- Escreve curto e direto."),
  } as unknown as Ia;
  const deps = () => ({ db, ia, dono: "Lucas", fuso: "America/Sao_Paulo" });

  async function conversa(jid: string, n: number, grupo = false) {
    await db.query("INSERT INTO contatos (jid, nome, grupo) VALUES ($1, $2, $3)", [jid, `Pessoa ${jid.slice(4, 6)}`, grupo]);
    for (let i = 0; i < n; i++) {
      await db.query(
        `INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ($1, $2, $3, 'texto', $4, now() - make_interval(mins => $5::int))`,
        [`${jid}-${i}`, jid, i % 2 === 0, `mensagem número ${i} sobre a obra`, 200 - i],
      );
    }
  }

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    fichas = [];
    retratos = 0;
    await db.query("TRUNCATE contatos, mensagens, estado, perfil, datas RESTART IDENTITY CASCADE");
    await conversa(CLIENTE, 12);
    await conversa(AMIGO, 10);
    await conversa(OUTRO, 8);
    await conversa(GRUPO, 20, true);
  });

  it("estuda as escolhidas com a relação dita pela pessoa; basta uma, qualquer", async () => {
    await expect(estudarEscolhidas(deps(), [])).rejects.toThrow(/ao menos uma/);
    const s = await estudarEscolhidas(deps(), [
      { papel: "cliente", jid: CLIENTE },
      { papel: "amigo", jid: AMIGO },
    ]);
    expect(fichas).toHaveLength(2);
    expect(retratos).toBe(1);
    expect(s.escolhidas.map((e) => [e.papel, e.estudada])).toEqual([
      ["cliente", true],
      ["amigo", true],
    ]);
    expect(s).toMatchObject({ conversas: 3, estudadas: 2, pelo_agente: 0, retrato: true });
    const r = await db.query("SELECT jid, relacao, ficha_por FROM contatos WHERE jid = ANY($1) ORDER BY jid", [[CLIENTE, AMIGO]]);
    expect(r.rows).toEqual([
      { jid: CLIENTE, relacao: "cliente", ficha_por: "teo" },
      { jid: AMIGO, relacao: "amigo", ficha_por: "teo" },
    ]);
    expect(s.prompt).toBe(promptDoEstudo());
  });

  it("o agente estuda o resto pelo MCP: recebe as conversas sem ficha e grava cada uma", async () => {
    // Só a família, sem cliente: vale.
    await estudarEscolhidas(deps(), [{ papel: "familia", jid: CLIENTE }]);
    const app = criarServidor({
      webhookToken: "w".repeat(20),
      aoEvento: async () => {},
      mcp: { token: TOKEN, db, dono: "Lucas", fuso: "America/Sao_Paulo", envio: { evolution: {} as never, avisar: async () => {} } },
    });
    const chamar = async (name: string, args: unknown) =>
      (
        await app.inject({
          method: "POST",
          url: "/mcp",
          headers: { authorization: `Bearer ${TOKEN}` },
          payload: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
        })
      ).json().result as { content: { text: string }[]; isError?: boolean };

    const lote = await chamar("conversas_para_estudar", { quantas: 4 });
    expect(lote.content[0].text).toMatch(/^2 conversa\(s\) neste lote; 2 no total/);
    expect(lote.content[0].text).toContain(AMIGO);
    expect(lote.content[0].text).not.toContain(GRUPO);

    const gravou = await chamar("gravar_estudo", { contato: OUTRO, relacao: "fornecedor", resumo: "Fornece o aço da obra", fatos: ["entrega às sextas"] });
    expect(gravou.content[0].text).toMatch(/gravada/);
    expect((await chamar("gravar_estudo", { contato: GRUPO, relacao: "outro", resumo: "Grupo da obra" })).content[0].text).toMatch(/Grupo não tem ficha/);

    const s = await situacaoDoEstudo(db);
    expect(s).toMatchObject({ conversas: 3, estudadas: 2, pelo_agente: 1 });
    const o = (await db.query("SELECT relacao, resumo, ficha_por, memoria FROM contatos WHERE jid = $1", [OUTRO])).rows[0];
    expect(o).toMatchObject({ relacao: "fornecedor", resumo: "Fornece o aço da obra", ficha_por: "agente" });
    expect(String(o.memoria)).toContain("entrega às sextas");
    expect((await chamar("conversas_para_estudar", {})).content[0].text).toMatch(/^1 conversa\(s\)/);
  });
});
