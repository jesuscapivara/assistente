/** Aviso do rascunho preparado pelo agente: espera por correção e mostra só o que mudou. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { avisarRascunho, mudancas, textoDoAviso, type AvisoDoRascunho } from "../src/aviso_rascunho.js";

const base = (o: Partial<AvisoDoRascunho> = {}): AvisoDoRascunho => ({
  db: { query: async () => ({ rows: [{ status: "aguardando", texto: o.texto ?? "Oi Robson\nlinha 2" }] }) } as never,
  avisar: async () => {},
  rascunhoId: 1,
  codigo: 1,
  destino: "Rascunho #1 para Robson",
  clipe: "",
  texto: "Oi Robson\nlinha 2",
  canal: false,
  substituiu: false,
  ...o,
});

describe("aviso do rascunho", () => {
  afterEach(() => vi.useRealTimers());

  it("mudanças: só as linhas trocadas; muita mudança vira texto inteiro", () => {
    expect(mudancas("a\nb\nc", "a\nB\nc")).toEqual({ saiu: ["b"], entrou: ["B"] });
    expect(mudancas("a\nb", "a\nb")).toEqual({ saiu: [], entrou: [] });
    expect(mudancas("a", "x\ny\nz")).toBeNull();
  });

  it("primeira vez inteiro; depois de visto, só o que mudou; igual não avisa", () => {
    expect(textoDoAviso(base(), undefined)).toBe("Rascunho #1 para Robson, preparado pelo Claude Code:\n\nOi Robson\nlinha 2\n\n`ok 1` envia · `ajusta 1 <o quê>` · `descarta 1`");
    const t = textoDoAviso(base({ texto: "Oi Robson\nlinha nova" }), "Oi Robson\nlinha 2")!;
    expect(t).toContain("atualizado, mudou só isto");
    expect(t).toContain("➖ linha 2\n➕ linha nova");
    expect(t).not.toContain("Oi Robson");
    expect(textoDoAviso(base(), "Oi Robson\nlinha 2")).toBeNull();
    expect(textoDoAviso(base({ substituiu: true }), undefined)).toMatch(/^Rascunho #1 para Robson \(atualizado: substitui o anterior\), preparado/);
  });

  it("com espera: duas versões seguidas chegam como uma só, a última; e o que já saiu não avisa", async () => {
    vi.useFakeTimers();
    const avisos: string[] = [];
    const avisar = async (t: string) => void avisos.push(t);
    let status = "aguardando";
    let atual = "v1";
    const db = { query: async () => ({ rows: [{ status, texto: atual }] }) } as never;
    await avisarRascunho(base({ db, avisar, esperaMs: 30_000, rascunhoId: 7, texto: "v1" }));
    await vi.advanceTimersByTimeAsync(10_000);
    atual = "v2";
    await avisarRascunho(base({ db, avisar, esperaMs: 30_000, rascunhoId: 7, texto: "v2", substituiu: true }));
    await vi.advanceTimersByTimeAsync(31_000);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain("v2");
    expect(avisos[0]).not.toContain("atualizado");
    // Outro rascunho que o dono mandou antes da espera acabar: nada sai.
    await avisarRascunho(base({ db, avisar, esperaMs: 30_000, rascunhoId: 8, texto: "v2" }));
    status = "enviado";
    await vi.advanceTimersByTimeAsync(31_000);
    expect(avisos).toHaveLength(1);
  });
});
