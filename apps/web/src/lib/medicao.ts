/**
 * Medição do site (apps/api/src/medicao.ts), o lado do navegador.
 * - Medição própria: um número aleatório do navegador (não identifica ninguém) e a origem da visita
 *   (UTM ou o domínio de onde veio), mandados ao nosso servidor. Sem cookie de terceiros.
 * - GA4 e pixel da Meta: só depois do aceite no aviso (`Medicao.tsx`), e só se a API tiver os ids.
 */

const CHAVE_VISITANTE = "teo_visitante";
const CHAVE_ORIGEM = "teo_origem";
export const CHAVE_CONSENTIMENTO = "teo_cookies";

type Origem = { origem?: string; meio?: string; campanha?: string; conteudo?: string; referencia?: string };

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}
function gravar(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    /* sem armazenamento: a medição perde a origem, mas o site segue */
  }
}

export function visitante(): string {
  let id = ler(CHAVE_VISITANTE);
  if (!id || !/^[A-Za-z0-9-]{8,40}$/.test(id)) {
    id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    gravar(CHAVE_VISITANTE, id);
  }
  return id;
}

/**
 * Guarda de onde a pessoa veio. A UTM mais recente vale (é o anúncio ou post que trouxe a pessoa de
 * volta); sem UTM, o domínio de outro site só entra se ainda não havia origem. Visita direta não apaga
 * a origem: quem viu o anúncio e voltou digitando o endereço continua contando para o anúncio.
 */
export function guardarOrigem() {
  if (typeof window === "undefined") return;
  const q = new URLSearchParams(window.location.search);
  const utm: Origem = {
    origem: q.get("utm_source") ?? undefined,
    meio: q.get("utm_medium") ?? undefined,
    campanha: q.get("utm_campaign") ?? undefined,
    conteudo: q.get("utm_content") ?? undefined,
  };
  if (utm.origem) return gravar(CHAVE_ORIGEM, JSON.stringify(utm));
  // Quem chega por link de indicação (?i=) conta como indicação.
  if (q.get("i")) return gravar(CHAVE_ORIGEM, JSON.stringify({ origem: "indicacao", meio: "link" }));
  if (ler(CHAVE_ORIGEM)) return;
  const ref = document.referrer;
  if (ref) {
    try {
      const host = new URL(ref).hostname;
      if (host && host !== window.location.hostname) gravar(CHAVE_ORIGEM, JSON.stringify({ referencia: ref }));
    } catch {
      /* referência estranha: fica como direto */
    }
  }
}

function origemGuardada(): Origem {
  try {
    return JSON.parse(ler(CHAVE_ORIGEM) ?? "{}") as Origem;
  } catch {
    return {};
  }
}

/** Manda um evento ao nosso servidor. Nunca falha para quem chama. */
export function medir(evento: "visita" | "cta" | "cadastro") {
  if (typeof window === "undefined") return;
  guardarOrigem();
  const corpo = JSON.stringify({ visitante: visitante(), evento, caminho: window.location.pathname, ...origemGuardada() });
  void fetch("/api/teo/medir", { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo, keepalive: true }).catch(() => undefined);
}

type Janela = Window & { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void };

/** O cadastro também vai ao GA4 e à Meta, se a pessoa aceitou e eles estão carregados. */
export function cadastroExterno() {
  if (typeof window === "undefined" || ler(CHAVE_CONSENTIMENTO) !== "sim") return;
  const w = window as Janela;
  w.fbq?.("track", "CompleteRegistration");
  w.gtag?.("event", "sign_up", { method: "email" });
}
