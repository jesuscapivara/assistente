/**
 * Transcrição de áudio. A API do Claude não recebe áudio. Dois jeitos, no mesmo formato da
 * API da OpenAI:
 * - TRANSCRICAO_URL: um servidor local na VM (Speaches, o Whisper otimizado para CPU), sem
 *   custo por minuto. É o padrão do KoreOS Teo desde 28/11/2026.
 * - Sem ela, a API da OpenAI com OPENAI_API_KEY (o mesmo modelo que o KoreOS usa).
 */
export async function transcrever(
  audio: { buffer: Buffer; mimetype: string },
  opts: { apiKey?: string; modelo: string; url?: string },
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const form = new FormData();
  const extensao = audio.mimetype.includes("ogg") ? "ogg" : audio.mimetype.split("/")[1] || "ogg";
  form.append("file", new Blob([new Uint8Array(audio.buffer)], { type: audio.mimetype }), `audio.${extensao}`);
  form.append("model", opts.modelo);
  form.append("language", "pt");
  const base = (opts.url ?? "https://api.openai.com").replace(/\/+$/, "");
  const res = await fetcher(`${base}/v1/audio/transcriptions`, {
    method: "POST",
    headers: opts.apiKey && !opts.url ? { Authorization: `Bearer ${opts.apiKey}` } : {},
    body: form,
    // No servidor local, a CPU da VM leva mais tempo que a API: espera até 3 minutos.
    signal: AbortSignal.timeout(opts.url ? 180_000 : 60_000),
  });
  if (!res.ok) throw new Error(`transcrição respondeu ${res.status}`);
  const json = (await res.json()) as { text?: string };
  return (json.text ?? "").trim();
}
