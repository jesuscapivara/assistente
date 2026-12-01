/**
 * Verificação OAuth do Google (30/11/2026, docs/planos/VERIFICACAO-GOOGLE.md): o produto pede só
 * o que usa e não chama API fora dos escopos concedidos. Sem banco: interfaces falsas.
 */
import { describe, expect, it } from "vitest";
import { ESCOPO_MEET_AVULSO, ESCOPOS_GOOGLE_PRODUTO, leDriveAlheio, temMeetAvulso } from "../src/escopos_google.js";
import { ferramentasGoogle } from "../src/ferramentas_google.js";
import { criarGoogle, type Google } from "../src/google.js";
import { comCaixaEncaminhada, temGmail } from "../src/caixa_email.js";
import { emailsEnviadosSemResposta, emailsVigiados } from "../src/vigia.js";
import { MAX_DESTINATARIOS_EMAIL } from "../src/anti_disparo.js";
import type { Db } from "../src/db.js";

const SP = "America/Sao_Paulo";

describe("escopos do produto", () => {
  it("agenda no escopo mínimo: calendar.events + calendar.freebusy, nunca auth/calendar", () => {
    expect(ESCOPOS_GOOGLE_PRODUTO).toContain("https://www.googleapis.com/auth/calendar.events");
    expect(ESCOPOS_GOOGLE_PRODUTO).toContain("https://www.googleapis.com/auth/calendar.freebusy");
    expect(ESCOPOS_GOOGLE_PRODUTO).not.toContain("https://www.googleapis.com/auth/calendar");
    expect(ESCOPOS_GOOGLE_PRODUTO).not.toContain("https://www.googleapis.com/auth/calendar.calendarlist.readonly");
  });

  it("sem escopo restrito: nada de Gmail, Drive inteiro nem Meet avulso", () => {
    expect(temGmail(ESCOPOS_GOOGLE_PRODUTO)).toBe(false);
    expect(leDriveAlheio(ESCOPOS_GOOGLE_PRODUTO)).toBe(false);
    expect(temMeetAvulso(ESCOPOS_GOOGLE_PRODUTO)).toBe(false);
    expect(ESCOPOS_GOOGLE_PRODUTO.filter((e) => /\/auth\/drive$|\/auth\/drive\.readonly|gmail/.test(e))).toEqual([]);
  });

  it("Drive alheio só com drive.readonly ou drive; conexão sem escopos é o legado", () => {
    expect(leDriveAlheio(["https://www.googleapis.com/auth/drive.readonly"])).toBe(true);
    expect(leDriveAlheio(["https://www.googleapis.com/auth/drive"])).toBe(true);
    expect(leDriveAlheio(["https://www.googleapis.com/auth/drive.file"])).toBe(false);
    expect(leDriveAlheio([])).toBe(true);
  });
});

describe("criar_meet só com o escopo do Meet avulso", () => {
  const google = { meetAvulso: async () => "https://meet.google.com/abc" } as unknown as Google;
  const nomes = (escopos?: string[]) =>
    ferramentasGoogle({ google, fuso: SP, expediente: { inicioH: 9, fimH: 18 }, enderecosDoDono: async () => new Set(), escopos }).map((t) => t.name);

  it("ausente com os escopos do produto", () => {
    const n = nomes(ESCOPOS_GOOGLE_PRODUTO);
    expect(n).not.toContain("criar_meet");
    // O Meet de evento segue: vem do calendar.events.
    expect(n).toContain("adicionar_meet");
    expect(n).toContain("criar_evento");
  });

  it("presente com meetings.space.created, e no legado sem escopos", () => {
    expect(nomes([...ESCOPOS_GOOGLE_PRODUTO, ESCOPO_MEET_AVULSO])).toContain("criar_meet");
    expect(nomes()).toContain("criar_meet");
  });
});

describe("convidar: limite pelo evento inteiro", () => {
  function fetchFalso(convidadosAtuais: number) {
    const chamadas: { url: string; metodo: string }[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? "GET";
      chamadas.push({ url, metodo });
      if (url.includes("oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (metodo === "GET") {
        return new Response(JSON.stringify({ attendees: Array.from({ length: convidadosAtuais }, (_, i) => ({ email: `p${i}@x.com` })) }));
      }
      return new Response(JSON.stringify({ id: "e1", summary: "Obra", start: { dateTime: "2026-12-01T13:00:00-03:00" }, end: { dateTime: "2026-12-01T14:00:00-03:00" } }));
    }) as unknown as typeof fetch;
    return { f, chamadas };
  }
  const cred = { clientId: "c", clientSecret: "s", refreshToken: "r", fuso: SP };

  it("recusa quando os que já estão mais os novos passam do limite, sem PATCH", async () => {
    const { f, chamadas } = fetchFalso(MAX_DESTINATARIOS_EMAIL - 1);
    await expect(criarGoogle(cred, f).convidar("e1", ["novo1@y.com", "novo2@y.com"])).rejects.toThrow(/Recusado: o evento ficaria com 11 convidados/);
    expect(chamadas.some((c) => c.metodo === "PATCH")).toBe(false);
  });

  it("aceita até o limite; quem já está não conta duas vezes", async () => {
    const { f, chamadas } = fetchFalso(MAX_DESTINATARIOS_EMAIL - 1);
    await criarGoogle(cred, f).convidar("e1", ["p0@x.com", "novo@y.com"]);
    expect(chamadas.some((c) => c.metodo === "PATCH")).toBe(true);
  });

  it("a ferramenta devolve a recusa como resposta ao agente", async () => {
    const google = {
      convidar: async () => {
        throw new Error("Recusado: o evento ficaria com 12 convidados.");
      },
    } as unknown as Google;
    const fs = ferramentasGoogle({ google, fuso: SP, expediente: { inicioH: 9, fimH: 18 }, enderecosDoDono: async () => new Set(["a@x.com"]) });
    const t = fs.find((x) => x.name === "convidar_para_evento") as any;
    expect(await t.run({ evento_id: "e1", emails: ["a@x.com"] })).toMatch(/^Recusado: o evento ficaria/);
  });
});

describe("Gmail não é chamado sem o escopo", () => {
  /** Google que falha o teste se alguém tocar numa API de verdade. */
  const chamadas: string[] = [];
  const bruto = new Proxy({} as Google, {
    get: (_a, nome) => async (url?: string) => {
      chamadas.push(`${String(nome)} ${url ?? ""}`);
      return {};
    },
  });
  const db = { query: async () => ({ rows: [], rowCount: 0 }) } as unknown as Db;
  const google = comCaixaEncaminhada(bruto, db);
  // 10:00 cai na rodada dos dois vigias (a cada 5 e a cada 30 minutos).
  const agora = new Date("2026-12-01T13:00:00Z");

  it("vigias de e-mail não chamam a API do Gmail no produto", async () => {
    expect(await emailsVigiados({ db, fuso: SP, avisar: async () => {}, google }, agora)).toBe(0);
    expect(await emailsEnviadosSemResposta({ db, fuso: SP, avisar: async () => {}, google }, agora)).toBe(0);
    expect(chamadas.filter((c) => c.includes("gmail"))).toEqual([]);
  });

  it("a busca de e-mail vai à caixa encaminhada, não ao Google", async () => {
    await google.emails("in:inbox is:unread newer_than:2d", 8);
    expect(chamadas).toEqual([]);
  });
});
