/**
 * O fluxo inteiro contra um Postgres de verdade, com Claude e WhatsApp falsos.
 * Precisa de DATABASE_URL_TESTE (um banco vazio, que o teste limpa). Sem ela, pula.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { tique } from "../src/agenda.js";
import { aprenderComCorrecoes, conhecerContato } from "../src/conhecer.js";
import { criarFerramentas, enviarAgendadosDoDono, tratarComando, type DepsControle } from "../src/controle.js";
import { abrirDb, gravarEstado, migrar, type Db } from "../src/db.js";
import { extrairChat } from "../src/extracao.js";
import type { EntradaExtracao, Extracao, Ia } from "../src/ia.js";
import { ingerir, ingerirHistorico } from "../src/ingestao.js";
import * as repo from "../src/repo.js";
import { gravarPauta } from "../src/pauta.js";
import { montarResumo } from "../src/resumo.js";
import type { Evolution } from "../src/whatsapp/evolution.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const DONO = "5551900000000@s.whatsapp.net";
const FERNANDA = "5551911111111@s.whatsapp.net";
const GRUPO = "120363000000@g.us";
const JOAO = "5551922222222@s.whatsapp.net";

let db: Db;
let seq = 0;

function msg(chat: string, texto: string, o: { deMim?: boolean; nome?: string; quando?: string; grupo?: boolean } = {}) {
  seq++;
  return {
    event: "Message",
    data: {
      Info: {
        ID: `M${seq}`,
        Chat: chat,
        Sender: o.deMim ? DONO : chat,
        PushName: o.nome ?? "Fernanda",
        IsFromMe: !!o.deMim,
        IsGroup: !!o.grupo,
        Timestamp: o.quando ?? new Date(Date.now() - 3600_000).toISOString(),
      },
      Message: { conversation: texto },
    },
  };
}

class IaFalsa implements Ia {
  extracoes: EntradaExtracao[] = [];
  resposta: Extracao = { compromissos: [], fatos: [], precisa_resposta: false, reacao: false, urgente: false, motivo_urgencia: "", aguardando: null, situacao: "", automatica: false, sugestoes: [] };
  textos: string[] = [];
  sistemas: string[] = [];
  estruturados: unknown[] = [];
  pedidosEstruturados: string[] = [];
  async verImagem() {
    return "";
  }
  async estruturar(_schema: unknown, p: { conteudo: string }) {
    this.pedidosEstruturados.push(p.conteudo);
    return (this.estruturados.shift() ?? null) as any;
  }
  async extrair(e: EntradaExtracao) {
    this.extracoes.push(e);
    return this.resposta;
  }
  async escrever(p: { conteudo: string; sistema: string }) {
    this.textos.push(p.conteudo);
    this.sistemas.push(p.sistema);
    return "Oi Fê! Amanhã te mando o orçamento.";
  }
  agentes: string[] = [];
  sistemasDoAgente: string[] = [];
  respostaDoAgente = "resposta do agente";
  /** Resposta do modelo forte (peso normal), quando difere da do leve. */
  respostaDoForte: string | null = null;
  pesos: string[] = [];
  async agente(p: { conteudo: string; sistema?: string; peso?: string }) {
    this.agentes.push(p.conteudo);
    this.sistemasDoAgente.push(p.sistema ?? "");
    this.pesos.push(p.peso ?? "normal");
    return p.peso === "normal" && this.respostaDoForte !== null ? this.respostaDoForte : this.respostaDoAgente;
  }
}

class WhatsFalso implements Evolution {
  enviadas: { destino: string; texto: string }[] = [];
  falhar = false;
  async enviarTexto(destino: string, texto: string) {
    if (this.falhar) throw new Error("engine fora");
    this.enviadas.push({ destino, texto });
    return `E${this.enviadas.length}`;
  }
  async enviarImagem(destino: string, url: string, legenda: string) {
    this.enviadas.push({ destino, texto: `[imagem ${url}] ${legenda}` });
    return `I${this.enviadas.length}`;
  }
  async enviarArquivo(destino: string, a: { nome: string }, legenda: string) {
    this.enviadas.push({ destino, texto: `[arquivo ${a.nome}] ${legenda}` });
    return `D${this.enviadas.length}`;
  }
  async criarGrupo(nome: string, participantes: string[]) {
    this.enviadas.push({ destino: participantes.join(","), texto: `[grupo ${nome}]` });
    return "120363000000000001@g.us";
  }
  async ajustarGrupo() {}
  async infoDoGrupo(): Promise<never> {
    throw new Error("sem grupo no teste");
  }
  async participantes() {}
  async regraDoGrupo() {}
  async linkDoGrupo() {
    return "";
  }
  async sairDoGrupo() {}
  async entrarPorConvite() {}
  async criarComunidade() {
    return "";
  }
  async ligarGrupos() {
    return [];
  }
  async contatos() {
    return [];
  }
  async grupos() {
    return [];
  }
  async canais() {
    return [];
  }
  async baixarMidia() {
    return { buffer: Buffer.from(""), mimetype: "audio/ogg" };
  }
}

