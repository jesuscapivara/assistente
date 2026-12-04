import { describe, expect, it } from "vitest";
import { criarServidor } from "../src/server.js";

// O webhook responde 200 antes de tratar o evento; no reinício (troca de plano, deploy) o
// app.close() tem de esperar o evento terminar, senão o db.end() logo depois derruba a mensagem.
describe("desligamento do servidor", () => {
  it("app.close() espera o evento do webhook que já recebeu 200", async () => {
    let terminou = false;
    const app = criarServidor({
      webhookToken: "tok",
      aoEvento: async () => {
        await new Promise((r) => setTimeout(r, 200));
        terminou = true;
      },
    });
    const r = await app.inject({ method: "POST", url: "/webhook/tok", payload: { event: "Message" } });
    expect(r.statusCode).toBe(200);
    expect(terminou).toBe(false);
    await app.close();
    expect(terminou).toBe(true);
  });
});
