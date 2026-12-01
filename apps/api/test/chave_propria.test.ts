/**
 * Chave própria da API Anthropic (29/11/2026): quem pode, a validação barata antes de guardar, e
 * a isenção coerente da franquia de perguntas e do teto de IA (o gasto passa a ser da pessoa).
 */
import { describe, expect, it } from "vitest";
import { ambienteDoAssistente, type Assistente } from "../src/assistentes.js";
import {
  chavePropriaPermitida,
  finalDaChave,
  formatoDeChave,
  franquiaDoProcesso,
  listaDePermitidos,
  planoEnxutoDoProcesso,
  SEM_LIMITE,
  tetoDoProcesso,
  validarChaveAnthropic,
} from "../src/chave_propria.js";
import { criarCofre } from "../src/cofre.js";
import { limitesDo, situacaoDoUso } from "../src/franquia.js";

const CHAVE = "sk-ant-api03-" + "a".repeat(40) + "WXYZ";
const cofre = criarCofre("y".repeat(40));
const assistente: Assistente = {
  id: "def456def456",
  user_id: "u2",
  nome: "Rui Prado",
  numero: "5511988880000",
  esquema: "a_def456def456",
  senha_db: cofre.cifrar("senha"),
  token_instancia: cofre.cifrar("token"),
  webhook_token: cofre.cifrar("webhook-token-456"),
  instancia: "teo-def456def456",
  porta: 3102,
  estado: "conectado",
  // Campos do Multi WhatsApp F1: o perfil principal de sempre.
  perfil_nome: "Pessoal",
  perfil_letra: "P",
  perfil_cor: "perfil-1",
  principal: true,
  ordem: 0,
};
const opcoes = { cofre, urlDoBanco: "postgres://u:s@db:5432/x", evolutionUrl: "http://evolution:8080", hostInterno: "api" };

describe("quem pode usar a chave própria", () => {
  it("mesmo formato do CADASTRO_PERMITIDO: e-mail exato ou @dominio", () => {
    const lista = listaDePermitidos(" rui@mdpadv.com , @escritorio.com.br ,");
    expect(lista).toEqual(["rui@mdpadv.com", "@escritorio.com.br"]);
    expect(chavePropriaPermitida("Rui@MDPADV.com", lista)).toBe(true);
    expect(chavePropriaPermitida("ana@escritorio.com.br", lista)).toBe(true);
    expect(chavePropriaPermitida("ana@outro.com", lista)).toBe(false);
  });

  it("* libera todos; vazio não libera ninguém; sem e-mail, nunca", () => {
    expect(chavePropriaPermitida("qualquer@lugar.com", ["*"])).toBe(true);
    expect(chavePropriaPermitida("qualquer@lugar.com", listaDePermitidos(""))).toBe(false);
    expect(chavePropriaPermitida(undefined, ["*"])).toBe(false);
  });
});

