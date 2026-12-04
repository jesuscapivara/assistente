import { describe, expect, it } from "vitest";
import { etapaEmTexto } from "../src/controle.js";
import type { Db } from "../src/db.js";

const semBanco = { query: async () => ({ rows: [] }) } as unknown as Db;

describe("aviso de que o pedido vai demorar", () => {
  it("diz o que foi olhar", async () => {
    expect(await etapaEmTexto(semBanco, { nome: "buscar_mensagens", entrada: { termo: "bebida" } })).toBe('🔎 Procurando "bebida" nas conversas, já te falo.');
    expect(await etapaEmTexto(semBanco, { nome: "buscar_contato", entrada: { nome: "cônjuges" } })).toContain("*cônjuges*");
    expect(await etapaEmTexto(semBanco, { nome: "ver_agenda", entrada: {} })).toContain("agenda");
  });

  it("conversa que não acha cai no aviso genérico, sem mostrar o jid", async () => {
    const t = await etapaEmTexto(semBanco, { nome: "ler_conversa", entrada: { jid: "120363405929058312@g.us" } });
    expect(t).toBe("⏳ Já estou vendo, um instante.");
  });
});
