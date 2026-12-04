import { describe, expect, it } from "vitest";
import { avisoDeAudioSemTexto, MAX_AUDIOS_POR_LEITURA, transcreverPendentes } from "../src/audio_pendente.js";
import type { Db } from "../src/db.js";
import type { Mensagem } from "../src/repo.js";

const msg = (id: string, tipo: string, texto: string): Mensagem => ({ id, chat_jid: "g@g.us", remetente_nome: "Fernanda", de_mim: false, tipo, texto, enviada_em: new Date() });

/** Banco falso: devolve a mídia dos ids em `comMidia` e guarda os UPDATEs. */
function bancoFalso(comMidia: string[]) {
  const gravados: Array<[string, string]> = [];
  const db = {
    query: async (sql: string, params: unknown[]) => {
      if (sql.startsWith("SELECT")) return { rows: (params[0] as string[]).filter((id) => comMidia.includes(id)).map((id) => ({ id, midia: { id } })) };
      gravados.push([params[0] as string, params[1] as string]);
      return { rows: [], rowCount: 1 };
    },
  } as unknown as Db;
  return { db, gravados };
}

describe("áudio transcrito na hora da leitura", () => {
  it("transcreve o áudio seco do grupo e grava o texto", async () => {
    const msgs = [msg("1", "texto", "E aí a gente divide só o mercado"), msg("2", "audio", "[áudio]")];
    const { db, gravados } = bancoFalso(["2"]);
    const restam = await transcreverPendentes(db, msgs, async () => "cada um passa no mercado e compra a sua bebida");
    expect(restam).toBe(0);
    expect(msgs[1].texto).toBe("[áudio] cada um passa no mercado e compra a sua bebida");
    expect(gravados).toEqual([["2", "[áudio] cada um passa no mercado e compra a sua bebida"]]);
  });

  it("não toca no áudio já transcrito e conta o que falhou ou não tem mídia", async () => {
    const msgs = [msg("1", "audio", "[áudio] já tinha"), msg("2", "audio", "[áudio]"), msg("3", "audio", "[áudio]")];
    const { db } = bancoFalso(["2"]);
    const restam = await transcreverPendentes(db, msgs, async () => {
      throw new Error("whisper caiu");
    });
    expect(restam).toBe(2);
    expect(msgs[0].texto).toBe("[áudio] já tinha");
    expect(avisoDeAudioSemTexto(restam)).toContain("2 áudios");
  });

  it("sem transcrição configurada, só conta; com muitos, pega os mais recentes até o teto", async () => {
    const msgs = Array.from({ length: MAX_AUDIOS_POR_LEITURA + 3 }, (_, i) => msg(String(i), "audio", "[áudio]"));
    expect(await transcreverPendentes(bancoFalso([]).db, msgs)).toBe(msgs.length);
    const { db } = bancoFalso(msgs.map((m) => m.id));
    const pedidos: string[] = [];
    const restam = await transcreverPendentes(db, msgs, async (b) => (pedidos.push(String(b.id)), "ok"));
    expect(restam).toBe(3);
    expect(pedidos).not.toContain("0");
    expect(avisoDeAudioSemTexto(0)).toBe("");
  });
});
