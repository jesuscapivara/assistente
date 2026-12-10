/**
 * Telas no modo "todos" (Multi WhatsApp F5, 09/12/2026): o site pede Agora, Pessoas ou Atividade de
 * todos os números da conta, e o produto junta as respostas de cada processo. Cada item de lista leva
 * a marca do número de onde veio (`perfil`, `perfil_nome`, `perfil_letra`, `perfil_cor`), para o site
 * pintar o selo e mandar o comando ao número certo. Sem IA e sem regra por tela: listas se juntam,
 * contagens se somam, sim/não vale se algum for sim, o resto vem do principal.
 */

export interface Marca {
  perfil: string;
  perfil_nome: string;
  perfil_letra: string;
  perfil_cor: string;
}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function marcar(lista: unknown[], m: Marca): unknown[] {
  return lista.map((x) => (ehObjeto(x) ? { ...x, ...m } : x));
}

/** Junta as respostas, o principal primeiro (é dele o que não se soma nem se junta). */
export function juntarRespostas(partes: Array<{ marca: Marca; corpo: unknown }>): unknown {
  if (!partes.length) return null;
  const [primeira] = partes;
  if (Array.isArray(primeira.corpo)) return partes.flatMap((p) => (Array.isArray(p.corpo) ? marcar(p.corpo, p.marca) : []));
  if (!ehObjeto(primeira.corpo)) return primeira.corpo;
  const saida: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(primeira.corpo)) {
    const todos = partes.map((p) => (ehObjeto(p.corpo) ? p.corpo[chave] : undefined));
    if (Array.isArray(valor)) saida[chave] = partes.flatMap((p, i) => (Array.isArray(todos[i]) ? marcar(todos[i] as unknown[], p.marca) : []));
    else if (typeof valor === "number") saida[chave] = todos.reduce<number>((s, v) => s + (typeof v === "number" ? v : 0), 0);
    else if (typeof valor === "boolean") saida[chave] = todos.some((v) => v === true);
    else saida[chave] = valor;
  }
  return saida;
}
