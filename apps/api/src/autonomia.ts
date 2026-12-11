import { z } from "zod";
import { lerEstado, type Db } from "./db.js";
import { executarEnvio } from "./controle.js";
import { dentroDaJanela, lerJanela } from "./janela_envio.js";
import { limiteDeEnvioPorHora } from "./teto_envio.js";
import type { Ia } from "./ia.js";
import { escreverRascunho, previa } from "./rascunho.js";
import * as repo from "./repo.js";
import type { Evolution } from "./whatsapp/evolution.js";

/**
 * Autonomia por contato. Nível 0 é o padrão: o assistente só age quando o dono pede.
 *   1 — propõe a resposta sozinho e espera o ok;
 *   2 — envia sozinho se o dono não vetar em JANELA_VETO_MIN;
 *   3 — envia direto o que é simples e avisa depois.
 * Em qualquer nível, risco alto (dinheiro, prazo, contrato, assunto delicado) e
 * rascunho com [preencher] esperam o ok. Grupo nunca passa de 0.
 */
export interface DepsAutonomia {
  db: Db;
  ia: Ia;
  evolution: Evolution;
  dono: string;
  fuso: string;
  avisar(texto: string): Promise<void>;
  padrao: number;
  janelaMin: number;
  agora?: () => Date;
}

/**
 * Primeira barreira, sem modelo: palavra de dinheiro, prazo, contrato ou de assunto
 * delicado e o rascunho não sai sozinho, diga o classificador o que disser.
 */
const SEMPRE_HUMANO =
  /R\$|\breais\b|\bvalor|pre[çc]o|\bpix\b|pagamento|boleto|transfer[eê]ncia|desconto|or[çc]amento|contrato|assinatura|\bprazo|\bentreg|multa|advogad|processo|desculp|sinto muito|faleceu|falecimento|hospital|doen[çc]a|\bpromet/i;

export function riscoPorPalavra(texto: string): string | null {
  const m = texto.match(SEMPRE_HUMANO);
  return m ? `fala de "${m[0]}"` : null;
}

const RiscoSchema = z.object({
  risco: z.enum(["baixo", "alto"]),
  motivo: z.string().describe("Curto: por que é alto, ou 'resposta simples'"),
  sem_resposta: z
    .array(z.string())
    .describe(
      "Assuntos das mensagens do contato desde a última do dono que pedem posição do dono (pergunta, pedido, problema, notícia de trabalho) e que a resposta proposta não trata de verdade. Em poucas palavras cada; vazio se a resposta cobre tudo",
    ),
});

/**
 * Horas em que mensagem automática pode sair: ninguém recebe "resposta do dono" às 3h, e o
 * número pode ter horário de silêncio próprio (janela_envio.ts), que só estreita as 8h às 21h.
 */
async function horaDecente(db: Db, d: Date, fuso: string): Promise<boolean> {
  return dentroDaJanela(d, fuso, await lerJanela(db));
}

export async function pausada(db: Db): Promise<boolean> {
  return (await lerEstado(db, "autonomia:pausada")) === "1";
}