describe("validação da chave", () => {
  it("formato sk-ant-… e só os 4 últimos para a tela", () => {
    expect(formatoDeChave(CHAVE)).toBe(true);
    expect(formatoDeChave("sk-proj-abc")).toBe(false);
    expect(formatoDeChave("sk-ant-curta")).toBe(false);
    expect(finalDaChave(CHAVE)).toBe("WXYZ");
  });

  it("confere com a listagem de modelos (não gera tokens) e manda a chave só no cabeçalho", async () => {
    const pedidos: { url: string; chave: string | null }[] = [];
    const fetchFalso = (async (url: string, init?: RequestInit) => {
      pedidos.push({ url, chave: new Headers(init?.headers).get("x-api-key") });
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    expect(await validarChaveAnthropic(CHAVE, fetchFalso)).toEqual({ ok: true });
    expect(pedidos).toEqual([{ url: "https://api.anthropic.com/v1/models?limit=1", chave: CHAVE }]);
  });

  it("chave recusada, Anthropic fora do ar e formato errado dão motivo sem repetir a chave", async () => {
    const com = (status: number) => (async () => new Response("{}", { status })) as unknown as typeof fetch;
    const recusada = await validarChaveAnthropic(CHAVE, com(401));
    expect(recusada.ok).toBe(false);
    if (!recusada.ok) {
      expect(recusada.motivo).toMatch(/recusou/);
      expect(recusada.motivo).not.toContain(CHAVE);
    }
    const fora = await validarChaveAnthropic(CHAVE, (async () => {
      throw new Error("rede");
    }) as typeof fetch);
    expect(fora.ok).toBe(false);
    let chamou = false;
    const formato = await validarChaveAnthropic("nao-e-chave", (async () => {
      chamou = true;
      return new Response("{}");
    }) as unknown as typeof fetch);
    expect(formato.ok).toBe(false);
    expect(chamou).toBe(false);
  });
});

describe("isenção da franquia e do teto", () => {
  it("Solo e Duo desviam, Completo tem limite; um dono só não tem franquia; chave própria e uso livre não cortam", () => {
    const base = { produto: true, plano: "solo" as const, chavePropria: false };
    expect(franquiaDoProcesso(base)).toEqual({ limites: limitesDo("solo"), desviar: true, pacote: false });
    expect(franquiaDoProcesso({ ...base, pacote: true })).toEqual({ limites: limitesDo("solo", 1, true), desviar: false, pacote: true });
    expect(franquiaDoProcesso({ ...base, plano: "completo" })).toEqual({ limites: limitesDo("completo"), desviar: false, pacote: false });
    expect(franquiaDoProcesso({ ...base, produto: false })).toBeNull();
    for (const livre of [{ chavePropria: true }, { usoLivre: true }]) {
      const f = franquiaDoProcesso({ ...base, ...livre });
      expect(f).toEqual({ limites: SEM_LIMITE, desviar: false, pacote: false });
    }
  });

  it("sem limite, o uso nunca esgota (porcentagem em 0)", async () => {
    const db = { query: async () => ({ rows: [{ modelo: "claude-haiku-5-5", entrada: "90000000", saida: "9000000", cache_leitura: "0", cache_escrita: "0", primeira: new Date() }] }) };
    const s = await situacaoDoUso(db as never, "America/Sao_Paulo", SEM_LIMITE);
    expect(s).toMatchObject({ pct_dia: 0, pct_semana: 0, esgotado: null });
  });

  it("plano enxuto (Haiku no fundo, leitura em lote) só no Solo e Duo sem chave própria", () => {
    expect(planoEnxutoDoProcesso({ produto: true, plano: "solo", chavePropria: false })).toBe(true);
    expect(planoEnxutoDoProcesso({ produto: true, plano: "solo", chavePropria: true })).toBe(false);
    expect(planoEnxutoDoProcesso({ produto: true, plano: "completo", chavePropria: false })).toBe(false);
    expect(planoEnxutoDoProcesso({ produto: false, plano: "solo", chavePropria: false })).toBe(false);
  });

  it("o teto diário some com a chave própria e fica com a da plataforma", () => {
    expect(tetoDoProcesso(3, false)).toBe(3);
    expect(tetoDoProcesso(3, true)).toBe(0);
  });
});

describe("a chave no processo da pessoa", () => {
  const conta = { perfil: "geral", email: "rui@mdpadv.com", chave: cofre.cifrar(CHAVE) };
  const env = (base: Record<string, string>, c: typeof conta = conta, extras?: Record<string, string>) =>
    ambienteDoAssistente({ ...assistente, env_extra: extras ? cofre.cifrar(JSON.stringify(extras)) : null }, opcoes, base, [], c);

  it("permitida: o processo usa a chave da pessoa e sabe que está isento", () => {
    const e = env({ ANTHROPIC_API_KEY: "sk-ant-plataforma", CHAVE_PROPRIA_PERMITIDA: "@mdpadv.com" });
    expect(e.ANTHROPIC_API_KEY).toBe(CHAVE);
    expect(e.TEO_CHAVE_PROPRIA).toBe("1");
  });

  it("fora da lista (ou tirada dela): volta à chave da plataforma, sem isenção", () => {
    const e = env({ ANTHROPIC_API_KEY: "sk-ant-plataforma", CHAVE_PROPRIA_PERMITIDA: "outro@x.com" });
    expect(e.ANTHROPIC_API_KEY).toBe("sk-ant-plataforma");
    expect(e.TEO_CHAVE_PROPRIA).toBeUndefined();
  });

  it("sem chave guardada, nada muda; e o env_extra não finge a isenção", () => {
    const e = env({ ANTHROPIC_API_KEY: "sk-ant-plataforma", CHAVE_PROPRIA_PERMITIDA: "*" }, { ...conta, chave: null as unknown as string }, {
      TEO_CHAVE_PROPRIA: "1",
    });
    expect(e.ANTHROPIC_API_KEY).toBe("sk-ant-plataforma");
    expect(e.TEO_CHAVE_PROPRIA).toBeUndefined();
  });
});
