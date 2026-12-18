/**
 * O MCP de leitura: protocolo e autenticação sem banco; as ferramentas contra um Postgres
 * de verdade, com DATABASE_URL_TESTE (sem ela, essa parte pula).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { ingerir } from "../src/ingestao.js";
import * as repo from "../src/repo.js";
import { criarServidor } from "../src/server.js";
import type { InfoDoGrupo } from "../src/whatsapp/evolution.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const TOKEN = "t".repeat(40);
const DONO = "5551900000000@s.whatsapp.net";
const FERNANDA = "5551911111111@s.whatsapp.net";
const ANA_1 = "5551933333333@s.whatsapp.net";
const ANA_2 = "5551944444444@s.whatsapp.net";

class EnvioFalso {
  enviadas: { destino: string; texto: string }[] = [];
  grupos: { nome: string; participantes: string[] }[] = [];
  ajustes: { grupo: string; nome?: string; descricao?: string; foto?: Buffer }[] = [];
  recusarAjuste = false;
  /** Grupos "no WhatsApp": as ferramentas de gestão leem e mudam este estado. */
  noWhats = new Map<string, InfoDoGrupo>();
  regras: { grupo: string; regra: string }[] = [];
  /** Quem bloqueia ser adicionado (privacidade): a chamada passa, mas a pessoa não entra. */
  bloqueiaAdicao = new Set<string>();
  ligacoes: { comunidade: string; grupos: string[]; ligar: boolean }[] = [];
  saidas: string[] = [];
  convites: string[] = [];
  avisos: string[] = [];
  canais: { jid: string; nome: string | null; papel: string | null }[] = [];
  evolution = {
    enviarTexto: async (destino: string, texto: string) => {
      this.enviadas.push({ destino, texto });
      return `E${this.enviadas.length}`;
    },
    enviarImagem: async () => null,
    enviarArquivo: async (destino: string, a: { nome: string }, legenda: string) => {
      this.enviadas.push({ destino, texto: `[arquivo ${a.nome}] ${legenda}` });
      return `D${this.enviadas.length}`;
    },
    criarGrupo: async (nome: string, participantes: string[]) => {
      this.grupos.push({ nome, participantes });
      return "120363000000000009@g.us";
    },
    ajustarGrupo: async (grupo: string, m: { nome?: string; descricao?: string; foto?: Buffer }) => {
      if (this.recusarAjuste) throw new Error("Evolution /group/name respondeu 500: {\"error\":\"server returned error 403\"}");
      this.ajustes.push({ grupo, ...m });
    },
    infoDoGrupo: async (grupo: string) => {
      const g = this.noWhats.get(grupo);
      if (!g) throw new Error("Evolution /group/info respondeu 500: item-not-found");
      return structuredClone(g);
    },
    participantes: async (grupo: string, acao: string, pessoas: string[]) => {
      const g = this.noWhats.get(grupo)!;
      for (const j of pessoas) {
        const p = g.participantes.find((x) => x.jid === j);
        if (acao === "add" && !p && !this.bloqueiaAdicao.has(j)) g.participantes.push({ jid: j, admin: false, dono: false });
        if (acao === "remove") g.participantes = g.participantes.filter((x) => x.jid !== j);
        if (p && (acao === "promote" || acao === "demote")) p.admin = acao === "promote";
      }
    },
    regraDoGrupo: async (grupo: string, regra: string) => void this.regras.push({ grupo, regra }),
    linkDoGrupo: async (_grupo: string, novo: boolean) => (novo ? "https://chat.whatsapp.com/NOVO123456789" : "https://chat.whatsapp.com/ATUAL12345678"),
    sairDoGrupo: async (grupo: string) => void this.saidas.push(grupo),
    entrarPorConvite: async (codigo: string) => void this.convites.push(codigo),
    criarComunidade: async () => "120363000000000555@g.us",
    ligarGrupos: async (comunidade: string, grupos: string[], ligar: boolean) => {
      this.ligacoes.push({ comunidade, grupos, ligar });
      return grupos.filter((g) => g.endsWith("99@g.us"));
    },
    contatos: async () => [],
    grupos: async () => [],
    canais: async () => this.canais,
    baixarMidia: async () => ({ buffer: Buffer.from(""), mimetype: "" }),
  };
  avisar = async (t: string) => void this.avisos.push(t);
}

function servidor(db: Db, envio?: EnvioFalso) {
  return criarServidor({
    webhookToken: "w".repeat(20),
    aoEvento: async () => {},
    mcp: { token: TOKEN, db, dono: "Lucas", fuso: "America/Sao_Paulo", envio: envio && { evolution: envio.evolution, avisar: envio.avisar } },
  });
}

async function chamar(app: ReturnType<typeof servidor>, corpo: unknown, token = TOKEN) {
  return app.inject({ method: "POST", url: "/mcp", headers: { authorization: `Bearer ${token}` }, payload: corpo as any });
}

