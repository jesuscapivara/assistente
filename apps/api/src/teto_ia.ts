/**
 * Teto diário de gasto com IA por assistente (F5 do KoreOS Teo). Cada assistente lê tudo
 * o que chega; sem teto, quem tem muitos grupos gasta pelos outros.
 *
 * Fica em volta do objeto `Ia`: soma o custo de cada chamada (o mesmo `custoDe` do
 * relatório `custo`) e, passado o teto do dia (no fuso do dono), recusa as chamadas
 * seguintes até a virada do dia, avisando o dono uma vez.
 *
 * IA_TETO_DIARIO_USD: teto em dólares por dia. Sem ela (ou 0), sem teto: é o caso do
 * assistente de um dono só.
 */
import { custoDe } from "./consumo.js";
import type { Db } from "./db.js";
import type { Ia, Uso } from "./ia.js";

export class TetoDeIaAtingido extends Error {
  constructor(teto: number) {
    super(`teto diário de IA atingido (US$ ${teto.toFixed(2)})`);
    this.name = "TetoDeIaAtingido";
  }
}

function diaNoFuso(fuso: string, agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

export function criarTetoDeIa(o: { db: Db; teto: number; fuso: string; avisar(texto: string): Promise<void> }) {
  let dia = "";
  let gasto = 0;
  let avisado = false;

  async function atualizarDia() {
    const hoje = diaNoFuso(o.fuso);
    if (hoje === dia) return;
    // Começo do dia (ou subida do processo): soma o que já foi gasto hoje.
    const r = await o.db.query<Omit<Uso, "funcao"> & { modelo: string }>(
      `SELECT modelo, entrada, saida, cache_leitura AS "cacheLeitura", cache_escrita AS "cacheEscrita"
       FROM consumo WHERE (criado_em AT TIME ZONE $1)::date = $2::date`,
      [o.fuso, hoje],
    );
    dia = hoje;
    gasto = r.rows.reduce((s, u) => s + custoDe(u), 0);
    avisado = false;
  }

  return {
    /** Soma uma chamada feita (vai junto do registrarUso). */
    somar(u: Uso) {
      if (diaNoFuso(o.fuso) === dia) gasto += custoDe(u);
    },
    async conferir() {
      await atualizarDia();
      if (gasto < o.teto) return;
      if (!avisado) {
        avisado = true;
        await o
          .avisar(`Cheguei ao limite de gasto com IA de hoje (US$ ${o.teto.toFixed(2)}). Volto a ler as conversas amanhã; o que chegar até lá fica guardado.`)
          .catch(() => undefined);
      }
      throw new TetoDeIaAtingido(o.teto);
    },
    gastoDeHoje: () => gasto,
  };
}

/** O mesmo `Ia`, conferindo o teto antes de cada chamada. */
export function comTeto(ia: Ia, teto: { conferir(): Promise<void> }): Ia {
  return new Proxy(ia, {
    get(alvo, chave, receptor) {
      const v = Reflect.get(alvo, chave, receptor);
      if (typeof v !== "function") return v;
      return async (...args: unknown[]) => {
        await teto.conferir();
        return (v as (...a: unknown[]) => unknown).apply(alvo, args);
      };
    },
  });
}
