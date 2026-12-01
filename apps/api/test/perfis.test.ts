/**
 * Perfil por profissão (29/11/2026): o trecho entra no system sem mexer no prompt de quem é
 * geral, e o PERFIL_FIXO do .env manda sobre a escolha da pessoa.
 */
import { describe, expect, it } from "vitest";
import { ambienteDoAssistente, type Assistente } from "../src/assistentes.js";
import { criarCofre } from "../src/cofre.js";
import { sistemaComPerfil } from "../src/ia.js";
import { opcoesDePerfil, perfilEfetivo, perfilValido, PERFIS, trechoDoPerfil } from "../src/perfis.js";

const cofre = criarCofre("x".repeat(40));
const assistente: Assistente = {
  id: "abc123abc123",
  user_id: "u1",
  nome: "Ana Souza",
  numero: "5511999990000",
  esquema: "a_abc123abc123",
  senha_db: cofre.cifrar("senha"),
  token_instancia: cofre.cifrar("token"),
  webhook_token: cofre.cifrar("webhook-token-123"),
  instancia: "teo-abc123abc123",
  porta: 3101,
  estado: "conectado",
  // Campos do Multi WhatsApp F1: o perfil principal de sempre.
  perfil_nome: "Pessoal",
  perfil_letra: "P",
  perfil_cor: "perfil-1",
  principal: true,
  ordem: 0,
};
const opcoes = { cofre, urlDoBanco: "postgres://u:s@db:5432/x", evolutionUrl: "http://evolution:8080", hostInterno: "api" };

describe("catálogo de perfis", () => {
  it("geral não acrescenta nada; advogado traz prazos, CNJ, sigilo e o sim antes de enviar", () => {
    expect(trechoDoPerfil("geral")).toBe("");
    expect(trechoDoPerfil(undefined)).toBe("");
    expect(trechoDoPerfil("astronauta")).toBe("");
    const adv = trechoDoPerfil("advogado");
    expect(adv.startsWith("\n\n# Perfil do dono: advocacia")).toBe(true);
    expect(adv).toMatch(/Prazos processuais e audiências são a prioridade máxima/);
    expect(adv).toMatch(/CNJ/);
    expect(adv).toMatch(/Sigilo profissional/);
    expect(adv).toMatch(/sem o sim expresso do dono/);
    expect(trechoDoPerfil("arquiteto")).toMatch(/arquiteto/);
  });

  it("valida o id e lista as opções sem o trecho do prompt", () => {
    expect(perfilValido(" Advogado ")).toBe("advogado");
    expect(perfilValido("toString")).toBeNull();
    expect(opcoesDePerfil().map((o) => o.id)).toEqual(Object.keys(PERFIS));
    expect(opcoesDePerfil()[0]).not.toHaveProperty("instrucao");
  });

  it("todo perfil tem o gancho de ferramentas próprias (vazio por enquanto)", () => {
    for (const p of Object.values(PERFIS)) expect(p.ferramentas).toEqual([]);
  });
});

describe("trecho no system", () => {
  it("sem perfil, o system é o bloco de sempre, com a marca de cache", () => {
    expect(sistemaComPerfil("instruções", "")).toEqual([{ type: "text", text: "instruções", cache_control: { type: "ephemeral" } }]);
    expect(sistemaComPerfil("instruções", trechoDoPerfil("geral"))).toHaveLength(1);
  });

  it("com perfil, o trecho vai num bloco depois do texto fixo e o cache marca o último", () => {
    const s = sistemaComPerfil("instruções", trechoDoPerfil("advogado"));
    expect(s).toHaveLength(2);
    expect(s[0]).toEqual({ type: "text", text: "instruções" });
    expect(s[1].text.startsWith("# Perfil do dono: advocacia")).toBe(true);
    expect(s[1].cache_control).toEqual({ type: "ephemeral" });
  });
});

describe("PERFIL_FIXO", () => {
  it("o fixo manda sobre a escolha; sem fixo, vale a escolha; sem nada, geral", () => {
    expect(perfilEfetivo("arquiteto", "advogado")).toBe("advogado");
    expect(perfilEfetivo("arquiteto", undefined)).toBe("arquiteto");
    expect(perfilEfetivo("arquiteto", "")).toBe("arquiteto");
    expect(perfilEfetivo(null, null)).toBe("geral");
    expect(perfilEfetivo("inexistente", "tambem-nao")).toBe("geral");
  });

  it("o processo da pessoa recebe TEO_PERFIL já resolvido, e o env_extra não troca", () => {
    const env = (base: Record<string, string>, perfil?: string) =>
      ambienteDoAssistente({ ...assistente, env_extra: cofre.cifrar(JSON.stringify({ TEO_PERFIL: "arquiteto" })) }, opcoes, base, [], { perfil });
    expect(env({}, "arquiteto").TEO_PERFIL).toBe("arquiteto");
    expect(env({ PERFIL_FIXO: "advogado" }, "arquiteto").TEO_PERFIL).toBe("advogado");
    expect(env({}, undefined).TEO_PERFIL).toBe("geral");
  });
});
