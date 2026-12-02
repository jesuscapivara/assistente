/**
 * Indique e ganhe (Lucas, 29/11/2026). Cada conta tem um código (`teo.koreos.pro/?i=CODIGO`).
 * - Quem entra pelo link, numa conta nova (até 7 dias), ganha 30 dias grátis: o acesso vale já e,
 *   se assinar, a primeira cobrança vence no fim desses dias (cobranca.ts, `teste_ate`).
 * - Quem indicou ganha 1 mês depois que o indicado paga pela primeira vez E passa a garantia
 *   (Lucas, 29/11/2026: o mês só vale depois do período de avaliação do indicado). Antes, quem se
 *   indicava pagava, pedia o estorno na garantia e ficava com o mês. `recompensarVencidas` roda
 *   no laço do produto: a próxima cobrança anda 1 mês no Asaas; sem assinatura ativa (ou isento),
 *   30 dias a mais de acesso.
 * Ninguém indica a si mesmo, cada pessoa só é indicada uma vez, e os dias grátis valem uma vez por
 * número de WhatsApp (`registrarNumero`): conta nova com um número que já passou pelo Teo não ganha.
 */
import { randomInt } from "node:crypto";
import type { Db } from "./db.js";
import { numeroEmOutroPerfil } from "./assistentes.js";
import { numeroCanonico } from "./cobranca.js";

export const DIAS_GRATIS_INDICADO = 30;
/** A indicação só vale para conta recém-criada: não dá para "se indicar" depois de meses. */
const CONTA_NOVA_DIAS = 7;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Código curto e legível: o começo do primeiro nome e 4 caracteres (sem 0/O nem 1/I). */
function gerarCodigo(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  const base = (primeiro.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z]/g, "").toUpperCase() || "TEO").slice(0, 6);
  let sufixo = "";
  for (let i = 0; i < 4; i++) sufixo += ALFABETO[randomInt(ALFABETO.length)];
  return `${base}${sufixo}`;
}

/** O código da pessoa (cria na primeira vez). */
export async function codigoDe(db: Db, usuarioId: string, nome: string): Promise<string> {
  const ja = await db.query<{ codigo: string }>("SELECT codigo FROM indicacao_codigos WHERE usuario_id = $1", [usuarioId]);
  if (ja.rows[0]) return ja.rows[0].codigo;
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const r = await db.query<{ codigo: string }>(
      `INSERT INTO indicacao_codigos (usuario_id, codigo) VALUES ($1, $2)
       ON CONFLICT (usuario_id) DO UPDATE SET codigo = indicacao_codigos.codigo RETURNING codigo`,
      [usuarioId, gerarCodigo(nome)],
    ).catch(() => null); // código repetido: tenta outro
    if (r?.rows[0]) return r.rows[0].codigo;
  }
  throw new Error("Não consegui criar o código de indicação.");
}

export type ResultadoIndicacao = { ok: true; dias: number } | { ok: false; motivo: string };

