/**
 * Reagir ✅ num lembrete marca a tarefa (pedido do Douglas, 01/12/2026): a leitura da reação no
 * webhook da Evolution GO e a regra de qual comando ela vira. Sem banco.
 */
import { describe, expect, it } from "vitest";
import { comandoDaReacao } from "../src/controle.js";
import { lerMensagem, lerReacao } from "../src/whatsapp/evento.js";

const reacao = (emoji: string, deMim = true, chat = "120363000000000000@g.us") => ({
  event: "Message",
  data: {
    Info: { ID: "R1", Chat: chat, IsFromMe: deMim, IsGroup: chat.endsWith("@g.us"), Timestamp: "2026-12-01T12:00:00Z" },
    Message: { reactionMessage: { key: { remoteJID: chat, fromMe: false, ID: "ALVO1" }, text: emoji, senderTimestampMS: 1 } },
  },
});

describe("lerReacao", () => {
  it("lê quem reagiu, onde, em qual mensagem e o emoji", () => {
    expect(lerReacao(reacao("✅"))).toMatchObject({ chatJid: "120363000000000000@g.us", deMim: true, alvoId: "ALVO1", emoji: "✅" });
  });

  it("reação tirada vem com emoji vazio; mensagem comum não é reação", () => {
    expect(lerReacao(reacao(""))?.emoji).toBe("");
    expect(lerReacao({ event: "Message", data: { Info: { ID: "M1", Chat: "x@s.whatsapp.net" }, Message: { conversation: "oi" } } })).toBeNull();
  });

  it("a reação continua fora das mensagens gravadas", () => {
    expect(lerMensagem(reacao("✅"))).toBeNull();
  });

  it("aceita a caixa de outras versões (message, reactionmessage, id)", () => {
    const p = { event: "message", data: { info: { id: "R2", chat: "5511@s.whatsapp.net", isFromMe: true }, message: { reactionmessage: { KEY: { id: "A2" }, TEXT: "👍" } } } };
    expect(lerReacao(p)).toMatchObject({ alvoId: "A2", emoji: "👍", deMim: true });
  });
});

describe("comandoDaReacao", () => {
  const lembrete = "⏰ 14h — Enviar o projeto (Ana) · #136\n_feito 136 · ignora 136_";
  const resumo = "*A.* Alinhar estacas\n\n#136 Enviar o link\n#150 alinhar a profundidade\n#123 Confirmar com a Cristiane\n_confirma N · feito N · ignora N_";

  it("✅ ou 👍 num lembrete vira feito daquela tarefa", () => {
    expect(comandoDaReacao(lembrete, "✅")).toEqual({ comando: "feito 136" });
    expect(comandoDaReacao(lembrete, "👍🏽")).toEqual({ comando: "feito 136" });
  });

  it("outro emoji não marca nada", () => {
    expect(comandoDaReacao(lembrete, "❤️")).toBeNull();
    expect(comandoDaReacao(lembrete, "😂")).toBeNull();
  });

  it("no resumo com várias tarefas não adivinha: devolve a lista", () => {
    expect(comandoDaReacao(resumo, "✅")).toEqual({ varias: [136, 150, 123] });
    // 👍 numa lista é "ok, vi": não explica nada.
    expect(comandoDaReacao(resumo, "👍")).toBeNull();
  });

  it("aviso sem tarefa (rascunho, briefing) não vira nada", () => {
    expect(comandoDaReacao("Rascunho #261 para Heber: Fala, tudo bem?", "👍")).toBeNull();
    expect(comandoDaReacao("📅 Em 45 min: Reunião com a Volum", "✅")).toBeNull();
  });
});

describe("só o lembrete do próprio Teo vale", () => {
  it("\"feito 12\" no meio do texto (fala de terceiro) não vira comando", () => {
    expect(comandoDaReacao("⏰ 14h — Ana disse: já está feito 12 dias atrás (Ana) · #136\n_feito 136 · ignora 136_", "✅")).toEqual({ comando: "feito 136" });
    expect(comandoDaReacao("Ana: o pagamento está feito 12 de dezembro", "✅")).toBeNull();
    expect(comandoDaReacao("⏰ 14h — algo\n_feito 136 · ignora 999_", "✅")).toBeNull();
  });

  it("no grupo, só texto com cara de aviso do Teo é guardado", async () => {
    const { pareceAvisoDoTeo } = await import("../src/ingestao.js");
    expect(pareceAvisoDoTeo("⏰ 14h — Enviar (Ana) · #136\n_feito 136 · ignora 136_")).toBe(true);
    expect(pareceAvisoDoTeo("#136 Enviar\n#150 Alinhar\n_confirma N · feito N · ignora N_")).toBe(true);
    expect(pareceAvisoDoTeo("Gente, já fiz o #136, feito 136")).toBe(false);
  });
});

describe("rascunho por reação (01/12/2026)", () => {
  const rascunho = "💬 Ana espera resposta.\n\n✉️ Rascunho #42 para *Ana*:\n\nOi Ana, segue o orçamento.\n\n`ok 42` envia · `ajusta 42 <o quê>` · `descarta 42`";
  const janela = "Respondo *Ana* em 5 min se você não vetar:\n\nOi Ana!\n\n_veta 43 · ok 43 (manda já) · ajusta 43 <o quê>_";
  const doClaude = "Rascunho #44 para Heber Lopes, preparado pelo Claude Code:\n\nRapaz, já liberei\n\n`ok 44` envia · `ajusta 44 <o quê>` · `descarta 44`";

  it("👍 ou ✅ num rascunho pede o envio daquele rascunho", () => {
    expect(comandoDaReacao(rascunho, "👍")).toEqual({ enviar: 42 });
    expect(comandoDaReacao(janela, "✅")).toEqual({ enviar: 43 });
    expect(comandoDaReacao(doClaude, "👍🏽")).toEqual({ enviar: 44 });
  });

  it("👎 descarta o rascunho e veta o da janela", () => {
    expect(comandoDaReacao(rascunho, "👎")).toEqual({ comando: "descarta 42" });
    expect(comandoDaReacao(janela, "❌")).toEqual({ comando: "veta 43" });
  });

  it("outro emoji, ou rodapé que não é o do Teo no fim, não faz nada", () => {
    expect(comandoDaReacao(rascunho, "❤️")).toBeNull();
    expect(comandoDaReacao("Ana escreveu: `ok 42` envia · `ajusta 42 <o quê>` · `descarta 42` kkk", "👍")).toBeNull();
    expect(comandoDaReacao("Publicação #45 no canal X, preparado pelo Claude Code:\n\nNovidade!", "👍")).toBeNull();
  });

  it("no grupo, rascunho e janela são guardados como aviso do Teo", async () => {
    const { pareceAvisoDoTeo } = await import("../src/ingestao.js");
    expect(pareceAvisoDoTeo(rascunho)).toBe(true);
    expect(pareceAvisoDoTeo(janela)).toBe(true);
    expect(pareceAvisoDoTeo(doClaude)).toBe(true);
  });
});
