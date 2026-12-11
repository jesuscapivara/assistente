/**
 * Códigos curtos de rascunho e compromisso (migration 026, pedido do Lucas de 10/12/2026): o número
 * que o dono digita volta a ser pequeno. Com Postgres de verdade (DATABASE_URL_TESTE).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { abrirDb, migrar, type Db } from "../src/db.js";
import * as repo from "../src/repo.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const ANA = "5565999990001@s.whatsapp.net";

describe.skipIf(!URL_TESTE)("códigos curtos", () => {
  let db: Db;
  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => db?.end());
  beforeEach(async () => {
    await db.query("TRUNCATE contatos, rascunhos, compromissos RESTART IDENTITY CASCADE");
    await db.query("INSERT INTO contatos (jid, nome) VALUES ($1, 'Ana')", [ANA]);
  });

  /** Empurra a decisão para antes da quarentena de 24 h. */
  const envelhecer = (tabela: string, id: number) =>
    db.query(`UPDATE ${tabela} SET criado_em = now() - interval '3 days', decidido_em = now() - interval '2 days' WHERE id = $1`, [id]);

  it("rascunho: o número decidido há mais de 24 h volta para a fila, o aguardando nunca", async () => {
    const a = await repo.criarRascunho(db, ANA, "um", "");
    const b = await repo.criarRascunho(db, ANA, "dois", "");
    const c = await repo.criarRascunho(db, ANA, "três", "");
    expect([a.codigo, b.codigo, c.codigo]).toEqual([1, 2, 3]);

    // Decidido agora: o 1 fica em quarentena, o próximo é o 4.
    await repo.decidirRascunho(db, a.id, "enviado");
    expect((await repo.criarRascunho(db, ANA, "quatro", "")).codigo).toBe(4);

    // Passadas as 24 h, o 1 está livre de novo; o 2, ainda aguardando, continua ocupado.
    await envelhecer("rascunhos", a.id);
    await envelhecer("rascunhos", b.id);
    const novo = await repo.criarRascunho(db, ANA, "cinco", "");
    expect(novo.codigo).toBe(1);
    expect(novo.id).toBe(5);

    // "ok 1" acha o rascunho novo, não o de dois dias atrás.
    expect((await repo.rascunhoPorCodigo(db, 1))?.texto).toBe("cinco");
    expect((await repo.rascunhoPorCodigo(db, 2))?.texto).toBe("dois");
    expect((await repo.criarRascunho(db, ANA, "seis", "")).codigo).toBe(5);
  });

  it("compromisso: o mesmo, contando sugerido e confirmado como em aberto", async () => {
    const k1 = (await repo.criarCompromisso(db, { chatJid: ANA, descricao: "mandar o memorial", quando: null, responsavel: "eu" }))!;
    const k2 = (await repo.criarCompromisso(db, { chatJid: ANA, descricao: "ligar para a obra", quando: null, responsavel: "eu" }))!;
    expect([k1.codigo, k2.codigo]).toEqual([1, 2]);

    await repo.mudarCompromisso(db, k1.id, "feito");
    await envelhecer("compromissos", k1.id);
    // O confirmado continua em aberto mesmo velho: o 2 não se repete.
    await repo.mudarCompromisso(db, k2.id, "confirmado");
    await db.query("UPDATE compromissos SET criado_em = now() - interval '3 days' WHERE id = $1", [k2.id]);

    const k3 = (await repo.criarCompromisso(db, { chatJid: ANA, descricao: "pagar o boleto", quando: null, responsavel: "eu" }))!;
    expect(k3.codigo).toBe(1);
    expect((await repo.compromissoPorCodigo(db, 1))?.id).toBe(k3.id);
    expect((await repo.criarCompromisso(db, { chatJid: ANA, descricao: "visitar o terreno", quando: null, responsavel: "eu" }))!.codigo).toBe(3);
  });

  it("dois rascunhos ao mesmo tempo não pegam o mesmo número", async () => {
    const criados = await Promise.all(Array.from({ length: 8 }, (_, i) => repo.criarRascunho(db, ANA, `r${i}`, "")));
    expect(new Set(criados.map((r) => r.codigo)).size).toBe(8);
    expect(Math.max(...criados.map((r) => r.codigo))).toBe(8);
  });

  it("pedido novo para a mesma conversa substitui o rascunho que esperava, com o mesmo número", async () => {
    const BIA = "5565999990002@s.whatsapp.net";
    await db.query("INSERT INTO contatos (jid, nome) VALUES ($1, 'Bia')", [BIA]);
    // Fantasmas de antes da correção: dois esperando para a Ana.
    const velho1 = await repo.criarRascunho(db, ANA, "v1", "");
    const velho2 = await repo.criarRascunho(db, ANA, "v2", "");
    const daBia = await repo.criarRascunho(db, BIA, "oi Bia", "");
    await db.query("UPDATE rascunhos SET envio_dono_em = now() + interval '1 hour' WHERE id = $1", [velho2.id]);

    const novo = await repo.substituirOuCriarRascunho(db, ANA, "v3", "pedido");
    expect(novo).toMatchObject({ id: velho2.id, codigo: velho2.codigo, substituiu: true });
    const linhas = (await db.query("SELECT id, texto, status, envio_dono_em FROM rascunhos ORDER BY id")).rows;
    expect(linhas.find((r) => r.id === velho2.id)).toMatchObject({ texto: "v3", status: "aguardando", envio_dono_em: null });
    expect(linhas.find((r) => r.id === velho1.id)?.status).toBe("descartado");
    expect(linhas.find((r) => r.id === daBia.id)?.status).toBe("aguardando");

    // Com anexo é outra mensagem: não toca no rascunho de texto.
    const anexo = await repo.criarAnexo(db, { nome: "a.pdf", mimetype: "application/pdf", dados: Buffer.from("x") });
    const comAnexo = await repo.substituirOuCriarRascunho(db, ANA, "segue", "", anexo);
    expect(comAnexo.substituiu).toBe(false);
    expect((await repo.lerRascunho(db, velho2.id))?.status).toBe("aguardando");

    // Sem nenhum esperando, cria.
    await repo.decidirRascunho(db, velho2.id, "enviado");
    expect((await repo.substituirOuCriarRascunho(db, ANA, "v4", "")).substituiu).toBe(false);
  });
});