/** A conta nova entrou pelo link de alguém: registra e dá os dias grátis. */
export async function registrarIndicado(db: Db, indicadoId: string, codigo: string, agora = new Date()): Promise<ResultadoIndicacao> {
  const c = (await db.query<{ usuario_id: string }>("SELECT usuario_id FROM indicacao_codigos WHERE codigo = $1", [codigo.trim().toUpperCase()])).rows[0];
  if (!c) return { ok: false, motivo: "codigo_invalido" };
  if (c.usuario_id === indicadoId) return { ok: false, motivo: "propria_conta" };
  // Quem indica precisa ser cliente de verdade: ter pago (ou ser cortesia) e ter o WhatsApp comprovado.
  // Senão, uma conta descartável gerava código e cada conta nova ganhava 30 dias.
  // "Pagou" é ter período pago valendo agora: quem recebeu tudo de volta (garantia ou chargeback) não conta.
  const ind = (await db.query<{ isento: boolean; pagou: boolean; numero: boolean }>(
    `SELECT COALESCE(a.isento, false) AS isento, (a.primeiro_pagamento_em IS NOT NULL AND a.pago_ate > now()) AS pagou,
            EXISTS (SELECT 1 FROM numeros_whatsapp n WHERE n.usuario_id = $1) AS numero
       FROM "user" u LEFT JOIN assinaturas a ON a.usuario_id = u.id WHERE u.id = $1`,
    [c.usuario_id],
  )).rows[0];
  if (!ind || !ind.numero || !(ind.isento || ind.pagou)) return { ok: false, motivo: "indicador_sem_assinatura" };
  const u = (await db.query<{ criado: Date }>('SELECT "createdAt" AS criado FROM "user" WHERE id = $1', [indicadoId])).rows[0];
  if (!u || agora.getTime() - new Date(u.criado).getTime() > CONTA_NOVA_DIAS * 86400_000) return { ok: false, motivo: "conta_antiga" };
  const a = (await db.query<{ isento: boolean; primeiro_pagamento_em: Date | null }>("SELECT isento, primeiro_pagamento_em FROM assinaturas WHERE usuario_id = $1", [indicadoId])).rows[0];
  if (a?.isento || a?.primeiro_pagamento_em) return { ok: false, motivo: "ja_assinante" };
  // O WhatsApp desta conta (se já conectou) não pode ter passado pelo Teo em outra conta nem já ter
  // usado uma indicação: senão, um e-mail novo por mês daria 30 dias grátis para sempre.
  const num = await db.query(
    `SELECT 1 FROM assistentes s JOIN numeros_whatsapp n ON n.numero = (CASE WHEN s.numero LIKE '55%' AND length(s.numero) IN (12, 13) THEN left(s.numero, 4) || right(s.numero, 8) ELSE s.numero END)
      WHERE s.user_id = $1 AND (n.usuario_id <> $1 OR n.indicacao_usada)`,
    [indicadoId],
  );
  if (num.rowCount) return { ok: false, motivo: "numero_ja_usado" };
  const novo = await db.query("INSERT INTO indicacoes (indicado_id, indicador_id) VALUES ($1, $2) ON CONFLICT (indicado_id) DO NOTHING", [indicadoId, c.usuario_id]);
  if (!novo.rowCount) return { ok: false, motivo: "ja_indicado" };
  const ate = new Date(agora.getTime() + DIAS_GRATIS_INDICADO * 86400_000);
  await db.query(
    `INSERT INTO assinaturas (usuario_id, status, teste_ate) VALUES ($1, 'teste', $2)
     ON CONFLICT (usuario_id) DO UPDATE SET teste_ate = GREATEST(COALESCE(assinaturas.teste_ate, $2), $2),
       status = CASE WHEN assinaturas.status IN ('aguardando', 'teste') THEN 'teste' ELSE assinaturas.status END, atualizado_em = now()`,
    [indicadoId, ate],
  );
  await db.query("UPDATE numeros_whatsapp n SET indicacao_usada = true FROM assistentes s WHERE s.user_id = $1 AND n.numero = (CASE WHEN s.numero LIKE '55%' AND length(s.numero) IN (12, 13) THEN left(s.numero, 4) || right(s.numero, 8) ELSE s.numero END)", [indicadoId]);
  return { ok: true, dias: DIAS_GRATIS_INDICADO };
}

export type ResultadoNumero = { ok: true; semIndicacao: boolean } | { ok: false; motivo: "outra_conta" | "outro_perfil" };

/**
 * A pessoa vai conectar este número. Recusa se ele está ligado a outra conta que ainda existe.
 * Se já passou pelo Teo (conta excluída) ou já usou uma indicação, a indicação desta conta cai:
 * os dias grátis valem uma vez por número.
 */
/**
 * O número está conectado em outra conta? Só conta o conectado: o número só digitado (pareando) não
 * prova nada, e travá-lo deixaria qualquer um reservar o número de outra pessoa.
 */
export async function numeroEmOutraConta(db: Db, usuarioId: string, numero: string): Promise<boolean> {
  // Com e sem o 9º dígito é o mesmo WhatsApp.
  const r = await db.query("SELECT 1 FROM assistentes WHERE (CASE WHEN numero LIKE '55%' AND length(numero) IN (12, 13) THEN left(numero, 4) || right(numero, 8) ELSE numero END) = $1 AND user_id <> $2 AND estado = 'conectado'", [numeroCanonico(numero), usuarioId]);
  return Boolean(r.rowCount);
}

/**
 * Registra o número que de fato conectou (o assistente o informa ao ver a primeira mensagem do dono:
 * `/interno/numero-real`). Só aqui o número entra em `numeros_whatsapp`, e é ele que vale para a
 * indicação: número só digitado não rende mês a ninguém.
 */
