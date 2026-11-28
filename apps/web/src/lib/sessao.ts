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
export async function lerSessao(): Promise<Sessao | null> {
  const doTeo = (await cookies())
    .getAll()
    .filter((c) => /^(__Secure-)?teo\./.test(c.name))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  if (!doTeo) return null;
  const r = await fetch(`${API_INTERNA}/api/auth/get-session`, { headers: { cookie: doTeo }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  return (await r.json().catch(() => null)) as Sessao | null;
}
