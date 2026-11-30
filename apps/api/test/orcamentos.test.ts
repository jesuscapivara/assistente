/**
 * Orçamento sem resposta (sem IA): proposta do dono numa negociação de verdade (a pessoa pediu
 * preço antes, ou a mensagem traz a proposta com valor), sem nenhuma mensagem da pessoa depois,
 * entre 3 e 21 dias. PDF de proposta sem pedido de preço não conta (os dois avisos errados de
 * 29/11/2026). Aviso uma vez por proposta, com letra depois das que já estão na pauta.
 * Com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { avisarOrcamentos, orcamentosSemResposta } from "../src/orcamentos.js";
import { cuidarDoItem, gravarPauta, lerPauta } from "../src/pauta.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const ANA = "5565911111111@s.whatsapp.net";
const BRUNO = "5565922222222@s.whatsapp.net";
const CAIO = "5565933333333@s.whatsapp.net";
const DORA = "5565944444444@s.whatsapp.net";
const EVA = "5565955555555@s.whatsapp.net";
const VINI = "5565966666666@s.whatsapp.net";
const PAULO = "5565977777777@s.whatsapp.net";
const GIL = "5565988888888@s.whatsapp.net";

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
    await db.query(
      `INSERT INTO contatos (jid, nome) VALUES ($1, 'Ana'), ($2, 'Bruno'), ($3, 'Caio'), ($4, 'Dora'), ($5, 'Eva'), ($6, 'Vinicius'), ($7, 'Paulo'), ($8, 'Gil')`,
      [ANA, BRUNO, CAIO, DORA, EVA, VINI, PAULO, GIL],
    );
    // Pediu preço e não respondeu a proposta: conta.
    await msg(ANA, false, "me passa o orçamento da cozinha?", 7);
    await msg(ANA, true, "Segue o orçamento da cozinha", 5);
    await msg(BRUNO, false, "quanto fica a casa toda?", 6);
    await msg(BRUNO, true, "[arquivo: Proposta Casa Bruno.pdf]", 4, "documento");
    // Sem pedido, mas a mensagem traz a proposta com valor: conta.
    await msg(EVA, true, "o orçamento da reforma fica R$ 5.000", 6);
    // Os dois erros: PDF de proposta sem ninguém ter pedido preço. Não conta.
    await msg(VINI, true, "[arquivo: Proposta_260413_Mana_RaphaelAraujo.pdf]", 5, "documento");
    await msg(PAULO, true, "[arquivo: Sua proposta com o Claude - KoreOS.pdf]", 5, "documento");
    // Respondeu, recente demais ou antigo demais: não conta.
    await msg(CAIO, false, "qual o valor do projeto?", 8);
    await msg(CAIO, true, "a proposta fica em R$ 8 mil", 6);
    await msg(CAIO, false, "vou ver com a minha esposa", 5);
    await msg(DORA, false, "quanto custa?", 2);
    await msg(DORA, true, "o valor total é R$ 3.000", 1);
    await msg(GIL, false, "me manda a proposta", 30);
    await msg(GIL, true, "segue a proposta", 25);
  });

  it("só negociação de verdade: pedido de preço antes ou proposta com valor; PDF solto não", async () => {
    const r = await orcamentosSemResposta(db, 3);
    expect(r.map((o) => [o.nome, o.dias])).toEqual([
      ["Eva", 6],
      ["Ana", 5],
      ["Bruno", 4],
    ]);
    expect(r[2].trecho).toBe("Proposta Casa Bruno.pdf");
  });

  it("avisa uma vez por proposta, com letras depois das que já estão na pauta", async () => {
    await gravarPauta(db, [{ letra: "A", tipo: "espera", titulo: "Fernanda", jid: "x@s.whatsapp.net" }]);
    const avisos: string[] = [];
    const deps = { db, avisar: async (t: string) => void avisos.push(t) };
    expect(await avisarOrcamentos(deps, 3)).toBe(3);
    expect(avisos[0]).toMatch(/^💼 \*Orçamento sem resposta\*\n\*B\.\* Eva — há 6 dias: "o orçamento da reforma fica R\$ 5\.000"/);
    expect(avisos[0]).toMatch(/\*responde B\* prepara um lembrete gentil/);
    expect((await lerPauta(db)).map((p) => [p.letra, p.titulo])).toEqual([
      ["A", "Fernanda"],
      ["B", "Eva (orçamento)"],
      ["C", "Ana (orçamento)"],
      ["D", "Bruno (orçamento)"],
    ]);
    expect(await avisarOrcamentos(deps, 3)).toBe(0);
    expect(avisos).toHaveLength(1);
  });

  it("ignora num orçamento só cala o aviso: sem lição e sem mexer no espera_resposta", async () => {
    await db.query("UPDATE contatos SET espera_resposta = TRUE WHERE jid = $1", [ANA]);
    const licoes: string[] = [];
    const deps = { db, fuso: "America/Sao_Paulo", corrigir: async (_jid: string, c: string) => (licoes.push(c), "Aprendi.") };
    const r = await cuidarDoItem(deps, { letra: "C", tipo: "orcamento", titulo: "Ana (orçamento)", jid: ANA }, "ignora");
    expect(r).toMatch(/não aviso mais/);
    expect(licoes).toEqual([]);
    expect((await db.query("SELECT espera_resposta FROM contatos WHERE jid = $1", [ANA])).rows[0].espera_resposta).toBe(true);
    expect((await orcamentosSemResposta(db, 3)).map((o) => o.nome)).not.toContain("Ana");
  });
});
