import "server-only";
import { cookies } from "next/headers";

const API_INTERNA =
  process.env.API_INTERNA ?? (process.env.NODE_ENV === "production" ? "http://api:3100" : "http://localhost:3100");

export interface Sessao {
  user: { id: string; name: string; email: string; emailVerified?: boolean };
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

/** GET numa rota /api/teo/* da API, com os cookies do Teo. Null se falhar. */
export async function lerApi<T>(caminho: string): Promise<T | null> {
  const doTeo = await cookiesDoTeo();
  if (!doTeo) return null;
  const r = await fetch(`${API_INTERNA}${caminho}`, { headers: { cookie: doTeo }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  return (await r.json().catch(() => null)) as T | null;
}

/** Como `lerApi`, mas com o status: a tela distingue "não existe" (404) de "não respondeu". */
export async function lerApiComStatus<T>(caminho: string): Promise<{ status: number; dados: T | null }> {
  const doTeo = await cookiesDoTeo();
  if (!doTeo) return { status: 401, dados: null };
  const r = await fetch(`${API_INTERNA}${caminho}`, { headers: { cookie: doTeo }, cache: "no-store" }).catch(() => null);
  if (!r) return { status: 0, dados: null };
  if (!r.ok) return { status: r.status, dados: null };
  return { status: r.status, dados: (await r.json().catch(() => null)) as T | null };
}
