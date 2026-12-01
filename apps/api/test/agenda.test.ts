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

describe("várias agendas e rede instável (01/12/2026)", () => {
  const CAL = "https://www.googleapis.com/calendar/v3";
  const ev = (id: string, uid: string, h: number, titulo: string) => ({
    id,
    iCalUID: uid,
    summary: titulo,
    start: { dateTime: `2026-12-01T${h}:00:00-04:00` },
    end: { dateTime: `2026-12-01T${h + 1}:00:00-04:00` },
  });
  const lista = {
    items: [
      { id: "eu@x.com", primary: true, selected: true, accessRole: "owner", summary: "eu@x.com" },
      { id: "socio@x.com", selected: true, accessRole: "owner", summary: "m a n á" },
      { id: "desligada@x.com", selected: false, accessRole: "owner", summary: "desligada" },
    ],
  };

  it("junta a principal e as agendas ligadas, sem repetir a reunião que está nas duas", async () => {
    const { f, chamadas } = fetchFalso({
      "GET https://www.googleapis.com/calendar/v3/users/me/calendarList": lista,
      [`GET ${CAL}/calendars/primary/events?`]: { items: [ev("p1", "u-blomker", 15, "Implantação blomker")] },
      [`GET ${CAL}/calendars/socio%40x.com/events?`]: { items: [ev("s1", "u-blomker", 15, "Implantação blomker"), ev("s2", "u-aluguel", 13, "KOREOS & DE ALUGUEL")] },
    });
    const g = criarGoogle(cred, f);
    const evs = await g.eventos(new Date("2026-12-01T04:00:00Z"), new Date("2026-12-02T04:00:00Z"));
    expect(evs.map((e) => e.titulo)).toEqual(["KOREOS & DE ALUGUEL", "Implantação blomker"]);
    expect(evs[0].id).toBe("ag:socio%40x.com:s2");
    expect(evs[0].agenda).toBe("m a n á");
    expect(evs[1].id).toBe("p1");
    expect(chamadas.some((c) => c.url.includes("desligada"))).toBe(false);

    // Remarcar um evento da agenda do sócio vai à agenda dele, e o id continua o composto.
    const { f: f2, chamadas: ch2 } = fetchFalso({ [`PATCH ${CAL}/calendars/socio%40x.com/events/s2`]: ev("s2", "u-aluguel", 14, "KOREOS & DE ALUGUEL") });
    const r = await criarGoogle(cred, f2).remarcar("ag:socio%40x.com:s2", new Date("2026-12-01T18:00:00Z"), new Date("2026-12-01T19:00:00Z"));
    expect(ch2.filter((c) => c.metodo !== "POST").every((c) => c.url.startsWith(`${CAL}/calendars/socio%40x.com/events/s2`))).toBe(true);
    expect(r.id).toBe("ag:socio%40x.com:s2");
  });

  it("livre/ocupado consulta todas as agendas lidas", async () => {
    const { f, chamadas } = fetchFalso({
      "GET https://www.googleapis.com/calendar/v3/users/me/calendarList": lista,
      [`POST ${CAL}/freeBusy`]: {
        calendars: {
          primary: { busy: [{ start: "2026-12-01T19:00:00Z", end: "2026-12-01T20:00:00Z" }] },
          "socio@x.com": { busy: [{ start: "2026-12-01T17:00:00Z", end: "2026-12-01T18:00:00Z" }] },
        },
      },
    });
    const oc = await criarGoogle(cred, f).ocupado(new Date("2026-12-01T04:00:00Z"), new Date("2026-12-02T04:00:00Z"));
    expect(oc).toHaveLength(2);
    expect(JSON.parse(chamadas.find((c) => c.url.endsWith("/freeBusy"))!.corpo!).items).toEqual([{ id: "primary" }, { id: "socio@x.com" }]);
  });

  it("sem o escopo da lista de agendas, fica só a principal", async () => {
    const f = (async (url: string) => {
      if (url.includes("oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (url.includes("/calendarList")) return new Response('{"error":{"code":403}}', { status: 403 });
      return new Response(JSON.stringify({ items: [ev("p1", "u1", 9, "Só a principal")] }));
    }) as unknown as typeof fetch;
    const evs = await criarGoogle(cred, f).eventos(new Date("2026-12-01T04:00:00Z"), new Date("2026-12-02T04:00:00Z"));
    expect(evs.map((e) => e.titulo)).toEqual(["Só a principal"]);
  });

  it("rede caindo: leitura tenta de novo; criar evento não repete", async () => {
    let falhas = 0;
    const chamadas: string[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      chamadas.push(`${init?.method ?? "GET"} ${url}`);
      if (url.includes("oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (url.includes("/calendarList")) return new Response("{}");
      if (falhas < 1) {
        falhas++;
        throw new TypeError("fetch failed");
      }
      return new Response(JSON.stringify({ items: [ev("p1", "u1", 9, "Reunião")] }));
    }) as unknown as typeof fetch;
    const g = criarGoogle(cred, f);
    expect((await g.eventos(new Date("2026-12-01T04:00:00Z"), new Date("2026-12-02T04:00:00Z"))).length).toBe(1);

    falhas = 0;
    await expect(g.criarEvento({ titulo: "x", inicio: new Date(), fim: new Date() })).rejects.toThrow("fetch failed");
    expect(chamadas.filter((c) => c.startsWith("POST https://www.googleapis.com/calendar/v3/calendars/primary/events"))).toHaveLength(1);
  });

  it("a principal fora é erro, não lista vazia", async () => {
    const f = (async (url: string) => {
      if (url.includes("oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (url.includes("/calendarList")) return new Response("{}");
      return new Response("erro", { status: 401 });
    }) as unknown as typeof fetch;
    await expect(criarGoogle(cred, f).eventos(new Date(), new Date(Date.now() + 86400_000))).rejects.toThrow("Google 401");
  });
});

describe("revisão: fusos, contas e falhas parciais", () => {
  const CAL = "https://www.googleapis.com/calendar/v3";
  const lista = { items: [{ id: "socio@x.com", selected: true, accessRole: "owner", summary: "sócio" }] };
  const tok = (url: string) => url.includes("oauth2.googleapis.com/token") && new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));

  it("mesma reunião com fusos diferentes nas duas agendas aparece uma vez", async () => {
    const f = (async (url: string) => {
      const t = tok(url);
      if (t) return t;
      if (url.includes("/calendarList")) return new Response(JSON.stringify(lista));
      const dt = url.includes("/calendars/primary/") ? "2026-12-01T10:00:00-03:00" : "2026-12-01T13:00:00Z";
      return new Response(JSON.stringify({ items: [{ id: "x", iCalUID: "u1", summary: "Reunião", start: { dateTime: dt }, end: { dateTime: dt } }] }));
    }) as unknown as typeof fetch;
    expect(await criarGoogle(cred, f).eventos(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-02T00:00:00Z"))).toHaveLength(1);
  });

  it("agenda compartilhada com rede fora é erro; sem acesso (404) só fica de fora", async () => {
    const com = (status: number | "rede") =>
      (async (url: string) => {
        const t = tok(url);
        if (t) return t;
        if (url.includes("/calendarList")) return new Response(JSON.stringify(lista));
        if (url.startsWith(`${CAL}/calendars/socio`)) {
          if (status === "rede") throw new TypeError("fetch failed");
          return new Response("{}", { status });
        }
        return new Response(JSON.stringify({ items: [] }));
      }) as unknown as typeof fetch;
    await expect(criarGoogle(cred, com("rede")).eventos(new Date(), new Date(Date.now() + 86400_000))).rejects.toThrow("fetch failed");
    expect(await criarGoogle(cred, com(404)).eventos(new Date(), new Date(Date.now() + 86400_000))).toEqual([]);
  }, 15_000);
});

describe("agendas indicadas, sem o escopo da lista (01/12/2026)", () => {
  it("lê a principal e as indicadas, com o nome que o events.list devolve", async () => {
    const f = (async (url: string) => {
      if (url.includes("oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (url.includes("/calendarList")) return new Response('{"error":{"code":403}}', { status: 403 });
      if (url.includes("/calendars/socio%40x.com/")) {
        return new Response(JSON.stringify({ summary: "m a n á", items: [{ id: "s1", iCalUID: "u2", summary: "KOREOS & DE ALUGUEL", start: { dateTime: "2026-12-01T13:00:00-04:00" }, end: { dateTime: "2026-12-01T14:00:00-04:00" } }] }));
      }
      if (url.includes("/calendars/sumiu%40x.com/")) return new Response("{}", { status: 404 });
      return new Response(JSON.stringify({ items: [] }));
    }) as unknown as typeof fetch;
    const g = criarGoogle({ ...cred, agendasIndicadas: async () => ["socio@x.com", "sumiu@x.com", "primary"] }, f);
    const evs = await g.eventos(new Date("2026-12-01T04:00:00Z"), new Date("2026-12-02T04:00:00Z"));
    expect(evs.map((e) => [e.titulo, e.agenda, e.id])).toEqual([["KOREOS & DE ALUGUEL", "m a n á", "ag:socio%40x.com:s1"]]);
  });
});
