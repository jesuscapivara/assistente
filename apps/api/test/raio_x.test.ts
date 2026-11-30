/**
 * Raio-X do WhatsApp (sem IA): sem resposta, promessas do dono, quem esfriou e o volume do mês,
 * com letras na pauta; o primeiro sai uma vez só. Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { lerComando } from "../src/controle.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { lerPauta } from "../src/pauta.js";
import { montarRaioX, primeiroRaioX, raioXParaEnviar } from "../src/raio_x.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const ANA = "5565911111111@s.whatsapp.net";
const BRUNO = "5565922222222@s.whatsapp.net";
const CAIO = "5565933333333@s.whatsapp.net";
const GRUPO = "120363000000000001@g.us";

describe("comando", () => {
  it("raio-x, raio x e raiox viram o comando", () => {
    for (const t of ["raio-x", "Raio X", "raiox?"]) expect(lerComando(t)).toEqual({ tipo: "raiox" });
  });

  it("ajuda curta e ajuda tudo", () => {
    expect(lerComando("ajuda")).toEqual({ tipo: "ajuda", tudo: false });
    expect(lerComando("Ajuda tudo")).toEqual({ tipo: "ajuda", tudo: true });
    expect(lerComando("help comandos")).toEqual({ tipo: "ajuda", tudo: true });
  });

  it("ajuda por assunto, com apelidos e acento; frase longa é pedido livre", async () => {
    const { ajudaDoTopico } = await import("../src/controle.js");
    expect(lerComando("ajuda ofertas")).toEqual({ tipo: "ajuda", tudo: false, topico: "ofertas" });
    expect(ajudaDoTopico("ofertas")).toMatch(/^🛒 \*Ofertas\*\n[\s\S]*`interesse monitor 27 até 900`/);
    expect(ajudaDoTopico("Promoção")).toMatch(/^🛒 \*Ofertas\*/);
    expect(ajudaDoTopico("memória")).toMatch(/^🧠/);
    expect(ajudaDoTopico("autonomia")).toMatch(/^🚦 \*Envio automático\*/);
    expect(ajudaDoTopico("xyz")).toMatch(/^🔍 Não tenho ajuda sobre "xyz"[\s\S]*`ajuda ofertas`/);
    expect(lerComando("ajuda a fazer uma proposta para a Ana")).toEqual({ tipo: "pedido", texto: "ajuda a fazer uma proposta para a Ana" });
  });
});

describe.skipIf(!URL_TESTE)("raio-x", () => {
  let db: Db;
  let n = 0;
  const msg = (jid: string, deMim: boolean, texto: string, diasAtras: number) =>
    db.query(
      `INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ($1, $2, $3, 'texto', $4, now() - make_interval(days => $5::int))`,
      [`m${++n}`, jid, deMim, texto, diasAtras],
    );

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    await db.query("TRUNCATE contatos, mensagens, estado, compromissos RESTART IDENTITY CASCADE");
    await db.query(`INSERT INTO contatos (jid, nome, grupo) VALUES ($1, 'Ana', false), ($2, 'Bruno', false), ($3, 'Caio', false), ($4, 'Obra', true)`, [ANA, BRUNO, CAIO, GRUPO]);
    await msg(ANA, true, "oi Ana", 3);
    await msg(ANA, false, "consegue mandar o orçamento da cozinha?", 2); // sem resposta
    await msg(BRUNO, false, "e o projeto?", 2);
    await msg(BRUNO, true, "te mando amanhã o projeto revisado", 1); // promessa; respondeu
    for (let i = 0; i < 22; i++) await msg(CAIO, i % 2 === 0, `assunto ${i}`, 60 + i); // esfriou
    await msg(GRUPO, false, "alguém sabe do cimento?", 1); // grupo não conta
  });

  it("acha quem ficou sem resposta, o que o dono prometeu e quem esfriou", async () => {
    const r = await montarRaioX(db);
    expect(r.sem_resposta.map((x) => [x.letra, x.nome, x.dias])).toEqual([["A", "Ana", 2]]);
    expect(r.promessas.map((p) => [p.nome, p.texto])).toEqual([["Bruno", "te mando amanhã o projeto revisado"]]);
    expect(r.esfriaram.map((e) => e.nome)).toEqual(["Caio"]);
    expect(r.mensagens_30d).toBe(4);
    expect(r.conversas_30d).toBe(2);
  });

  it("o texto tem os blocos e as letras vão para a pauta", async () => {
    const { texto } = await raioXParaEnviar(db);
    expect(texto).toMatch(/🔎 \*Raio-X do seu WhatsApp\*/);
    expect(texto).toMatch(/\*A\.\* Ana — há 2 dias: "consegue mandar o orçamento da cozinha\?"/);
    expect(texto).toMatch(/🤝 \*Você disse que ia fazer\*\n• Bruno: "te mando amanhã o projeto revisado"/);
    expect(texto).toMatch(/❄️ \*Esfriaram\*\n• Caio — \d+ dias sem conversa/);
    expect(texto).toMatch(/Mande \*responde A\*/);
    expect(await lerPauta(db)).toEqual([{ letra: "A", tipo: "espera", titulo: "Ana", jid: ANA }]);
  });

  it("o primeiro Raio-X sai uma vez só", async () => {
    const enviados: string[] = [];
    expect(await primeiroRaioX(db, async (t) => void enviados.push(t))).toBe(true);
    expect(await primeiroRaioX(db, async (t) => void enviados.push(t))).toBe(false);
    expect(enviados).toHaveLength(1);
  });
});

describe("tempo poupado", () => {
  it("6 s por mensagem lida, 1 min por aviso, 3 min por resposta pronta", async () => {
    const { tempoPoupado } = await import("../src/proativo.js");
    expect(tempoPoupado(100, 5, 1)).toBe("~18 min");
    expect(tempoPoupado(1240, 14, 6)).toBe("~2 h 40");
    expect(tempoPoupado(1200, 0, 0)).toBe("~2 h");
    expect(tempoPoupado(0, 0, 0)).toBe("~1 min");
    // 115 min: arredonda antes de separar, nada de "~1 h 60".
    expect(tempoPoupado(1150, 0, 0)).toBe("~2 h");
  });
});
