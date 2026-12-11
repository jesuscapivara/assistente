/**
 * Multi WhatsApp F3 (09/12/2026): letra do perfil nos ids, horário de silêncio por número e a
 * conversa entre os números do próprio dono. A parte com banco usa DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ambienteDoAssistente, assinaturaDaConta, type Assistente } from "../src/assistentes.js";
import { outrosDonos } from "../src/config.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { ingerir } from "../src/ingestao.js";
import { dentroDaJanela, gravarJanela, janelaEmTexto, lerJanela, segurarAviso, soltarAvisos, validarJanela } from "../src/janela_envio.js";
import { pareceAvisoDoTeo } from "../src/ingestao.js";
import { comLetra, idSemLetra, perfilDoAmbiente, semLetra } from "../src/perfil.js";
import * as repo from "../src/repo.js";
import { MAX_FRIOS_DIA, motivoDeDisparo } from "../src/anti_disparo.js";

const SP = "America/Sao_Paulo";
const EMPRESA = perfilDoAmbiente({ TEO_PERFIL_LETRA: "E", TEO_PERFIL_NOME: "Empresa", TEO_PERFIS: 2 });
const SOZINHO = perfilDoAmbiente({ TEO_PERFIL_LETRA: "P", TEO_PERFIS: 1 });
/** 2026-12-09 é quarta-feira. */
const quarta = (h: number) => new Date(`2026-12-09T${String(h).padStart(2, "0")}:30:00-03:00`);
const sabado = (h: number) => new Date(`2026-12-12T${String(h).padStart(2, "0")}:30:00-03:00`);

describe("letra do perfil nos ids", () => {
  it("com um número só, nada muda", () => {
    const t = "✉️ Rascunho #12 para *Ana*:\n\noi\n\n`ok 12` envia · `ajusta 12 <o quê>` · `descarta 12`";
    expect(comLetra(t, SOZINHO)).toBe(t);
    expect(idSemLetra("ok 12", SOZINHO)).toBeNull();
  });

  it("com dois, o rodapé e os #N ganham a letra; fala de terceiro citada fica", () => {
    const t = "✉️ Rascunho #12 para *Ana*:\n\nmanda 3 orçamentos\n\n`ok 12` envia · `ajusta 12 <o quê>` · `descarta 12`";
    expect(comLetra(t, EMPRESA)).toBe("✉️ Rascunho #E12 para *Ana*:\n\nmanda 3 orçamentos\n\n`ok E12` envia · `ajusta E12 <o quê>` · `descarta E12`");
    expect(comLetra("Respondo *Ana* em 5 min:\n\noi\n\n_veta 7 · ok 7 (manda já) · ajusta 7 <o quê>_", EMPRESA)).toContain("_veta E7 · ok E7 (manda já) · ajusta E7 <o quê>_");
  });

  it("tira a própria letra, recusa a de outro perfil e pergunta no id sem letra", () => {
    expect(semLetra("ok E12", EMPRESA)).toEqual({ texto: "ok 12" });
    expect(semLetra("ajusta e12 mais curto", EMPRESA)).toEqual({ texto: "ajusta 12 mais curto" });
    expect(semLetra("ok P12", EMPRESA)).toEqual({ outra: "P" });
    expect(idSemLetra("ok 12", EMPRESA)).toBe("12");
    expect(idSemLetra("ok, pode mandar", EMPRESA)).toBeNull();
    // A conferência de ambíguo é no que o dono escreveu: com a letra, nunca pergunta (bug de 09/12/2026,
    // em que "feito E999" virava "feito 999" antes da conferência e o número E perguntava "de qual?").
    expect(idSemLetra("feito E999", EMPRESA)).toBeNull();
    // Volta e ida: o que o Teo escreveu é lido de novo igual.
    const aviso = comLetra("`ok 5` envia · `ajusta 5 <o quê>` · `descarta 5`", EMPRESA);
    expect(semLetra(aviso, EMPRESA)).toEqual({ texto: "`ok 5` envia · `ajusta 5 <o quê>` · `descarta 5`" });
  });
});

describe("rodapé com letra no grupo", () => {
  it("o aviso do Teo com id de perfil continua reconhecido", () => {
    expect(pareceAvisoDoTeo("[Empresa] ✉️ Rascunho #E12\n\n`ok E12` envia · `ajusta E12 <o quê>` · `descarta E12`")).toBe(true);
    expect(pareceAvisoDoTeo("⏰ ligar\n_feito E3 · ignora E3_")).toBe(true);
  });
});

