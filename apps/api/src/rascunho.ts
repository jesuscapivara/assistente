import type { Db } from "./db.js";
import { agoraPorExtenso, linhas } from "./formato.js";
import type { Ia } from "./ia.js";
import * as repo from "./repo.js";

export interface DepsRascunho {
  db: Db;
  ia: Ia;
  dono: string;
  fuso: string;
  avisar(texto: string): Promise<void>;
}

function sistema(dono: string, perfil: string): string {
  return `Você escreve mensagens de WhatsApp em nome de ${dono}, como se fosse ele digitando no celular.
- Siga o PERFIL dele: as regras que ele deu valem acima de tudo, depois as lições das correções.
- Imite os EXEMPLOS: tamanho, tom, pontuação, abreviações, uso de emoji e de maiúsculas. Com quem ele é informal, seja informal; com cliente, siga como ele fala com cliente (a ficha diz o tom com cada pessoa).
- Use só o que está na conversa, na memória e no pedido. Não invente fato, valor, data nem compromisso.
- Se faltar uma informação para a resposta, deixe [preencher: o que falta] no lugar.
- Não se apresente, não diga que é assistente, não explique nada: responda só com o texto da mensagem, pronto para enviar.${perfil ? `\n\nPERFIL DE ${dono.toUpperCase()}:\n${perfil}` : ""}`;
}

/** Escreve a resposta na voz do dono. Não envia: quem envia é o "ok" no canal de controle. */
export async function escreverRascunho(
  deps: Pick<DepsRascunho, "db" | "ia" | "dono" | "fuso">,
  jid: string,
  pedido: string,
  anterior?: string,
): Promise<string> {
  const contato = await repo.lerContato(deps.db, jid);
  if (!contato) throw new Error("contato não encontrado");
  const nome = repo.nomeDe(contato);
  const conversa = await repo.ultimasMensagens(deps.db, jid, 30);
  const exemplos = await repo.exemplosDoDono(deps.db, jid, 40);
  // O perfil vai no system: muda pouco e fica no cache entre rascunhos.
  const perfil = repo.perfilEmTexto(await repo.lerPerfil(deps.db));
  const ficha = repo.fichaEmTexto(contato);

  const conteudo = [
    `Agora: ${agoraPorExtenso(new Date(), deps.fuso)}`,
    `Para: ${nome}${contato.grupo ? " (grupo)" : ""}`,
    ficha ? `FICHA de ${nome}:\n${ficha}` : "",
    exemplos.length ? `EXEMPLOS de como ${deps.dono} escreve:\n${exemplos.map((e) => `> ${e}`).join("\n")}` : "",
    conversa.length ? `CONVERSA (mais recente por último):\n${linhas(conversa, deps.dono, nome, deps.fuso)}` : "",
    anterior ? `Rascunho anterior, que ${deps.dono} pediu para ajustar:\n${anterior}` : "",
    `PEDIDO de ${deps.dono}: ${pedido}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const texto = await deps.ia.escrever({ sistema: sistema(deps.dono, perfil), conteudo, esforco: "medium", funcao: "rascunho" });
  if (!texto) throw new Error("não consegui escrever a resposta");
  return texto;
}

/** `codigo` é o número curto do rascunho (o que o dono digita), não o `id`. */
export function previa(codigo: number, nome: string, texto: string): string {
  return `✉️ Rascunho #${codigo} para *${nome}*:\n\n${texto}\n\n${rodapeDoRascunho(codigo)}`;
}

/**
 * O rodapé dos rascunhos. É por ele (e só por ele, na última linha) que a reação do dono sabe que a
 * mensagem é um rascunho e qual (controle.ts, `comandoDaReacao`): 👍 envia, 👎 descarta.
 */
export function rodapeDoRascunho(codigo: number): string {
  return `\`ok ${codigo}\` envia · \`ajusta ${codigo} <o quê>\` · \`descarta ${codigo}\``;
}

/**
 * Escreve o rascunho e manda a prévia para o dono aprovar. Devolve o número curto (o que ele digita).
 * Se a conversa já tinha um rascunho esperando, o novo toma o lugar dele com o mesmo número
 * (`substituirOuCriarRascunho`): pedir de novo é mudar o pedido, não somar outro.
 */
export async function proporResposta(deps: DepsRascunho, jid: string, pedido: string): Promise<number> {
  const texto = await escreverRascunho(deps, jid, pedido);
  const { codigo, substituiu } = await repo.substituirOuCriarRascunho(deps.db, jid, texto, pedido);
  const contato = await repo.lerContato(deps.db, jid);
  const p = previa(codigo, contato ? repo.nomeDe(contato) : jid, texto);
  await deps.avisar(substituiu ? p.replace(/^✉️ Rascunho #\d+/, `✉️ Rascunho #${codigo} atualizado (substitui o anterior)`) : p);
  return codigo;
}
