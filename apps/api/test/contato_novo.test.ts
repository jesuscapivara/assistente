/**
 * Conversa nova por número e contato salvo (contato_novo.ts), com um banco falso em memória:
 * o que importa é a regra (número, conferência no WhatsApp, onde grava), não o SQL.
 */
import { describe, expect, it } from "vitest";
import {
  contatoDoNumero,
  googleGravaContato,
  microsoftGravaContato,
  numeroDoTexto,
  numeroLegivel,
  salvarContato,
} from "../src/contato_novo.js";
import type { Db } from "../src/db.js";
import type { Contato } from "../src/repo.js";
import { jidDaVerificacao, type Evolution } from "../src/whatsapp/evolution.js";

function bancoFalso(inicial: Partial<Contato>[] = []) {
  const contatos = new Map(inicial.map((c) => [c.jid!, { nome: null, nome_push: null, grupo: false, excluido: false, ...c } as Contato]));
  const db = {
    async query(sql: string, p: unknown[] = []) {
      if (/FROM apelidos/.test(sql)) return { rows: [], rowCount: 0 };
      if (/^\s*SELECT .* FROM contatos WHERE jid = \$1/s.test(sql)) {
        const c = contatos.get(String(p[0]));
        return { rows: c ? [c] : [], rowCount: c ? 1 : 0 };
      }
      if (/INSERT INTO contatos/.test(sql)) {
        const c = contatos.get(String(p[0])) ?? ({ jid: String(p[0]), nome: null, nome_push: null, grupo: Boolean(p[1]), excluido: false } as Contato);
        contatos.set(c.jid, c);
        return { rows: [c], rowCount: 1 };
      }
      if (/UPDATE contatos SET nome/.test(sql)) {
        contatos.get(String(p[0]))!.nome = String(p[1]);
        return { rows: [], rowCount: 1 };
      }
      throw new Error(`SQL não previsto no teste: ${sql.slice(0, 80)}`);
    },
  } as unknown as Db;
  return { db, contatos };
}

const evo = (resposta: (n: string) => Promise<string | null>) => ({ verificarNumero: resposta }) as unknown as Evolution;

describe("conversa nova por número", () => {
  it("lê o número do jeito que o dono escreve; nome não é número", () => {
    expect(numeroDoTexto("65 99684-5831")).toBe("5565996845831");
    expect(numeroDoTexto("(65) 3322-1100")).toBe("556533221100");
    expect(numeroDoTexto("+55 65 99684-5831")).toBe("5565996845831");
    expect(numeroDoTexto("+351 912 345 678")).toBe("351912345678");
    expect(numeroDoTexto("Robson")).toBeNull();
    expect(numeroDoTexto("5565996845831@s.whatsapp.net")).toBeNull();
    expect(numeroDoTexto("123")).toBeNull();
    expect(numeroLegivel("5565996845831")).toBe("+55 65 99684-5831");
  });

  it("lê a resposta do /user/check da Evolution GO", () => {
    expect(jidDaVerificacao({ data: { Users: [{ Query: "5565996845831", IsInWhatsapp: true, JID: "556596845831@s.whatsapp.net" }] } })).toBe(
      "556596845831@s.whatsapp.net",
    );
    expect(jidDaVerificacao({ data: { Users: [{ Query: "5565900000000", IsInWhatsapp: false, JID: "" }] } })).toBeNull();
    expect(jidDaVerificacao({ data: [] })).toBeNull();
    expect(jidDaVerificacao("texto")).toBeNull();
  });

  it("cria o contato com o jid que o WhatsApp devolve; sem WhatsApp, recusa; conversa existente é reaproveitada", async () => {
    const { db, contatos } = bancoFalso([{ jid: "5565911112222@s.whatsapp.net", nome: "Ana" }]);
    const semNove = evo(async () => "556596845831@s.whatsapp.net");
    const novo = await contatoDoNumero(db, semNove, "5565996845831");
    expect(typeof novo !== "string" && novo.novo && novo.contato.jid).toBe("556596845831@s.whatsapp.net");
    expect(contatos.has("556596845831@s.whatsapp.net")).toBe(true);

    expect(await contatoDoNumero(db, evo(async () => null), "5565900000000")).toMatch(/não tem WhatsApp/);
    expect(await contatoDoNumero(db, evo(async () => Promise.reject(new Error("503"))), "5565900000001")).toMatch(/Não consegui conferir/);
    expect(contatos.size).toBe(2);

    const ja = await contatoDoNumero(db, evo(async () => { throw new Error("não devia conferir"); }), "5565911112222");
    expect(typeof ja !== "string" && !ja.novo && ja.contato.nome).toBe("Ana");
  });
});

describe("salvar contato", () => {
  it("grava no Teo, no Google e no Outlook com permissão, e lembra da agenda do celular", async () => {
    const { db, contatos } = bancoFalso([{ jid: "5565996845831@s.whatsapp.net" }]);
    const chamadas: { onde: string; url: string; corpo: unknown }[] = [];
    const api = (onde: string) => async (url: string, init?: RequestInit) => {
      chamadas.push({ onde, url, corpo: JSON.parse(String(init?.body)) });
      return {} as never;
    };
    const texto = await salvarContato(
      db,
      { google: { api: api("google"), conta: "dono@gmail.com", grava: true }, microsoft: { api: api("ms"), grava: true } },
      contatos.get("5565996845831@s.whatsapp.net")!,
      "Robson",
    );
    expect(contatos.get("5565996845831@s.whatsapp.net")!.nome).toBe("Robson");
    expect(chamadas).toEqual([
      { onde: "google", url: "https://people.googleapis.com/v1/people:createContact", corpo: { names: [{ givenName: "Robson" }], phoneNumbers: [{ value: "+5565996845831", type: "mobile" }] } },
      { onde: "ms", url: "/me/contacts", corpo: { givenName: "Robson", mobilePhone: "+5565996845831" } },
    ]);
    expect(texto).toMatch(/Google Contatos \(dono@gmail\.com\)/);
    expect(texto).toMatch(/Agenda do celular: o Teo não consegue salvar.*Robson, \+55 65 99684-5831/);
  });

  it("sem permissão ou sem conexão, diz onde não gravou, sem chamar a API", async () => {
    const { db, contatos } = bancoFalso([{ jid: "5565996845831@s.whatsapp.net" }]);
    const nunca = async () => {
      throw new Error("não devia chamar");
    };
    const texto = await salvarContato(db, { google: { api: nunca, grava: false } }, contatos.get("5565996845831@s.whatsapp.net")!, "Robson");
    expect(texto).toMatch(/Google: ligado só com leitura/);
    expect(texto).toMatch(/Microsoft: não está ligada/);
    expect(googleGravaContato(["https://www.googleapis.com/auth/contacts.readonly"])).toBe(false);
    expect(googleGravaContato(["https://www.googleapis.com/auth/contacts"])).toBe(true);
    expect(microsoftGravaContato(["User.Read", "Contacts.ReadWrite"])).toBe(true);
    expect(microsoftGravaContato(["User.Read", "Contacts.Read"])).toBe(false);
  });
});
