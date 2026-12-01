/**
 * Registro e alertas (registro.ts): saneamento do que sai, leitura das linhas do pino com o id do
 * assistente, alerta agrupado e com espera, e o arquivo do dia. O banco é falso (só grava as chamadas).
 */
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { criarRegistro, lerLinha, redigir, regraDe, sanear, type DbRegistro } from "../src/registro.js";

function dbFalso() {
  const chamadas: { sql: string; params: unknown[] }[] = [];
  const enviados = new Map<string, number>();
  const db: DbRegistro = {
    async query(sql, params = []) {
      chamadas.push({ sql, params });
      if (sql.includes("alertas_enviados")) {
        const chave = String(params[0]);
        const espera = Number(params[2]) * 60_000;
        const ultimo = enviados.get(chave);
        if (ultimo !== undefined && Date.now() - ultimo < espera) return { rows: [] };
        enviados.set(chave, Date.now());
        return { rows: [{ chave }] };
      }
      return { rows: [], rowCount: 0 };
    },
  };
  return { db, chamadas };
}

describe("saneamento", () => {
  it("tira token, telefone, e-mail e chave longa do texto", () => {
    const s = redigir(
      "Bearer abc.def-123 bot123456:AAH-xyz 5511987654321@s.whatsapp.net fulano@empresa.com ?token=segredo&x=1 a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6",
    );
    expect(s).not.toMatch(/abc\.def|AAH-xyz|987654321|fulano|segredo|a1b2c3d4e5f6a1b2/);
    expect(s).toContain("?token=***&x=1");
  });

  it("deixa número e booleano; texto só nas chaves conhecidas", () => {
    const d = sanear({ level: 40, msg: "x", texto: "oi, tudo bem? te pago amanhã", corpo: "conversa", status: 500, ok: false, err: "fetch failed", req: { method: "GET", url: "/painel/tok123/x" } });
    expect(d).toEqual({ status: 500, ok: false, err: "fetch failed", req: { method: "GET", url: "/painel/***/x" } });
  });
});

describe("leitura das linhas", () => {
  it("lê a linha do pino do assistente (prefixo [id]) e as do console.warn de 01/12", () => {
    const e = lerLinha('[0123456789ab] {"level":40,"time":1764584400000,"msg":"resumo: agenda não lida","erro":"fetch failed","codigo":"ECONNRESET","host":"www.googleapis.com"}');
    expect(e).toMatchObject({ nivel: 40, assistente: "0123456789ab", msg: "resumo: agenda não lida", dados: { erro: "fetch failed", codigo: "ECONNRESET", host: "www.googleapis.com" } });
    expect(regraDe(e!)?.id).toBe("agenda");
  });

  it("o assistente do produto vem do campo assistente", () => {
    const e = lerLinha('{"level":40,"time":1,"msg":"assistente caiu; reinicio agendado","assistente":"aaaaaaaaaaaa","codigo":1}');
    expect(e?.assistente).toBe("aaaaaaaaaaaa");
    expect(regraDe(e!)?.id).toBe("caiu");
  });

  it("token recusado vira alerta pelo texto do erro", () => {
    const e = lerLinha('{"level":40,"time":1,"msg":"briefing falhou","err":"Error: Google recusou o token: invalid_grant"}', { assistente: "bbbbbbbbbbbb" });
    expect(regraDe(e!)?.id).toBe("token-google");
  });

  it("pilha de erro solta no stderr vira um evento só, de erro", () => {
    const eventos: unknown[] = [];
    const r = criarRegistro({});
    const original = r.evento;
    r.evento = (e) => void eventos.push(e);
    const ler = r.leitor({ assistente: "cccccccccccc", stderr: true });
    ler("TypeError: x is not a function\n    at a (/app/dist/index.js:10)\n");
    ler("    at b (/app/dist/index.js:20)\n");
    r.evento = original;
    expect(eventos).toHaveLength(2);
    expect(eventos[0]).toMatchObject({ nivel: 50, assistente: "cccccccccccc", msg: "texto fora do formato" });
  });

  it("aviso de biblioteca no stderr (leitor de PDF) é aviso, não erro: não alerta", () => {
    const eventos: { nivel: number }[] = [];
    const r = criarRegistro({});
    const original = r.evento;
    r.evento = (e) => void eventos.push(e as { nivel: number });
    r.leitor({ assistente: "cccccccccccc", stderr: true })("Warning: TT: invalid function id: 136\n");
    r.evento = original;
    expect(eventos[0]?.nivel).toBe(40);
  });
});

