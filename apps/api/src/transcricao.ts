/**
 * Transcrição de áudio. A API do Claude não recebe áudio. Dois servidores, no mesmo formato da
 * API da OpenAI:
 * - TRANSCRICAO_URL: o Whisper local da VM (Speaches, otimizado para CPU), sem custo por minuto.
 *   É o padrão do KoreOS Teo desde 28/11/2026.
 * - A API da OpenAI com OPENAI_API_KEY (o mesmo modelo que o KoreOS usa).
 * Com os dois, o local vem primeiro e a OpenAI entra quando ele falha ou demora: a VM tem pouca
 * CPU e, com vários áudios ao mesmo tempo (o histórico de quem acabou de conectar), a fila
 * passava de minutos. O custo da OpenAI só aparece nesses picos.
 */

/** Modelo da OpenAI no reserva: MODELO_TRANSCRICAO vale para o local quando há TRANSCRICAO_URL. */
export const MODELO_TRANSCRICAO_NUVEM = "gpt-4o-mini-transcribe";

/** Quanto esperar o Whisper local antes de passar para a OpenAI (quando ela existe). */
export const ESPERA_LOCAL_COM_RESERVA_MS = 45_000;

type Opcoes = { apiKey?: string; modelo: string; url?: string; esperaLocalMs?: number; aoUsarReserva?: (motivo: string) => void };

async function pedir(
  audio: { buffer: Buffer; mimetype: string },
  alvo: { base: string; modelo: string; apiKey?: string; esperaMs: number },
  fetcher: typeof fetch,
): Promise<string> {
  const form = new FormData();
  const extensao = audio.mimetype.includes("ogg") ? "ogg" : audio.mimetype.split("/")[1] || "ogg";
  form.append("file", new Blob([new Uint8Array(audio.buffer)], { type: audio.mimetype }), `audio.${extensao}`);
  form.append("model", alvo.modelo);
  form.append("language", "pt");
  const res = await fetcher(`${alvo.base.replace(/\/+$/, "")}/v1/audio/transcriptions`, {
    method: "POST",
    headers: alvo.apiKey ? { Authorization: `Bearer ${alvo.apiKey}` } : {},
    body: form,
    signal: AbortSignal.timeout(alvo.esperaMs),
  });
  if (!res.ok) throw new Error(`transcrição respondeu ${res.status}`);
  const json = (await res.json()) as { text?: string };
  return (json.text ?? "").trim();
}

export async function transcrever(audio: { buffer: Buffer; mimetype: string }, opts: Opcoes, fetcher: typeof fetch = fetch): Promise<string> {
  const nuvem = (modelo: string) => pedir(audio, { base: "https://api.openai.com", modelo, apiKey: opts.apiKey, esperaMs: 60_000 }, fetcher);
  if (!opts.url) return nuvem(opts.modelo);
  // Sem reserva, o local é a única opção: espera até 3 minutos pela CPU da VM.
  const esperaMs = opts.apiKey ? (opts.esperaLocalMs ?? ESPERA_LOCAL_COM_RESERVA_MS) : 180_000;
  try {
    return await pedir(audio, { base: opts.url, modelo: opts.modelo, esperaMs }, fetcher);
  } catch (err) {
    if (!opts.apiKey) throw err;
    opts.aoUsarReserva?.(String(err).slice(0, 200));
    return nuvem(MODELO_TRANSCRICAO_NUVEM);
  }
}