export async function registrarNumero(db: Db, usuarioId: string, numeroDigitado: string, assistenteId?: string): Promise<ResultadoNumero> {
  if (await numeroEmOutraConta(db, usuarioId, numeroDigitado)) return { ok: false, motivo: "outra_conta" };
  // Multi WhatsApp: o mesmo número em dois perfis da conta seriam dois processos no mesmo WhatsApp.
  if (assistenteId && (await numeroEmOutroPerfil(db, usuarioId, numeroDigitado, assistenteId))) return { ok: false, motivo: "outro_perfil" };
  const numero = numeroCanonico(numeroDigitado);
  const antes = (await db.query<{ usuario_id: string; indicacao_usada: boolean }>("SELECT usuario_id, indicacao_usada FROM numeros_whatsapp WHERE numero = $1", [numero])).rows[0];
  const indicado = (await db.query<{ recompensado_em: Date | null }>("SELECT recompensado_em FROM indicacoes WHERE indicado_id = $1", [usuarioId])).rows[0];
  let semIndicacao = false;
  if (indicado && antes && antes.usuario_id !== usuarioId) {
    // O número já foi de outra conta (ou já ganhou dias grátis): esta indicação não vale.
    await db.query("DELETE FROM indicacoes WHERE indicado_id = $1 AND recompensado_em IS NULL", [usuarioId]);
    await db.query(
      "UPDATE assinaturas SET teste_ate = NULL, status = CASE WHEN status = 'teste' THEN 'aguardando' ELSE status END, atualizado_em = now() WHERE usuario_id = $1 AND NOT isento AND primeiro_pagamento_em IS NULL",
      [usuarioId],
    );
    semIndicacao = true;
  }
  await db.query(
    `INSERT INTO numeros_whatsapp (numero, usuario_id, indicacao_usada) VALUES ($1, $2, $3)
     ON CONFLICT (numero) DO UPDATE SET indicacao_usada = numeros_whatsapp.indicacao_usada OR $3`,
    [numero, usuarioId, Boolean(indicado) && !semIndicacao],
  );
  return { ok: true, semIndicacao };
}

/**
 * Dá o mês a quem indicou quando o indicado já pagou e passou a garantia sem cancelar. Roda no laço
 * do produto. Devolve os pares recompensados.
 */
export async function recompensarVencidas(
  db: Db,
  garantiaDias: number,
  adiarCobranca: (indicadorId: string) => Promise<boolean>,
  agora = new Date(),
  alertar?: (texto: string) => Promise<void>,
): Promise<{ indicado: string; indicador: string }[]> {
  const r = await db.query<{ indicado_id: string }>(
    `SELECT i.indicado_id FROM indicacoes i JOIN assinaturas a ON a.usuario_id = i.indicado_id
      -- Pagou e passou a garantia sem pedir o reembolso (cancelar sem reembolso também vale: pagou).
      WHERE i.recompensado_em IS NULL AND a.status IN ('ativa', 'cancelada') AND a.primeiro_pagamento_em IS NOT NULL
        AND (a.garantia_usada_em IS NULL OR a.garantia_usada_em < a.primeiro_pagamento_em)
        -- Ainda pagando: estorno ou chargeback do indicado tiram o período (pago_ate) e o mês não sai.
        AND a.pago_ate > $1::timestamptz
        AND a.primeiro_pagamento_em <= $1::timestamptz - make_interval(days => $2::int)
        -- Só indicado com WhatsApp próprio (primeira conta do número): conta "laranja" sem número, ou
        -- com o número de outra conta, não rende o mês.
        AND EXISTS (SELECT 1 FROM numeros_whatsapp n WHERE n.usuario_id = i.indicado_id)`,
    [agora, garantiaDias],
  );
  const feitas: { indicado: string; indicador: string }[] = [];
  for (const { indicado_id } of r.rows) {
    const indicador = await recompensar(db, indicado_id, adiarCobranca, agora, alertar);
    if (indicador) feitas.push({ indicado: indicado_id, indicador });
  }
  return feitas;
}

