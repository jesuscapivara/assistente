/**
 * Orçamento sem resposta (sem IA): proposta do dono pela frase ou pelo arquivo, sem nenhuma
 * mensagem da pessoa depois; aviso uma vez por proposta, com letra na pauta depois das que já
 * existem. Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { avisarOrcamentos, orcamentosSemResposta } from "../src/orcamentos.js";
import { gravarPauta, lerPauta } from "../src/pauta.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const ANA = "5565911111111@s.whatsapp.net";
const BRUNO = "5565922222222@s.whatsapp.net";
const CAIO = "5565933333333@s.whatsapp.net";
const DORA = "5565944444444@s.whatsapp.net";

describe.skipIf(!URL_TESTE)("orçamento sem resposta", () => {
  let db: Db;
  let n = 0;
  const msg = (jid: string, deMim: boolean, texto: string, diasAtras: number, tipo = "texto") =>
    db.query(
      `INSERT INTO mensagens (id, chat_jid, de_mim, tipo, texto, enviada_em) VALUES ($1, $2, $3, $4, $5, now() - make_interval(days => $6::int))`,
      [`m${++n}`, jid, deMim, tipo, texto, diasAtras],
    );

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    await db.query("TRUNCATE contatos, mensagens, estado, alertas RESTART IDENTITY CASCADE");
    await db.query(`INSERT INTO contatos (jid, nome) VALUES ($1, 'Ana'), ($2, 'Bruno'), ($3, 'Caio'), ($4, 'Dora')`, [ANA, BRUNO, CAIO, DORA]);
    await msg(ANA, true, "Segue o orçamento da cozinha, total R$ 12.000", 5); // parado
    await msg(BRUNO, true, "[arquivo: Proposta Casa Bruno.pdf]", 4, "documento"); // parado, pelo arquivo
    await msg(CAIO, true, "a proposta fica em R$ 8 mil", 6);
    await msg(CAIO, false, "vou ver com a minha esposa", 5); // respondeu
    await msg(DORA, true, "o valor total é R$ 3.000", 1); // recente demais
  });

  it("acha as propostas paradas, pela frase e pelo arquivo, as mais antigas primeiro", async () => {
    const r = await orcamentosSemResposta(db, 3);
    expect(r.map((o) => [o.nome, o.dias])).toEqual([
      ["Ana", 5],
      ["Bruno", 4],
    ]);
    expect(r[1].trecho).toBe("Proposta Casa Bruno.pdf");
  });

  it("avisa uma vez por proposta, com letras depois das que já estão na pauta", async () => {
    await gravarPauta(db, [{ letra: "A", tipo: "espera", titulo: "Fernanda", jid: "x@s.whatsapp.net" }]);
    const avisos: string[] = [];
    const deps = { db, avisar: async (t: string) => void avisos.push(t) };
    expect(await avisarOrcamentos(deps, 3)).toBe(2);
    expect(avisos[0]).toMatch(/^💼 \*Orçamento sem resposta\*\n\*B\.\* Ana — há 5 dias: "Segue o orçamento da cozinha/);
    expect(avisos[0]).toMatch(/\*C\.\* Bruno — há 4 dias/);
    expect(avisos[0]).toMatch(/\*responde B\* prepara um lembrete gentil/);
    expect((await lerPauta(db)).map((p) => [p.letra, p.titulo])).toEqual([
      ["A", "Fernanda"],
      ["B", "Ana (orçamento)"],
      ["C", "Bruno (orçamento)"],
    ]);
    expect(await avisarOrcamentos(deps, 3)).toBe(0);
    expect(avisos).toHaveLength(1);
  });
});
