/** Ferramentas da suíte do Google: só com o escopo liberado, e só leitura ou acréscimo. */
import { describe, expect, it } from "vitest";
import { ferramentasSuite, instrucoesSuite } from "../src/ferramentas_suite.js";
import type { Google } from "../src/google.js";

const G = "https://www.googleapis.com/auth/";

function falso() {
  const chamadas: { url: string; init?: RequestInit }[] = [];
  const google = {
    api: async (url: string, init?: RequestInit) => {
      chamadas.push({ url, init });
      if (url.includes("/drive/v3/files?")) return { files: [{ id: "f1", name: "Orçamento 2027", mimeType: "application/vnd.google-apps.spreadsheet", modifiedTime: "2026-11-20T10:00:00Z", webViewLink: "https://x" }] };
      if (url.includes(":append")) return { updates: { updatedRange: "Gastos!A10:C10" } };
      return {};
    },
    apiTexto: async () => "",
  } as unknown as Google;
  return { google, chamadas };
}

const nomes = (fs: unknown[]) => fs.map((f) => (f as { name: string }).name);

describe("suíte do Google", () => {
  it("só aparece o que a pessoa autorizou", () => {
    const { google } = falso();
    expect(nomes(ferramentasSuite(google, [`${G}calendar`, `${G}gmail.modify`]))).toEqual([]);
    expect(nomes(ferramentasSuite(google, [`${G}drive`, `${G}tasks`]))).toEqual(["drive_buscar", "drive_ler", "tarefas_listar", "tarefa_criar"]);
    const tudo = nomes(ferramentasSuite(google, ["drive", "documents", "spreadsheets", "contacts", "tasks"].map((e) => G + e)));
    // Nada de apagar, sobrescrever ou compartilhar.
    expect(tudo.some((n) => /apagar|excluir|compartilhar|sobrescrever|atualizar/.test(n))).toBe(false);
    expect(instrucoesSuite([])).toBe("");
    expect(instrucoesSuite([`${G}drive`])).toMatch(/Não apaga/);
  });

  it("busca no Drive com o termo escapado e acrescenta linhas sem sobrescrever", async () => {
    const { google, chamadas } = falso();
    const fs = ferramentasSuite(google, [`${G}drive`, `${G}spreadsheets`]) as { name: string; run: (a: unknown) => Promise<string> }[];
    const buscar = fs.find((f) => f.name === "drive_buscar")!;
    expect(await buscar.run({ termo: "orçamento d'água", tipo: "planilha" })).toMatch(/\[f1\] Orçamento 2027 · planilha/);
    const q = new URL(chamadas[0]!.url).searchParams.get("q")!;
    expect(q).toContain("name contains 'orçamento d\\'água'");
    expect(q).toContain("mimeType='application/vnd.google-apps.spreadsheet'");

    const acrescentar = fs.find((f) => f.name === "planilha_acrescentar")!;
    expect(await acrescentar.run({ id: "p1", aba: "Gastos", linhas: [["28/11", "Almoço", "45,00"]] })).toMatch(/1 linha/);
    const ultima = chamadas.at(-1)!;
    expect(ultima.url).toContain(":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS");
    expect(ultima.init?.method).toBe("POST");
  });
});