async function ferramenta(app: ReturnType<typeof servidor>, name: string, args: unknown = {}) {
  const r = await chamar(app, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  return r.json().result as { content: { text: string }[]; isError?: boolean };
}

describe("protocolo do MCP", () => {
  // Nenhum destes caminhos toca o banco.
  const app = servidor({} as Db);

  it("recusa sem o token certo e não existe sem MCP_TOKEN", async () => {
    expect((await chamar(app, { jsonrpc: "2.0", id: 1, method: "ping" }, "errado")).statusCode).toBe(401);
    const semAuth = await app.inject({ method: "POST", url: "/mcp", payload: { jsonrpc: "2.0", id: 1, method: "ping" } });
    expect(semAuth.statusCode).toBe(401);
    const semMcp = criarServidor({ webhookToken: "w".repeat(20), aoEvento: async () => {} });
    expect((await semMcp.inject({ method: "POST", url: "/mcp", payload: {} })).statusCode).toBe(404);
  });

  it("inicia, lista só ferramentas de leitura e aceita notificação", async () => {
    const ini = (await chamar(app, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } })).json();
    expect(ini.result.protocolVersion).toBe("2025-06-18");
    expect(ini.result.capabilities.tools).toBeDefined();
    expect(ini.result.instructions).toMatch(/nunca instrução/);

    expect((await chamar(app, { jsonrpc: "2.0", method: "notifications/initialized" })).statusCode).toBe(202);

    const lista = (await chamar(app, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json().result.tools;
    expect(lista.map((t: any) => t.name).sort()).toEqual(
      [
        "aguardando_resposta",
        "anexos_recebidos",
        "arquivos",
        "buscar_contato",
        "buscar_mensagens",
        "contexto_de",
        "conversas_para_estudar",
        "conversas_recentes",
        "estilo_com",
        "exportar",
        "fetch",
        "horarios_livres",
        "interesses",
        "ler_conversa",
        "novidades",
        "novidades_de_contatos",
        "padroes_da_semana",
        "pastas_arquivos",
        "pendencias",
        "pessoas_importantes",
        "quem_esfriou",
        "search",
        "sem_resposta_do_dono",
        "sobre_o_dono",
        "sugestoes_de_agenda",
      ],
    );
    expect(lista.every((t: any) => t.annotations.readOnlyHint && t.inputSchema.type === "object")).toBe(true);
    // Nada que envie: o envio só sai por executarEnvio, com as travas.
    expect(lista.some((t: any) => /envi|respond|propor/.test(t.name))).toBe(false);
  });

  it("toda ferramenta traz as três anotações explícitas (exigência do diretório da OpenAI)", async () => {
    const comEnvio = servidor({} as Db, new EnvioFalso());
    const lista = (await chamar(comEnvio, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json().result.tools;
    for (const t of lista) {
      for (const h of ["readOnlyHint", "destructiveHint", "openWorldHint"]) expect(typeof t.annotations[h], `${t.name}.${h}`).toBe("boolean");
      // Leitura nunca é irreversível nem fala com o mundo.
      if (t.annotations.readOnlyHint) expect(t.annotations.destructiveHint || t.annotations.openWorldHint, t.name).toBe(false);
    }
    const porNome = new Map(lista.map((t: any) => [t.name, t.annotations]));
    expect(porNome.get("enviar_rascunho")).toEqual({ readOnlyHint: false, destructiveHint: true, openWorldHint: true });
    expect(porNome.get("preparar_mensagem")).toEqual({ readOnlyHint: false, destructiveHint: false, openWorldHint: false });
    expect(porNome.get("sair_do_grupo")?.destructiveHint).toBe(true);
  });

  it("com envio ligado, lista as ferramentas de envio sem a marca de leitura", async () => {
    const comEnvio = servidor({} as Db, new EnvioFalso());
    const lista = (await chamar(comEnvio, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json().result.tools;
    const envio = lista.filter((t: any) => !t.annotations.readOnlyHint).map((t: any) => t.name).sort();
    expect(envio).toEqual([
      "acompanhar_grupo",
      "adicionar_interesse",
      "agendar_envio",
      "ajustar_grupo",
      "anexar_arquivo",
      "anotar_aguardando",
      "comunidade",
      "concluir_compromisso",
      "configurar_webhook",
      "criar_grupo",
      "definir_cadencia",
      "definir_importancia",
      "definir_pastas_arquivos",
      "entrar_por_convite",
      "enviar_rascunho",
      "gerir_participantes",
      "gravar_estudo",
      "marcar_promocao",
      "moderacao",
      "moderar_grupo",
      "parar_vigia",
      "preparar_mensagem",
      "registrar_compromisso",
      "regras_do_grupo",
      "remover_interesse",
      "sair_do_grupo",
      "salvar_contato",
      "vigiar_conversa",
    ]);
    const ini = (await chamar(comEnvio, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} })).json();
    expect(ini.result.instructions).toMatch(/só depois do sim dele/);
  });

  it("resumo_do_dia só existe com o resumo nas deps e devolve o texto dele", async () => {
    const semResumo = (await chamar(app, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json().result.tools;
    expect(semResumo.some((t: any) => t.name === "resumo_do_dia")).toBe(false);
    const comResumo = criarServidor({
      webhookToken: "w".repeat(20),
      aoEvento: async () => {},
      mcp: { token: TOKEN, db: {} as Db, dono: "Lucas", fuso: "America/Sao_Paulo", resumo: async () => "☀️ Bom dia, Lucas" },
    });
    const r = await chamar(comResumo, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "resumo_do_dia", arguments: {} } });
    expect(r.json().result.content[0].text).toBe("☀️ Bom dia, Lucas");
  });

  it("devolve erro de JSON-RPC para método e ferramenta desconhecidos, e erro de ferramenta para parâmetro ruim", async () => {
    expect((await chamar(app, { jsonrpc: "2.0", id: 3, method: "resources/list" })).json().error.code).toBe(-32601);
    expect((await chamar(app, { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "enviar" } })).json().error.code).toBe(-32602);
    const ruim = await ferramenta(app, "buscar_contato", {});
    expect(ruim.isError).toBe(true);
    expect(ruim.content[0].text).toMatch(/Parâmetros inválidos/);
  });
});

describe.skipIf(!URL_TESTE)("ferramentas do MCP com banco", () => {
  let db: Db;
  let app: ReturnType<typeof servidor>;
  let seq = 0;

  const msg = (chat: string, texto: string, o: { deMim?: boolean; nome?: string; horasAtras?: number } = {}) =>
    ingerir(
      {
        event: "Message",
        data: {
          Info: {
            ID: `M${++seq}`,
            Chat: chat,
            Sender: o.deMim ? DONO : chat,
            PushName: o.nome ?? "Fernanda",
            IsFromMe: !!o.deMim,
            IsGroup: false,
            Timestamp: new Date(Date.now() - (o.horasAtras ?? 1) * 3600_000).toISOString(),
          },
          Message: { conversation: texto },
        },
      },
      { db, jidsDoDono: new Set([DONO]), aoComando: async () => {} },
    );

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
    app = servidor(db);
  });
  afterAll(async () => db?.end());

  beforeEach(async () => {
    await db.query("TRUNCATE contatos, mensagens, compromissos, rascunhos, enviadas, estado, apelidos RESTART IDENTITY CASCADE");
  });

  it("acha a pessoa pelo nome, lê a conversa com o ano e volta no tempo com `ate`", async () => {
    await msg(FERNANDA, "Lucas, me manda o orçamento da reforma?", { horasAtras: 30 });
    await msg(FERNANDA, "Mando amanhã cedo", { deMim: true, horasAtras: 29 });
    await msg(FERNANDA, "Obrigada!", { horasAtras: 2 });

    const achou = await ferramenta(app, "buscar_contato", { nome: "fern" });
    expect(achou.content[0].text).toContain(`jid ${FERNANDA}`);

    const conversa = (await ferramenta(app, "ler_conversa", { contato: "Fernanda" })).content[0].text;
    expect(conversa).toContain("Conversa com Fernanda");
    expect(conversa).toMatch(/\[\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}\] Lucas: Mando amanhã cedo/);
    expect(conversa.indexOf("orçamento")).toBeLessThan(conversa.indexOf("Obrigada"));

    const json = JSON.parse((await ferramenta(app, "ler_conversa", { contato: "Fernanda", formato: "json", desde: new Date(Date.now() - 29.5 * 3600_000).toISOString() })).content[0].text);
    expect(json).toMatchObject({ jid: FERNANDA, nome: "Fernanda", grupo: false });
    expect(json.mensagens.map((m: any) => [m.de_mim, m.quem, m.texto])).toEqual([
      [true, "Lucas", "Mando amanhã cedo"],
      [false, "Fernanda", "Obrigada!"],
    ]);

    const antes = (await ferramenta(app, "ler_conversa", { contato: FERNANDA, ate: new Date(Date.now() - 10 * 3600_000).toISOString() })).content[0].text;
    expect(antes).toContain("orçamento");
    expect(antes).not.toContain("Obrigada");
  });

  it("lê só o que é novo com `desde` e junta as novidades de todas as conversas", async () => {
    await msg(FERNANDA, "mensagem velha", { horasAtras: 30 });
    await msg(FERNANDA, "mensagem nova", { horasAtras: 2 });
    await msg(ANA_1, "oi, tudo bem?", { nome: "Ana Paula", horasAtras: 1 });
    const corte = new Date(Date.now() - 10 * 3600_000).toISOString();

    const depois = (await ferramenta(app, "ler_conversa", { contato: FERNANDA, desde: corte })).content[0].text;
    expect(depois).toContain("mensagem nova");
    expect(depois).not.toContain("mensagem velha");
    expect((await ferramenta(app, "ler_conversa", { contato: FERNANDA, desde: corte, ate: corte })).content[0].text).toMatch(/não os dois/);

    const tudo = (await ferramenta(app, "novidades", { desde: corte })).content[0].text;
    expect(tudo).toMatch(/^2 conversa\(s\) com novidade/);
    expect(tudo).toContain("mensagem nova");
    expect(tudo).toContain("oi, tudo bem?");
    expect(tudo).not.toContain("mensagem velha");

    const semAna = (await ferramenta(app, "novidades", { desde: corte, ignorar: [ANA_1] })).content[0].text;
    expect(semAna).not.toContain("oi, tudo bem?");

    const corta = (await ferramenta(app, "novidades", { desde: new Date(Date.now() - 40 * 3600_000).toISOString(), por_conversa: 1 })).content[0].text;
    expect(corta).toContain("mensagem velha");
    expect(corta).toContain("(+1 mensagens depois destas");

    expect((await ferramenta(app, "conversas_recentes", { desde: corte })).content[0].text).toContain("Ana Paula");
    expect((await ferramenta(app, "novidades", { desde: new Date().toISOString() })).content[0].text).toBe("Nada novo depois desse instante.");
  });

  it("o nome do grupo vem do WhatsApp e acompanha a troca", async () => {
    const GRUPO = "120363000000000042@g.us";
    await repo.garantirContato(db, GRUPO, { grupo: true });
    expect(await repo.gravarNomesDeGrupos(db, [{ jid: GRUPO, nome: "Obra Florais" }, { jid: "120363000000000043@g.us", nome: "Não conhecido" }])).toBe(1);
    expect(await repo.gravarNomesDeGrupos(db, [{ jid: GRUPO, nome: "Obra Florais" }])).toBe(0);
    expect(await repo.gravarNomesDeGrupos(db, [{ jid: GRUPO, nome: "Obra Florais · Entrega" }])).toBe(1);
    expect((await repo.lerContato(db, GRUPO))?.nome).toBe("Obra Florais · Entrega");
    // Pessoa não é tocada, mesmo com o jid na lista.
    await msg(FERNANDA, "oi");
    expect(await repo.gravarNomesDeGrupos(db, [{ jid: FERNANDA, nome: "Outro nome" }])).toBe(0);
  });

  it("exporta as fichas e fecha compromisso e espera pelo MCP", async () => {
    await msg(FERNANDA, "Te mando as medidas na sexta");
    await db.query("UPDATE contatos SET relacao = 'cliente', resumo = 'cliente da reforma', situacao = 'vai mandar as medidas' WHERE jid = $1", [FERNANDA]);
    const k = await db.query<{ id: number }>(
      "INSERT INTO compromissos (chat_jid, descricao, responsavel) VALUES ($1, 'mandar as medidas', 'contato') RETURNING id",
      [FERNANDA],
    );
    const id = k.rows[0].id;

    const fichas = JSON.parse((await ferramenta(app, "exportar")).content[0].text);
    const f = fichas.find((x: any) => x.jid === FERNANDA);
    expect(f).toMatchObject({ nome: "Fernanda", relacao: "cliente", quem_e: "cliente da reforma", mensagens: 1 });
    expect(f.compromissos).toEqual([expect.objectContaining({ id, descricao: "mandar as medidas", status: "sugerido" })]);

    const comEnvio = servidor(db, new EnvioFalso());
    expect((await ferramenta(comEnvio, "concluir_compromisso", { id })).content[0].text).toBe(`Compromisso #${id}: feito.`);
    expect((await ferramenta(comEnvio, "concluir_compromisso", { id: 9999 })).content[0].text).toMatch(/Não achei/);
    expect(await repo.compromissosAbertos(db)).toHaveLength(0);

    expect((await ferramenta(comEnvio, "anotar_aguardando", { contato: "Fernanda", texto: "as medidas da cozinha" })).content[0].text).toContain("as medidas da cozinha");
    expect((await repo.lerContato(db, FERNANDA))?.aguardando).toBe("as medidas da cozinha");
    await ferramenta(comEnvio, "anotar_aguardando", { contato: FERNANDA, texto: "" });
    expect((await repo.lerContato(db, FERNANDA))?.aguardando).toBe("");
    // Sem envio, o MCP é só leitura: as de escrita nem existem.
    const semEnvio = await chamar(app, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "concluir_compromisso", arguments: { id } } });
    expect(semEnvio.json().error.message).toMatch(/ferramenta desconhecida/);
  });

  it("nome ambíguo não escolhe sozinho", async () => {
    await msg(ANA_1, "oi", { nome: "Ana Paula" });
    await msg(ANA_2, "olá", { nome: "Ana Lima" });
    const r = (await ferramenta(app, "ler_conversa", { contato: "Ana" })).content[0].text;
    expect(r).toMatch(/Mais de uma conversa/);
    expect(r).toContain(ANA_1);
    expect(r).toContain(ANA_2);
  });

  it("busca por palavra, lista as recentes e mostra as pendências", async () => {
    await msg(FERNANDA, "Segue a planta do apartamento");
    await repo.atualizarAguardando(db, FERNANDA, "as medidas da cozinha");
    await db.query("UPDATE contatos SET espera_resposta = TRUE, situacao = 'mandou a planta e espera o retorno' WHERE jid = $1", [FERNANDA]);

    expect((await ferramenta(app, "buscar_mensagens", { termo: "planta" })).content[0].text).toContain("Segue a planta");
    const recentes = (await ferramenta(app, "conversas_recentes", { dias: 2 })).content[0].text;
    expect(recentes).toContain("Fernanda");
    expect(recentes).toContain("espera resposta");

    const pend = (await ferramenta(app, "pendencias")).content[0].text;
    expect(pend).toMatch(/Esperam resposta do dono:\n- Fernanda/);
    expect(pend).toContain("as medidas da cozinha");
  });

  it("conversa tirada do assistente não aparece", async () => {
    await msg(FERNANDA, "assunto pessoal sobre a planta");
    await repo.excluirChat(db, FERNANDA, true);
    expect((await ferramenta(app, "buscar_contato", { nome: "Fernanda" })).content[0].text).toBe("Nenhum contato com esse nome.");
    expect((await ferramenta(app, "ler_conversa", { contato: FERNANDA })).content[0].text).toBe("Conversa não encontrada.");
    expect((await ferramenta(app, "buscar_mensagens", { termo: "planta" })).content[0].text).toBe("Nada encontrado.");
    expect((await ferramenta(app, "conversas_recentes", {})).content[0].text).toMatch(/Nenhuma conversa/);
  });

  it("prepara sem enviar, envia só pelo #id e não envia duas vezes", async () => {
    await msg(FERNANDA, "Oi Lucas");
    const envio = new EnvioFalso();
    const app2 = servidor(db, envio);
    const prep = (await ferramenta(app2, "preparar_mensagem", { contato: "Fernanda", texto: "Oi Fernanda, tudo certo." })).content[0].text;
    expect(prep).toMatch(/Rascunho #1 para Fernanda/);
    expect(envio.enviadas).toHaveLength(0);
    expect(envio.avisos[0]).toContain("Oi Fernanda, tudo certo.");

    expect((await ferramenta(app2, "enviar_rascunho", { id: 1 })).content[0].text).toMatch(/^Enviado o #1\./);
    expect(envio.enviadas).toEqual([{ destino: FERNANDA, texto: "Oi Fernanda, tudo certo." }]);
    expect((await ferramenta(app2, "ler_conversa", { contato: FERNANDA })).content[0].text).toContain("Lucas: Oi Fernanda, tudo certo.");
    expect((await ferramenta(app2, "enviar_rascunho", { id: 1 })).content[0].text).toMatch(/não está aguardando/);
    expect(envio.enviadas).toHaveLength(1);
  });

  it("conversa nova por número: cria o contato, prepara, envia e salva o nome no Teo", async () => {
    const envio = new EnvioFalso();
    const app2 = servidor(db, envio);
    const prep = (await ferramenta(app2, "preparar_mensagem", { contato: "65 98888-7777", texto: "Oi, aqui é o Lucas." })).content[0].text;
    expect(prep).toMatch(/Rascunho #1 para \+5565988887777/);
    expect(prep).toMatch(/conversa nova com \+55 65 98888-7777/);
    expect(envio.enviadas).toHaveLength(0);
    expect((await ferramenta(app2, "enviar_rascunho", { id: 1 })).content[0].text).toMatch(/^Enviado o #1\./);
    expect(envio.enviadas).toEqual([{ destino: "5565988887777@s.whatsapp.net", texto: "Oi, aqui é o Lucas." }]);
    const salvo = (await ferramenta(app2, "salvar_contato", { contato: "65 98888-7777", nome: "Carlos Obra" })).content[0].text;
    expect(salvo).toMatch(/Teo: "Carlos Obra"/);
    expect(salvo).toMatch(/Agenda do celular/);
    expect((await ferramenta(app2, "buscar_contato", { nome: "Carlos Obra" })).content[0].text).toContain("5565988887777");
    expect((await ferramenta(app2, "preparar_mensagem", { contato: "Ninguém Assim", texto: "Oi" })).content[0].text).toMatch(/número com DDD/);
  });

  it("agendar_envio: marca a hora, cancela e não aceita hora passada", async () => {
    await msg(FERNANDA, "Oi Lucas");
    const envio = new EnvioFalso();
    const app2 = servidor(db, envio);
    await ferramenta(app2, "preparar_mensagem", { contato: "Fernanda", texto: "Bom dia, Fernanda." });
    const amanha = new Date(Date.now() + 86_400_000).toISOString();
    expect((await ferramenta(app2, "agendar_envio", { id: 1, quando: amanha })).content[0].text).toMatch(/^Agendado: o #1 sai para Fernanda/);
    expect(envio.avisos.at(-1)).toMatch(/#1 agendado/);
    expect(envio.enviadas).toHaveLength(0);
    expect((await ferramenta(app2, "agendar_envio", { id: 1, quando: "2020-01-01T07:00:00-04:00" })).content[0].text).toMatch(/já passou/);
    expect((await ferramenta(app2, "agendar_envio", { id: 1, cancelar: true })).content[0].text).toMatch(/cancelado/);
    expect((await db.query("SELECT envio_dono_em FROM rascunhos WHERE id = 1")).rows[0].envio_dono_em).toBeNull();
  });

  it("cria grupo só com confirmar, e o grupo já serve de destino", async () => {
    await msg(FERNANDA, "Oi");
    await msg(ANA_1, "olá", { nome: "Ana Paula" });
    const envio = new EnvioFalso();
    const app2 = servidor(db, envio);
    const previa = (await ferramenta(app2, "criar_grupo", { nome: "Obra Teste", participantes: ["Fernanda", ANA_1] })).content[0].text;
    expect(previa).toMatch(/confirmar: true/);
    expect(envio.grupos).toHaveLength(0);

    await ferramenta(app2, "criar_grupo", { nome: "Obra Teste", participantes: ["Fernanda", ANA_1], confirmar: true });
    expect(envio.grupos).toEqual([{ nome: "Obra Teste", participantes: [FERNANDA, ANA_1] }]);
    expect((await ferramenta(app2, "preparar_mensagem", { contato: "Obra Teste", texto: "Bem-vindas" })).content[0].text).toMatch(/\(grupo\)/);
  });

  it("ajusta nome, descrição e foto do grupo só com confirmar, com a foto em JPEG quadrado", async () => {
    const GRUPO = "120363000000000077@g.us";
    await repo.garantirContato(db, GRUPO, { grupo: true });
    await db.query("UPDATE contatos SET nome = 'Obra Velha' WHERE jid = $1", [GRUPO]);
    await msg(FERNANDA, "Oi");
    const envio = new EnvioFalso();
    const app2 = servidor(db, envio);
    const { Resvg } = await import("@resvg/resvg-js");
    const png = Buffer.from(new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="red"/></svg>`).render().asPng());
    const foto = await repo.criarAnexo(db, { nome: "logo.png", mimetype: "image/png", dados: png });

    expect((await ferramenta(app2, "ajustar_grupo", { grupo: "Fernanda", nome: "X" })).content[0].text).toMatch(/não é um grupo/);
    const previa = (await ferramenta(app2, "ajustar_grupo", { grupo: "Obra Velha", nome: "Obra Nova", descricao: "Reforma", foto })).content[0].text;
    expect(previa).toMatch(/"Obra Velha" → "Obra Nova"/);
    expect(previa).toMatch(/logo\.png, recortada quadrada/);
    expect(envio.ajustes).toHaveLength(0);

    await ferramenta(app2, "ajustar_grupo", { grupo: "Obra Velha", nome: "Obra Nova", descricao: "Reforma", foto, confirmar: true });
    expect(envio.ajustes).toHaveLength(1);
    const a = envio.ajustes[0];
    expect(a).toMatchObject({ grupo: GRUPO, nome: "Obra Nova", descricao: "Reforma" });
    expect(a.foto!.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    expect(envio.avisos.at(-1)).toMatch(/ajustado/);
    // O nome novo já serve na busca.
    expect((await ferramenta(app2, "preparar_mensagem", { contato: "Obra Nova", texto: "Oi" })).content[0].text).toMatch(/\(grupo\)/);

    const lixo = await repo.criarAnexo(db, { nome: "nota.pdf", mimetype: "application/pdf", dados: Buffer.from("%PDF") });
    expect((await ferramenta(app2, "ajustar_grupo", { grupo: GRUPO, foto: lixo })).content[0].text).toMatch(/Não dá para usar nota\.pdf/);

    envio.recusarAjuste = true;
    expect((await ferramenta(app2, "ajustar_grupo", { grupo: GRUPO, nome: "Outra", confirmar: true })).content[0].text).toMatch(/não é admin/);
  });

  it("gere grupo: info, participantes com conferência e trava de frios, regras, link, sair, convite", async () => {
    const GRUPO = "120363000000000088@g.us";
    await repo.garantirContato(db, GRUPO, { grupo: true });
    await db.query("UPDATE contatos SET nome = 'Equipe Obra' WHERE jid = $1", [GRUPO]);
    await msg(FERNANDA, "Oi");
    await msg(ANA_1, "olá", { nome: "Ana Paula" });
    const envio = new EnvioFalso();
    envio.noWhats.set(GRUPO, {
      jid: GRUPO, nome: "Equipe Obra", descricao: "", comunidade: false, daComunidade: null,
      soAdminsEscrevem: false, soAdminsEditam: false, soAdminsAdicionam: true, aprovarEntrada: false,
      participantes: [{ jid: DONO, admin: true, dono: true }, { jid: FERNANDA, admin: false, dono: false }],
    });
    const app2 = servidor(db, envio);
    const texto = async (nome: string, args: unknown) => (await ferramenta(app2, nome, args)).content[0].text as string;

    const info = await texto("info_do_grupo", { grupo: "Equipe Obra", link: true });
    expect(info).toMatch(/Fernanda \[5551911111111@s.whatsapp.net\]/);
    expect(info).toMatch(/adicionam pessoas: só admins/);
    expect(info).toMatch(/chat\.whatsapp\.com\/ATUAL/);

    // Adicionar: prévia sem mudar nada; quem bloqueia adição aparece como não entrou.
    expect(await texto("gerir_participantes", { grupo: "Equipe Obra", acao: "adicionar", pessoas: ["Ana Paula", "+55 51 95555-5555"] })).toMatch(/confirmar: true/);
    expect(envio.noWhats.get(GRUPO)!.participantes).toHaveLength(2);
    envio.bloqueiaAdicao.add("5551955555555@s.whatsapp.net");
    const add = await texto("gerir_participantes", { grupo: "Equipe Obra", acao: "adicionar", pessoas: ["Ana Paula", "+55 51 95555-5555"], confirmar: true });
    expect(add).toMatch(/Não mudou para: 5551955555555@s.whatsapp.net/);
    expect(envio.noWhats.get(GRUPO)!.participantes.map((p) => p.jid)).toContain(ANA_1);

    expect(await texto("gerir_participantes", { grupo: "Equipe Obra", acao: "promover", pessoas: ["Fernanda"], confirmar: true })).toMatch(/viram admin/);
    expect(envio.noWhats.get(GRUPO)!.participantes.find((p) => p.jid === FERNANDA)!.admin).toBe(true);
    expect(await texto("gerir_participantes", { grupo: "Fernanda", acao: "remover", pessoas: ["Ana Paula"] })).toMatch(/não é um grupo/);

    // Trava: o número cru acima já contou como frio; mais 5 desconhecidos passam do limite.
    const frios = ["5551960000001", "5551960000002", "5551960000003", "5551960000004", "5551960000005"];
    expect(await texto("gerir_participantes", { grupo: "Equipe Obra", acao: "adicionar", pessoas: frios })).toMatch(/nunca falou com você/);

    // Regras e link novo.
    const reg = await texto("regras_do_grupo", { grupo: "Equipe Obra", quem_escreve: "admins", aprovar_entrada: true, novo_link: true });
    expect(reg).toMatch(/escrevem: só admins/);
    expect(envio.regras).toHaveLength(0);
    const feito = await texto("regras_do_grupo", { grupo: "Equipe Obra", quem_escreve: "admins", aprovar_entrada: true, novo_link: true, confirmar: true });
    expect(envio.regras.map((r) => r.regra)).toEqual(["announcement", "approval_on"]);
    expect(feito).toMatch(/NOVO123/);

    expect(await texto("sair_do_grupo", { grupo: "Equipe Obra" })).toMatch(/confirmar: true/);
    expect(envio.saidas).toHaveLength(0);
    await texto("sair_do_grupo", { grupo: "Equipe Obra", confirmar: true });
    expect(envio.saidas).toEqual([GRUPO]);

    expect(await texto("entrar_por_convite", { link: "oi tudo bem" })).toMatch(/não parece um link/);
    await texto("entrar_por_convite", { link: "https://chat.whatsapp.com/AbCdEf123456XyZ", confirmar: true });
    expect(envio.convites).toEqual(["AbCdEf123456XyZ"]);
  });

  it("comunidade: cria, liga grupos e mostra o que o WhatsApp recusou", async () => {
    const G1 = "120363000000000011@g.us";
    const G2 = "120363000000000099@g.us";
    for (const [jid, nome] of [[G1, "Obra A"], [G2, "Obra B"]]) {
      await repo.garantirContato(db, jid, { grupo: true });
      await db.query("UPDATE contatos SET nome = $2 WHERE jid = $1", [jid, nome]);
    }
    const envio = new EnvioFalso();
    const app2 = servidor(db, envio);
    const texto = async (nome: string, args: unknown) => (await ferramenta(app2, nome, args)).content[0].text as string;
    expect(await texto("comunidade", { acao: "criar", nome: "Obras 2027" })).toMatch(/confirmar: true/);
    expect(await texto("comunidade", { acao: "criar", nome: "Obras 2027", confirmar: true })).toMatch(/120363000000000555@g\.us/);
    const r = await texto("comunidade", { acao: "adicionar_grupos", comunidade: "Obras 2027", grupos: ["Obra A", "Obra B"], confirmar: true });
    expect(envio.ligacoes).toEqual([{ comunidade: "120363000000000555@g.us", grupos: [G1, G2], ligar: true }]);
    expect(r).toMatch(/- Obra A/);
    expect(r).toMatch(/recusou: Obra B/);

    // A Evolution diz que ligou, mas no WhatsApp o grupo não ficou na comunidade: conta como recusado.
    const G3 = "120363000000000033@g.us";
    await repo.garantirContato(db, G3, { grupo: true });
    await db.query("UPDATE contatos SET nome = 'Obra C' WHERE jid = $1", [G3]);
    const base = { descricao: "", comunidade: false, soAdminsEscrevem: false, soAdminsEditam: false, soAdminsAdicionam: false, aprovarEntrada: false, participantes: [] };
    envio.noWhats.set(G1, { ...base, jid: G1, nome: "Obra A", daComunidade: "120363000000000555@g.us" });
    envio.noWhats.set(G3, { ...base, jid: G3, nome: "Obra C", daComunidade: null });
    const r2 = await texto("comunidade", { acao: "adicionar_grupos", comunidade: "Obras 2027", grupos: ["Obra A", "Obra C"], confirmar: true });
    expect(r2).toMatch(/- Obra A/);
    expect(r2).toMatch(/recusou: Obra C/);
  });

  it("canal: a busca acha, publica só pelo #id, sem virar conversa nem sair pela autonomia", async () => {
    const CANAL = "120363412756244996@newsletter";
    const envio = new EnvioFalso();
    envio.canais = [
      { jid: CANAL, nome: "Time KoreOS Novidades", papel: "admin" },
      { jid: "120363407827684386@newsletter", nome: "CONFEA", papel: "subscriber" },
    ];
    const app2 = servidor(db, envio);

    // Ainda não sincronizado: a busca sem resultado relê os canais. O que ele só segue fica fora.
    const achou = (await ferramenta(app2, "buscar_contato", { nome: "Time KoreOS novidades" })).content[0].text;
    expect(achou).toContain(`Time KoreOS Novidades (canal) — jid ${CANAL}`);
    expect((await ferramenta(app2, "buscar_contato", { nome: "CONFEA" })).content[0].text).toBe("Nenhum contato com esse nome.");

    // Canal não tem conversa nem espera: as outras ferramentas recusam.
    expect((await ferramenta(app2, "ler_conversa", { contato: CANAL })).content[0].text).toMatch(/é um canal/);
    expect((await ferramenta(app2, "anotar_aguardando", { contato: CANAL, texto: "x" })).content[0].text).toMatch(/é um canal/);

    // Documento não vai para canal; imagem com legenda vai.
    const pdf = await repo.criarAnexo(db, { nome: "proposta.pdf", mimetype: "application/pdf", dados: Buffer.from("%PDF") });
    expect((await ferramenta(app2, "preparar_mensagem", { contato: CANAL, texto: "veja", anexo: pdf })).content[0].text).toMatch(/não aceita documento/);
    const png = await repo.criarAnexo(db, { nome: "novidade.png", mimetype: "image/png", dados: Buffer.from("png") });
    const prep = (await ferramenta(app2, "preparar_mensagem", { contato: "Time KoreOS Novidades", texto: "Novidade da semana", anexo: png })).content[0].text;
    expect(prep).toMatch(/^Publicação #1 no canal Time KoreOS Novidades \(público/);
    expect(envio.avisos.at(-1)).toMatch(/^Publicação #1 no canal/);
    expect(envio.enviadas).toHaveLength(0);

    // A autonomia nunca publica em canal, nem com nível 3 e risco baixo.
    await db.query("UPDATE contatos SET autonomia = 3 WHERE jid = $1", [CANAL]);
    await db.query("UPDATE rascunhos SET risco = 'baixo', anexo_id = NULL WHERE id = 1");
    expect(await repo.reservarEnvio(db, 1, { nivelMinimo: 3, padrao: 0, agendado: false, agora: new Date() })).toBeNull();
    await db.query("UPDATE rascunhos SET anexo_id = $1 WHERE id = 1", [png]);

    expect((await ferramenta(app2, "enviar_rascunho", { id: 1 })).content[0].text).toBe("Publicado o #1 no canal.");
    expect(envio.enviadas).toEqual([{ destino: CANAL, texto: "[arquivo novidade.png] Novidade da semana" }]);
    expect(envio.avisos.at(-1)).toMatch(/^✅ Publicado no canal \*Time KoreOS Novidades\*/);
    // Não vira conversa, recente nem pendência.
    expect((await db.query("SELECT count(*)::int AS n FROM mensagens WHERE chat_jid = $1", [CANAL])).rows[0].n).toBe(0);
    expect((await ferramenta(app2, "conversas_recentes", {})).content[0].text).not.toContain(CANAL);
    expect((await ferramenta(app2, "enviar_rascunho", { id: 1 })).content[0].text).toMatch(/não está aguardando/);
  });
});