async function classificar(deps: DepsAutonomia, conversa: string, texto: string): Promise<{ risco: "baixo" | "alto"; motivo: string }> {
  const palavra = riscoPorPalavra(texto);
  if (palavra) return { risco: "alto", motivo: palavra };
  const r = await deps.ia
    .estruturar(RiscoSchema, {
      sistema: `Você decide se uma resposta de WhatsApp pode sair sem o dono (${deps.dono}) revisar.
Antes do risco, confira a cobertura: liste em sem_resposta cada assunto que o contato trouxe desde a última mensagem do dono e que pede posição dele, se a resposta proposta passa por cima ("se Deus quiser", "vamos ver", um elogio que ignora a pergunta). Responder só a parte social de um bloco que também tem trabalho é deixar o trabalho sem resposta.
Baixo risco: confirmar recebimento, horário já combinado, agradecer, cumprimento, "vejo e te falo", resposta factual sem compromisso novo, e reagir a foto ou novidade que a pessoa compartilhou ("ficou top!", "parabéns!") sem prometer nada.
Alto risco: qualquer compromisso novo, dinheiro, prazo, opinião técnica, negociação, reclamação, assunto pessoal ou delicado, ou se o rascunho pode estar errado sobre algo. Na dúvida, alto.`,
      conteudo: `CONVERSA:\n${conversa}\n\nRESPOSTA PROPOSTA:\n${texto}`,
      esforco: "low",
      // Decide se algo sai sem o dono olhar: fica no modelo principal, não no leve.
      funcao: "risco",
    })
    .catch(() => null);
  if (!r) return { risco: "alto", motivo: "não consegui avaliar" };
  // Resposta que pula um assunto não sai sozinha: depois do envio a conversa sai das
  // pendências, e o assunto pulado sumiria sem o dono ver.
  const pulados = (r.sem_resposta ?? []).filter((s) => s.trim());
  if (pulados.length) return { risco: "alto", motivo: `não responde: ${pulados.join("; ")}` };
  return { risco: r.risco, motivo: r.motivo };
}

/**
 * Alguém espera resposta do dono. Conforme o nível do contato: nada, rascunho para
 * aprovar, envio com janela de veto ou envio direto.
 */
