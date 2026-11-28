/** Tetos do KoreOS Teo: gasto diário com IA e envios por hora com aquecimento. */
import { describe, expect, it } from "vitest";
import type { Db } from "../src/db.js";
import type { Ia } from "../src/ia.js";
import { comTeto, criarTetoDeIa, TetoDeIaAtingido } from "../src/teto_ia.js";
import { limiteDeEnvioPorHora } from "../src/teto_envio.js";

describe("teto de IA", () => {
  it("passa abaixo do teto, recusa acima e avisa o dono uma vez só", async () => {
    // Hoje já houve 1 milhão de tokens de entrada no Sonnet: US$ 2.
    const db = { query: async () => ({ rows: [{ modelo: "claude-sonnet-5-5", entrada: 1_000_000, saida: 0, cacheLeitura: 0, cacheEscrita: 0 }] }) } as unknown as Db;
    const avisos: string[] = [];
    const teto = criarTetoDeIa({ db, teto: 2.5, fuso: "America/Sao_Paulo", avisar: async (t) => void avisos.push(t) });
    const ia = comTeto({ escrever: async () => "ok" } as unknown as Ia, teto);

    expect(await ia.escrever({} as never)).toBe("ok");
    teto.somar({ funcao: "x", modelo: "claude-sonnet-5-5", entrada: 300_000, saida: 0, cacheLeitura: 0, cacheEscrita: 0 });
    await expect(ia.escrever({} as never)).rejects.toBeInstanceOf(TetoDeIaAtingido);
    await expect(ia.escrever({} as never)).rejects.toBeInstanceOf(TetoDeIaAtingido);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/limite de gasto com IA/);
  });
});

describe("teto de envios", () => {
  const agora = new Date("2026-11-28T12:00:00Z");
  const diasAtras = (d: number) => new Date(agora.getTime() - d * 86_400_000).toISOString();

  it("número novo envia menos; depois de 7 dias, o teto cheio", () => {
    expect(limiteDeEnvioPorHora({ TEO_CONECTADO_EM: diasAtras(1) }, agora)).toBe(10);
    expect(limiteDeEnvioPorHora({ TEO_CONECTADO_EM: diasAtras(5) }, agora)).toBe(20);
    expect(limiteDeEnvioPorHora({ TEO_CONECTADO_EM: diasAtras(10) }, agora)).toBe(30);
    expect(limiteDeEnvioPorHora({}, agora)).toBe(30);
    expect(limiteDeEnvioPorHora({ ENVIO_LIMITE_HORA: "12", TEO_CONECTADO_EM: diasAtras(5) }, agora)).toBe(12);
  });
});

describe("fila de envio", () => {
  it("lê o intervalo do ambiente e não espera nos testes", async () => {
    const { intervaloDeEnvio, naFilaDeEnvio } = await import("../src/teto_envio.js");
    expect(intervaloDeEnvio({ ENVIO_INTERVALO_MS: "2000-5000" } as NodeJS.ProcessEnv)).toEqual([2000, 5000]);
    expect(intervaloDeEnvio({} as NodeJS.ProcessEnv)).toEqual([3000, 8000]);
    expect(intervaloDeEnvio({ VITEST: "true" } as NodeJS.ProcessEnv)).toEqual([0, 0]);
    // Um por vez, na ordem, mesmo pedidos ao mesmo tempo.
    const ordem: number[] = [];
    await Promise.all([1, 2, 3].map((n) => naFilaDeEnvio(async () => void ordem.push(n))));
    expect(ordem).toEqual([1, 2, 3]);
  });
});
