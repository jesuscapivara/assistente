/** Ferramentas da Microsoft: só com o escopo autorizado, e sem enviar, apagar ou compartilhar. */
import { describe, expect, it } from "vitest";
import { ferramentasMicrosoft, instrucoesMicrosoft, type Microsoft } from "../src/ferramentas_microsoft.js";

describe("Microsoft 365", () => {
  it("só aparece o que a pessoa autorizou, e nada de enviar ou apagar", () => {
    const ms = { api: async () => ({ value: [] }), apiTexto: async () => "" } as unknown as Microsoft;
    const nomes = (e: string[]) => ferramentasMicrosoft(ms, e, "America/Sao_Paulo").map((f) => (f as { name: string }).name);
    expect(nomes(["openid", "User.Read"])).toEqual([]);
    expect(nomes(["https://graph.microsoft.com/Tasks.ReadWrite"])).toEqual(["todo_listar", "todo_criar"]);
    const tudo = nomes(["Mail.ReadWrite", "Mail.Send", "Calendars.ReadWrite", "Files.ReadWrite.All", "Tasks.ReadWrite", "Contacts.ReadWrite"]);
    expect(tudo).toContain("outlook_buscar_emails");
    expect(tudo.some((n) => /enviar|send|apagar|excluir|compartilhar/.test(n))).toBe(false);
    expect(instrucoesMicrosoft(["Mail.ReadWrite"])).toMatch(/não envia e-mail/);
  });

  it("cria a tarefa na lista padrão do To Do", async () => {
    const chamadas: { caminho: string; init?: RequestInit }[] = [];
    const ms = {
      api: async (caminho: string, init?: RequestInit) => {
        chamadas.push({ caminho, init });
        if (caminho === "/me/todo/lists") return { value: [{ id: "outra" }, { id: "padrao", wellknownListName: "defaultList" }] };
        return {};
      },
      apiTexto: async () => "",
    } as unknown as Microsoft;
    const criar = ferramentasMicrosoft(ms, ["Tasks.ReadWrite"], "America/Sao_Paulo").find((f) => (f as { name: string }).name === "todo_criar") as {
      run: (a: unknown) => Promise<string>;
    };
    expect(await criar.run({ titulo: "Ligar para o Bruno", prazo: "2026-12-01" })).toMatch(/Tarefa criada/);
    const post = chamadas.at(-1)!;
    expect(post.caminho).toBe("/me/todo/lists/padrao/tasks");
    expect(JSON.parse(String(post.init?.body))).toMatchObject({ title: "Ligar para o Bruno", dueDateTime: { dateTime: "2026-12-01T12:00:00" } });
  });
});
