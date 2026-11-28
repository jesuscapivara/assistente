import type { Email } from "./auth.js";

/**
 * Envio de e-mail transacional pela API HTTP do Resend (sem SDK: é um POST).
 * O remetente precisa ser de um domínio verificado no Resend.
 */
export function emailPeloResend(chave: string, remetente: string, fetchImpl: typeof fetch = fetch) {
  return async (e: Email): Promise<void> => {
    const r = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: remetente, to: [e.para], subject: e.assunto, text: e.texto, html: e.html }),
    });
    if (!r.ok) throw new Error(`Resend respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  };
}

/** Sem chave do Resend: falha com uma mensagem clara, sem jamais registrar o link (que é um segredo). */
export async function semEmail(): Promise<void> {
  throw new Error("Envio de e-mail não configurado (RESEND_API_KEY).");
}
