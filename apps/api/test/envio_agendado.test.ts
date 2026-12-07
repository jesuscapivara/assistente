import { describe, expect, it } from "vitest";
import { lerComando } from "../src/controle.js";
import { horarioInvalido, lerHorario, quandoPorExtenso } from "../src/envio_agendado.js";

const FUSO = "America/Cuiaba";
// Domingo 06/12/2026, 20h de Cuiabá (UTC-4).
const AGORA = new Date("2026-12-07T00:00:00Z");
const em = (texto: string) => lerHorario(texto, AGORA, FUSO)?.toISOString() ?? null;

describe("envio agendado pelo dono", () => {
  it("lê o horário no fuso do dono", () => {
    expect(em("amanhã 7h")).toBe("2026-12-07T11:00:00.000Z");
    expect(em("amanha às 07:30")).toBe("2026-12-07T11:30:00.000Z");
    expect(em("às 21h")).toBe("2026-12-07T01:00:00.000Z");
    // Hora sem dia que já passou: amanhã.
    expect(em("7h")).toBe("2026-12-07T11:00:00.000Z");
    expect(em("hoje 19h")).toBe("2026-12-06T23:00:00.000Z");
    expect(em("08/12 8h")).toBe("2026-12-08T12:00:00.000Z");
    expect(em("05/01 9h")).toBe("2027-01-05T13:00:00.000Z");
    expect(em("segunda 7h")).toBe("2026-12-07T11:00:00.000Z");
    expect(em("domingo 10h")).toBe("2026-12-13T14:00:00.000Z");
    expect(em("quarta-feira 14h15")).toBe("2026-12-09T18:15:00.000Z");
    expect(em("25h")).toBeNull();
    expect(em("depois")).toBeNull();
  });

  it("recusa horário passado e longe demais", () => {
    expect(horarioInvalido(new Date("2026-12-06T23:00:00Z"), AGORA)).toMatch(/já passou/);
    expect(horarioInvalido(new Date("2027-02-01T00:00:00Z"), AGORA)).toMatch(/30 dias/);
    expect(horarioInvalido(new Date("2026-12-07T11:00:00Z"), AGORA)).toBeNull();
  });

  it("mostra a hora no fuso", () => {
    expect(quandoPorExtenso(new Date("2026-12-07T11:00:00Z"), FUSO)).toBe("seg 07/12 às 07:00");
  });

  it("separa o ok com hora do ok comum", () => {
    expect(lerComando("ok 332 amanhã 7h")).toEqual({ tipo: "agendar", id: 332, quando: "amanhã 7h" });
    expect(lerComando("manda 12 às 19h30")).toEqual({ tipo: "agendar", id: 12, quando: "às 19h30" });
    expect(lerComando("ok 12")).toEqual({ tipo: "enviar", id: 12 });
    expect(lerComando("desagenda 12")).toEqual({ tipo: "desagendar", id: 12 });
    expect(lerComando("agendados")).toEqual({ tipo: "agendados" });
    expect(lerComando("ok 12 obrigado").tipo).toBe("pedido");
  });
});
