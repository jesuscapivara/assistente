/** Evento no Outlook: o corpo que vai ao Graph (horário em UTC, sem o "Z") e a permissão de escrita. */
import { describe, expect, it } from "vitest";
import { criarEventoOutlook, escreveNaAgenda, type Microsoft } from "../src/ferramentas_microsoft.js";

describe("agenda do Outlook", () => {
  it("cria o evento em UTC e só escreve com Calendars.ReadWrite", async () => {
    const chamadas: { caminho: string; corpo: any }[] = [];
    const ms: Microsoft = {
      api: async <T,>(caminho: string, init?: RequestInit) => {
        chamadas.push({ caminho, corpo: init?.body ? JSON.parse(String(init.body)) : null });
        return { id: "ev_1" } as T;
      },
      apiTexto: async () => "",
    };
    const id = await criarEventoOutlook(ms, { titulo: "📌 Prazo: contestação", inicio: new Date("2026-12-01T11:00:00Z"), fim: new Date("2026-12-01T11:30:00Z") });
    expect(id).toBe("ev_1");
    expect(chamadas[0]).toMatchObject({
      caminho: "/me/events",
      corpo: { subject: "📌 Prazo: contestação", start: { dateTime: "2026-12-01T11:00:00.000", timeZone: "UTC" }, end: { timeZone: "UTC" } },
    });
    expect(escreveNaAgenda(["User.Read", "Calendars.ReadWrite"])).toBe(true);
    expect(escreveNaAgenda(["Calendars.Read"])).toBe(false);
  });
});
