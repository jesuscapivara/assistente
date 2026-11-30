/**
 * Crescimento do mascote limão (ML-13, decisões do Lucas em 05/10/2026).
 *
 * Abrir o assistente com o limão adulto o corta; ao fechar, ele renasce da semente
 * e leva 5 minutos para voltar a ser adulto. Enquanto cresce continua sendo o
 * botão do assistente (só o adulto é cortado), nunca morre nem apodrece. Cada
 * entrega concluída aduba: adianta até o próximo estágio.
 *
 * O estágio sai do tempo desde o corte (`UserSettings.mascoteCortadoEm`), então é
 * o mesmo em qualquer aparelho e não precisa de relógio ligado em segundo plano.
 * Maquete: `vm/docs/design-system/maquetes-mascote-limao.html`.
 */

export type Estagio = "semente" | "broto" | "botao" | "pequeno" | "adulto";

/** Início de cada estágio, em minutos desde o corte. */
export const ESTAGIOS: ReadonlyArray<readonly [Estagio, number]> = [
  ["semente", 0],
  ["broto", 1 / 3], // 20 s
  ["botao", 2],
  ["pequeno", 3.5],
  ["adulto", 5],
];

export const MINUTOS_ATE_ADULTO = 5;

/** Minutos desde o corte; `null` quando nunca foi cortado ou a data não vale. */
export function minutosDesdeOCorte(cortadoEm: string | Date | null | undefined, agora: number = Date.now()): number | null {
  if (!cortadoEm) return null;
  const t = new Date(cortadoEm).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.max(0, (agora - t) / 60_000);
}

export function estagioDe(minutos: number | null): Estagio {
  if (minutos == null) return "adulto";
  let e: Estagio = "semente";
  for (const [nome, ini] of ESTAGIOS) if (minutos >= ini) e = nome;
  return e;
}

export function ehAdulto(minutos: number | null): boolean {
  return minutos == null || minutos >= MINUTOS_ATE_ADULTO;
}

/**
 * Onde a animação de renascer descansa para cada tempo (0 = fatia, 1 = adulto).
 * As fases da animação: recolhe 0–0,12 · cai 0,1–0,32 · racha 0,3–0,4 · caule
 * 0,38–0,52 · folhas 0,46–0,58 · botão 0,54–0,68 · cresce 0,66–1.
 */
export function posicaoDoRenascer(minutos: number | null): number {
  if (minutos == null || minutos >= MINUTOS_ATE_ADULTO) return 1;
  if (minutos < 1 / 3) return 0.3; // semente deitada
  if (minutos < 2) return 0.539; // broto com as duas folhinhas, antes do botão
  if (minutos < 3.5) return 0.655; // botão inchado, antes de o limão aparecer
  return 0.7 + ((minutos - 3.5) / 1.5) * 0.28; // limão pequeno crescendo e amadurecendo
}

/** Segundos que o adubo adianta: até o início do próximo estágio (0 se já é adulto). */
export function segundosDoAdubo(minutos: number | null): number {
  if (ehAdulto(minutos)) return 0;
  const m = minutos as number;
  const prox = ESTAGIOS.find(([, ini]) => ini > m);
  return Math.ceil(((prox ? prox[1] : MINUTOS_ATE_ADULTO) - m) * 60);
}

/**
 * O pedido que acabou de dar certo concluiu uma tarefa? Vale para os caminhos que
 * mudam o status (`PUT /tasks/:id` e `PATCH /tasks/:id/status`).
 */
export function ehEntregaConcluida(metodo: string | undefined, url: string | undefined, corpo: unknown): boolean {
  const m = String(metodo || "").toLowerCase();
  if (m !== "put" && m !== "patch") return false;
  if (!/\/tasks\/[^/?]+(\/status)?(\?|$)/.test(String(url || ""))) return false;
  let dados: unknown = corpo;
  if (typeof corpo === "string") {
    try {
      dados = JSON.parse(corpo);
    } catch {
      return false;
    }
  }
  const status = (dados as { status?: unknown } | null)?.status;
  return typeof status === "string" && /conclu/i.test(status);
}

/** O pedido que acabou de dar certo concluiu um projeto (status manual ou automático)? */
export function ehProjetoConcluido(metodo: string | undefined, url: string | undefined, corpo: unknown): boolean {
  const m = String(metodo || "").toLowerCase();
  if (m !== "put" && m !== "patch") return false;
  if (!/\/projects\/[^/?]+(\?|$)/.test(String(url || ""))) return false;
  let dados: unknown = corpo;
  if (typeof corpo === "string") {
    try {
      dados = JSON.parse(corpo);
    } catch {
      return false;
    }
  }
  const d = (dados ?? {}) as { status?: unknown; statusManual?: unknown; statusAutomatico?: unknown };
  return [d.status, d.statusManual].some((v) => typeof v === "string" && /conclu/i.test(v));
}

/**
 * Avisa o mascote e a conquista (eventos na janela) quando uma entrega ou um projeto
 * foi concluído. `semConquista` no pedido: a tela já tem o próprio aviso (o Início,
 * com "Desfazer"); o adubo do mascote continua.
 */
export function avisarEntregaConcluida(config: { method?: string; url?: string; data?: unknown; semConquista?: boolean } | undefined) {
  if (typeof window === "undefined" || !config) return;
  if (ehEntregaConcluida(config.method, config.url, config.data)) {
    window.dispatchEvent(new CustomEvent("kore:entrega-concluida", { detail: { semConquista: Boolean(config.semConquista) } }));
  }
  if (ehProjetoConcluido(config.method, config.url, config.data)) window.dispatchEvent(new Event("kore:projeto-concluido"));
}