describe.skipIf(!URL_TESTE)("fluxo com banco", () => {
  let ia: IaFalsa;
  let whats: WhatsFalso;
  let avisos: string[];
  let comandos: string[];
  let deps: DepsControle;

  const ing = (payload: unknown) =>
    ingerir(payload, {
      db,
      jidsDoDono: new Set([DONO]),
      aoComando: async (t) => {
        comandos.push(t);
      },
    });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());

  beforeEach(async () => {
    await db.query("TRUNCATE contatos, mensagens, compromissos, rascunhos, enviadas, estado, apelidos, perfil, dialogo, consumo RESTART IDENTITY CASCADE");
    ia = new IaFalsa();
    whats = new WhatsFalso();
    avisos = [];
    comandos = [];
    deps = { db, ia, evolution: whats, dono: "Lucas", fuso: "America/Sao_Paulo", avisar: async (t) => void avisos.push(t) };
  });

  it("grava a conversa, ignora repetição e separa o canal de controle", async () => {
    const m = msg(FERNANDA, "Lucas, consegue me mandar o orçamento?");
    expect(await ing(m)).toBe("gravado");
    expect(await ing(m)).toBe("repetido");
    expect((await repo.lerContato(db, FERNANDA))?.nome_push).toBe("Fernanda");

    expect(await ing(msg(DONO, "resumo", { deMim: true }))).toBe("comando");
    expect(comandos).toEqual(["resumo"]);
    expect((await db.query("SELECT count(*)::int AS n FROM mensagens")).rows[0].n).toBe(1);
  });

  it("arquivo que o dono manda para si mesmo fica guardado, sem virar comando nem leitura", async () => {
    const doc = msg(DONO, "", { deMim: true });
    (doc.data as any).Message = { documentMessage: { fileName: "Cartão CNPJ - Exo.pdf", mediaKey: "k", directPath: "/p" } };
    expect(await ing(doc)).toBe("gravado");
    expect(await ing(doc)).toBe("repetido");
    expect(comandos).toEqual([]);
    const c = await repo.lerContato(db, DONO);
    expect(c).toMatchObject({ nome: "Você (arquivos)", sistema: true });
    const lista = await repo.arquivos(db, { tipos: ["documento"], limite: 10 });
    expect(lista.map((a) => a.texto)).toEqual(["[arquivo: Cartão CNPJ - Exo.pdf]"]);
    // Já nasce lida: a extração não gasta modelo com ela.
    expect((await db.query("SELECT extraida FROM mensagens WHERE chat_jid = $1", [DONO])).rows[0].extraida).toBe(true);
    // Texto no mesmo chat continua sendo comando.
    expect(await ing(msg(DONO, "resumo", { deMim: true }))).toBe("comando");
  });

  it("a própria resposta do assistente não vira comando (sem laço)", async () => {
    const eco = msg(DONO, "🤖 Bom dia!", { deMim: true });
    await repo.registrarEnviada(db, eco.data.Info.ID);
    expect(await ing(eco)).toBe("ignorado");
    expect(comandos).toEqual([]);
  });

  it("chat excluído não grava nada, e excluir apaga o que havia", async () => {
    await ing(msg(GRUPO, "bom dia grupo", { grupo: true, nome: "Tia" }));
    await tratarComando(deps, `fora ${GRUPO.split("@")[0]}`);
    expect(avisos.at(-1)).toMatch(/^🚫 .* saiu do Teo/);
    expect((await db.query("SELECT count(*)::int AS n FROM mensagens")).rows[0].n).toBe(0);
    expect(await ing(msg(GRUPO, "alguém aí?", { grupo: true }))).toBe("excluido");

    await tratarComando(deps, `volta ${GRUPO.split("@")[0]}`);
    expect(await ing(msg(GRUPO, "voltei", { grupo: true }))).toBe("gravado");
  });

  it("extração cria compromissos, guarda fatos e avisa só o que é próximo e do dono", async () => {
    await ing(msg(FERNANDA, "Me manda o orçamento até amanhã?", { quando: new Date(Date.now() - 600_000).toISOString() }));
    await ing(msg(FERNANDA, "Meu marido Ricardo também quer ver", { quando: new Date(Date.now() - 500_000).toISOString() }));
    const amanha = new Date(Date.now() + 20 * 3600_000).toISOString();
    ia.resposta = {
      compromissos: [
        { descricao: "mandar o orçamento da cozinha", quando: amanha, quem_faz: "dono" },
        { descricao: "Fernanda passar as medidas", quando: amanha, quem_faz: "contato" },
        { descricao: "ver a cor da bancada", quando: null, quem_faz: "dono" },
      ],
      fatos: ["marido se chama Ricardo"],
      reacao: false,
      precisa_resposta: true,
      urgente: false,
      motivo_urgencia: "",
      aguardando: null,
      situacao: "Ela pediu o orçamento até amanhã.",
      automatica: false,
      sugestoes: [],
    };

    await extrairChat({ ...deps, quietoMin: 0 }, FERNANDA);
    expect(ia.extracoes[0].novas).toMatch(/Fernanda: Me manda o orçamento/);
    expect((await repo.compromissosAbertos(db)).length).toBe(3);
    expect((await repo.lerContato(db, FERNANDA))?.memoria).toBe("- marido se chama Ricardo");
    // Só o compromisso do dono com data próxima vira aviso na hora.
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/mandar o orçamento da cozinha/);
    expect(avisos[0]).not.toMatch(/medidas/);

    // Rodar de novo não repete nada: o trecho já foi lido.
    await extrairChat({ ...deps, quietoMin: 0 }, FERNANDA);
    expect(ia.extracoes).toHaveLength(1);
  });

  it("resumo lista agenda, promessa sem data e quem espera resposta", async () => {
    await ing(msg(FERNANDA, "E aí, conseguiu ver?", { quando: new Date(Date.now() - 6 * 3600_000).toISOString() }));
    (await repo.criarCompromisso(db, { chatJid: FERNANDA, descricao: "ligar para a marmoraria", quando: new Date(Date.now() + 3600_000), responsavel: "eu" }))?.id;
    (await repo.criarCompromisso(db, { chatJid: FERNANDA, descricao: "mandar fotos da obra", quando: null, responsavel: "eu" }))?.id;
    // Quem espera é quem a leitura da conversa disse que espera, com a situação junto.
    await repo.atualizarConversa(db, FERNANDA, { situacao: "Ela perguntou se você viu o orçamento.", esperaResposta: true });
    const { texto, refs } = await montarResumo(deps);
    expect(texto).toMatch(/Compromissos[\s\S]*ligar para a marmoraria/);
    expect(texto).toMatch(/Promessas sem data[\s\S]*mandar fotos da obra/);
    expect(texto).toMatch(/Esperando resposta sua[\s\S]*Fernanda[\s\S]*perguntou se você viu o orçamento/);
    expect(refs).toMatch(new RegExp(`Fernanda = ${FERNANDA}`));

    // Respondeu pelo celular: sai da lista na hora.
    await ing(msg(FERNANDA, "vi sim, te mando hoje", { deMim: true }));
    expect((await montarResumo(deps)).texto).not.toMatch(/Esperando resposta sua/);
  });

  it("'tá ok' e figurinha não chamam o Claude e encerram a espera", async () => {
    await ing(msg(FERNANDA, "Pode ser sábado?", { quando: new Date(Date.now() - 600_000).toISOString() }));
    ia.resposta = { ...ia.resposta, precisa_resposta: true, situacao: "Ela perguntou se pode ser sábado." };
    await extrairChat({ ...deps, quietoMin: 0 }, FERNANDA);
    expect((await repo.lerContato(db, FERNANDA))?.espera_resposta).toBe(true);

    await ing(msg(FERNANDA, "Tá ok 👍", { quando: new Date(Date.now() - 300_000).toISOString() }));
    await extrairChat({ ...deps, quietoMin: 0 }, FERNANDA);
    expect(ia.extracoes).toHaveLength(1);
    expect((await repo.lerContato(db, FERNANDA))?.espera_resposta).toBe(false);
  });

  it("grupo só é lido quando envolve o dono; robô não espera resposta", async () => {
    await ing(msg(GRUPO, "alguém viu a chave do carro?", { grupo: true, quando: new Date(Date.now() - 600_000).toISOString() }));
    await extrairChat({ ...deps, quietoMin: 0, mencoes: ["Lucas"] }, GRUPO);
    expect(ia.extracoes).toHaveLength(0);
    await ing(msg(GRUPO, "Lucas, consegue amanhã?", { grupo: true, quando: new Date(Date.now() - 500_000).toISOString() }));
    await extrairChat({ ...deps, quietoMin: 0, mencoes: ["Lucas"] }, GRUPO);
    expect(ia.extracoes).toHaveLength(1);

    // Grupo acompanhado é lido mesmo sem citar o dono; solto, volta a pular.
    expect(await repo.acompanharGrupo(db, GRUPO, true)).toBe(true);
    await ing(msg(GRUPO, "concretagem da laje mudou para sexta", { grupo: true, quando: new Date(Date.now() - 400_000).toISOString() }));
    await extrairChat({ ...deps, quietoMin: 0, mencoes: ["Lucas"] }, GRUPO);
    expect(ia.extracoes).toHaveLength(2);
    await repo.acompanharGrupo(db, GRUPO, false);
    await ing(msg(GRUPO, "e o almoço?", { grupo: true, quando: new Date(Date.now() - 300_000).toISOString() }));
    await extrairChat({ ...deps, quietoMin: 0, mencoes: ["Lucas"] }, GRUPO);
    expect(ia.extracoes).toHaveLength(2);
    // Pessoa não é "acompanhada": já é lida sempre.
    expect(await repo.acompanharGrupo(db, FERNANDA, true)).toBe(false);

    await ing(msg(JOAO, "Seu código de acesso é 123. Confirma?", { quando: new Date(Date.now() - 600_000).toISOString() }));
    ia.resposta = { ...ia.resposta, precisa_resposta: true, automatica: true, situacao: "" };
    await extrairChat({ ...deps, quietoMin: 0 }, JOAO);
    expect(await repo.lerContato(db, JOAO)).toMatchObject({ sistema: true, espera_resposta: false });
  });

  it("errado N corrige o compromisso e a lição vai nas próximas leituras", async () => {
    await ing(msg(FERNANDA, "não terminei de ler, vou ler hoje", { quando: new Date(Date.now() - 600_000).toISOString() }));
    const id = ((await repo.criarCompromisso(db, { chatJid: FERNANDA, descricao: "ler o projeto", quando: null, responsavel: "eu" }))?.id)!;
    ia.estruturados.push({
      compromisso: { acao: "corrigir", descricao: "Fernanda ler o projeto que você mandou", quem_faz: "contato" },
      conversa: null,
      licao: "Quem escreve 'vou ler' é quem lê, mesmo que o arquivo tenha vindo do dono.",
    });
    await tratarComando(deps, `errado ${id} quem vai ler é ela`);
    expect(ia.pedidosEstruturados.at(-1)).toMatch(/CORREÇÃO DE LUCAS: quem vai ler é ela[\s\S]*vou ler hoje/);
    expect((await repo.compromissosAbertos(db)).find((k) => k.id === id)).toMatchObject({ responsavel: "contato", descricao: "Fernanda ler o projeto que você mandou" });
    expect(avisos.at(-1)).toMatch(/agora é de Fernanda[\s\S]*Aprendi \(#\d+\): Quem escreve 'vou ler'/);

    await ing(msg(FERNANDA, "Pode ser sábado?", { quando: new Date(Date.now() - 300_000).toISOString() }));
    await extrairChat({ ...deps, quietoMin: 0 }, FERNANDA);
    expect(ia.extracoes.at(-1)?.licoes).toMatch(/Quem escreve 'vou ler' é quem lê/);
  });

  it("pelas letras do resumo: resolvi, adia (e volta se escrever), ignora e responde", async () => {
    await ing(msg(FERNANDA, "Me liga quando puder?", { quando: new Date(Date.now() - 5 * 86400_000).toISOString() }));
    await repo.atualizarConversa(db, FERNANDA, { situacao: "Ela pediu que você ligue.", esperaResposta: true });
    const id = ((await repo.criarCompromisso(db, { chatJid: FERNANDA, descricao: "mandar a planta", quando: new Date(Date.now() + 3600_000), responsavel: "eu" }))?.id)!;
    const { pauta } = await montarResumo(deps);
    await gravarPauta(db, [...pauta, { letra: "B", tipo: "compromisso", titulo: "mandar a planta", compromissoId: id, jid: FERNANDA }]);
    expect(pauta[0]).toMatchObject({ letra: "A", jid: FERNANDA });
    const esperando = async () => (await repo.esperandoResposta(db, 0)).map((e) => e.jid);

    await tratarComando(deps, "adia A sábado");
    expect(avisos.at(-1)).toMatch(/Fernanda volta no resumo de \d\d\/\d\d/);
    expect(await esperando()).toEqual([]);
    // Escreveu de novo antes do sábado: volta na hora.
    await ing(msg(FERNANDA, "Oi, conseguiu ver?", { quando: new Date(Date.now() - 60_000).toISOString() }));
    expect(await esperando()).toEqual([FERNANDA]);

    await tratarComando(deps, "resolvi A");
    expect(await esperando()).toEqual([]);
    await tratarComando(deps, "feito B");
    expect((await repo.compromissosAbertos(db)).find((k) => k.id === id)).toBeUndefined();

    await repo.atualizarConversa(db, FERNANDA, { situacao: "Ela mandou um meme.", esperaResposta: true });
    ia.estruturados.push({ compromisso: null, conversa: { situacao: "Ela mandou um meme.", espera_resposta: false, sistema: false }, licao: "Meme não pede resposta." });
    await tratarComando(deps, "ignora A");
    expect(await esperando()).toEqual([]);
    expect(avisos.at(-1)).toMatch(/saiu da lista[\s\S]*Aprendi \(#\d+\): Meme não pede resposta/);

    await tratarComando(deps, "responde A diz que ligo amanhã cedo");
    expect(ia.textos.at(-1)).toMatch(/PEDIDO de Lucas: diz que ligo amanhã cedo/);
    expect(avisos.at(-1)).toMatch(/Rascunho #\d+ para \*Fernanda\*/);

    await tratarComando(deps, "resolvi Z");
    expect(avisos.at(-1)).toMatch(/Não tem item Z agora\. Letras de agora: A, B/);
  });

  it("o pedido livre leva o diálogo recente e o caderno", async () => {
    await repo.registrarFala(db, "assistente", "Posso refazer o resumo com os nomes. Quer?");
    await gravarEstado(db, "caderno", "- propus refazer o resumo com nomes");
    await repo.registrarFala(db, "dono", "Sim");
    await tratarComando(deps, "Sim");
    const conteudo = ia.agentes[0];
    expect(conteudo).toMatch(/CADERNO[\s\S]*propus refazer o resumo/);
    expect(conteudo).toMatch(/CONVERSA RECENTE[\s\S]*Posso refazer o resumo com os nomes/);
    // O "Sim" de agora vai como pedido, não repetido no diálogo.
    expect(conteudo.match(/Lucas: Sim/g) ?? []).toHaveLength(0);
    expect(conteudo).toMatch(/PEDIDO AGORA:\nSim$/);
  });

  // Gasto simulado na tabela consumo: 100 mil tokens de entrada no Haiku = US$ 0,01.
  const gastar = (usd: number, quando = "now()") =>
    db.query(`INSERT INTO consumo (funcao, modelo, entrada, saida, cache_leitura, cache_escrita, criado_em) VALUES ('agente', 'claude-haiku-5-5', $1, 0, 0, 0, ${quando})`, [
      Math.round(usd * 1e7),
    ]);
  const SOLO = { limites: { diaUsd: 0.05, semanaUsd: 0.2 }, desviar: true };
  const COMPLETO = { limites: { diaUsd: 0.3, semanaUsd: 1.2 }, desviar: false };

  it("uso em %: aos 80% a resposta ganha o aviso, uma vez; a leitura de fundo não conta", async () => {
    await db.query("TRUNCATE consumo");
    await db.query("INSERT INTO consumo (funcao, modelo, entrada, saida, cache_leitura, cache_escrita) VALUES ('extracao', 'claude-haiku-5-5', 9000000, 0, 0, 0)");
    await gastar(0.252);
    await tratarComando({ ...deps, franquia: COMPLETO }, "quem me escreveu hoje?");
    expect(avisos[0]).toMatch(/^resposta do agente\n\n⚠️ Você já usou 84% do seu uso de hoje/);
    await tratarComando({ ...deps, franquia: COMPLETO }, "e a Fernanda?");
    expect(avisos[1]).toBe("resposta do agente");
  });

  it("Solo e Duo sem agente ligado: pede para ligar, em vez do link de um agente sem o Teo", async () => {
    await db.query("DELETE FROM estado WHERE chave = 'agente:usado_em'");
    await tratarComando({ ...deps, franquia: SOLO }, "o que falta da obra?");
    expect(ia.agentes).toHaveLength(0);
    expect(avisos[0]).toMatch(/falta ligar o seu agente de IA/);
    expect(avisos[0]).toContain("/comecar");
    expect(avisos[0]).not.toContain("claude.ai/new");
  });

  it("Solo e Duo: pergunta livre vira o link do agente da pessoa, sem chamar modelo nosso", async () => {
    await db.query("INSERT INTO estado (chave, valor) VALUES ('agente:usado_em', now()::text) ON CONFLICT (chave) DO NOTHING");
    await tratarComando({ ...deps, franquia: SOLO }, "o que falta da obra?");
    expect(ia.agentes).toHaveLength(0);
    expect(avisos[0]).toMatch(/^Quem responde isso é o seu agente de IA/);
    expect(avisos[0]).toContain(`https://claude.ai/new?q=${encodeURIComponent("Use o Teo: o que falta da obra?")}`);
    expect(avisos[0]).toContain("https://chatgpt.com/?q=");
    // O convite do pacote vai junto, uma vez por dia.
    expect(avisos[0]).toMatch(/💡 Quer que eu responda aqui mesmo[\s\S]*Teo responde no WhatsApp/);
    await tratarComando({ ...deps, franquia: SOLO }, "e a Fernanda?");
    expect(avisos[1]).not.toMatch(/💡/);
    // Comando fixo continua sem IA e sem link.
    await tratarComando({ ...deps, franquia: SOLO }, "ajuda");
    expect(avisos[2]).not.toContain("claude.ai");
  });

  it("Solo e Duo com o pacote: o Teo responde no leve; passou do uso, volta ao agente", async () => {
    await db.query("TRUNCATE consumo");
    const PACOTE = { limites: { diaUsd: 0.1, semanaUsd: 0.4 }, desviar: false, pacote: true };
    ia.respostaDoForte = "não devia usar o forte";
    await tratarComando({ ...deps, franquia: PACOTE }, "pensa com calma: o que falta da obra?");
    expect(ia.pesos).toEqual(["leve"]);
    expect(avisos[0]).toBe("resposta do agente");
    await gastar(0.1);
    await tratarComando({ ...deps, franquia: PACOTE }, "e a Fernanda?");
    expect(ia.pesos).toHaveLength(1);
    expect(avisos[1]).toMatch(/^🔋 Acabou o seu uso por aqui \(volta à meia-noite\)/);
    expect(avisos[1]).toContain("claude.ai/new?q=");
  });

  it("Completo: acabou o uso da semana, diz quando volta, sem link", async () => {
    await db.query("TRUNCATE consumo");
    await gastar(1.2, "now() - interval '3 days'");
    await tratarComando({ ...deps, franquia: COMPLETO }, "e a agenda?");
    expect(ia.agentes).toHaveLength(0);
    expect(avisos[0]).toMatch(/^🔋 Acabou o seu uso da semana\. Volta n[ao] \S+, \d{2}\/\d{2}, às \d{2}:\d{2}\./);
    expect(avisos[0]).not.toContain("claude.ai");
  });

  it("Solo e Duo: conversa comum lida em lote; pessoa importante, no ritmo de sempre", async () => {
    const msgEm = (id: string, jid: string, minAtras: number) =>
      db.query(`INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ($1, $2, false, 'texto', 'oi', now() - make_interval(mins => $3))`, [id, jid, minAtras]);
    await db.query(`INSERT INTO contatos (jid, importancia) VALUES ('a@s.whatsapp.net', 'normal'), ('b@s.whatsapp.net', 'importante'), ('c@s.whatsapp.net', 'normal')`);
    await msgEm("A1", "a@s.whatsapp.net", 10); // comum, parada há 10 min: espera o lote
    await msgEm("B1", "b@s.whatsapp.net", 10); // importante: já pode ler
    await msgEm("C1", "c@s.whatsapp.net", 100); // comum, conversa longa: passou do teto de 90 min
    await msgEm("C2", "c@s.whatsapp.net", 1);
    const lote = { quietoMin: 30, maxMin: 90 };
    expect((await repo.chatsParaExtrair(db, 3, 20, lote)).sort()).toEqual(["b@s.whatsapp.net", "c@s.whatsapp.net"]);
    // Sem lote (assistente pessoal e Completo), tudo o que parou há 3 min.
    expect((await repo.chatsParaExtrair(db, 3)).sort()).toEqual(["a@s.whatsapp.net", "b@s.whatsapp.net"]);
  });

  it("Completo: tudo no leve, sem desvio; o forte só quando a pessoa pede", async () => {
    await db.query("TRUNCATE consumo");
    ia.respostaDoForte = "Proposta pronta, com calma: …";
    await tratarComando({ ...deps, franquia: COMPLETO }, "escreve uma proposta completa para a obra do Largo");
    expect(ia.pesos).toEqual(["leve"]);
    expect(ia.sistemasDoAgente[0]).not.toMatch(/AGENTE:/);
    expect(avisos[0]).toBe("resposta do agente");
    await tratarComando({ ...deps, franquia: COMPLETO }, "pensa com calma e revisa essa proposta");
    expect(ia.pesos).toEqual(["leve", "normal"]);
    expect(avisos[1]).toBe("Proposta pronta, com calma: …");
  });

  it("rascunho: sai só com ok, uma vez, e volta para aguardando se o envio falhar", async () => {
    await ing(msg(FERNANDA, "Consegue mandar amanhã?"));
    await ing(msg(FERNANDA, "beleza, valeu!", { deMim: true }));
    const ferramentas = criarFerramentas(deps);
    const propor = ferramentas.find((f) => f.name === "propor_resposta")!;
    await propor.run({ jid: FERNANDA, instrucao: "diz que amanhã eu mando" } as any);

    // O pedido levou exemplos de como o dono escreve.
    expect(ia.textos[0]).toMatch(/EXEMPLOS[\s\S]*beleza, valeu!/);
    expect(avisos.at(-1)).toMatch(/Rascunho #1 para \*Fernanda\*/);
    expect(whats.enviadas).toHaveLength(0);

    whats.falhar = true;
    await tratarComando(deps, "ok 1");
    expect((await repo.lerRascunho(db, 1))?.status).toBe("aguardando");

    whats.falhar = false;
    await tratarComando(deps, "ok");
    await tratarComando(deps, "ok 1");
    expect(whats.enviadas).toEqual([{ destino: FERNANDA, texto: "Oi Fê! Amanhã te mando o orçamento." }]);
    expect((await repo.lerRascunho(db, 1))?.status).toBe("enviado");
  });

  it("pedido livre: o agente acompanha grupo e vigia conversa (não diz que não tem a função)", async () => {
    await ing(msg(GRUPO, "bom dia obra", { grupo: true, nome: "Tia" }));
    await ing(msg(FERNANDA, "oi"));
    const ferramentas = criarFerramentas(deps);
    const acompanhar = ferramentas.find((f) => f.name === "acompanhar_grupo")!;
    expect(await acompanhar.run({ jid: GRUPO, acompanhar: true } as any)).toMatch(/^Acompanhando/);
    expect((await repo.lerContato(db, GRUPO))?.acompanhado).toBe(true);
    expect(await acompanhar.run({ jid: FERNANDA, acompanhar: true } as any)).toMatch(/não é grupo/);
    const vigiar = ferramentas.find((f) => f.name === "vigiar_conversa")!;
    expect(await vigiar.run({ jid: FERNANDA, horas: 24, motivo: "" } as any)).toMatch(/^Vigia #\d+/);
    expect(await vigiar.run({ jid: GRUPO, horas: 24, motivo: "" } as any)).toMatch(/só para conversa individual/);
  });

  it("ok com hora: sai na hora marcada, até em grupo; desagenda, ajusta e pausa cancelam", async () => {
    await ing(msg(GRUPO, "bom dia obra", { grupo: true, nome: "Tia" }));
    const id = (await repo.criarRascunho(db, GRUPO, "Bom dia, pessoal.", "dúvida do escopo")).id;
    await tratarComando(deps, `ok ${id} amanhã 7h`);
    expect(avisos.at(-1)).toContain(`#${id} agendado* para `);
    expect(avisos.at(-1)).toContain("às 07:00");
    expect(whats.enviadas).toHaveLength(0);
    const marcado = (await db.query("SELECT envio_dono_em FROM rascunhos WHERE id = $1", [id])).rows[0].envio_dono_em as Date;
    expect(await enviarAgendadosDoDono(deps, new Date(marcado.getTime() - 60_000))).toBe(0);
    await tratarComando(deps, "agendados");
    expect(avisos.at(-1)).toMatch(new RegExp(`#${id} para`));
    expect(await enviarAgendadosDoDono(deps, new Date(marcado.getTime() + 1000))).toBe(1);
    expect(whats.enviadas).toEqual([{ destino: GRUPO, texto: "Bom dia, pessoal." }]);
    expect((await repo.lerRascunho(db, id))?.status).toBe("enviado");

    const id2 = (await repo.criarRascunho(db, GRUPO, "Segunda mensagem.", "teste")).id;
    await tratarComando(deps, `ok ${id2} 23h`);
    await tratarComando(deps, `desagenda ${id2}`);
    expect(avisos.at(-1)).toMatch(/cancelado/);
    await tratarComando(deps, `ok ${id2} 23h`);
    await tratarComando(deps, "pausa");
    expect((await db.query("SELECT envio_dono_em FROM rascunhos WHERE id = $1", [id2])).rows[0].envio_dono_em).toBeNull();
    await tratarComando(deps, `ok ${id2} ontem 99h`);
    expect((await repo.lerRascunho(db, id2))?.status).toBe("aguardando");
    expect(whats.enviadas).toHaveLength(1);
  });

  it("rascunho com [preencher] não sai", async () => {
    await ing(msg(FERNANDA, "Qual o valor?"));
    const id = (await repo.criarRascunho(db, FERNANDA, "O valor fica [preencher: valor].", "responder valor")).id;
    await tratarComando(deps, `ok ${id}`);
    expect(whats.enviadas).toHaveLength(0);
    expect(avisos.at(-1)).toMatch(/preencher/);
  });

  it("agenda: diária uma vez por dia no fuso, e semanal só no dia certo", async () => {
    let resumos = 0;
    let semanais = 0;
    const diarias = [
      { chave: "resumo", hora: "07:30", rodar: async () => void resumos++ },
      { chave: "semanal", hora: "18:30", diaDaSemana: 0, rodar: async () => void semanais++ },
    ];
    const base = { db, fuso: "America/Sao_Paulo", diarias, log: () => {} };
    await tique({ ...base, agora: new Date("2026-10-22T10:00:00Z") }); // qui 07:00 em SP
    expect(resumos).toBe(0);
    await tique({ ...base, agora: new Date("2026-10-22T10:31:00Z") }); // 07:31
    await tique({ ...base, agora: new Date("2026-10-22T13:00:00Z") }); // 10:00, mesmo dia
    expect(resumos).toBe(1);
    await tique({ ...base, agora: new Date("2026-10-23T10:45:00Z") }); // sexta
    expect(resumos).toBe(2);
    await tique({ ...base, agora: new Date("2026-10-23T22:00:00Z") }); // sexta 19h: não é domingo
    expect(semanais).toBe(0);
    await tique({ ...base, agora: new Date("2026-10-25T21:40:00Z") }); // domingo 18:40
    await tique({ ...base, agora: new Date("2026-10-25T22:40:00Z") });
    expect(semanais).toBe(1);
  });

  it("agenda: assistente novo não roda as diárias atrasadas na primeira subida", async () => {
    await db.query("DELETE FROM estado WHERE chave LIKE '%:ultimo_dia' OR chave = 'agenda:iniciada'");
    let resumos = 0;
    const diarias = [{ chave: "resumo", hora: "07:30", rodar: async () => void resumos++ }];
    const base = { db, fuso: "America/Sao_Paulo", diarias, log: () => {} };
    await tique({ ...base, agora: new Date("2026-10-22T18:00:00Z") }); // 15h, cadastro novo
    await tique({ ...base, agora: new Date("2026-10-22T18:01:00Z") });
    expect(resumos).toBe(0);
    await tique({ ...base, agora: new Date("2026-10-23T10:31:00Z") }); // dia seguinte, 07:31
    expect(resumos).toBe(1);
  });

  it("busca por palavra e por contato", async () => {
    await ing(msg(FERNANDA, "O orçamento da marcenaria ficou ótimo"));
    expect((await repo.buscarMensagens(db, "marcenaria"))[0].contato).toBe("Fernanda");
    expect((await repo.buscarContatos(db, "fern"))[0].jid).toBe(FERNANDA);
  });

  it("número e LID viram uma pessoa só, com as mensagens juntas", async () => {
    const LID = "987654@lid";
    const viaLid = msg(LID, "oi, é a Fernanda");
    await ing(viaLid);
    await repo.lembrar(db, LID, ["arquiteta"]);
    expect((await repo.lerContato(db, LID))?.jid).toBe(LID);

    // Chega uma mensagem com o número no SenderAlt: junta tudo no número.
    const comAlt = msg(LID, "segue o projeto");
    (comAlt.data.Info as any).SenderAlt = FERNANDA;
    await ing(comAlt);
    expect(await repo.lerContato(db, LID)).toBeNull();
    const f = await repo.lerContato(db, FERNANDA);
    expect(f?.memoria).toMatch(/arquiteta/);
    const n = (await db.query("SELECT count(*)::int AS n FROM mensagens WHERE chat_jid = $1", [FERNANDA])).rows[0].n;
    expect(n).toBe(2);

    // Daí em diante, o LID sozinho já cai no número.
    await ing(msg(LID, "e aí?"));
    expect((await db.query("SELECT count(*)::int AS n FROM mensagens WHERE chat_jid = $1", [FERNANDA])).rows[0].n).toBe(3);
  });

  it("histórico grava em lote, com nome, sem virar extração nem gravar o chat do dono", async () => {
    await ing(msg(GRUPO, "x", { grupo: true }));
    await tratarComando(deps, `fora ${GRUPO.split("@")[0]}`);
    const payload = {
      event: "HistorySync",
      data: {
        Data: {
          conversations: [
            {
              id: FERNANDA,
              name: "Fernanda Moraes",
              messages: [
                { message: { key: { fromMe: false, ID: "H1" }, message: { conversation: "Oi Lucas" }, messageTimestamp: 1760000000 } },
                { message: { key: { fromMe: true, ID: "H2" }, message: { conversation: "Oi Fê!" }, messageTimestamp: 1760000060 } },
              ],
            },
            { id: DONO, messages: [{ message: { key: { fromMe: true, ID: "H3" }, message: { conversation: "nota" }, messageTimestamp: 1760000100 } }] },
            { id: GRUPO, messages: [{ message: { key: { fromMe: false, ID: "H4" }, message: { conversation: "grupo" }, messageTimestamp: 1760000200 } }] },
          ],
        },
      },
    };
    let estudos = 0;
    const r = await ingerir(payload, { db, jidsDoDono: new Set([DONO]), aoComando: async () => {}, aoHistorico: async () => void estudos++ });
    expect(r).toBe("historico");
    expect(estudos).toBe(1);
    const linhasDb = (await db.query("SELECT id, extraida FROM mensagens ORDER BY id")).rows;
    expect(linhasDb).toEqual([
      { id: "H1", extraida: true },
      { id: "H2", extraida: true },
    ]);
    expect((await repo.lerContato(db, FERNANDA))?.nome_push).toBe("Fernanda Moraes");
    expect(await repo.chatsParaExtrair(db, 0)).toEqual([]);
    // Repetir o mesmo histórico não duplica.
    expect(await ingerirHistorico(payload, { db, jidsDoDono: new Set([DONO]) })).toBe(0);
  });

  it("ficha da pessoa sai da conversa e entra no rascunho", async () => {
    await ing(msg(FERNANDA, "Lucas, aprovamos o layout B!"));
    ia.estruturados.push({
      relacao: "cliente",
      resumo: "Cliente do apartamento Bela Vista",
      tom: "Cordial, sem gíria, chama de Fê",
      assuntos_abertos: "orçamento da marcenaria",
      fatos: ["mora em Porto Alegre"],
    });
    expect(await conhecerContato(deps, FERNANDA)).toBe(true);
    const f = await repo.lerContato(db, FERNANDA);
    expect(f).toMatchObject({ relacao: "cliente", tom: "Cordial, sem gíria, chama de Fê", assuntos_abertos: "orçamento da marcenaria" });
    expect(f?.memoria).toMatch(/Porto Alegre/);
    expect((await repo.contatosParaConhecer(db, 10, 1))).toEqual([]);

    await tratarComando(deps, "regra: nunca prometo prazo por mensagem");
    await criarFerramentas(deps).find((t) => t.name === "propor_resposta")!.run({ jid: FERNANDA, instrucao: "agradece" } as any);
    expect(ia.textos.at(-1)).toMatch(/FICHA de Fernanda[\s\S]*Relação: cliente[\s\S]*chama de Fê/);
    expect(ia.sistemas.at(-1)).toMatch(/Regras que ele mesmo deu[\s\S]*nunca prometo prazo por mensagem/);
  });

  it("aprende com a resposta que o dono escreveu no lugar do rascunho, e com os ajustes", async () => {
    await ing(msg(FERNANDA, "Pode ser quinta?"));
    const antigo = new Date(Date.now() - 3 * 3600_000);
    // Rascunho descartado, e o dono escreveu a dele à mão logo depois.
    const r1 = (await repo.criarRascunho(db, FERNANDA, "Olá Fernanda! Quinta-feira está ótimo para mim. Abraços!", "aceitar quinta")).id;
    await repo.decidirRascunho(db, r1, "descartado");
    await db.query("UPDATE rascunhos SET criado_em = $2 WHERE id = $1", [r1, antigo]);
    await ing(msg(FERNANDA, "fechado, quinta 👍", { deMim: true, quando: new Date(antigo.getTime() + 10 * 60_000).toISOString() }));
    // Rascunho enviado depois de um ajuste.
    const r2 = (await repo.criarRascunho(db, FERNANDA, "ok", "confirmar\nAjuste: sem 'abraços' no fim")).id;
    await repo.decidirRascunho(db, r2, "enviado");
    await db.query("UPDATE rascunhos SET criado_em = $2 WHERE id = $1", [r2, antigo]);

    ia.estruturados.push({ licoes: ["Mensagens curtas, sem saudação formal"] }, { licoes: ["Não termina com 'abraços'"] });
    expect(await aprenderComCorrecoes(deps)).toBe(2);
    expect(ia.pedidosEstruturados[0]).toMatch(/O QUE ELE MANDOU NO LUGAR:\nfechado, quinta/);
    expect(ia.pedidosEstruturados[1]).toMatch(/AJUSTES QUE ELE PEDIU:\n- sem 'abraços'/);
    const p = await repo.lerPerfil(db);
    expect(p.licoes.map((l) => l.texto)).toEqual(["Mensagens curtas, sem saudação formal", "Não termina com 'abraços'"]);
    // Não reaprende o mesmo rascunho.
    expect(await aprenderComCorrecoes(deps)).toBe(0);

    await tratarComando(deps, `esquece ${p.licoes[0].id}`);
    expect((await repo.lerPerfil(db)).licoes).toHaveLength(1);
  });

  it("o ok guarda o id da mensagem enviada (o que separa o rascunho do que o dono escreveu)", async () => {
    await ing(msg(FERNANDA, "oi"));
    const id = (await repo.criarRascunho(db, FERNANDA, "oi Fê", "cumprimentar")).id;
    await tratarComando(deps, `ok ${id}`);
    expect((await db.query("SELECT mensagem_id FROM rascunhos WHERE id = $1", [id])).rows[0].mensagem_id).toBe("E1");
  });
});
