import { describe, expect, it } from "vitest";
import { MODELO_TRANSCRICAO_NUVEM, transcrever } from "../src/transcricao.js";

const audio = { buffer: Buffer.from("ogg"), mimetype: "audio/ogg" };

/** Fetch falso: o local responde (ou trava) conforme `local`; a OpenAI sempre responde. */
function falso(local: "ok" | "erro" | "trava") {
  const chamadas: Array<{ url: string; modelo: string; auth: string | null }> = [];
  const f = (async (url: string, init: RequestInit) => {
    const modelo = String((init.body as FormData).get("model"));
    chamadas.push({ url, modelo, auth: (init.headers as Record<string, string>).Authorization ?? null });
    if (url.startsWith("http://whisper")) {
      if (local === "erro") return new Response("", { status: 500 });
      if (local === "trava")
        return new Promise((_, rej) => init.signal?.addEventListener("abort", () => rej(new Error("tempo esgotado"))));
      return Response.json({ text: " do local " });
    }
    return Response.json({ text: "da openai" });
  }) as unknown as typeof fetch;
  return { f, chamadas };
}

describe("transcrição com reserva", () => {
  const base = { apiKey: "sk-teste", modelo: "Systran/faster-whisper-base", url: "http://whisper:8000" };

  it("usa o local quando ele responde", async () => {
    const { f, chamadas } = falso("ok");
    expect(await transcrever(audio, base, f)).toBe("do local");
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].auth).toBeNull(); // a chave da OpenAI não vai para o servidor local
  });

  it("passa para a OpenAI quando o local falha", async () => {
    const { f, chamadas } = falso("erro");
    let motivo = "";
    expect(await transcrever(audio, { ...base, aoUsarReserva: (m) => (motivo = m) }, f)).toBe("da openai");
    expect(chamadas[1]).toMatchObject({ url: "https://api.openai.com/v1/audio/transcriptions", modelo: MODELO_TRANSCRICAO_NUVEM, auth: "Bearer sk-teste" });
    expect(motivo).toContain("500");
  });

  it("passa para a OpenAI quando o local demora", async () => {
    const { f } = falso("trava");
    expect(await transcrever(audio, { ...base, esperaLocalMs: 50 }, f)).toBe("da openai");
  });

  it("sem chave da OpenAI, o erro do local sobe", async () => {
    const { f } = falso("erro");
    await expect(transcrever(audio, { ...base, apiKey: undefined }, f)).rejects.toThrow("500");
  });
});
