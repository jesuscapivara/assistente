import { gravarPauta, instanteNoFuso, type Item } from "./pauta.js";
import { orcamentosSemResposta } from "./orcamentos.js";
import type { Db } from "./db.js";
import { eventoEmTexto } from "./ferramentas_google.js";
import { agoraPorExtenso, dataCurta, diasUteisEntre, ehDiaUtil, linhas, meiaNoiteEm, relogio } from "./formato.js";
import type { Evento, Google } from "./google.js";
import type { Ia } from "./ia.js";
import type { Microsoft } from "./ferramentas_microsoft.js";
import { z } from "zod";
import * as repo from "./repo.js";
import { leDriveAlheio } from "./escopos_google.js";

export interface DepsProativo {
  db: Db;
  ia: Ia;
  dono: string;
  fuso: string;
  avisar(texto: string): Promise<void>;
  google?: Google;
  /**
   * Os escopos que a conta do Google autorizou. Decidem se vale procurar a transcrição do Meet
   * no Drive (`leDriveAlheio`). Vazio ou ausente é o assistente pessoal antigo.
   */
  googleEscopos?: string[];
  /** Agenda da Microsoft: resumo antes e acompanhamento depois da reunião. */
  microsoft?: Microsoft;
  log?: (o: object, txt: string) => void;
}

/** Quem está numa reunião: convidados pelo nome/e-mail e nomes citados no título. */
async function pessoasDoEvento(db: Db, e: Evento): Promise<repo.Contato[]> {
  const termos = new Set<string>();
  for (const c of e.convidados) {
    if (c.nome) termos.add(c.nome);
    else if (c.email) termos.add(c.email.split("@")[0].replace(/[._]/g, " "));
  }
  // Palavras do título com cara de nome próprio ("Reunião com Fernanda Moraes").
  for (const p of e.titulo.split(/[\s,/–-]+/)) if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{3,}$/.test(p)) termos.add(p);
  const achados = new Map<string, repo.Contato>();
  for (const t of termos) {
    const lista = (await repo.buscarContatos(db, t, 2)).filter((c) => !c.excluido && !c.grupo);
    // Só quando o nome aponta para uma pessoa: dois "Pedro" não viram briefing de ninguém.
    if (lista.length === 1) achados.set(lista[0].jid, lista[0]);
  }
  return [...achados.values()];
}

/**
 * Briefing antes de cada reunião: quem é, onde a conversa parou, o que está combinado e
 * o que está pendente. Um por evento, `antecedenciaMin` antes.
 */
