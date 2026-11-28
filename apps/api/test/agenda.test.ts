/** Remarcar, cancelar e Meet no cliente do Google: o que vai para a API do Calendar e do Meet. */
import { describe, expect, it } from "vitest";
import { criarGoogle } from "../src/google.js";

function fetchFalso(respostas: Record<string, unknown>) {
  const chamadas: { url: string; metodo: string; corpo?: string }[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? "GET";
    chamadas.push({ url, metodo, corpo: init?.body as string | undefined });
    if (url.includes("oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
    const chave = Object.keys(respostas).find((k) => `${metodo} ${url}`.includes(k));
    return new Response(chave ? JSON.stringify(respostas[chave]) : "{}");
  }) as unknown as typeof fetch;
  return { f, chamadas };
}

const cred = { clientId: "c", clientSecret: "s", refreshToken: "r", fuso: "America/Sao_Paulo" };

describe("agenda e Meet", () => {
  it("remarcar avisa os convidados só quando há convidados", async () => {
    const { f, chamadas } = fetchFalso({
      "GET https://www.googleapis.com/calendar/v3/calendars/primary/events/e1": { attendees: [{ email: "ana@x.com" }] },
      "PATCH https://www.googleapis.com/calendar/v3/calendars/primary/events/e1": { id: "e1", summary: "Obra", start: { dateTime: "2026-12-01T13:00:00-03:00" }, end: { dateTime: "2026-12-01T14:00:00-03:00" }, attendees: [{ email: "ana@x.com" }] },
    });
    const g = criarGoogle(cred, f);
    await g.remarcar("e1", new Date("2026-12-01T16:00:00Z"), new Date("2026-12-01T17:00:00Z"));
    const patch = chamadas.find((c) => c.metodo === "PATCH")!;
    expect(patch.url).toContain("sendUpdates=all");
    expect(JSON.parse(patch.corpo!).start.dateTime).toBe("2026-12-01T16:00:00.000Z");
  });

  it("cancelar sem convidados não manda e-mail a ninguém", async () => {
    const { f, chamadas } = fetchFalso({ "GET https://www.googleapis.com/calendar/v3/calendars/primary/events/e2": { attendees: [] } });
    await criarGoogle(cred, f).cancelar("e2");
    const del = chamadas.find((c) => c.metodo === "DELETE")!;
    expect(del.url).toContain("sendUpdates=none");
  });

  it("Meet avulso pela API do Meet e Meet num evento existente", async () => {
    const { f, chamadas } = fetchFalso({
      "POST https://meet.googleapis.com/v2/spaces": { meetingUri: "https://meet.google.com/abc-defg-hij" },
      "PATCH https://www.googleapis.com/calendar/v3/calendars/primary/events/e3": { hangoutLink: "https://meet.google.com/xyz" },
    });
    const g = criarGoogle(cred, f);
    expect(await g.meetAvulso()).toBe("https://meet.google.com/abc-defg-hij");
    expect(await g.adicionarMeet("e3")).toBe("https://meet.google.com/xyz");
    expect(chamadas.find((c) => c.url.includes("/events/e3"))!.url).toContain("conferenceDataVersion=1");
  });
});
