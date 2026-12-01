/**
 * Documento de processo na pasta certa (pedido do Douglas, 01/12/2026): o número CNJ, o modelo de
 * pasta e a pasta que a própria pessoa criou no OneDrive. Sem banco.
 */
import { describe, expect, it } from "vitest";
import { modeloComProcesso, montarCaminho, numeroDoProcesso, pastaDoProcessoNoOneDrive, salvarNoOneDrive } from "../src/arquivos_nuvem.js";
import type { Microsoft } from "../src/ferramentas_microsoft.js";

// Números com o dígito verificador certo (módulo 97, Res. CNJ 65/2008).
const P1 = "0001234-92.2025.8.17.0001";
const P2 = "0801234-18.2024.8.17.3130";

describe("numeroDoProcesso", () => {
  it("acha o número CNJ formatado, só com dígitos ou com espaços, e devolve formatado", () => {
    expect(numeroDoProcesso(`[arquivo: Peticao ${P1}.pdf]`)).toBe(P1);
    expect(numeroDoProcesso("segue o 00012349220258170001")).toBe(P1);
    expect(numeroDoProcesso("processo 0001234 92 2025 8 17 0001 em anexo")).toBe(P1);
  });

  it("dígito verificador errado não é processo (boleto, Pix, número inventado)", () => {
    expect(numeroDoProcesso("0001234-56.2025.8.17.0001")).toBeNull();
    expect(numeroDoProcesso("00012345620258170001")).toBeNull();
  });

  it("pega o primeiro texto que tiver número; telefone, CPF e quebra de linha não contam", () => {
    expect(numeroDoProcesso("sem número aqui", null, `o processo é ${P2}`)).toBe(P2);
    expect(numeroDoProcesso("me liga no 87988248911", "cpf 123.456.789-09")).toBeNull();
    expect(numeroDoProcesso("0001234\n92\n2025\n8\n17\n0001")).toBeNull();
    expect(numeroDoProcesso("000123492202581700012")).toBeNull();
  });
});

describe("pasta do processo", () => {
  it("modelo sem {processo} vira <raiz>/Processos/{processo}", () => {
    expect(modeloComProcesso("Teo/{contato}")).toBe("Teo/Processos/{processo}");
    expect(modeloComProcesso("Escritório/Clientes/{contato}")).toBe("Escritório/Processos/{processo}");
    expect(modeloComProcesso("{contato}")).toBe("Teo/Processos/{processo}");
    expect(modeloComProcesso("Jurídico/{processo}/{tipo}")).toBe("Jurídico/{processo}/{tipo}");
  });

  it("montarCaminho troca {processo}", () => {
    expect(montarCaminho("Teo/Processos/{processo}", { processo: P1 })).toBe(`Teo/Processos/${P1}`);
  });

  it("no OneDrive acha a pasta que a pessoa criou, pelo número no nome, e devolve o id", async () => {
    const pedidos: string[] = [];
    const ms = {
      api: async (url: string) => {
        pedidos.push(url);
        return {
          value: [
            { id: "arq1", name: `Petição ${P1}.pdf`, file: {} },
            { id: "pasta1", name: `Ana x Banco - ${P1}`, folder: { childCount: 3 } },
          ],
        };
      },
    } as unknown as Microsoft;
    expect(await pastaDoProcessoNoOneDrive(ms, P1)).toEqual({ id: "pasta1", nome: `Ana x Banco - ${P1}` });
    expect(pedidos[0]).toContain(`/me/drive/root/search(q='${P1}')`);
  });

  it("a pasta com o número só em dígitos também vale (segunda busca)", async () => {
    const pedidos: string[] = [];
    const ms = {
      api: async (url: string) => {
        pedidos.push(url);
        return pedidos.length === 1 ? { value: [] } : { value: [{ id: "p2", name: "Processo 00012349220258170001", folder: {} }] };
      },
    } as unknown as Microsoft;
    expect(await pastaDoProcessoNoOneDrive(ms, P1)).toEqual({ id: "p2", nome: "Processo 00012349220258170001" });
    expect(pedidos[1]).toContain("search(q='00012349220258170001')");
  });

  it("sem pasta com o número, null (vale o modelo)", async () => {
    const ms = { api: async () => ({ value: [{ id: "x", name: "Outra coisa", folder: {} }] }) } as unknown as Microsoft;
    expect(await pastaDoProcessoNoOneDrive(ms, P1)).toBeNull();
  });

  it("grava na pasta da pessoa pelo id, sem substituir arquivo que já está lá", async () => {
    let url = "";
    const ms = {
      bruto: async (u: string) => {
        url = u;
        return new Response(JSON.stringify({ webUrl: "https://onedrive/x", name: "Petição 1.pdf" }));
      },
    } as unknown as Microsoft;
    const r = await salvarNoOneDrive(ms, { buffer: Buffer.from("pdf"), mimetype: "application/pdf", nome: "Petição.pdf" }, "Ana x Banco", "pasta1");
    expect(url).toBe("/me/drive/items/pasta1:/Peti%C3%A7%C3%A3o.pdf:/content?@microsoft.graph.conflictBehavior=rename");
    expect(r.caminho).toBe("Ana x Banco/Petição 1.pdf");
  });
});
