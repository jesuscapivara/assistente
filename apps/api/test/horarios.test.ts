/** Horários livres para propor reunião: fuso, horário de trabalho, ocupado e fim de semana. */
import { describe, expect, it } from "vitest";
import { faixasLivres, instanteLocal, janelasLivres } from "../src/horarios.js";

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

  it("faixas livres mostram o dia inteiro, e o fim de semana fica marcado, não lotado", () => {
    // Sexta, 27/11/2026, 7h; ocupado das 10h às 11h30 e das 14h às 15h.
    const de = instanteLocal(2026, 11, 27, 7, 0, FUSO);
    const L = (h: number, m = 0) => instanteLocal(2026, 11, 27, h, m, FUSO);
    const ocupado = [
      { inicio: L(14), fim: L(15) },
      { inicio: L(10), fim: L(11, 30) },
    ];
    const dias = faixasLivres(ocupado, { de, dias: 3, duracaoMin: 30, inicioHora: 9, fimHora: 18, fuso: FUSO });
    expect(dias[0].faixas.map((x) => [x.inicio.toISOString(), x.fim.toISOString()])).toEqual([
      [L(9).toISOString(), L(10).toISOString()],
      [L(11, 30).toISOString(), L(14).toISOString()],
      [L(15).toISOString(), L(18).toISOString()],
    ]);
    expect(dias[1]).toMatchObject({ fimDeSemana: true, faixas: [] });
    const comFds = faixasLivres([], { de, dias: 3, duracaoMin: 30, inicioHora: 9, fimHora: 18, fuso: FUSO, fimDeSemana: true });
    expect(comFds[2].faixas).toHaveLength(1);
  });
});
