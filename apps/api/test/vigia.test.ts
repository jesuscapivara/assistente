/**
 * Vigia, avisos por regra, webhook de saída, links de arquivo e permissão das conexões do
 * MCP (pesquisa de mercado de 28/11/2026). As regras puras sem banco; o fluxo da chegada
 * contra um Postgres de verdade, com DATABASE_URL_TESTE (sem ela, essa parte pula).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { assinarLink, conferirLink, limparAnexos, montarCaminho } from "../src/arquivos_nuvem.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { ingerir } from "../src/ingestao.js";
import { tratarMcp } from "../src/mcp.js";
import * as repo from "../src/repo.js";
import { aoChegarMensagem, avaliarGolpe, mudancasNoTexto, vigiarConversa, vigiasAbertos, vigiasVencidos } from "../src/vigia.js";
import { assinar, configurarWebhook, urlRecusada } from "../src/webhook_saida.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe("regras de golpe e de mudança", () => {
  it("número sem histórico dizendo que trocou de número e pedindo pix é golpe", () => {
    expect(avaliarGolpe("Oi, mudei de número! Me faz um pix urgente?", 0)?.tipo).toBe("golpe");
    expect(avaliarGolpe("oi, esse é meu número novo, salva aí", 1)?.tipo).toBe("numero_novo");
    expect(avaliarGolpe("preciso de uma transferência agora, é urgente", 2)?.tipo).toBe("golpe");
  });

  it("conhecido falando de dinheiro sem link não é golpe; com pressa e link, é", () => {
    expect(avaliarGolpe("te mando o pix do aluguel amanhã", 50)).toBeNull();
    expect(avaliarGolpe("urgente, faz o pix por aqui https://bit.ly/x", 50)?.tipo).toBe("golpe");
    expect(avaliarGolpe("bom dia! tudo certo para quinta?", 0)).toBeNull();
  });

  it("acha troca de número, emprego e cidade", () => {
    const tipos = mudancasNoTexto("Troquei de número. Comecei a trabalhar na obra nova e me mudei para Cuiabá Grande").map((x) => x.tipo);
    expect(tipos).toEqual(["numero", "emprego", "cidade"]);
    expect(mudancasNoTexto("bom dia")).toEqual([]);
  });
});

describe("webhook de saída", () => {
  const dns = (ips: string[]) => async () => ips.map((address) => ({ address }));

  it("aceita só https e endereço público", async () => {
    expect(await urlRecusada("https://hooks.exemplo.com/teo", dns(["93.184.216.34"]))).toBeNull();
    expect(await urlRecusada("http://hooks.exemplo.com/teo", dns(["93.184.216.34"]))).toMatch(/https/);
    expect(await urlRecusada("https://localhost/x")).toMatch(/público/);
    expect(await urlRecusada("https://api:3100/x")).toMatch(/público/);
    expect(await urlRecusada("https://10.0.0.5/x")).toMatch(/privada/);
    expect(await urlRecusada("https://169.254.169.254/latest")).toMatch(/privada/);
    // Nome público que resolve para a rede interna (o truque do DNS) também cai.
    expect(await urlRecusada("https://interno.exemplo.com/x", dns(["172.18.0.4"]))).toMatch(/privada/);
    expect(await urlRecusada("https://user:senha@exemplo.com/x", dns(["93.184.216.34"]))).toMatch(/senha/);
  });

  it("assina o corpo com HMAC", () => {
    expect(assinar("{}", "s")).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(assinar("{}", "s")).not.toBe(assinar("{ }", "s"));
  });
});

describe("links temporários de arquivo", () => {
  it("o link vale até o prazo, só com o mesmo segredo e sem alteração", () => {
    const agora = Date.now();
    const t = assinarLink("segredo-x", "b", "3EB0ABC", 15, agora);
    expect(conferirLink("segredo-x", t, agora + 60_000)).toEqual({ tipo: "b", ref: "3EB0ABC" });
    expect(conferirLink("segredo-x", t, agora + 16 * 60_000)).toBeNull();
    expect(conferirLink("outro", t, agora)).toBeNull();
    expect(conferirLink("segredo-x", t.replace(".b", ".e").replace(/^b/, "e"), agora)).toBeNull();
  });

  it("monta a pasta com o contato e o tipo, sem deixar o nome abrir pasta", () => {
    expect(montarCaminho("Teo/{contato}/{tipo}", { contato: "Bruno / Obra", tipo: "documento" })).toBe("Teo/Bruno Obra/documento");
    expect(montarCaminho("/Clientes//{contato}/", { contato: "Ana" })).toBe("Clientes/Ana");
  });
});

describe("permissão da conexão no MCP", () => {
  const deps = { db: {} as Db, dono: "Lucas", fuso: "America/Sao_Paulo", envio: { evolution: {} as never, avisar: async () => {} } };
  const nomes = async (permissao: "ler" | "rascunhar" | "enviar") =>
    ((await tratarMcp({ jsonrpc: "2.0", id: 1, method: "tools/list" }, deps, permissao)) as any).result.tools.map((t: any) => t.name) as string[];

  it("ler só lê; rascunhar prepara sem enviar; enviar tem tudo", async () => {
    const ler = await nomes("ler");
    expect(ler).toContain("ler_conversa");
    expect(ler).not.toContain("preparar_mensagem");
    expect(ler).not.toContain("vigiar_conversa");
    const rascunhar = await nomes("rascunhar");
    expect(rascunhar).toContain("preparar_mensagem");
    expect(rascunhar).toContain("vigiar_conversa");
    expect(rascunhar).not.toContain("enviar_rascunho");
    expect(rascunhar).not.toContain("configurar_webhook");
    const enviar = await nomes("enviar");
    expect(enviar).toContain("enviar_rascunho");
    expect(enviar).toContain("configurar_webhook");
  });

  it("ferramenta fora da permissão não roda", async () => {
    const r = (await tratarMcp({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "enviar_rascunho", arguments: { id: 1 } } }, deps, "ler")) as any;
    expect(r.error.code).toBe(-32602);
  });
});

describe.skipIf(!URL_TESTE)("vigia na chegada das mensagens", () => {
  let db: Db;
  let seq = 0;
  let avisos: string[] = [];
  const DONO = "5551900000000@s.whatsapp.net";
  const BRUNO = "5551922222222@s.whatsapp.net";
  const base = () => ({ db, fuso: "America/Sao_Paulo", avisar: async (t: string) => void avisos.push(t) });

  const msg = (chat: string, texto: string, o: { deMim?: boolean; nome?: string } = {}) =>
    ingerir(
      {
        event: "Message",
        data: {
          Info: { ID: `V${++seq}`, Chat: chat, Sender: o.deMim ? DONO : chat, PushName: o.nome ?? "Bruno", IsFromMe: !!o.deMim, IsGroup: false, Timestamp: new Date().toISOString() },
          Message: { conversation: texto },
        },
      },
      { db, jidsDoDono: new Set([DONO]), aoComando: async () => {}, aoChegar: (c, m) => aoChegarMensagem(base(), c, m) },
    );
  // A chegada avisa em segundo plano: espera o aviso aparecer.
  const esperar = async () => {
    for (let i = 0; i < 50 && !avisos.length; i++) await new Promise((r) => setTimeout(r, 20));
  };

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    avisos = [];
    await db.query("TRUNCATE contatos, mensagens, vigias, mudancas, alertas, anexos, rascunhos, estado, acoes_agente RESTART IDENTITY CASCADE");
    for (let i = 0; i < 5; i++) await msg(BRUNO, `conversa antiga ${i}`);
    await new Promise((r) => setTimeout(r, 50));
    avisos = [];
  });

  it("avisa quando a conversa vigiada responde, uma vez, e fecha o vigia", async () => {
    await vigiarConversa(db, BRUNO, { origem: "agente", horas: 24, motivo: "a proposta assinada" });
    await msg(BRUNO, "segue a proposta assinada");
    await esperar();
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/Bruno\* respondeu \(a proposta assinada\)/);
    expect(await vigiasAbertos(db)).toHaveLength(0);
    avisos = [];
    await msg(BRUNO, "mais uma");
    await new Promise((r) => setTimeout(r, 80));
    expect(avisos).toHaveLength(0);
  });

  it("pessoa importante avisa a qualquer mensagem, sem repetir em sequência", async () => {
    await db.query("UPDATE contatos SET importancia = 'importante' WHERE jid = $1", [BRUNO]);
    await msg(BRUNO, "oi, consegue me ligar?");
    await esperar();
    await msg(BRUNO, "é rápido");
    await new Promise((r) => setTimeout(r, 80));
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/⭐ \*Bruno\*/);
  });

  it("avisa golpe de número novo e não responde nada", async () => {
    const NOVO = "5551977777777@s.whatsapp.net";
    await msg(NOVO, "Oi, mudei de número! Me faz um pix urgente?", { nome: "Mãe" });
    await esperar();
    expect(avisos[0]).toMatch(/pode ser golpe/);
  });

  it("o vigia pedido pelo agente avisa quando vence; o do envio vence calado", async () => {
    await vigiarConversa(db, BRUNO, { origem: "agente", horas: 1, motivo: "o orçamento" });
    await vigiarConversa(db, BRUNO, { origem: "envio", horas: 1 });
    await db.query("UPDATE vigias SET expira_em = now() - interval '1 minute'");
    expect(await vigiasVencidos(base())).toBe(1);
    expect(avisos[0]).toMatch(/Bruno\* ainda não respondeu.*o orçamento/);
    expect(await vigiasVencidos(base())).toBe(0);
  });

  it("o vigia do envio é um por conversa: o novo renova o prazo", async () => {
    const a = await vigiarConversa(db, BRUNO, { origem: "envio", horas: 48 });
    const b = await vigiarConversa(db, BRUNO, { origem: "envio", horas: 48 });
    expect(b).toBe(a);
  });

  it("guarda a troca de nome no WhatsApp como mudança", async () => {
    await msg(BRUNO, "oi", { nome: "Bruno Costa" });
    await new Promise((r) => setTimeout(r, 80));
    const r = await db.query<{ descricao: string }>("SELECT descricao FROM mudancas");
    expect(r.rows.map((x) => x.descricao)).toContain('trocou o nome no WhatsApp de "Bruno" para "Bruno Costa"');
  });

  it("o anexo para enviar some depois de 30 minutos", async () => {
    await repo.criarAnexo(db, { nome: "a.pdf", mimetype: "application/pdf", dados: Buffer.from("x") });
    const velho = await repo.criarAnexo(db, { nome: "b.pdf", mimetype: "application/pdf", dados: Buffer.from("y") });
    await db.query("UPDATE anexos SET criado_em = now() - interval '31 minutes' WHERE id = $1", [velho]);
    expect(await limparAnexos(db)).toBe(1);
    expect(await repo.descreverAnexo(db, velho)).toBeNull();
  });

  it("o anexo de envio agendado espera a hora marcada, e desagendado volta aos 30 minutos", async () => {
    await msg(BRUNO, "oi");
    const anexo = await repo.criarAnexo(db, { nome: "prancha.pdf", mimetype: "application/pdf", dados: Buffer.from("p") });
    const rasc = await repo.criarRascunho(db, BRUNO, "segue a prancha", "teste", anexo);
    await db.query("UPDATE anexos SET criado_em = now() - interval '6 hours' WHERE id = $1", [anexo]);
    await db.query("UPDATE rascunhos SET envio_dono_em = now() + interval '1 hour' WHERE id = $1", [rasc.id]);
    expect(await limparAnexos(db)).toBe(0);
    expect(await repo.descreverAnexo(db, anexo)).not.toBeNull();
    await db.query("UPDATE rascunhos SET envio_dono_em = NULL WHERE id = $1", [rasc.id]);
    expect(await limparAnexos(db)).toBe(1);
  });

  it("estilo_com mostra só o que o dono digitou, e o agente deixa registro do que muda", async () => {
    await msg(BRUNO, "fala meu velho, amanhã passo aí", { deMim: true });
    // Mensagem que saiu pelo Teo não ensina o tom.
    await db.query("INSERT INTO rascunhos (chat_jid, texto, pedido, status, mensagem_id) VALUES ($1, $2, 't', 'enviado', 'TEO1')", [BRUNO, "Oi Bruno, segue o orçamento."]);
    await db.query("INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ('TEO1', $1, TRUE, 'texto', 'Oi Bruno, segue o orçamento.', now())", [BRUNO]);
    const deps = { db, dono: "Lucas", fuso: "America/Sao_Paulo", envio: { evolution: {} as never, avisar: async () => {} } };
    const r = (await tratarMcp({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "estilo_com", arguments: { contato: BRUNO } } }, deps)) as any;
    expect(r.result.content[0].text).toContain("fala meu velho, amanhã passo aí");
    expect(r.result.content[0].text).not.toContain("segue o orçamento");
    expect(r.result.content[1].text).toMatch(/terceiros/);
    await tratarMcp({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "definir_importancia", arguments: { contato: BRUNO, nivel: "importante" } } }, deps, "rascunhar");
    const acoes = await db.query<{ ferramenta: string; permissao: string }>("SELECT ferramenta, permissao FROM acoes_agente");
    expect(acoes.rows).toEqual([{ ferramenta: "definir_importancia", permissao: "rascunhar" }]);
  });

  it("search e fetch no formato do ChatGPT", async () => {
    const deps = { db, dono: "Lucas", fuso: "America/Sao_Paulo", linkPublico: "https://teo.exemplo" };
    const lista = (await tratarMcp({ jsonrpc: "2.0", id: 1, method: "tools/list" }, deps, "ler")) as any;
    const busca = lista.result.tools.find((t: any) => t.name === "search");
    expect(busca.annotations.readOnlyHint).toBe(true);
    expect(busca.outputSchema.properties.results).toBeTruthy();
    const r = (await tratarMcp({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search", arguments: { query: "conversa antiga" } } }, deps, "ler")) as any;
    const { results } = JSON.parse(r.result.content[0].text);
    expect(results[0]).toEqual({ id: `conversa:${BRUNO}`, title: expect.stringContaining("Bruno"), url: expect.stringMatching(/^https:\/\/teo\.exemplo\//) });
    const f = (await tratarMcp({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "fetch", arguments: { id: results[0].id } } }, deps, "ler")) as any;
    expect(f.result.structuredContent).toMatchObject({ id: results[0].id, title: "Conversa com Bruno" });
    expect(f.result.structuredContent.text).toContain("conversa antiga 4");
  });

  it("webhook recusa endereço interno e desliga com vazio", async () => {
    expect(await configurarWebhook(db, "https://localhost/x")).toEqual({ ok: false, motivo: "o endereço precisa ser público" });
    expect(await configurarWebhook(db, "")).toEqual({ ok: true, segredo: null });
  });
});