export async function responderSozinho(deps: DepsAutonomia, jid: string): Promise<"nada" | "proposto" | "agendado" | "enviado"> {
  const nivel = await repo.nivelDeAutonomia(deps.db, jid, deps.padrao);
  if (nivel < 1 || (await repo.rascunhoAberto(deps.db, jid))) return "nada";

  const texto = await escreverRascunho(
    deps,
    jid,
    "Responda o que o contato mandou desde a última mensagem do dono (o bloco todo, não só a última linha), do jeito que o dono responderia. Se precisar de algo que só ele sabe (decisão, valor, data, opinião), deixe [preencher: …]. " +
      "Se for foto ou novidade compartilhada, reaja ao que ela mostra de fato (cite o detalhe: o boné, a loja, a aprovação), curto e com a energia do dono; nunca um elogio genérico que serviria para qualquer foto, e não repita a frase de reações anteriores. " +
      "Se não dá para saber o que é (vídeo, arquivo ou foto sem descrição), deixe [preencher: o que achou].",
  );
  const { id, codigo } = await repo.criarRascunho(deps.db, jid, texto, "resposta proposta pelo assistente");
  const contato = await repo.lerContato(deps.db, jid);
  const nome = contato ? repo.nomeDe(contato) : jid;
  const conversa = (await repo.ultimasMensagens(deps.db, jid, 12)).map((m) => `${m.de_mim ? deps.dono : nome}: ${m.texto}`).join("\n");

  const agora = deps.agora?.() ?? new Date();
  const pausado = await pausada(deps.db);
  const preencher = /\[preencher:/i.test(texto);
  const { risco, motivo } = nivel >= 2 && !preencher && !pausado ? await classificar(deps, conversa, texto) : { risco: "alto" as const, motivo: "" };
  await deps.db.query("UPDATE rascunhos SET automatico = TRUE, risco = $2, motivo_risco = $3 WHERE id = $1", [id, risco, motivo]);

  // Nível, pausa e exclusão foram lidos antes de duas chamadas ao modelo: o envio e o
  // agendamento conferem tudo de novo no banco, na hora (reservarEnvio, agendarEnvio).
  const podeSozinho = nivel >= 2 && risco === "baixo" && !preencher && !pausado && (await horaDecente(deps.db, agora, deps.fuso));
  if (podeSozinho && nivel === 3) {
    const r = await repo.lerRascunho(deps.db, id);
    const auto = { padrao: deps.padrao, nivelMinimo: 3 as const, agendado: false, agora, fuso: deps.fuso };
    const estado: { talvezSaiu?: boolean } = {};
    if (r && (await executarEnvio(deps, r, `\n> ${texto}\n_(nível 3: risco baixo, enviei direto)_`, auto, estado))) return "enviado";
    // Não saiu. A prévia com `ok N` só faz sentido se o rascunho continua esperando e não
    // houve timeout: descartado (disparo) ou talvez já enviado, o `executarEnvio` já avisou,
    // e um `ok` ali seria contraditório ou mandaria duas vezes.
    const depois = await repo.lerRascunho(deps.db, id);
    if (estado.talvezSaiu || depois?.status !== "aguardando") return "nada";
  }
  const quando = new Date(agora.getTime() + deps.janelaMin * 60_000);
  if (podeSozinho && nivel === 2 && (await repo.agendarEnvio(deps.db, id, quando))) {
    await deps.avisar(
      `Respondo *${nome}* em ${deps.janelaMin} min se você não vetar:\n\n${texto}\n\n_veta ${codigo} · ok ${codigo} (manda já) · ajusta ${codigo} <o quê>_`,
    );
    return "agendado";
  }
  const porque = nivel >= 2 ? (preencher ? " (falta informação)" : risco === "alto" && motivo ? ` (precisa de você: ${motivo})` : "") : "";
  await deps.avisar(`💬 ${nome} espera resposta${porque}.\n\n${previa(codigo, nome, texto)}`);
  return "proposto";
}

/** A cada minuto: o que passou da janela de veto sem veto sai agora. */
export async function enviarAgendados(deps: DepsAutonomia): Promise<number> {
  if (await pausada(deps.db)) return 0;
  const agora = deps.agora?.() ?? new Date();
  let enviados = 0;
  for (const r of await repo.rascunhosParaEnviar(deps.db, agora)) {
    // O dono foi avisado de que sairia em N min: cancelar calado deixaria a pessoa sem
    // resposta achando que foi. Volta a esperar o ok, e ele fica sabendo.
    const naoEnviei = async (motivo: string) => {
      const c = await repo.lerContato(deps.db, r.chat_jid);
      await deps.avisar(`⏸️ Não enviei o #${r.codigo}${c ? ` para *${repo.nomeDe(c)}*` : ""} (${motivo}). \`ok ${r.codigo}\` quando quiser.`);
    };
    // O nível pode ter baixado durante a janela: confere de novo.
    const baixou = (await repo.nivelDeAutonomia(deps.db, r.chat_jid, deps.padrao)) < 2;
    if (baixou || !(await horaDecente(deps.db, agora, deps.fuso))) {
      const r2 = await deps.db.query("UPDATE rascunhos SET enviar_em = NULL WHERE id = $1 AND status = 'aguardando' AND enviar_em IS NOT NULL", [r.id]);
      if (r2.rowCount) await naoEnviei(baixou ? "o nível de autonomia baixou" : "está fora do horário em que respondo sozinho");
      continue;
    }
    const auto = { padrao: deps.padrao, nivelMinimo: 2 as const, agendado: true, agora, fuso: deps.fuso };
    if (await executarEnvio(deps, r, " _(ninguém vetou)_", auto)) {
      enviados++;
      continue;
    }
    // Não saiu porque algo mudou (o dono respondeu à mão, ajustou, pausou) ou pelo teto por
    // hora: volta a esperar o ok, em vez de ser tentado de novo a cada minuto.
    const voltou = await deps.db.query("UPDATE rascunhos SET enviar_em = NULL WHERE id = $1 AND status = 'aguardando'", [r.id]);
    // Pelo teto, o dono não fez nada para cancelar: precisa saber. O resto (ajustou, respondeu
    // à mão, pausou) foi ele mesmo quem fez, e o disparo e o erro de envio já avisaram.
    if (voltou.rowCount && (await repo.enviosNaUltimaHora(deps.db)) >= limiteDeEnvioPorHora()) {
      await naoEnviei(`limite de ${limiteDeEnvioPorHora()} envios por hora, para proteger o seu número`);
    }
  }
  return enviados;
}
