/**
 * Aviso ao dono do rascunho preparado pelo agente (`preparar_mensagem` do MCP).
 *
 * O agente costuma corrigir o rascunho segundos depois de prepará-lo, e cada versão chegava ao dono
 * inteira: parecia mensagem repetida (Lucas, 12/12/2026). Duas saídas, pedidas juntas:
 * 1. Espera: o aviso só sai depois de `esperaMs` sem correção; se vier outra versão nesse tempo,
 *    chega só a final. Na hora de sair, confere no banco que o rascunho ainda espera e com aquele
 *    texto (se o dono já mandou pelo agente, não há o que avisar).
 * 2. Correção curta: se o dono já viu uma versão, a seguinte chega só com o que mudou.
 *
 * Fica em memória do processo: se ele reiniciar no meio da espera, o aviso não sai, mas o rascunho
 * continua no banco e o agente mostra o texto ao dono no chat antes do sim, como sempre.
 */
import type { Db } from "./db.js";
import { rodapeDoRascunho } from "./rascunho.js";

interface Estado {
  timer?: ReturnType<typeof setTimeout>;
  /** O texto da última versão que chegou ao dono. */
  visto?: string;
  /** Se a primeira versão da espera substituiu outro rascunho (as seguintes só trocam a que o dono nem viu). */
  substituiu?: boolean;
}

// Por banco (um assistente por schema no produto), e por id do rascunho.
const estados = new WeakMap<object, Map<number, Estado>>();

function estadoDe(db: object, id: number): Estado {
  let m = estados.get(db);
  if (!m) estados.set(db, (m = new Map()));
  let e = m.get(id);
  if (!e) m.set(id, (e = {}));
  return e;
}

/** Linhas que saíram e entraram, na ordem. Grande demais para ser "curto": null, e vai o texto inteiro. */
export function mudancas(antes: string, depois: string): { saiu: string[]; entrou: string[] } | null {
  const a = antes.split("\n");
  const b = depois.split("\n");
  let ini = 0;
  while (ini < a.length && ini < b.length && a[ini] === b[ini]) ini++;
  let fa = a.length - 1;
  let fb = b.length - 1;
  while (fa >= ini && fb >= ini && a[fa] === b[fb]) {
    fa--;
    fb--;
  }
  const saiu = a.slice(ini, fa + 1).filter((l) => l.trim());
  const entrou = b.slice(ini, fb + 1).filter((l) => l.trim());
  if (!saiu.length && !entrou.length) return { saiu, entrou };
  // Mudou quase tudo: o resumo não ajuda, melhor ler a versão nova inteira.
  if (saiu.length + entrou.length > 8 || entrou.length > b.filter((l) => l.trim()).length / 2) return null;
  return { saiu, entrou };
}

export interface AvisoDoRascunho {
  db: Pick<Db, "query"> & object;
  avisar(texto: string): Promise<void>;
  /** Sem espera (ou 0), avisa na hora: é o que os testes e o assistente antigo esperam. */
  esperaMs?: number;
  rascunhoId: number;
  codigo: number;
  /** Começo do aviso inteiro ("Rascunho #1 para Robson"); o resto da linha é montado aqui. */
  destino: string;
  /** Linha do anexo, se houver. */
  clipe: string;
  texto: string;
  /** Publicação em canal: sem rodapé (um 👍 por engano não pode publicar). */
  canal: boolean;
  /** Já havia rascunho esperando nesta conversa (substituirOuCriarRascunho). */
  substituiu: boolean;
}

/** Monta o aviso: inteiro na primeira vez, só o que mudou se o dono já viu uma versão. */
export function textoDoAviso(a: AvisoDoRascunho, visto: string | undefined): string | null {
  const rodape = a.canal ? "" : `\n\n${rodapeDoRascunho(a.codigo)}`;
  if (visto !== undefined) {
    const m = mudancas(visto, a.texto);
    if (m && !m.saiu.length && !m.entrou.length) return null; // igual ao que ele já viu
    if (m) {
      const linhas = [...m.saiu.map((l) => `➖ ${l}`), ...m.entrou.map((l) => `➕ ${l}`)].join("\n");
      return `${a.canal ? "Publicação" : "Rascunho"} #${a.codigo} atualizado, mudou só isto:\n\n${linhas}${rodape}`;
    }
  }
  const marca = a.substituiu || visto !== undefined ? " (atualizado: substitui o anterior)" : "";
  return `${a.destino}${marca}, preparado pelo Claude Code:\n\n${a.clipe}${a.texto}${rodape}`;
}

async function sair(a: AvisoDoRascunho, e: Estado): Promise<void> {
  e.timer = undefined;
  if (a.esperaMs) {
    // Depois da espera: o rascunho pode ter saído (sim do dono pelo agente), sido descartado ou trocado.
    const r = await a.db.query<{ status: string; texto: string }>("SELECT status, texto FROM rascunhos WHERE id = $1", [a.rascunhoId]);
    const atual = r.rows[0];
    if (!atual || atual.status !== "aguardando" || atual.texto.trim() !== a.texto) return;
  }
  const texto = textoDoAviso(a, e.visto);
  if (texto === null) return;
  await a.avisar(texto);
  e.visto = a.texto;
}

/** Agenda (ou faz na hora) o aviso desta versão; uma versão nova dentro da espera cancela a anterior. */
export async function avisarRascunho(a: AvisoDoRascunho, log?: (err: unknown) => void): Promise<void> {
  const e = estadoDe(a.db, a.rascunhoId);
  if (e.timer) {
    clearTimeout(e.timer);
    // A versão cancelada o dono não viu: "atualizado" só se aquela já substituía outro rascunho.
    a = { ...a, substituiu: Boolean(e.substituiu) };
  } else e.substituiu = a.substituiu;
  if (!a.esperaMs) return sair(a, e);
  e.timer = setTimeout(() => void sair(a, e).catch((err) => log?.(err)), a.esperaMs);
  e.timer.unref?.();
}