/** O que o card de Ajustes mostra. */
export async function situacaoDaIndicacao(db: Db, usuarioId: string, nome: string, urlPublica: string) {
  const codigo = await codigoDe(db, usuarioId, nome);
  const r = await db.query<{ indicados: number; pagos: number }>(
    "SELECT count(*)::int AS indicados, count(*) FILTER (WHERE recompensado_em IS NOT NULL)::int AS pagos FROM indicacoes WHERE indicador_id = $1",
    [usuarioId],
  );
  const veio = await db.query("SELECT 1 FROM indicacoes WHERE indicado_id = $1", [usuarioId]);
  return {
    codigo,
    link: `${urlPublica.replace(/\/+$/, "")}/?i=${codigo}`,
    indicados: r.rows[0]?.indicados ?? 0,
    meses_ganhos: r.rows[0]?.pagos ?? 0,
    fui_indicado: Boolean(veio.rowCount),
    dias_gratis: DIAS_GRATIS_INDICADO,
  };
}

/**
 * O indicado pagou e passou a garantia: quem indicou ganha o mês (uma vez por indicado). Devolve o
 * indicador recompensado, ou null. `adiarCobranca` empurra a próxima cobrança no Asaas.
 */
export async function recompensar(
  db: Db,
  indicadoId: string,
  adiarCobranca: (indicadorId: string) => Promise<boolean>,
  agora = new Date(),
  alertar?: (texto: string) => Promise<void>,
): Promise<string | null> {
  const r = await db.query<{ indicador_id: string }>(
    "UPDATE indicacoes SET recompensado_em = $2 WHERE indicado_id = $1 AND recompensado_em IS NULL RETURNING indicador_id",
    [indicadoId, agora],
  );
  const indicador = r.rows[0]?.indicador_id;
  if (!indicador) return null;
  const st = (await db.query<{ status: string }>("SELECT status FROM assinaturas WHERE usuario_id = $1", [indicador])).rows[0]?.status;
  if (st === "atrasada") {
    await db.query("UPDATE indicacoes SET recompensado_em = NULL WHERE indicado_id = $1", [indicadoId]);
    return null;
  }
  // Quem indicou precisa continuar cliente na hora do prêmio: cortesia, ou período pago valendo (quem
  // pediu o reembolso ou sofreu chargeback perdeu o período). Senão a vez é gasta sem prêmio.
  const cliente = (await db.query<{ ok: boolean }>("SELECT (isento OR pago_ate > now()) AS ok FROM assinaturas WHERE usuario_id = $1", [indicador])).rows[0]?.ok;
  if (!cliente) {
    console.warn(JSON.stringify({ indicador, indicado: indicadoId, msg: "mês da indicação não dado: quem indicou não é mais cliente" }));
    return null;
  }
  let adiou: boolean;
  try {
    adiou = await adiarCobranca(indicador);
  } catch (err) {
    // Trava ocupada (o indicador estava no checkout ou numa troca): nada mudou no Asaas, a vez volta e
    // a próxima rodada tenta de novo.
    if (err instanceof Error && err.constructor.name === "TrocaEmAndamento") {
      await db.query("UPDATE indicacoes SET recompensado_em = NULL WHERE indicado_id = $1", [indicadoId]);
      return null;
    }
    // O Asaas falhou no meio: a vez NÃO volta (tentar de novo poderia adiar duas vezes); a equipe confere.
    const texto = `🎁 Teo: o mês de indicação de ${indicador} (indicou ${indicadoId}) falhou no Asaas (${String(err).slice(0, 120)}). Conferir a agenda e dar o mês à mão.`;
    console.warn(JSON.stringify({ msg: texto }));
    await alertar?.(texto).catch(() => undefined);
    return indicador;
  }
  if (!adiou) {
    // Sem assinatura ativa (ou isento): 30 dias a mais de acesso, somados ao que já está garantido
    // (dias grátis ou período pago), para não se sobreporem e o mês sumir.
    await db.query(
      `INSERT INTO assinaturas (usuario_id, status, teste_ate) VALUES ($1, 'teste', $2::timestamptz + interval '30 days')
       ON CONFLICT (usuario_id) DO UPDATE SET
         teste_ate = GREATEST(COALESCE(assinaturas.teste_ate, $2), COALESCE(assinaturas.pago_ate, $2), $2) + interval '30 days', atualizado_em = now()`,
      [indicador, agora],
    );
  }
  return indicador;
}
