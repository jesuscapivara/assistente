/**
 * Plano fixo da instância (PLANO_FIXO, planos.ts): o Fólio roda sem cobrança (TEO_COBRANCA=0) e
 * todo mundo tem de ficar no Completo, sem depender de linha em `assinaturas`, com a IA da
 * instância respondendo no grupo e sem limite de uso cortando as perguntas.
 */
import { describe, expect, it } from "vitest";
import { ambienteDoAssistente, type Assistente } from "../src/assistentes.js";
import { franquiaDoProcesso, planoEnxutoDoProcesso, SEM_LIMITE } from "../src/chave_propria.js";
import { criarCobranca } from "../src/cobranca.js";
import { criarCofre } from "../src/cofre.js";
import { planoFixoDaInstancia } from "../src/planos.js";

const cofre = criarCofre("z".repeat(40));
const assistente: Assistente = {
  id: "abc123abc123",
  user_id: "u1",
  nome: "Douglas",
  numero: "5511977770000",
  esquema: "a_abc123abc123",
  senha_db: cofre.cifrar("senha"),
  token_instancia: cofre.cifrar("token"),
  webhook_token: cofre.cifrar("webhook-token-123"),
  instancia: "teo-abc123abc123",
  porta: 3101,
  estado: "conectado",
  env_extra: null,
} as Assistente;
const opcoes = { cofre, urlDoBanco: "postgres://u:s@db:5432/teo", evolutionUrl: "http://evolution:8080", hostInterno: "api" };

describe("plano fixo da instância", () => {
  it("sem cobrança, Completo; PLANO_FIXO manda; com cobrança e sem fixo, o da assinatura", () => {
    expect(planoFixoDaInstancia(undefined, false)).toBe("completo");
    expect(planoFixoDaInstancia("completo", false)).toBe("completo");
    expect(planoFixoDaInstancia("solo", false)).toBe("solo");
    expect(planoFixoDaInstancia("completo", true)).toBe("completo");
    expect(planoFixoDaInstancia(undefined, true)).toBeNull();
    expect(planoFixoDaInstancia("qualquer", true)).toBeNull();
  });

  it("a situação mostra o plano fixo mesmo sem linha de assinatura no banco", async () => {
    // Banco sem a linha: o INSERT ... ON CONFLICT cria a padrão (Solo) e a leitura devolve ela.
    const linhaPadrao = { usuario_id: "u1", isento: false, status: "aguardando", plano: "solo", ciclo: "mensal", pacote_ia: false, teste_ate: null, pago_ate: null };
    const db = { query: async () => ({ rows: [linhaPadrao], rowCount: 1 }) };
    const cobranca = criarCobranca({ db: db as never, apiUrl: "http://asaas", testeDias: 0, garantiaDias: 7, ligada: false, planoFixo: "completo" });
    const s = await cobranca.situacao("u1");
    expect(s.plano).toBe("completo");
    expect(s.acesso).toBe(true);
    expect(await cobranca.temAcesso("u1")).toBe(true);
  });

  it("o processo sobe no Completo, com uso livre: a IA responde e nada corta", () => {
    const env = ambienteDoAssistente(assistente, { ...opcoes, usoLivre: true }, { ANTHROPIC_API_KEY: "sk-ant-escritorio" }, [], {}, "completo", false);
    expect(env.TEO_PLANO).toBe("completo");
    expect(env.TEO_USO_LIVRE).toBe("1");
    expect(env.ANTHROPIC_API_KEY).toBe("sk-ant-escritorio");
    // O que o index.ts do processo calcula a partir desse ambiente.
    const plano = env.TEO_PLANO as "completo";
    expect(planoEnxutoDoProcesso({ produto: env.TEO_PRODUTO === "1", plano, chavePropria: false })).toBe(false);
    expect(franquiaDoProcesso({ produto: true, plano, chavePropria: false, usoLivre: env.TEO_USO_LIVRE === "1" })).toEqual({
      limites: SEM_LIMITE,
      desviar: false,
      pacote: false,
    });
  });

  it("o env_extra não liga o uso livre sozinho", () => {
    const comExtra = { ...assistente, env_extra: cofre.cifrar(JSON.stringify({ TEO_USO_LIVRE: "1" })) };
    expect(ambienteDoAssistente(comExtra, opcoes, {}, [], {}, "solo", false).TEO_USO_LIVRE).toBe("0");
  });
});
