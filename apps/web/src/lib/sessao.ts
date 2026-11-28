import "server-only";
import { cookies } from "next/headers";

const API_INTERNA =
  process.env.API_INTERNA ?? (process.env.NODE_ENV === "production" ? "http://api:3100" : "http://localhost:3100");

export interface Sessao {
  user: { id: string; name: string; email: string };
  session: { expiresAt: string };
}

/**
 * Lê a sessão no servidor, repassando à API só os cookies do Teo. Os do KoreOS
 * (`.koreos.pro`) também chegam aqui, porque o Teo é um subdomínio dele: não saem daqui.
 */
async function cookiesDoTeo(): Promise<string> {
  return (await cookies())
    .getAll()
    .filter((c) => /^(__Secure-)?teo\./.test(c.name))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

export async function lerSessao(): Promise<Sessao | null> {
  const doTeo = await cookiesDoTeo();
  if (!doTeo) return null;
  const r = await fetch(`${API_INTERNA}/api/auth/get-session`, { headers: { cookie: doTeo }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  return (await r.json().catch(() => null)) as Sessao | null;
}

/** Situação do assistente da pessoa logada (estado do WhatsApp). */
export async function lerAssistente(): Promise<{ estado: "nenhum" | "novo" | "pareando" | "conectado" | "parado"; numero?: string | null; whatsappPronto: boolean; painel?: string | null; google?: { ligado: boolean; email: string | null } | null } | null> {
  const doTeo = await cookiesDoTeo();
  if (!doTeo) return null;
  const r = await fetch(`${API_INTERNA}/api/teo/assistente`, { headers: { cookie: doTeo }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  return r.json().catch(() => null);
}
