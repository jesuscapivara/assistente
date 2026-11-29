import { describe, expect, it } from "vitest";
import { jidsDoDono, lerConfig } from "../src/config.js";
import { itemMinusculo, lerComando } from "../src/controle.js";
import { instanteNoFuso } from "../src/pauta.js";
import { relogio } from "../src/formato.js";

describe("lerComando", () => {
  it.each([
    ["ok", { tipo: "enviar", id: undefined }],
    ["OK 12", { tipo: "enviar", id: 12 }],
    ["manda #7", { tipo: "enviar", id: 7 }],
    ["descarta", { tipo: "descartar", id: undefined }],
    ["não manda 3", { tipo: "descartar", id: 3 }],
    ["ajusta 4 mais formal", { tipo: "ajustar", id: 4, instrucao: "mais formal" }],
    ["ajusta: tira o emoji", { tipo: "ajustar", id: undefined, instrucao: "tira o emoji" }],
    ["feito 9", { tipo: "compromisso", acao: "feito", id: 9 }],
    ["ignora #2", { tipo: "compromisso", acao: "descartado", id: 2 }],
    ["fora Grupo da Família", { tipo: "excluir", nome: "Grupo da Família" }],
    ["volta Pedro", { tipo: "incluir", nome: "Pedro" }],
    ["inclui o projetos@exemplo.com.br no meet de amanhã e manda o email", { tipo: "pedido", texto: "inclui o projetos@exemplo.com.br no meet de amanhã e manda o email" }],
    ["inclui o Pedro na reunião de sexta", { tipo: "pedido", texto: "inclui o Pedro na reunião de sexta" }],
    ["resumo", { tipo: "resumo" }],
    ["perfil", { tipo: "perfil" }],
    ["regra: nunca marco nada antes das 9", { tipo: "regra", texto: "nunca marco nada antes das 9" }],
    ["esquece 4", { tipo: "esquecer", id: 4 }],
    ["esquece a regra #4", { tipo: "esquecer", id: 4 }],
    ["estuda", { tipo: "estudar" }],
  ])("%s", (texto, esperado) => {
    expect(lerComando(texto)).toEqual(esperado);
  });

  it("frase comum vai para o Claude, mesmo começando com palavra de comando", () => {
    expect(lerComando("ok, e o que eu combinei com a Fernanda?")).toEqual({
      tipo: "pedido",
      texto: "ok, e o que eu combinei com a Fernanda?",
    });
    expect(lerComando("manda um oi pro João")).toEqual({ tipo: "pedido", texto: "manda um oi pro João" });
  });
});

describe("config", () => {
  const base = {
    DATABASE_URL: "postgres://x",
    EVOLUTION_API_URL: "http://evolution:8080",
    EVOLUTION_INSTANCE_TOKEN: "t",
    WEBHOOK_TOKEN: "0123456789abcdef",
    DONO_NUMERO: "5551999990000",
  };

  it("valida e aplica os padrões", () => {
    const c = lerConfig(base);
    // Voz e perguntas no Sonnet; leitura e o resto no Haiku (o Opus custa o dobro do Sonnet e 40x o Haiku).
    expect(c.MODELO).toBe("claude-sonnet-5-5");
    expect(c.MODELO_EXTRACAO).toBe("claude-haiku-5-5");
    expect(c.MODELO_LEVE).toBe("claude-haiku-5-5");
    expect(c.RESUMO_IMAGEM).toBe(true);
    expect(c.RESUMO_HORA).toBe("07:30");
  });

  it("recusa número com máscara e token curto", () => {
    expect(() => lerConfig({ ...base, DONO_NUMERO: "(51) 99999-0000" })).toThrow(/DONO_NUMERO/);
    expect(() => lerConfig({ ...base, WEBHOOK_TOKEN: "curto" })).toThrow(/WEBHOOK_TOKEN/);
  });

  it("canal de controle aceita o número e os LIDs", () => {
    expect([...jidsDoDono({ DONO_NUMERO: "5551999990000", DONO_LIDS: "123456, 789@lid" })]).toEqual([
      "5551999990000@s.whatsapp.net",
      "123456@lid",
      "789@lid",
    ]);
  });
});

describe("relogio", () => {
  it("usa o fuso do dono, não o do servidor", () => {
    // 02:10 UTC é 23:10 do dia anterior em São Paulo.
    expect(relogio(new Date("2026-10-22T02:10:00Z"), "America/Sao_Paulo")).toEqual({ dia: "2026-10-21", hora: "23:10" });
  });
});

describe("comandos que a auditoria pegou (29/11/2026)", () => {
  it("ajusta sem o quê não vira instrução; cobra A é a letra; volta a responder é retoma", () => {
    expect(lerComando("ajusta 12")).toEqual({ tipo: "ajustar", id: 12, instrucao: "" });
    expect(lerComando("ajusta")).toEqual({ tipo: "ajustar", id: undefined, instrucao: "" });
    expect(lerComando("ajusta 12 mais curto")).toEqual({ tipo: "ajustar", id: 12, instrucao: "mais curto" });
    expect(lerComando("cobra A")).toMatchObject({ tipo: "item", acao: "cobra", letra: "A" });
    expect(lerComando("cobra Ana")).toEqual({ tipo: "cobrar", nome: "Ana" });
    expect(lerComando("volta a responder")).toEqual({ tipo: "retoma" });
    expect(lerComando("volta Pedro")).toEqual({ tipo: "incluir", nome: "Pedro" });
  });

  it("letra minúscula ambígua só quando é a última palavra", () => {
    expect(itemMinusculo("resolvi a")).toMatchObject({ acao: "resolvi", letra: "A" });
    expect(itemMinusculo("Ignora e")).toMatchObject({ acao: "ignora", letra: "E" });
    expect(itemMinusculo("adia o sábado")).toBeNull();
    expect(itemMinusculo("responde a Ana")).toBeNull();
    expect(itemMinusculo("resolvi A")).toBeNull();
  });
});

describe("instanteNoFuso", () => {
  it("hora sem fuso é do relógio do dono; com Z ou offset, vale o texto", () => {
    expect(instanteNoFuso("2026-12-01T15:00", "America/Sao_Paulo")?.toISOString()).toBe("2026-12-01T18:00:00.000Z");
    expect(instanteNoFuso("2026-12-01T15:00:00", "America/Sao_Paulo")?.toISOString()).toBe("2026-12-01T18:00:00.000Z");
    expect(instanteNoFuso("2026-12-01", "America/Sao_Paulo")?.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(instanteNoFuso("2026-12-01T15:00:00Z", "America/Sao_Paulo")?.toISOString()).toBe("2026-12-01T15:00:00.000Z");
    expect(instanteNoFuso("2026-12-01T15:00:00-03:00", "America/Sao_Paulo")?.toISOString()).toBe("2026-12-01T18:00:00.000Z");
    expect(instanteNoFuso("amanhã", "America/Sao_Paulo")).toBeNull();
  });
});
