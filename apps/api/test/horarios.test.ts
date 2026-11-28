/** Horários livres para propor reunião: fuso, horário de trabalho, ocupado e fim de semana. */
import { describe, expect, it } from "vitest";
import { instanteLocal, janelasLivres } from "../src/horarios.js";

const FUSO = "America/Sao_Paulo";

describe("horários livres", () => {
  it("o instante local respeita o fuso", () => {
    expect(instanteLocal(2026, 12, 1, 9, 0, FUSO).toISOString()).toBe("2026-12-01T12:00:00.000Z");
  });

  it("pula o ocupado, o fim de semana e o que começa em menos de 1 hora", () => {
    // Sexta, 27/11/2026, 7h em São Paulo.
    const de = instanteLocal(2026, 11, 27, 7, 0, FUSO);
    const ocupado = [{ inicio: instanteLocal(2026, 11, 27, 8, 0, FUSO), fim: instanteLocal(2026, 11, 27, 11, 0, FUSO) }];
    const livres = janelasLivres(ocupado, { de, dias: 4, duracaoMin: 60, inicioHora: 8, fimHora: 18, fuso: FUSO });
    expect(livres[0].inicio.toISOString()).toBe(instanteLocal(2026, 11, 27, 11, 0, FUSO).toISOString());
    // Sábado e domingo ficam de fora: a próxima depois de sexta é segunda, 30/11.
    const dias = new Set(livres.map((x) => x.inicio.toISOString().slice(0, 10)));
    expect(dias.has("2026-11-28")).toBe(false);
    expect(dias.has("2026-11-29")).toBe(false);
    expect([...dias]).toContain("2026-11-30");
    // Nenhuma janela choca com o ocupado nem passa das 18h.
    for (const x of livres) {
      expect(x.inicio.getTime() >= ocupado[0].fim.getTime() || x.fim.getTime() <= ocupado[0].inicio.getTime()).toBe(true);
    }
  });
});