describe("registro", () => {
  it("grava na tabela só aviso e erro, saneados", async () => {
    const { db, chamadas } = dbFalso();
    const r = criarRegistro({ db });
    r.linha('{"level":30,"time":1,"msg":"request completed"}');
    r.linha('{"level":40,"time":1,"msg":"google: rede falhou","erro":"fetch failed","texto":"conversa do cliente"}', { assistente: "dddddddddddd" });
    await r.gravarFila();
    const ins = chamadas.filter((c) => c.sql.startsWith("INSERT INTO log_eventos"));
    expect(ins).toHaveLength(1);
    expect(ins[0].params).toHaveLength(5);
    expect(String(ins[0].params[4])).not.toContain("conversa");
  });

  it("agrupa os alertas numa mensagem e não repete dentro da espera", async () => {
    const { db } = dbFalso();
    const alertas: string[] = [];
    const r = criarRegistro({ db, alertar: async (t) => void alertas.push(t), nomeDe: async () => "Heber" });
    r.linha('{"level":40,"time":1,"msg":"assistente caiu; reinicio agendado","assistente":"eeeeeeeeeeee"}');
    r.linha('{"level":40,"time":2,"msg":"assistente caiu; reinicio agendado","assistente":"eeeeeeeeeeee"}');
    r.linha('{"level":40,"time":3,"msg":"assistente parado: sem assinatura","assistente":"ffffffffffff"}');
    // Uma falha de rede só não alerta (mínimo 5 na rodada).
    r.linha('{"level":40,"time":4,"msg":"google: rede falhou"}', { assistente: "eeeeeeeeeeee" });
    await r.enviarAlertas();
    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toContain("2 alertas");
    expect(alertas[0]).toContain("Assistente caiu");
    expect(alertas[0]).toContain("Heber · eeeeeeeeeeee · 2×");
    expect(alertas[0]).toContain("Teo de cliente parado");
    expect(alertas[0]).not.toContain("Rede");

    r.linha('{"level":40,"time":5,"msg":"assistente caiu; reinicio agendado","assistente":"eeeeeeeeeeee"}');
    await r.enviarAlertas();
    expect(alertas).toHaveLength(1);
  });

  it("guarda o dia em arquivo, compacta na virada e apaga o que passou de 30 dias", async () => {
    const pasta = await mkdtemp(path.join(tmpdir(), "registro-"));
    await writeFile(path.join(pasta, "teo-2026-10-01.jsonl.gz"), "velho");
    let agora = new Date("2026-12-01T23:59:00Z");
    const r = criarRegistro({ pasta, agora: () => agora });
    r.linha('{"level":40,"time":1764633540000,"msg":"um","texto":"segredo da conversa"}');
    agora = new Date("2026-12-02T00:01:00Z");
    r.linha('{"level":30,"time":1764633660000,"msg":"dois"}');
    await r.fechar();
    // A compactação do dia anterior roda depois de fechar o arquivo.
    for (let i = 0; i < 50 && (await readdir(pasta)).includes("teo-2026-12-01.jsonl"); i++) await new Promise((ok) => setTimeout(ok, 20));
    await r.limpar();
    const nomes = (await readdir(pasta)).sort();
    expect(nomes).toEqual(["teo-2026-12-01.jsonl.gz", "teo-2026-12-02.jsonl"]);
    const ontem = gunzipSync(await readFile(path.join(pasta, "teo-2026-12-01.jsonl.gz"))).toString();
    expect(ontem).toContain('"msg":"um"');
    expect(ontem).not.toContain("segredo");
    expect(await readFile(path.join(pasta, "teo-2026-12-02.jsonl"), "utf8")).toContain('"msg":"dois"');
  });
});