export async function briefings(deps: DepsProativo, antecedenciaMin: number, agora = new Date()): Promise<number> {
  if (!deps.google && !deps.microsoft) return 0;
  const eventos = (await eventosDasAgendas(deps, agora, new Date(agora.getTime() + antecedenciaMin * 60_000))).filter(
    (e) => !e.diaInteiro && e.inicio > agora,
  );
  let feitos = 0;
  for (const e of eventos) {
    if (!(await repo.alertaNovo(deps.db, `briefing:${e.id}:${e.inicio.toISOString()}`))) continue;
    const pessoas = await pessoasDoEvento(deps.db, e);
    const blocos: string[] = [];
    for (const p of pessoas) {
      const nome = repo.nomeDe(p);
      const conversa = await repo.ultimasMensagens(deps.db, p.jid, 25);
      const comp = (await repo.compromissosAbertos(deps.db)).filter((k) => k.chat_jid === p.jid);
      blocos.push(
        [
          `## ${nome}`,
          repo.fichaEmTexto(p),
          comp.length ? `Combinados em aberto:\n${comp.map((k) => `- ${k.descricao}${k.quando ? ` (${dataCurta(new Date(k.quando), deps.fuso)})` : ""}`).join("\n")}` : "",
          conversa.length ? `Últimas mensagens:\n${linhas(conversa, deps.dono, nome, deps.fuso)}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }
    let texto = "";
    if (blocos.length) {
      texto = await deps.ia
        .escrever({
          sistema: `Você prepara ${deps.dono} para uma reunião daqui a pouco, no WhatsApp. Curto: quem é, onde a conversa parou, o que ele prometeu, o que está pendente, uma pauta sugerida (3 a 5 itens, da descrição e do que está em aberto) e o que ele deveria sair da reunião sabendo ou decidido. *Negrito* nos nomes. Só o que está nos dados; não invente assunto.`,
          conteudo: `Agora: ${agoraPorExtenso(agora, deps.fuso)}\nREUNIÃO: ${eventoEmTexto(e, deps.fuso)}\n${e.descricao ? `Descrição: ${e.descricao}\n` : ""}\n${blocos.join("\n\n")}`,
          esforco: "low",
          peso: "leve",
          funcao: "briefing",
        })
        .catch(() => "");
    }
    const min = Math.max(1, Math.round((e.inicio.getTime() - agora.getTime()) / 60_000));
    await deps.avisar(`📅 Em ${min} min: *${e.titulo}*${e.local ? ` (${e.local})` : ""}\n\n${texto || (pessoas.length ? blocos.join("\n\n") : "Não achei essas pessoas nas conversas.")}`);
    feitos++;
  }
  return feitos;
}

/** Quem ficou de mandar algo e sumiu: pergunta se é para cobrar (uma vez por assunto). */
export async function cobrancas(deps: DepsProativo, dias: number, agora = new Date()): Promise<number> {
  // Em dias úteis (Lucas, 29/11/2026): a mensagem de sexta à noite não vira cobrança na segunda cedo.
  const lista = (await repo.paraCobrar(deps.db, dias)).filter((c) => diasUteisEntre(new Date(c.aguardando_desde), agora, deps.fuso) >= dias);
  const novos: string[] = [];
  for (const c of lista) {
    if (!(await repo.alertaNovo(deps.db, `cobrar:${c.jid}:${new Date(c.aguardando_desde).toISOString()}`))) continue;
    const uteis = diasUteisEntre(new Date(c.aguardando_desde), agora, deps.fuso);
    novos.push(`• *${repo.nomeDe(c)}* ficou de mandar ${c.aguardando} (há ${uteis} ${uteis === 1 ? "dia útil" : "dias úteis"}) — _cobra ${repo.nomeDe(c)}_`);
  }
  if (novos.length) await deps.avisar(`⏳ Esperando há um tempo:\n${novos.join("\n")}`);
  return novos.length;
}

/**
 * Na véspera (Lucas, 29/11/2026, da rotina do Douglas): no fim da tarde, o que vence no próximo dia
 * útil, do dono e do que o outro ficou de fazer. Na sexta, junta sábado, domingo e segunda. Sem IA.
 */
export async function vespera(deps: Pick<DepsProativo, "db" | "fuso" | "avisar">, agora = new Date()): Promise<number> {
  const amanha = meiaNoiteEm(relogio(new Date(agora.getTime() + 86400_000), deps.fuso).dia, deps.fuso);
  // Até o fim do próximo dia útil (na sexta: segunda; num dia de semana: amanhã).
  let fim = amanha;
  do fim = meiaNoiteEm(relogio(new Date(fim.getTime() + 86400_000 + 3600_000), deps.fuso).dia, deps.fuso);
  while (!ehDiaUtil(new Date(fim.getTime() - 3600_000), deps.fuso));
  const r = await deps.db.query<{ id: number; codigo: number; descricao: string; quando: Date; responsavel: string; contato: string }>(
    `SELECT k.id, k.codigo, k.descricao, k.quando, k.responsavel, ${repo.NOME_SQL} AS contato
       FROM compromissos k JOIN contatos c ON c.jid = k.chat_jid
      WHERE k.status IN ('sugerido', 'confirmado') AND NOT c.excluido AND k.quando >= $1 AND k.quando < $2
      ORDER BY k.quando`,
    [amanha, fim],
  );
  const linhasNovas: string[] = [];
  for (const k of r.rows) {
    if (!(await repo.alertaNovo(deps.db, `vespera:${k.id}:${new Date(k.quando).toISOString()}`))) continue;
    const q = dataCurta(new Date(k.quando), deps.fuso);
    linhasNovas.push(
      k.responsavel === "contato" ? `• ${q} — *${k.contato}* ficou de: ${k.descricao} · #${k.codigo}` : `• ${q} — ${k.descricao} (${k.contato}) · #${k.codigo}`,
    );
  }
  if (!linhasNovas.length) return 0;
  const sexta = fim.getTime() - amanha.getTime() > 2 * 86400_000;
  await deps.avisar(`🔔 *Vence ${sexta ? "até segunda" : "amanhã"}*\n${linhasNovas.join("\n")}\n\n_feito N · ignora N_`);
  return linhasNovas.length;
}

/** No fim da tarde, o que era para hoje e ainda está aberto. */
export async function fimDoDia(deps: DepsProativo, agora = new Date()): Promise<number> {
  const { dia } = relogio(agora, deps.fuso);
  const abertos = (await repo.compromissosAbertos(deps.db, agora)).filter(
    (k) => k.quando && k.responsavel !== "contato" && relogio(new Date(k.quando), deps.fuso).dia === dia,
  );
  if (abertos.length) {
    await deps.avisar(
      `🕕 Ainda aberto de hoje:\n${abertos.map((k) => `#${k.codigo} ${k.descricao} (${k.contato_nome ?? "?"})`).join("\n")}\n\n_feito N · ignora N_`,
    );
  }
  return abertos.length;
}

/** Quanto tempo sem conversa já é sumiço, por tipo de relação. */
const SUMICO_DIAS: Record<string, number> = { cliente: 21, familia: 14, amigo: 30 };

/**
 * Com quem o dono costumava falar e parou: pela cadência que ele definiu para a pessoa
 * ou, sem ela, pelo padrão da relação (cliente, família, amigo).
 */
export async function radar(db: Db, limite = 8): Promise<{ jid: string; nome: string; relacao: string; dias: number; cadencia: number; ultimo: string }[]> {
  const r = await db.query<{ jid: string; nome: string; relacao: string | null; cadencia_dias: number | null; ultima: Date; ultimo: string }>(
    `SELECT c.jid, ${repo.NOME_SQL} AS nome, c.relacao, c.cadencia_dias, u.enviada_em AS ultima, u.texto AS ultimo
     FROM contatos c
     JOIN LATERAL (SELECT enviada_em, texto FROM mensagens WHERE chat_jid = c.jid ORDER BY enviada_em DESC LIMIT 1) u ON TRUE
     WHERE NOT c.excluido AND NOT c.grupo AND NOT c.sistema AND c.importancia <> 'silenciar'
       AND (c.cadencia_dias IS NOT NULL OR (c.relacao IN ('cliente', 'familia', 'amigo')
            AND (SELECT count(*) FROM mensagens x WHERE x.chat_jid = c.jid) >= 10))`,
  );
  return r.rows
    .map((x) => ({
      jid: x.jid,
      nome: x.nome,
      relacao: x.relacao ?? "",
      cadencia: x.cadencia_dias ?? SUMICO_DIAS[x.relacao ?? ""] ?? 30,
      dias: Math.floor((Date.now() - new Date(x.ultima).getTime()) / 86400_000),
      ultimo: x.ultimo,
    }))
    .filter((x) => x.dias >= x.cadencia)
    .sort((a, b) => b.dias / b.cadencia - a.dias / a.cadencia)
    .slice(0, limite);
}

/**
 * Aniversários do Google Contatos viram datas da ficha, pelo telefone (só quem já tem
 * conversa no assistente). Roda na madrugada; sem o escopo de contatos, não faz nada.
 */
export async function importarAniversarios(db: Db, google: Google | undefined, log?: (o: object, t: string) => void): Promise<number> {
  if (!google) return 0;
  let token = "";
  let gravados = 0;
  try {
    for (let pagina = 0; pagina < 20; pagina++) {
      // Só os campos usados abaixo (telefone, aniversário e e-mail): o nome vem da ficha do Teo.
      const q = new URLSearchParams({ personFields: "phoneNumbers,birthdays,emailAddresses", pageSize: "1000", ...(token ? { pageToken: token } : {}) });
      const r = await google.api<{
        connections?: {
          phoneNumbers?: { canonicalForm?: string; value?: string }[];
          birthdays?: { date?: { month?: number; day?: number } }[];
          emailAddresses?: { value?: string }[];
        }[];
        nextPageToken?: string;
      }>(`https://people.googleapis.com/v1/people/me/connections?${q}`);
      for (const p of r.connections ?? []) {
        const data = p.birthdays?.find((b) => b.date?.month && b.date?.day)?.date;
        const emails = (p.emailAddresses ?? []).map((e) => (e.value ?? "").trim().toLowerCase()).filter((e) => e.includes("@"));
        if (!data && !emails.length) continue;
        for (const f of p.phoneNumbers ?? []) {
          let num = (f.canonicalForm ?? f.value ?? "").replace(/\D/g, "");
          if (num.length === 10 || num.length === 11) num = `55${num}`;
          if (num.length < 12) continue;
          const jid = await repo.resolverJid(db, `${num}@s.whatsapp.net`);
          const existe = await db.query("SELECT 1 FROM contatos WHERE jid = $1 AND NOT excluido AND NOT grupo", [jid]);
          if (!existe.rowCount) continue;
          if (data) await repo.gravarDatas(db, jid, [{ descricao: "aniversário", mes: data.month!, dia: data.day! }]);
          // O e-mail da pessoa: é por ele que a pessoa importante também avisa por e-mail.
          if (emails.length)
            await db.query("UPDATE contatos SET emails = (SELECT array_agg(DISTINCT x) FROM unnest(emails || $2::text[]) x) WHERE jid = $1", [jid, emails]);
          gravados++;
          break;
        }
      }
      if (!r.nextPageToken) break;
      token = r.nextPageToken;
    }
  } catch (err) {
    log?.({ err: String(err).slice(0, 200) }, "aniversários do Google falharam");
  }
  return gravados;
}

/** Padrões da semana, só com dados: com quem mais falou, o que atrasou, quem está demorando. */
export async function padroesDaSemana(db: Db, agora = new Date()): Promise<{
  mais_conversas: { nome: string; mensagens: number; do_dono: number }[];
  atrasados: number;
  compromissos_feitos: number;
  aguardando_ha_mais_tempo: { nome: string; o_que: string; dias: number }[];
  vigias_sem_resposta: number;
}> {
  const semana = new Date(agora.getTime() - 7 * 86400_000);
  const mais = await db.query<{ nome: string; mensagens: number; do_dono: number }>(
    `SELECT ${repo.NOME_SQL} AS nome, count(*)::int AS mensagens, count(*) FILTER (WHERE m.de_mim)::int AS do_dono
     FROM mensagens m JOIN contatos c ON c.jid = m.chat_jid
     WHERE m.enviada_em > $1 AND NOT c.excluido AND NOT c.sistema AND NOT c.promo
     GROUP BY c.jid, c.nome, c.nome_push ORDER BY count(*) DESC LIMIT 10`,
    [semana],
  );
  const atrasados = (await repo.compromissosAbertos(db, agora)).filter((k) => k.quando && k.responsavel !== "contato").length;
  // Feito na semana é o que foi dado como feito na semana (decidido_em), não o que foi anotado
  // nela: um compromisso antigo cumprido agora conta, e um novo ainda aberto não.
  const feitos = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM compromissos WHERE status = 'feito' AND COALESCE(decidido_em, criado_em) > $1", [semana]);
  const aguardo = (await repo.aguardandoDeles(db))
    .filter((c) => c.aguardando_desde)
    .map((c) => ({ nome: repo.nomeDe(c), o_que: c.aguardando, dias: Math.floor((agora.getTime() - new Date(c.aguardando_desde!).getTime()) / 86400_000) }))
    .sort((a, b) => b.dias - a.dias)
    .slice(0, 8);
  const vencidos = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM vigias WHERE respondido_em IS NULL AND expira_em BETWEEN $1 AND $2",
    [semana, agora],
  );
  return {
    mais_conversas: mais.rows,
    atrasados,
    compromissos_feitos: feitos.rows[0].n,
    aguardando_ha_mais_tempo: aguardo,
    vigias_sem_resposta: vencidos.rows[0].n,
  };
}

/**
 * Domingo à tarde: o relatório da semana em card (Lucas, 29/11/2026: provar o valor toda semana,
 * contra o cancelamento). Sem IA: o que o Teo fez (mensagens lidas, avisos, respostas, tempo
 * poupado) e o que pede atenção na semana que vem, com letras na pauta para agir.
 */
export async function revisaoSemanal(deps: DepsProativo, agora = new Date()): Promise<void> {
  const { texto, itens } = await relatorioDaSemana(deps, agora);
  if (itens.length) await gravarPauta(deps.db, itens);
  await deps.avisar(texto);
}

/** Minutos que o Teo poupou: ler (6 s por mensagem), cada aviso (1 min), cada resposta pronta (3 min). */
export function tempoPoupado(lidas: number, avisos: number, enviadas: number): string {
  const min = Math.round(lidas * 0.1 + avisos + enviadas * 3);
  if (min < 60) return `~${Math.max(min, 1)} min`;
  // Arredonda para 10 min antes de separar horas e minutos: 1h55 vira "~2 h", não "~1 h 60".
  const dez = Math.round(min / 10) * 10;
  const h = Math.floor(dez / 60);
  const resto = dez % 60;
  return resto ? `~${h} h ${resto}` : `~${h} h`;
}

export async function relatorioDaSemana(deps: Pick<DepsProativo, "db" | "fuso" | "google">, agora = new Date()): Promise<{ texto: string; itens: Item[] }> {
  const semana = new Date(agora.getTime() - 7 * 86400_000);
  const um = async (sql: string) => (await deps.db.query<{ n: number }>(sql, [semana, agora])).rows[0]?.n ?? 0;
  const [lidas, conversas, avisos, enviadas, cumpridos, novos] = await Promise.all([
    um(`SELECT count(*)::int AS n FROM mensagens m JOIN contatos c ON c.jid = m.chat_jid WHERE NOT c.excluido AND NOT c.sistema AND NOT c.canal AND NOT c.promo AND m.enviada_em BETWEEN $1 AND $2`),
    um(`SELECT count(DISTINCT m.chat_jid)::int AS n FROM mensagens m JOIN contatos c ON c.jid = m.chat_jid WHERE NOT c.excluido AND NOT c.sistema AND NOT c.canal AND NOT c.promo AND m.enviada_em BETWEEN $1 AND $2`),
    // Aviso é o que o Teo manda por conta própria: fala dele sem uma fala do dono logo antes
    // (resposta a comando não conta).
    um(`SELECT count(*)::int AS n FROM dialogo a WHERE a.autor = 'assistente' AND a.criado_em BETWEEN $1 AND $2
          AND NOT EXISTS (SELECT 1 FROM dialogo d WHERE d.autor = 'dono' AND d.criado_em BETWEEN a.criado_em - interval '3 minutes' AND a.criado_em)`),
    um(`SELECT count(*)::int AS n FROM rascunhos WHERE status = 'enviado' AND decidido_em BETWEEN $1 AND $2`),
    // Cumprido na semana: pela data em que foi dado como feito, não pela que foi anotado.
    um(`SELECT count(*)::int AS n FROM compromissos WHERE status = 'feito' AND COALESCE(decidido_em, criado_em) BETWEEN $1 AND $2`),
    um(`SELECT count(*)::int AS n FROM compromissos WHERE criado_em BETWEEN $1 AND $2`),
  ]);
  const atrasados = (await repo.compromissosAbertos(deps.db, agora)).filter((k) => k.quando && k.responsavel !== "contato");
  const esperando = (await repo.esperandoResposta(deps.db, 24, 20)).slice(0, 4);
  const orcamentos = (await orcamentosSemResposta(deps.db, 3, agora)).slice(0, 3);
  const sumidos = (await radar(deps.db, 4)).filter((x) => !esperando.some((e) => e.jid === x.jid));
  const { dia } = relogio(agora, deps.fuso);
  const [ano, mes, d] = dia.split("-").map(Number);
  const datas = (await repo.datasProximas(deps.db, { ano, mes, dia: d }, 7)).slice(0, 4);
  const eventos = deps.google ? await deps.google.eventos(agora, new Date(agora.getTime() + 7 * 86400_000)).catch(() => []) : [];

  const data = (x: Date) => {
    const r = relogio(x, deps.fuso).dia.split("-");
    return `${r[2]}/${r[1]}`;
  };
  const quando = (x: Date) => {
    const dias = Math.floor((agora.getTime() - new Date(x).getTime()) / 86400_000);
    return dias <= 1 ? "desde ontem" : `há ${dias} dias`;
  };
  const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const itens: Item[] = [
    ...esperando.map((e) => ({ tipo: "espera" as const, titulo: e.nome, jid: e.jid })),
    ...orcamentos.map((o) => ({ tipo: "orcamento" as const, titulo: `${o.nome} (orçamento)`, jid: o.jid })),
  ].map((x, i) => ({ ...x, letra: LETRAS[i] }));

  const blocos: string[] = [
    [
      `📊 *Sua semana com o Teo*`,
      `_${data(semana)} a ${data(agora)}_`,
      "",
      `👀 Li *${lidas.toLocaleString("pt-BR")} mensagens* em *${conversas} conversas*`,
      `⏱️ Te poupei *${tempoPoupado(lidas, avisos, enviadas)}*`,
      `🔔 *${avisos}* ${avisos === 1 ? "aviso" : "avisos"} · ✉️ *${enviadas}* ${enviadas === 1 ? "resposta enviada" : "respostas enviadas"}`,
      ...(novos || cumpridos || atrasados.length
        ? [`📌 Compromissos: *${cumpridos}* cumpridos · *${novos}* anotados${atrasados.length ? ` · *${atrasados.length}* atrasados` : ""}`]
        : []),
    ].join("\n"),
  ];

  const proxima: string[] = [];
  if (esperando.length) proxima.push(["⏳ *Esperando você*", ...esperando.map((e, k) => `*${itens[k].letra}.* ${e.nome} — ${quando(e.quando)}`)].join("\n"));
  if (orcamentos.length)
    proxima.push(["💼 *Orçamentos parados*", ...orcamentos.map((o, k) => `*${itens[esperando.length + k].letra}.* ${o.nome} — há ${o.dias} dias`)].join("\n"));
  if (atrasados.length) proxima.push(["⚠️ *Atrasados*", ...atrasados.slice(0, 3).map((k) => `#${k.codigo} ${k.descricao} (${k.contato_nome ?? "?"})`)].join("\n"));
  if (sumidos.length) proxima.push(`❄️ *Esfriaram:* ${sumidos.map((x) => `${x.nome} (${x.dias} dias)`).join(", ")}`);
  if (datas.length)
    proxima.push(`🎂 *Datas:* ${datas.map((x) => `${String(x.dia).padStart(2, "0")}/${String(x.mes).padStart(2, "0")} ${x.descricao} — ${x.nome}`).join(" · ")}`);
  if (eventos.length) proxima.push(`🗓️ *Agenda:* ${eventos.length} ${eventos.length === 1 ? "compromisso marcado" : "compromissos marcados"}`);

  // Onde está o risco: o que o Teo não lê, e a agenda se não estiver ligada.
  const naoVejo = repo.oQueNaoVejoEmTexto(await repo.oQueNaoVejo(deps.db).catch(() => ({ fora: 0, grupos: 0, silenciadas: 0 })), [
    deps.google ? "" : "• A sua agenda: ligue em Conectar para eu avisar antes das reuniões e pôr os prazos nela",
  ]);
  if (naoVejo) blocos.push(naoVejo);
  if (proxima.length) blocos.push(`➡️ *Para a semana que vem*\n\n${proxima.join("\n\n")}`);
  else blocos.push("✨ Nada pendente para a semana que vem. Bom descanso!");
  if (itens.length) blocos.push(`👉 \`responde ${itens[0].letra}\` · \`resolvi ${itens[0].letra}\` · \`adia ${itens[0].letra} segunda\``);
  return { texto: blocos.join("\n\n"), itens };
}

/**
 * Compromisso do dono com hora ("às 13:30 te ligo") avisa `antecedenciaMin` antes, uma
 * vez. Só banco, sem modelo: o compromisso já foi lido quando a mensagem chegou.
 * Sem isto, a promessa só aparecia no resumo da manhã e na lista das 18h.
 */
export async function lembretesNaHora(deps: Pick<DepsProativo, "db" | "fuso" | "avisar">, antecedenciaMin: number, agora = new Date()): Promise<number> {
  const r = await deps.db.query<{ id: number; codigo: number; descricao: string; quando: Date; contato: string }>(
    `SELECT k.id, k.codigo, k.descricao, k.quando, ${repo.NOME_SQL} AS contato
     FROM compromissos k JOIN contatos c ON c.jid = k.chat_jid
     WHERE k.status IN ('sugerido', 'confirmado') AND k.responsavel <> 'contato' AND NOT c.excluido
       AND k.quando > $1 AND k.quando <= $1 + make_interval(mins => $2)
     ORDER BY k.quando`,
    [agora, antecedenciaMin],
  );
  let feitos = 0;
  for (const k of r.rows) {
    // A chave leva o horário: adiado para outro dia, avisa de novo no dia novo.
    if (!(await repo.alertaNovo(deps.db, `lembrete:${k.id}:${new Date(k.quando).toISOString()}`))) continue;
    const { hora } = relogio(new Date(k.quando), deps.fuso);
    await deps.avisar(`⏰ ${hora} — ${k.descricao} (${k.contato}) · #${k.codigo}\n_feito ${k.codigo} · ignora ${k.codigo}_`);
    feitos++;
  }
  return feitos;
}

/** Eventos do Google e do Microsoft juntos, no formato do Google. */
export async function eventosDasAgendas(deps: Pick<DepsProativo, "google" | "microsoft">, de: Date, ate: Date): Promise<Evento[]> {
  const lista: Evento[] = deps.google ? await deps.google.eventos(de, ate).catch(() => []) : [];
  if (deps.microsoft) {
    const q = new URLSearchParams({
      startDateTime: de.toISOString(),
      endDateTime: ate.toISOString(),
      $select: "id,subject,start,end,isAllDay,location,bodyPreview,attendees,onlineMeeting,isCancelled",
      $top: "100",
    });
    const r = await deps.microsoft
      .api<{ value?: any[] }>(`/me/calendarView?${q}`, { headers: { Prefer: 'outlook.timezone="UTC"' } })
      .catch(() => ({ value: [] as any[] }));
    for (const e of r.value ?? []) {
      if (e.isCancelled) continue;
      lista.push({
        id: `ms:${e.id}`,
        titulo: e.subject ?? "(sem título)",
        inicio: new Date(`${e.start.dateTime}Z`),
        fim: new Date(`${e.end.dateTime}Z`),
        diaInteiro: Boolean(e.isAllDay),
        local: e.location?.displayName ?? "",
        descricao: e.bodyPreview ?? "",
        convidados: (e.attendees ?? []).map((a: any) => ({ email: a.emailAddress?.address ?? "", nome: a.emailAddress?.name ?? "" })),
        meetLink: e.onlineMeeting?.joinUrl ?? null,
      });
    }
  }
  return lista.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

/**
 * Depois da reunião (pesquisa de mercado, item 6), sem ninguém pedir: entre 10 e 40 min
 * depois do fim, procura a transcrição ou as anotações no Drive (o Meet salva no Drive de
 * quem organizou, quando a transcrição estava ligada). Achou: resume, avisa e anota os
 * itens de ação como compromissos. Não achou (o comum para convidado): pergunta ao dono
 * como foi; a resposta dele vira compromisso pelo agente do chat (registrar_compromisso).
 * A busca no Drive só roda com `drive.readonly` ou `auth/drive`: no produto o Drive é
 * `drive.file`, que só enxerga o que o Teo criou e nunca acharia a transcrição (verificação
 * do Google, 30/11/2026: nada de chamada que não serve). Aí vai direto para a pergunta.
 */
export async function posReuniao(deps: DepsProativo, agora = new Date()): Promise<number> {
  if (!deps.google && !deps.microsoft) return 0;
  const eventos = (await eventosDasAgendas(deps, new Date(agora.getTime() - 6 * 3600_000), agora)).filter(
    (e) =>
      !e.diaInteiro &&
      e.fim.getTime() <= agora.getTime() - 10 * 60_000 &&
      e.fim.getTime() > agora.getTime() - 40 * 60_000 &&
      (e.convidados.length > 0 || Boolean(e.meetLink)),
  );
  let feitos = 0;
  for (const e of eventos) {
    if (!(await repo.alertaNovo(deps.db, `pos:${e.id}:${e.inicio.toISOString()}`))) continue;
    const pessoas = await pessoasDoEvento(deps.db, e);
    const transcricao = deps.google && !e.id.startsWith("ms:") && leDriveAlheio(deps.googleEscopos ?? []) ? await transcricaoNoDrive(deps.google, e).catch(() => "") : "";
    if (transcricao) {
      const r = await deps.ia
        .estruturar(ATA, {
          sistema: `Você lê a transcrição ou as anotações de uma reunião de ${deps.dono} e devolve só o que está no texto: um resumo curto, as decisões e os itens de ação (quem faz, o quê e o prazo, se houver). Use "eu" para ${deps.dono}.`,
          conteudo: `REUNIÃO: ${eventoEmTexto(e, deps.fuso)}\n\n${transcricao.slice(0, 30_000)}`,
          esforco: "low",
          peso: "leve",
          funcao: "pos_reuniao",
        })
        .catch(() => null);
      if (r) {
        const alvo = pessoas[0]?.jid;
        let anotados = 0;
        for (const item of r.itens) {
          if (!alvo) break;
          await deps.db.query("INSERT INTO compromissos (chat_jid, descricao, quando, responsavel, status) VALUES ($1, $2, $3, $4, 'confirmado')", [
            alvo,
            `${item.o_que} (reunião ${e.titulo})`.slice(0, 300),
            // Prazo sem fuso ("2026-12-01T15:00") é do relógio do dono, não do container (UTC).
            item.prazo ? instanteNoFuso(item.prazo, deps.fuso) : null,
            item.quem === "eu" ? "eu" : "contato",
          ]);
          anotados++;
        }
        const itens = r.itens.map((i) => `• ${i.quem === "eu" ? "você" : i.quem}: ${i.o_que}${i.prazo ? ` (prazo ${i.prazo.slice(0, 10)})` : ""}`);
        await deps.avisar(
          [
            `📝 *${e.titulo}*: ${r.resumo}`,
            r.decisoes.length ? `*Decidido:*\n${r.decisoes.map((d) => `• ${d}`).join("\n")}` : "",
            itens.length ? `*Itens de ação:*\n${itens.join("\n")}` : "",
            anotados ? `_Anotei ${anotados} compromisso(s) e cobro na hora certa._` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
        );
        feitos++;
        continue;
      }
    }
    const quem = pessoas.length ? ` com ${pessoas.map((p) => repo.nomeDe(p)).join(", ")}` : "";
    await deps.avisar(`📝 Como foi a reunião *${e.titulo}*${quem}? Me conta o que ficou definido e quem ficou de fazer o quê, que eu anoto e cobro.`);
    feitos++;
  }
  return feitos;
}

const ATA = z.object({
  resumo: z.string(),
  decisoes: z.array(z.string()),
  itens: z.array(
    z.object({
      quem: z.string().describe('"eu" para o dono, ou o nome da pessoa'),
      o_que: z.string(),
      prazo: z.string().nullable().describe("data ISO 8601, ou null"),
    }),
  ),
});

/** A transcrição (ou as anotações do Gemini) da reunião no Drive, em texto. */
async function transcricaoNoDrive(g: Google, e: Evento): Promise<string> {
  const titulo = e.titulo.replace(/\\/g, "\\\\").replace(/'/g, "\\'").slice(0, 80);
  const q = `name contains '${titulo}' and mimeType = 'application/vnd.google-apps.document' and modifiedTime > '${e.inicio.toISOString()}' and trashed = false`;
  const r = await g.api<{ files?: { id: string; name: string }[] }>(
    `https://www.googleapis.com/drive/v3/files?${new URLSearchParams({ q, fields: "files(id,name)", pageSize: "5", orderBy: "modifiedTime desc" })}`,
  );
  const doc = (r.files ?? []).find((f) => /transcri|transcript|anota|notes|gemini/i.test(f.name)) ?? r.files?.[0];
  if (!doc) return "";
  return g.apiTexto(`https://www.googleapis.com/drive/v3/files/${doc.id}/export?mimeType=text%2Fplain`);
}
