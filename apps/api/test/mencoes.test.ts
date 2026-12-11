/** Menção em grupo e aviso que pede ação (pedido do Lucas, 11/12/2026). Sem banco. */
import { describe, expect, it } from "vitest";
import { pedeAcao } from "../src/central_avisos.js";
import { resolverMencoes } from "../src/mencoes.js";
import { previa } from "../src/rascunho.js";

const VINICIUS = { p: { jid: "5565999990001@s.whatsapp.net", lid: "111222333@lid", admin: false, dono: false }, nomes: ["Vinicius Souza"] };
const VINI_2 = { p: { jid: "5565999990002@s.whatsapp.net", lid: null, admin: false, dono: false }, nomes: ["Vinícius Lima"] };
const DENISON = { p: { jid: "5565999990003@s.whatsapp.net", lid: null, admin: false, dono: false }, nomes: ["Denison", "Den"] };

describe("resolverMencoes", () => {
  it("@Nome de uma pessoa só vira @dígitos do LID, com o jid na menção", () => {
    const r = resolverMencoes("Oi @Vinicius, tudo certo?", [VINICIUS, DENISON]);
    expect(r.texto).toBe("Oi @111222333, tudo certo?");
    expect(r.mencoes.jids).toEqual(["111222333@lid"]);
    expect(r.marcados).toEqual(["Vinicius Souza"]);
  });
  it("sem LID, vai pelo número; sem acento e minúsculo também acha", () => {
    const r = resolverMencoes("@denison confere a laje", [VINICIUS, DENISON]);
    expect(r.texto).toBe("@5565999990003 confere a laje");
    expect(r.mencoes.jids).toEqual(["5565999990003@s.whatsapp.net"]);
  });
  it("dois com o mesmo nome: a palavra seguinte desempata; sem ela, fica como texto", () => {
    const ambos = [VINICIUS, VINI_2];
    expect(resolverMencoes("@Vinicius Lima traz a nota", ambos).texto).toBe("@5565999990002 traz a nota");
    const r = resolverMencoes("@Vinicius traz a nota", ambos);
    expect(r.texto).toBe("@Vinicius traz a nota");
    expect(r.semPessoa).toEqual(["Vinicius"]);
    expect(r.mencoes.jids).toEqual([]);
  });
  it("@todos marca o grupo; e-mail e quem não está no grupo ficam como estão", () => {
    const r = resolverMencoes("@todos mandem para lucas@gmail.com e falem com @Fulano", [VINICIUS]);
    expect(r.mencoes.todos).toBe(true);
    expect(r.texto).toBe("@todos mandem para lucas@gmail.com e falem com @Fulano");
    expect(r.semPessoa).toEqual(["Fulano"]);
  });
  it("@número de quem está no grupo usa o LID dele", () => {
    expect(resolverMencoes("@65999990001 ok?", [VINICIUS]).mencoes.jids).toEqual(["111222333@lid"]);
  });
});

describe("pedeAcao", () => {
  it("rascunho, autonomia, vigia, importante, golpe e prazo pedem; resumo e resposta não", () => {
    expect(pedeAcao(previa(5, "Ana", "oi"))).toBe(true);
    expect(pedeAcao(previa(5, "Ana", "oi").replace("ok 5", "ok P5"))).toBe(true);
    expect(pedeAcao("Respondo *Ana* em 10 min se você não vetar:\n\noi\n\n_veta 3 · ok 3 (manda já) · ajusta 3 <o quê>_")).toBe(true);
    expect(pedeAcao("💬 *Ana* respondeu:\n> chegou")).toBe(true);
    expect(pedeAcao("⭐ *Robson*:\n> me liga")).toBe(true);
    expect(pedeAcao("⚠️ *Cuidado, pode ser golpe* — X: motivo.")).toBe(true);
    expect(pedeAcao("⏰ 14:00 — pagar boleto (Ana) · #3\n_feito 3 · ignora 3_")).toBe(true);
    expect(pedeAcao("☀️ *Bom dia*\nNada urgente hoje.")).toBe(false);
    expect(pedeAcao("✅ Rascunho #5 enviado para *Ana*.")).toBe(false);
  });
});
