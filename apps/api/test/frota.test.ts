/**
 * Frota de números do Teo e o grupo "🤖 Teo" (29/11/2026): aquecimento, escolha do número com
 * folga, montagem do grupo pelo número da pessoa, teto por hora e troca de número quando um cai.
 * Evolution falsa; o banco do produto com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Assistente, EvolutionAdmin } from "../src/assistentes.js";
import { criarCofre } from "../src/cofre.js";
import { jidsDoDono } from "../src/config.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { capacidadeHoje, criarFrota, nomeDoGrupo, TETO_PESSOA_HORA } from "../src/frota.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const dias = (n: number) => new Date(Date.now() - n * 86400_000);

describe("regras da frota", () => {
  it("número novo aquece: 5 clientes nos 3 primeiros dias, 15 até o 7º, depois a capacidade", () => {
    expect(capacidadeHoje({ capacidade: 35, conectado_em: null })).toBe(0);
    expect(capacidadeHoje({ capacidade: 35, conectado_em: dias(1) })).toBe(5);
    expect(capacidadeHoje({ capacidade: 35, conectado_em: dias(5) })).toBe(15);
    expect(capacidadeHoje({ capacidade: 35, conectado_em: dias(10) })).toBe(35);
    expect(capacidadeHoje({ capacidade: 3, conectado_em: dias(1) })).toBe(3);
  });

  it("nome do grupo: Teo KoreOS e o primeiro nome, com a capitalização certa", () => {
    expect(nomeDoGrupo("TOSHIO ANDRE MALUF SASAKI")).toBe("✨ Teo KoreOS · Toshio");
    expect(nomeDoGrupo("lucas rossetti")).toBe("✨ Teo KoreOS · Lucas");
    expect(nomeDoGrupo("  ")).toBe("✨ Teo KoreOS");
  });

  it("o grupo do Teo vira chat do dono no processo da pessoa", () => {
    const j = jidsDoDono({ DONO_NUMERO: "5565999990000", DONO_LIDS: "", TEO_GRUPO_JID: "120363@g.us" });
    expect(j.has("120363@g.us")).toBe(true);
    expect(jidsDoDono({ DONO_NUMERO: "5565999990000", DONO_LIDS: "" }).size).toBe(1);
  });
});

describe.skipIf(!URL_TESTE)("frota com banco", () => {
  let db: Db;
  const cofre = criarCofre("segredo-de-teste-com-32-caracteres-ok");
  let chamadas: { token: string; caminho: string; corpo: any }[] = [];
  let logados = new Map<string, boolean>();
  // Quantos /send/text falham antes de dar certo (o WhatsApp ainda não registrou o grupo novo).
  let falhasDeEnvio = 0;
  let falhasDoTeo = 0;
  const excluidos: string[] = [];
  const membros = new Map<string, boolean>();
  const reiniciados: string[] = [];

  // Evolution falsa: guarda quem chamou o quê (o token diz se foi a pessoa ou o número do Teo).
  const fetcher = (async (url: string, init?: RequestInit) => {
    const token = String((init?.headers as Record<string, string>)?.apikey ?? "");
    const caminho = new URL(String(url)).pathname;
    chamadas.push({ token, caminho, corpo: init?.body ? JSON.parse(String(init.body)) : null });
    if (caminho === "/group/create") return Response.json({ data: { JID: "120363999@g.us" } });
    if (caminho === "/group/invitelink") return Response.json({ data: { InviteLink: "https://chat.whatsapp.com/Convite123" } });
    // Como o WhatsApp de verdade: o grupo guarda o membro pelo LID, e só o promote pelo LID vale.
    if (caminho === "/group/participant") {
      const alvo = String(init?.body ? JSON.parse(String(init.body)).Participants?.[0] : "");
      const d = alvo.replace(/^9|@.*$/g, "");
      if (alvo.endsWith("@s.whatsapp.net")) membros.set(d, membros.get(d) ?? false);
      if (alvo.endsWith("@lid")) membros.set(d, true);
    }
    if (caminho === "/group/info")
      return Response.json({
        data: { Participants: [...membros].map(([d, adm]) => ({ PhoneNumber: `${d}@s.whatsapp.net`, LID: `9${d}@lid`, IsAdmin: adm })) },
      });
    if (caminho === "/send/text") {
      if (token.startsWith("tok-") && falhasDoTeo > 0) {
        falhasDoTeo--;
        return Response.json({ error: "failed to get group members: you're not participating in that group" }, { status: 500 });
      }
      if (falhasDeEnvio > 0) {
        falhasDeEnvio--;
        return Response.json({ error: "failed to get group members: you're not participating in that group" }, { status: 500 });
      }
      return Response.json({ data: { Info: { ID: `m${chamadas.length}` } } });
    }
    return Response.json({ data: {} });
  }) as unknown as typeof fetch;

  const admin: EvolutionAdmin = {
    criarInstancia: async () => undefined,
    conectar: async () => undefined,
    parear: async () => "ABCD-1234",
    status: async (token) => ({ conectado: logados.get(token) ?? false, logado: logados.get(token) ?? false }),
    qr: async () => "data:image/png;base64,x",
    sair: async () => undefined,
    apagarInstancia: async () => undefined,
  };

  const frota = () =>
    criarFrota({
      db,
      cofre,
      evolutionUrl: "http://evolution:8080",
      admin,
      webhookDe: (id) => `http://api:3100/interno/frota/${id}/t`,
      excluirDaLeitura: async (_a, g) => void excluidos.push(g),
      reiniciar: async (id) => void reiniciados.push(id),
      log: { info: () => undefined, warn: () => undefined },
      fetcher,
      intervalo: () => 0,
      esperar: async () => undefined,
    });

  async function numero(id: string, fone: string, conectadoHa: number, capacidade = 35) {
    await db.query(
      "INSERT INTO frota (id, instancia, token, numero, estado, capacidade, conectado_em) VALUES ($1, $2, $3, $4, 'conectado', $5, $6)",
      [id, `frota_${id}`, cofre.cifrar(`tok-${id}`), fone, capacidade, dias(conectadoHa)],
    );
  }
  async function pessoa(id: string, frotaId: string | null = null, grupo: string | null = null): Promise<Assistente> {
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $1, $1 || '@x.com', true)`, [`u${id}`]);
    const r = await db.query<Assistente>(
      `INSERT INTO assistentes (id, user_id, nome, numero, esquema, senha_db, token_instancia, webhook_token, instancia, porta, estado, frota_id, grupo_teo)
       VALUES ($1, $2, 'Ana', '5565999990000', $3, 'x', $4, 'x', $5, $6, 'conectado', $7, $8) RETURNING *`,
      [id, `u${id}`, `a_${id.padEnd(12, "0")}`, cofre.cifrar(`pessoa-${id}`), `teo-${id}`, 4000 + Number.parseInt(id, 16) % 900, frotaId, grupo],
    );
    return r.rows[0];
  }

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db, pastaMigracoesProduto);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    chamadas = [];
    membros.clear();
    logados = new Map();
    falhasDeEnvio = 0;
    falhasDoTeo = 0;
    excluidos.length = 0;
    reiniciados.length = 0;
    await db.query(`TRUNCATE "user", frota, frota_envios CASCADE`);
  });

  it("escolhe o número com mais folga e respeita o aquecimento", async () => {
    await numero("fa", "5511900000001", 1); // aquecendo: cabem 5
    await numero("fb", "5511900000002", 30); // maduro: cabem 35
    for (const i of ["a1", "a2", "a3", "a4", "a5"]) await pessoa(i, "fa");
    expect((await frota().escolher())?.id).toBe("fb");
    expect(await frota().escolher("fb")).toBeNull(); // o fa está cheio
  });

  it("monta o grupo: a pessoa cria com o Teo dentro, promove, manda o oi; o Teo dá boas-vindas", async () => {
    await numero("fa", "5511900000001", 30);
    const a = await pessoa("b1");
    const grupo = await frota().montarGrupo(a);
    expect(grupo).toBe("120363999@g.us");

    const daPessoa = chamadas.filter((c) => c.token === "pessoa-b1");
    expect(daPessoa.find((c) => c.caminho === "/group/create")?.corpo).toMatchObject({ groupName: "✨ Teo KoreOS · Ana", participants: ["5511900000001@s.whatsapp.net"] });
    expect(daPessoa.find((c) => c.caminho === "/group/participant" && c.corpo.action === "promote")?.corpo).toMatchObject({
      groupJid: grupo,
      Participants: ["5511900000001@s.whatsapp.net"],
    });
    expect(daPessoa.find((c) => c.caminho === "/send/text")?.corpo).toMatchObject({ number: grupo, text: "Oi, Teo! 👋" });
    // O Teo entra pelo convite que a pessoa gerou (o "adicionar" não serve com a privacidade do chip).
    expect(chamadas.find((c) => c.token === "tok-fa" && c.caminho === "/group/join")?.corpo).toEqual({ code: "Convite123" });
    const doTeo = chamadas.filter((c) => c.token === "tok-fa" && c.caminho === "/send/text");
    expect(doTeo[0].corpo.text).toContain("Salve este número");

    const linha = (await db.query("SELECT frota_id, grupo_teo FROM assistentes WHERE id = 'b1'")).rows[0];
    expect(linha).toEqual({ frota_id: "fa", grupo_teo: grupo });
    expect(excluidos).toEqual([grupo]);
    expect(reiniciados).toEqual(["b1"]);
    // Já montado: não cria outro.
    expect(await frota().montarGrupo({ ...a, grupo_teo: grupo })).toBe(grupo);
  });

  it("o WhatsApp ainda não registrou o grupo: tenta de novo e, se não der, conclui na rodada seguinte sem repetir o oi", async () => {
    await numero("fa", "5511900000001", 30);
    const a = await pessoa("b2");
    falhasDeEnvio = 2; // o "oi" falha duas vezes e passa na terceira
    await frota().montarGrupo(a);
    expect((await db.query("SELECT grupo_pronto_em IS NOT NULL AS pronto FROM assistentes WHERE id = 'b2'")).rows[0].pronto).toBe(true);

    const c = await pessoa("b3");
    falhasDoTeo = 3; // o "oi" passa e as boas-vindas do Teo falham nas 3 tentativas
    await expect(frota().montarGrupo(c)).rejects.toThrow(/not participating/);
    const meio = (await db.query("SELECT grupo_teo, grupo_oi_em IS NOT NULL AS oi, grupo_pronto_em FROM assistentes WHERE id = 'b3'")).rows[0];
    expect(meio).toMatchObject({ grupo_teo: "120363999@g.us", oi: true, grupo_pronto_em: null });
    chamadas = [];
    const linha = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = 'b3'")).rows[0];
    await frota().concluirGrupo(linha);
    expect(chamadas.some((x) => x.caminho === "/group/create")).toBe(false);
    expect(chamadas.filter((x) => x.caminho === "/send/text" && x.corpo.text === "Oi, Teo! 👋")).toHaveLength(0);
    expect(chamadas.some((x) => x.caminho === "/group/name" && x.corpo.name === "✨ Teo KoreOS · Ana")).toBe(true);
    expect((await db.query("SELECT grupo_pronto_em IS NOT NULL AS pronto FROM assistentes WHERE id = 'b3'")).rows[0].pronto).toBe(true);
  });

  it("sem número livre, não monta", async () => {
    const a = await pessoa("c1");
    await expect(frota().montarGrupo(a)).rejects.toThrow(/nenhum número/);
  });

  it("avisa pelo grupo e para no teto por pessoa", async () => {
    await numero("fa", "5511900000001", 30);
    await pessoa("d1", "fa", "120363999@g.us");
    expect(await frota().enviar("d1", "📧 Ana respondeu")).toBe(true);
    expect(chamadas.at(-1)).toMatchObject({ token: "tok-fa", caminho: "/send/text", corpo: { number: "120363999@g.us" } });
    await db.query(`INSERT INTO frota_envios (frota_id, assistente_id) SELECT 'fa', 'd1' FROM generate_series(1, ${TETO_PESSOA_HORA})`);
    expect(await frota().enviar("d1", "mais um")).toBe(false);
    expect(await frota().enviar("zz", "sem grupo")).toBe(false);
  });

  it("número que caiu: depois da espera, os clientes vão para outro número", async () => {
    await numero("fa", "5511900000001", 30);
    await numero("fb", "5511900000002", 30);
    await pessoa("e1", "fa", "120363999@g.us");
    logados.set("tok-fb", true);
    await frota().verificar(); // fa não está logado: caiu
    expect((await db.query("SELECT estado FROM frota WHERE id = 'fa'")).rows[0].estado).toBe("caiu");
    await frota().verificar(new Date(Date.now() + 11 * 60_000));
    expect((await db.query("SELECT frota_id FROM assistentes WHERE id = 'e1'")).rows[0].frota_id).toBe("fb");
    const daPessoa = chamadas.filter((c) => c.token === "pessoa-e1" && c.caminho === "/group/participant").map((c) => [c.corpo.action, c.corpo.Participants[0]]);
    expect(daPessoa).toEqual([
      ["promote", "5511900000002@s.whatsapp.net"],
      ["promote", "95511900000002@lid"],
      ["promote", "5511900000002@s.whatsapp.net"],
      ["remove", "5511900000001@s.whatsapp.net"],
    ]);
    expect(chamadas.some((c) => c.token === "tok-fb" && c.caminho === "/group/join")).toBe(true);
    expect(chamadas.some((c) => c.token === "tok-fb" && c.caminho === "/send/text" && /este número/.test(c.corpo.text))).toBe(true);
  });

  it("número novo pareia e, ao conectar, ganha o nome de perfil", async () => {
    const f = frota();
    const id = await f.novo("Chip 1");
    expect(await f.parear(id, "(11) 90000-0003")).toBe("ABCD-1234");
    const tok = cofre.decifrar((await db.query("SELECT token FROM frota WHERE id = $1", [id])).rows[0].token);
    logados.set(tok, true);
    await f.verificar();
    const n = (await db.query("SELECT numero, estado, conectado_em FROM frota WHERE id = $1", [id])).rows[0];
    expect(n).toMatchObject({ numero: "5511900000003", estado: "conectado" });
    expect(chamadas.some((c) => c.caminho === "/user/profileName" && c.corpo.name === "Teo · KoreOS")).toBe(true);
  });
});
