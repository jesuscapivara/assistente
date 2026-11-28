/**
 * Central de avisos do produto: canal escolhido em ordem (Telegram, site, WhatsApp do
 * KoreOS), código de ativação e o teto do número de avisos. Contra um Postgres de verdade,
 * com DATABASE_URL_TESTE (sem ela, pula). Telegram e Evolution são falsos (fetch).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarAssistente } from "../src/assistentes.js";
import { criarCentralDeAvisos, WHATSAPP_POR_PESSOA_HORA } from "../src/central_avisos.js";
import { criarCofre } from "../src/cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const cofre = criarCofre("segredo-de-teste-com-mais-de-32-caracteres");

describe.skipIf(!URL_TESTE)("central de avisos", () => {
  let db: Db;
  let id = "";
  let chamadas: { url: string; corpo: any }[] = [];
  let encaminhados: unknown[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    chamadas.push({ url: String(url), corpo: typeof init?.body === "string" ? JSON.parse(init.body) : null });
    return Response.json(String(url).includes("api.telegram.org") ? { ok: true, result: {} } : { data: { Info: { ID: "X1" } } });
  }) as unknown as typeof fetch;
  const central = () =>
    criarCentralDeAvisos({
      db,
      cofre,
      urlPublica: "https://teo.exemplo",
      telegram: { token: "123:abc", bot: "TeoBot" },
      evolutionUrl: "http://evolution",
      encaminhar: async (a, m) => void encaminhados.push({ a, m }),
      log: { info: () => {}, warn: () => {} },
      fetcher,
    });

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    const velhos = await db.query<{ rolname: string }>("SELECT rolname FROM pg_roles WHERE rolname ~ '^a_[0-9a-f]{12}$'");
    for (const { rolname } of velhos.rows) {
      await db.query(`DROP SCHEMA IF EXISTS ${rolname} CASCADE`);
      await db.query(`DROP ROLE ${rolname}`);
    }
    await migrar(db, pastaMigracoesProduto);
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u1', 'Ana', 'ana@x.com', true)`);
    id = (await criarAssistente(db, cofre, "u1", "Ana")).id;
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    chamadas = [];
    encaminhados = [];
    await db.query("UPDATE assistentes SET telegram_chat_id = NULL, aviso_whatsapp = NULL");
    await db.query("TRUNCATE avisos_codigos, push_inscricoes, produto_config, avisos_whatsapp_enviados");
  });

  it("sem canal ligado, não entrega (o assistente usa o chat consigo mesmo)", async () => {
    expect(await central().entregar(id, { texto: "oi" })).toEqual([]);
  });

  it("o /start com código liga o Telegram, e dali o aviso vai por lá", async () => {
    const c = central();
    const codigo = await c.gerarCodigo(id, "telegram");
    expect(await c.consumirCodigo(codigo, "telegram")).toBe(id);
    expect(await c.consumirCodigo(codigo, "telegram")).toBeNull(); // uso único
    await db.query("UPDATE assistentes SET telegram_chat_id = '999' WHERE id = $1", [id]);
    expect(await c.entregar(id, { texto: "💬 *Bruno* respondeu" })).toEqual(["telegram"]);
    expect(chamadas[0].url).toMatch(/sendMessage$/);
    expect(chamadas[0].corpo.chat_id).toBe("999");
  });

  it("'ativar CÓDIGO' no número de avisos liga o WhatsApp, e o teto por pessoa vale", async () => {
    const c = central();
    await c.gravarInstancia({ nome: "teo-avisos", token: "tok", numero: "5565999990000" });
    const codigo = await c.gerarCodigo(id, "whatsapp");
    await c.webhookWhatsapp({
      event: "Message",
      data: { Info: { ID: "W1", Chat: "5565988887777@s.whatsapp.net", Sender: "5565988887777@s.whatsapp.net", IsFromMe: false, IsGroup: false, Timestamp: new Date().toISOString() }, Message: { conversation: `ativar ${codigo}` } },
    });
    expect((await db.query("SELECT aviso_whatsapp FROM assistentes WHERE id = $1", [id])).rows[0].aviso_whatsapp).toBe("5565988887777");
    // Depois de ligado, o que a pessoa escreve ali vai para o assistente dela.
    await c.webhookWhatsapp({
      event: "Message",
      data: { Info: { ID: "W2", Chat: "5565988887777@s.whatsapp.net", Sender: "5565988887777@s.whatsapp.net", IsFromMe: false, IsGroup: false, Timestamp: new Date().toISOString() }, Message: { conversation: "ok 12" } },
    });
    expect(encaminhados).toEqual([{ a: id, m: { texto: "ok 12" } }]);

    for (let i = 0; i < WHATSAPP_POR_PESSOA_HORA; i++) await db.query("INSERT INTO avisos_whatsapp_enviados (assistente_id) VALUES ($1)", [id]);
    expect(await c.entregar(id, { texto: "mais um" })).toEqual([]);
  }, 30_000);
});
