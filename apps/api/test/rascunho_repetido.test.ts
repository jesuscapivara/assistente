/** O agente do chat não repete o rascunho que a prévia já mostrou (Lucas, 11/12/2026). */
import { describe, expect, it } from "vitest";
import { repeteORascunho } from "../src/controle.js";

describe("repeteORascunho", () => {
  it("o resumo do rascunho já mostrado, ou o '—' pedido, sai", () => {
    expect(repeteORascunho('Rascunho #P37 pronto pra você aprovar. Ainda não mandei.\n\nPra ele: "george..."\n\nResponde "ok 37" pra enviar.')).toBe(true);
    expect(repeteORascunho("—")).toBe(true);
    expect(repeteORascunho("")).toBe(true);
  });
  it("resposta com outra coisa fica", () => {
    expect(repeteORascunho("O George não respondeu desde terça; a última foi sobre o vídeo.")).toBe(false);
    expect(repeteORascunho("Preparei o rascunho, mas o Gabi faz aniversário dia 20, não 19: confira.")).toBe(false);
  });
});