describe("horário de silêncio por número", () => {
  it("valida e só estreita as 8h às 21h", () => {
    expect(validarJanela({ hora_inicio: 7, hora_fim: 18, dias: [1] })).toMatch(/antes das 8h/);
    expect(validarJanela({ hora_inicio: 18, hora_fim: 9, dias: [1] })).toMatch(/antes da hora de fim/);
    expect(validarJanela({ hora_inicio: 8, hora_fim: 18, dias: [] })).toMatch(/um dia/);
    expect(validarJanela({ hora_inicio: 8, hora_fim: 18, dias: [5, 1, 3, 2, 4] })).toEqual({ hora_inicio: 8, hora_fim: 18, dias: [1, 2, 3, 4, 5] });
  });

  it("confere hora e dia no fuso do dono", () => {
    const expediente = { hora_inicio: 8, hora_fim: 18, dias: [1, 2, 3, 4, 5] };
    expect(dentroDaJanela(quarta(10), SP, expediente)).toBe(true);
    expect(dentroDaJanela(quarta(19), SP, expediente)).toBe(false);
    expect(dentroDaJanela(sabado(10), SP, expediente)).toBe(false);
    // Sem janela gravada, vale a regra fixa.
    expect(dentroDaJanela(quarta(20), SP)).toBe(true);
    expect(dentroDaJanela(quarta(22), SP)).toBe(false);
    expect(janelaEmTexto(expediente)).toBe("das 8h às 18h, seg a sex");
  });
});

describe("ambiente do processo", () => {
  it("leva o perfil e os outros números da conta", () => {
    const cofre = { decifrar: (x: string) => x, cifrar: (x: string) => x, derivar: () => "d" } as never;
    const a = {
      id: "a1", user_id: "u", nome: "Lucas Rossetti", numero: "5565999990000", esquema: "a_000000000001", senha_db: "s",
      token_instancia: "t", webhook_token: "w", instancia: "i", porta: 4001, estado: "conectado",
      perfil_nome: "Empresa", perfil_letra: "E", perfil_cor: "perfil-2", principal: false, ordem: 1,
    } as Assistente;
    const irmaos = [{ id: "a0", numero: "5565988880000", perfil_letra: "P" }];
    const env = ambienteDoAssistente(a, { cofre, urlDoBanco: "postgres://x@h/db", evolutionUrl: "http://e", hostInterno: "h" }, {}, [], "duo", false, undefined, irmaos);
    expect(env).toMatchObject({ TEO_PERFIL_ID: "a1", TEO_PERFIL_LETRA: "E", TEO_PERFIL_NOME: "Empresa", TEO_PERFIS: "2", TEO_OUTROS_DONOS: "5565988880000" });
    expect([...outrosDonos(env)]).toEqual(["5565988880000@s.whatsapp.net"]);
    expect(assinaturaDaConta(irmaos)).not.toBe(assinaturaDaConta([]));
  });
});

