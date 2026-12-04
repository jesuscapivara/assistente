/**
 * Áudio transcrito na hora da leitura (Lucas, 04/12/2026). Grupo não acompanhado não transcreve
 * áudio quando chega (custo sem retorno, ver `ingestao.ts`), e a conversa fica com "[áudio]" seco.
 * No grupo do jantar, o combinado ("cada um passa no mercado e compra a sua bebida") estava todo
 * em áudio, e o Teo resumiu o contrário pelo texto em volta. Agora, quando o agente pede para ler
 * uma conversa, os áudios sem texto do trecho são transcritos antes: só o que foi pedido, uma vez
 * (o texto fica gravado), e o Whisper local da VM não cobra por minuto.
 */
import type { Db } from "./db.js";
import type { Mensagem } from "./repo.js";

/** Mais que isso num trecho só deixaria a resposta esperando a CPU da VM por minutos. */
export const MAX_AUDIOS_POR_LEITURA = 12;
const EM_PARALELO = 3;

export type Transcrever = (bruto: Record<string, unknown>) => Promise<string>;

/**
 * Transcreve os áudios ainda sem texto de `msgs` (os mais recentes primeiro, até o teto), grava
 * no banco e atualiza o texto nas próprias mensagens. Falha num áudio não derruba a leitura: ele
 * segue como "[áudio]". Devolve quantos ficaram sem texto, para a leitura avisar o agente.
 */
export async function transcreverPendentes(db: Db, msgs: Mensagem[], transcrever?: Transcrever): Promise<number> {
  const secos = msgs.filter((m) => m.tipo === "audio" && m.texto.trim() === "[áudio]");
  if (!secos.length || !transcrever) return secos.length;
  const alvo = secos.slice(-MAX_AUDIOS_POR_LEITURA);
  const midias = await db.query<{ id: string; midia: Record<string, unknown> | null }>(
    "SELECT id, midia FROM mensagens WHERE id = ANY($1::text[]) AND midia IS NOT NULL",
    [alvo.map((m) => m.id)],
  );
  const porId = new Map(midias.rows.map((r) => [r.id, r.midia!]));
  const fila = alvo.filter((m) => porId.has(m.id));
  let restam = secos.length;
  const trabalhar = async () => {
    for (let m = fila.shift(); m; m = fila.shift()) {
      const texto = await transcrever(porId.get(m.id)!).catch(() => "");
      if (!texto) continue;
      m.texto = `[áudio] ${texto}`;
      restam--;
      // Só troca se ainda está seco: a transcrição da chegada pode ter terminado no meio.
      await db.query("UPDATE mensagens SET texto = $2 WHERE id = $1 AND texto = '[áudio]'", [m.id, m.texto]);
    }
  };
  await Promise.all(Array.from({ length: EM_PARALELO }, trabalhar));
  return restam;
}

/** Linha para o fim da leitura quando sobrou áudio sem texto: o combinado pode estar nele. */
export function avisoDeAudioSemTexto(n: number): string {
  if (!n) return "";
  return `(${n} ${n === 1 ? "áudio deste trecho ficou" : "áudios deste trecho ficaram"} sem transcrição: o que foi decidido pode estar ${n === 1 ? "nele" : "neles"}. Não preencha a lacuna pelo texto em volta; diga ao dono que não ouviu.)`;
}
