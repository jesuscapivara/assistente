/**
 * Marca por configuração (white-label, 29/11/2026): sem variável nenhuma, tudo como o KoreOS Teo
 * de sempre; com o .env do Fólio, o nome, o grupo e o que some (KoreOS, site).
 */
import { describe, expect, it } from "vitest";
import { grupoSemEmoji, lerMarca, MARCA } from "../src/marca.js";

describe("marca", () => {
  it("sem variáveis, é o KoreOS Teo de sempre", () => {
    const m = lerMarca({});
    expect(m).toEqual({
      nome: "Teo",
      nomeCompleto: "KoreOS Teo",
      grupo: "✨ Teo KoreOS",
      perfilFrota: "Teo · KoreOS",
      cor: "#5e7a18",
      koreos: true,
      site: true,
      slug: "koreos-teo",
      agente: "KoreOS-Teo",
    });
    expect(grupoSemEmoji(m)).toBe("Teo KoreOS");
  });

  it("os testes rodam com a marca padrão (os textos esperados dos outros testes dependem disso)", () => {
    expect(MARCA.nome).toBe("Teo");
    expect(MARCA.nomeCompleto).toBe("KoreOS Teo");
  });

  it("variável em branco vale como ausente", () => {
    expect(lerMarca({ MARCA_NOME: "  ", MARCA_KOREOS: "" }).nome).toBe("Teo");
    expect(lerMarca({ MARCA_KOREOS: "" }).koreos).toBe(true);
  });

  it("o Fólio: nome, grupo, sem KoreOS e sem site; slug e User-Agent em ASCII", () => {
    const m = lerMarca({
      MARCA_NOME: "Fólio",
      MARCA_NOME_COMPLETO: "Fólio",
      MARCA_GRUPO: "⚖️ Fólio",
      MARCA_KOREOS: "0",
      MARCA_SITE: "0",
      MARCA_COR: "#1F2A44",
    });
    expect(m.nome).toBe("Fólio");
    expect(m.grupo).toBe("⚖️ Fólio");
    expect(grupoSemEmoji(m)).toBe("Fólio");
    expect(m.koreos).toBe(false);
    expect(m.site).toBe(false);
    expect(m.cor).toBe("#1F2A44");
    expect(m.slug).toBe("folio");
    expect(m.agente).toBe("Folio");
    // Sem perfil próprio da frota, fica o do Teo (o número da frota é da plataforma).
    expect(m.perfilFrota).toBe("Teo · KoreOS");
  });
});
