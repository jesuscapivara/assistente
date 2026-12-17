/**
 * QR sem número (17/12/2026): no login, o produto lê na Evolution qual número conectou
 * (`numeroDaInstancia`), pelo jid da instância.
 */
import { describe, expect, it } from "vitest";
import { criarEvolutionAdmin } from "../src/assistentes.js";

function admin(instancias: unknown[]) {
  const fetcher = (async (url: string) => {
    expect(String(url)).toMatch(/\/instance\/all$/);
    return Response.json({ data: instancias });
  }) as unknown as typeof fetch;
  return criarEvolutionAdmin("http://evolution:8080", "chave-global", fetcher);
}

describe("numeroDaInstancia", () => {
  it("tira o aparelho (:1) e o domínio do jid", async () => {
    const a = admin([
      { name: "teo-outro", jid: "5511988887777:3@s.whatsapp.net" },
      { name: "teo-abc", jid: "556599162711:1@s.whatsapp.net" },
    ]);
    expect(await a.numeroDaInstancia("teo-abc")).toBe("556599162711");
  });

  it("sem login (jid vazio), instância que não existe ou jid de LID: null", async () => {
    const a = admin([
      { name: "teo-sem", jid: "" },
      { name: "teo-lid", jid: "123456789012345:2@lid" },
    ]);
    expect(await a.numeroDaInstancia("teo-sem")).toBeNull();
    expect(await a.numeroDaInstancia("teo-lid")).toBeNull();
    expect(await a.numeroDaInstancia("teo-nao-existe")).toBeNull();
  });
});