const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("travas no banco", () => {
  let db: Db;
  const ANA = "5565911112222@s.whatsapp.net";
  const PESSOAL = "5565988880000";

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    await db.query("DELETE FROM janela_envio");
    await db.query("DELETE FROM rascunhos");
  });

  async function rascunhoDaAna(): Promise<number> {
    await repo.garantirContato(db, ANA, { grupo: false });
    const id = (await repo.criarRascunho(db, ANA, "oi Ana", "teste")).id;
    await db.query("UPDATE rascunhos SET risco = 'baixo' WHERE id = $1", [id]);
    return id;
  }

  it("o envio automático respeita o horário de silêncio do número no próprio UPDATE", async () => {
    await gravarJanela(db, { hora_inicio: 8, hora_fim: 18, dias: [1, 2, 3, 4, 5] });
    expect(await lerJanela(db)).toEqual({ hora_inicio: 8, hora_fim: 18, dias: [1, 2, 3, 4, 5] });
    const auto = (agora: Date) => ({ padrao: 3, nivelMinimo: 3 as const, agendado: false, agora, fuso: SP });
    const id = await rascunhoDaAna();
    expect(await repo.reservarEnvio(db, id, auto(quarta(19)))).toBeNull();
    expect(await repo.reservarEnvio(db, id, auto(sabado(10)))).toBeNull();
    expect(await repo.reservarEnvio(db, id, auto(quarta(10)))).not.toBeNull();
    // O ok do dono (sem `auto`) não passa pela janela.
    const outro = await rascunhoDaAna();
    expect(await repo.reservarEnvio(db, outro)).not.toBeNull();
  });

  it("aviso ao dono espera o horário de silêncio e sai num resumo; resposta a pedido recente passa", async () => {
    await db.query("DELETE FROM avisos_segurados; DELETE FROM dialogo");
    // Sem janela gravada, nada espera.
    expect(await segurarAviso(db, "💬 Ana respondeu", "", quarta(23), SP)).toBe(false);
    await gravarJanela(db, { hora_inicio: 8, hora_fim: 18, dias: [1, 2, 3, 4, 5] });
    expect(await segurarAviso(db, "💬 Ana respondeu", "", quarta(19), SP)).toBe(true);
    expect(await segurarAviso(db, "⏰ lembrete", "", quarta(20), SP)).toBe(true);
    expect(await soltarAvisos(db, quarta(21), SP)).toBeNull();
    const resumo = await soltarAvisos(db, new Date("2026-12-10T08:05:00-03:00"), SP);
    expect(resumo).toContain("2 avisos");
    expect(resumo).toContain("💬 Ana respondeu");
    expect(await soltarAvisos(db, new Date("2026-12-10T08:06:00-03:00"), SP)).toBeNull();
    // O dono acabou de escrever: a resposta é dele, sai na hora.
    await repo.registrarFala(db, "dono", "quem me escreveu?");
    expect(await segurarAviso(db, "Ninguém novo.", "", new Date(), SP)).toBe(false);
  });

  it("anti-disparo soma o que os outros números da conta mandaram (F6)", async () => {
    const BIA = "5565944445555@s.whatsapp.net";
    await repo.garantirContato(db, BIA, { grupo: false });
    const modelo = "Olá! Temos uma promoção especial de fim de ano para você, aproveite hoje mesmo.";
    // Sozinho, este número não mandou nada parecido: passa.
    expect(await motivoDeDisparo(db, BIA, modelo)).toBeNull();
    // Os outros números já mandaram o mesmo texto para 3 conversas: o disparo dividido é barrado.
    const fora = { conversas: ["5565900000001", "5565900000002", "5565900000003"], frios: 0 };
    expect(await motivoDeDisparo(db, BIA, modelo, undefined, fora)).toMatch(/disparo em massa/);
    // A mesma pessoa no outro número não conta como outra conversa.
    expect(await motivoDeDisparo(db, BIA, modelo, undefined, { conversas: ["5565944445555", "5565900000001"], frios: 0 })).toBeNull();
    // Gente que nunca escreveu: os frios dos outros números entram na conta do dia.
    expect(await motivoDeDisparo(db, BIA, "Oi, tudo bem?", undefined, { conversas: [], frios: MAX_FRIOS_DIA })).toMatch(/nunca escreveram/);
  });

  it("no grupo 🤖 Teo, o outro número do dono manda comando; um estranho, não (F9)", async () => {
    const GRUPO = "120363000000000001@g.us";
    const comandos: string[] = [];
    const deps = {
      db,
      jidsDoDono: new Set(["5565999990000@s.whatsapp.net", GRUPO]),
      outrosDonos: new Set(["5547900000025@s.whatsapp.net", "99887766554433@lid"]),
      aoComando: async (t: string) => void comandos.push(t),
    };
    const noGrupo = (id: string, sender: string, texto: string) => ({
      event: "Message",
      data: { Info: { ID: id, Chat: GRUPO, Sender: sender, IsFromMe: false, IsGroup: true, PushName: "x", Timestamp: new Date().toISOString() }, Message: { conversation: texto } },
    });
    // Pelo LID, com o aparelho no endereço (":7"), como o grupo manda.
    expect(await ingerir(noGrupo("G1", "99887766554433:7@lid", "feito E3"), deps)).toBe("comando");
    expect(await ingerir(noGrupo("G2", "5565911112222@s.whatsapp.net", "ok 12"), deps)).toBe("ignorado");
    expect(comandos).toEqual(["feito E3"]);
  });

  it("a conversa entre os números do próprio dono não vira contato", async () => {
    const evento = {
      event: "Message",
      data: { Info: { ID: "M1", Chat: `${PESSOAL}@s.whatsapp.net`, Sender: `${PESSOAL}@s.whatsapp.net`, IsFromMe: false, IsGroup: false, PushName: "Lucas", Timestamp: new Date().toISOString() }, Message: { conversation: "oi do pessoal" } },
    };
    const deps = { db, jidsDoDono: new Set(["5565999990000@s.whatsapp.net"]), outrosDonos: new Set([`${PESSOAL}@s.whatsapp.net`]), aoComando: async () => undefined };
    expect(await ingerir(evento, deps)).toBe("ignorado");
    expect((await db.query("SELECT 1 FROM mensagens WHERE chat_jid = $1", [`${PESSOAL}@s.whatsapp.net`])).rowCount).toBe(0);
    // Sem a lista, a mesma mensagem é gravada (o filtro é só dos números do dono).
    expect(await ingerir({ ...evento, data: { ...evento.data, Info: { ...evento.data.Info, ID: "M2" } } }, { ...deps, outrosDonos: new Set() })).toBe("gravado");
  });
});
