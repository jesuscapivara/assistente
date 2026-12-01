/**
 * Registro e alertas do KoreOS Teo (01/12/2026). Até aqui o log era só o stdout do container,
 * que some a cada deploy: o "agenda livre" do resumo de 01/12 não pôde ser explicado porque o
 * log da hora tinha ido embora, e o Teo de um cliente ficou parado sem ninguém saber.
 *
 * Toda linha do produto e dos assistentes passa por aqui (o supervisor repassa o stdout de cada
 * processo com o id). Três destinos:
 * 1. arquivo do dia em LOG_PASTA (`teo-AAAA-MM-DD.jsonl`, compactado na virada, 30 dias), que o
 *    backup copia de hora em hora para o bucket: sobrevive a deploy e à perda da VM;
 * 2. tabela `log_eventos` com o que é aviso ou erro (level >= 40 do pino), para consultar por
 *    assistente e por período pela rota do admin, sem ssh;
 * 3. alertas ao Lucas (`alertar`), pelas regras de `REGRAS`, agrupados numa mensagem só a cada
 *    rodada e com espera por assunto (`alertas_enviados`), para não virar spam.
 *
 * O que sai daqui é saneado (`sanear`): número e booleano passam; texto só nas chaves de
 * `CHAVES_TEXTO`, sem token, e-mail nem telefone, e cortado. Conversa de cliente é dado de
 * terceiros e não entra no arquivo, no banco nem no alerta. O stdout do container segue como era
 * (fica na VM e some no deploy).
 */
import { createReadStream, createWriteStream, type WriteStream } from "node:fs";
import { mkdir, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import { ocultarToken } from "./server.js";

export const RETENCAO_DIAS = 30;

/** O mínimo do banco que o registro usa (o Pool do pg serve; os testes passam um falso). */
export interface DbRegistro {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[]; rowCount?: number | null }>;
}

export interface Evento {
  em: Date;
  nivel: number;
  msg: string;
  assistente: string | null;
  dados: Record<string, unknown>;
}

// ─── Saneamento ──────────────────────────────────────────────────────────────────

/** Chaves cujo texto ajuda a achar a causa e não carrega conversa nem segredo. */
const CHAVES_TEXTO = new Set([
  "err",
  "erro",
  "causa",
  "codigo",
  "code",
  "errno",
  "syscall",
  "host",
  "hostname",
  "status",
  "provedor",
  "motivo",
  "etapa",
  "funcao",
  "modelo",
  "canal",
  "tipo",
  "estado",
  "method",
  "url",
  "rota",
  "plano",
  "sinal",
  "versao",
  "type",
  "message",
]);
/** Objetos que o pino e o Fastify aninham (req, res, err) e que vale abrir, um nível. */
const CHAVES_OBJETO = new Set(["req", "res", "err", "cause"]);
/** Do pino, que o registro já guarda à parte ou não quer. */
const CHAVES_FORA = new Set(["level", "time", "msg", "pid", "hostname", "v"]);

/**
 * Tira do texto o que pode ser segredo ou dado pessoal: Bearer, token de bot, chave longa,
 * parâmetro de consulta sensível, e-mail, telefone e jid. Aplicado a todo texto que sai daqui.
 */
export function redigir(s: string, max = 300): string {
  return s
    .replace(/Bearer\s+[\w.~+/=-]+/gi, "Bearer ***")
    .replace(/bot\d+:[\w-]+/g, "bot***")
    .replace(/([?&](?:token|code|state|key|apikey|access_token|refresh_token|senha|password)=)[^&#\s"]+/gi, "$1***")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "***@***")
    .replace(/\d[\d\s().-]{8,}\d/g, (m) => (m.replace(/\D/g, "").length >= 10 ? "***" : m))
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "***")
    .slice(0, max);
}

function sanearValor(chave: string, v: unknown, fundo: number): unknown {
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") {
    if (!CHAVES_TEXTO.has(chave)) return undefined;
    return chave === "url" ? redigir(ocultarToken(v)) : redigir(v);
  }
  if (v && typeof v === "object" && fundo === 0 && CHAVES_OBJETO.has(chave)) {
    const o = sanear(v as Record<string, unknown>, 1);
    return Object.keys(o).length ? o : undefined;
  }
  return undefined;
}

/** Só o que pode sair: número, booleano e o texto das chaves conhecidas (redigido). */
export function sanear(dados: Record<string, unknown>, fundo = 0): Record<string, unknown> {
  const fora: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(dados)) {
    if (CHAVES_FORA.has(k) && fundo === 0) continue;
    const s = sanearValor(k, v, fundo);
    if (s !== undefined) fora[k] = s;
  }
  return fora;
}

// ─── Leitura das linhas ──────────────────────────────────────────────────────────

const PREFIXO = /^\[([0-9a-f]{12})\] /;

/**
 * Uma linha do log (pino em JSON, ou texto solto de um erro do Node) vira evento. `assistente`
 * vem do supervisor; numa linha do stdout do produto, do prefixo `[id] `. Texto solto do stderr
 * conta como erro (é por onde sai a pilha de um processo que caiu).
 */
export function lerLinha(linha: string, origem: { assistente?: string | null; stderr?: boolean } = {}): Evento | null {
  let texto = linha.trim();
  if (!texto) return null;
  let assistente = origem.assistente ?? null;
  const p = PREFIXO.exec(texto);
  if (p) {
    assistente = assistente ?? p[1];
    texto = texto.slice(p[0].length);
  }
  if (texto.startsWith("{")) {
    try {
      const j = JSON.parse(texto) as Record<string, unknown>;
      const nivel = typeof j.level === "number" ? j.level : 30;
      const em = typeof j.time === "number" ? new Date(j.time) : new Date();
      const dados = sanear(j);
      if (typeof j.assistente === "string" && /^[0-9a-f]{12}$/.test(j.assistente)) assistente = j.assistente;
      return { em, nivel, msg: redigir(String(j.msg ?? ""), 200), assistente, dados };
    } catch {
      // Não era JSON inteiro: cai no texto solto.
    }
  }
  // Aviso de biblioteca no stderr ("Warning: TT: invalid function id", do leitor de PDF com fonte
  // torta) não é erro: o arquivo é lido assim mesmo. Vai como aviso (40), que fica no registro e não alerta.
  const nivel = !origem.stderr ? 30 : /^\s*Warning\b/i.test(texto) ? 40 : 50;
  return { em: new Date(), nivel, msg: "texto fora do formato", assistente, dados: { trecho: redigir(texto, 200) } };
}

// ─── Regras de alerta ────────────────────────────────────────────────────────────

export interface Regra {
  /** Assunto do alerta: vira a chave do agrupamento, junto com o assistente. */
  id: string;
  titulo: string;
  icone: string;
  /** Quanto esperar para alertar o mesmo assunto do mesmo assistente de novo. */
  esperaMin: number;
  /** Quantas ocorrências na rodada antes de alertar (rede oscila; 1 falha não é notícia). */
  minimo?: number;
  casa(e: Evento): boolean;
}

const textoDe = (e: Evento) => `${e.msg} ${String(e.dados.err ?? "")} ${String(e.dados.erro ?? "")}`;

export const REGRAS: Regra[] = [
  { id: "caiu", icone: "🔴", titulo: "Assistente caiu", esperaMin: 60, casa: (e) => e.msg.startsWith("assistente caiu") },
  { id: "parado", icone: "⏸️", titulo: "Teo de cliente parado", esperaMin: 24 * 60, casa: (e) => e.msg.startsWith("assistente parado") },
  { id: "agenda", icone: "📅", titulo: "Resumo sem a agenda", esperaMin: 6 * 60, casa: (e) => e.msg === "resumo: agenda não lida" },
  { id: "token-google", icone: "🔑", titulo: "Google recusou o token (reconectar)", esperaMin: 24 * 60, casa: (e) => /Google recusou o token/.test(textoDe(e)) },
  {
    id: "token-microsoft",
    icone: "🔑",
    titulo: "Microsoft recusou o token (reconectar)",
    esperaMin: 24 * 60,
    casa: (e) => /Microsoft recusou o token/.test(textoDe(e)),
  },
  { id: "rede-google", icone: "🌐", titulo: "Rede até o Google falhando", esperaMin: 6 * 60, minimo: 5, casa: (e) => e.msg === "google: rede falhou" },
  { id: "vigia", icone: "⏸️", titulo: "Teo de cliente não volta a rodar", esperaMin: 6 * 60, minimo: 2, casa: (e) => e.msg === "vigia do WhatsApp falhou" },
  { id: "whatsapp", icone: "📵", titulo: "WhatsApp caído", esperaMin: 6 * 60, minimo: 3, casa: (e) => e.msg.startsWith("WhatsApp caído") },
  // Erro sem regra própria (level >= 50): agrupado pela mensagem.
  { id: "erro", icone: "⚠️", titulo: "Erro", esperaMin: 60, casa: (e) => e.nivel >= 50 },
];

export function regraDe(e: Evento): Regra | null {
  if (e.nivel < 40 && !e.msg.startsWith("assistente parado")) return null;
  return REGRAS.find((r) => r.casa(e)) ?? null;
}

// ─── O registro ──────────────────────────────────────────────────────────────────

export interface OpcoesRegistro {
  db?: DbRegistro;
  /** Pasta dos arquivos do dia (LOG_PASTA). Sem ela, não grava arquivo. */
  pasta?: string;
  /** Entrega o alerta agrupado ao Lucas. Sem ela, não alerta. */
  alertar?(texto: string): Promise<void>;
  /** Nome curto do assistente, para o alerta (o primeiro nome da pessoa). */
  nomeDe?(id: string): Promise<string | null>;
  /** Erro do próprio registro: vai para o stderr cru, nunca de volta para cá (laço). */
  falha?(msg: string): void;
  /** Teto de linhas por minuto na tabela (um laço de erro não enche o banco). */
  tetoPorMinuto?: number;
  agora?(): Date;
}

interface Pendente {
  regra: Regra;
  assistente: string | null;
  msg: string;
  vezes: number;
  ultimo: Date;
}

export function criarRegistro(o: OpcoesRegistro) {
  const agora = o.agora ?? (() => new Date());
  const falha = o.falha ?? ((m: string) => process.stderr.write(`registro: ${m}\n`));
  const teto = o.tetoPorMinuto ?? 600;

  // ── arquivo do dia ──
  let dia = "";
  let arquivo: WriteStream | null = null;
  let pastaPronta: Promise<unknown> | null = null;
  const nomeDoDia = (d: Date) => `teo-${d.toISOString().slice(0, 10)}.jsonl`;

  async function compactar(caminho: string) {
    try {
      await pipeline(createReadStream(caminho), createGzip(), createWriteStream(`${caminho}.gz`));
      await unlink(caminho);
    } catch (err) {
      falha(`compactar ${path.basename(caminho)}: ${String(err).slice(0, 120)}`);
    }
  }

  function gravarArquivo(e: Evento) {
    if (!o.pasta) return;
    const d = e.em.toISOString().slice(0, 10);
    const hoje = agora().toISOString().slice(0, 10);
    // Linha atrasada de ontem (o time do pino) vai para o arquivo de hoje: o de ontem já fechou.
    const alvo = d > hoje ? d : hoje;
    if (alvo !== dia) {
      const anterior = arquivo && dia ? path.join(o.pasta, nomeDoDia(new Date(`${dia}T00:00:00Z`))) : null;
      if (arquivo) arquivo.end(() => anterior && void compactar(anterior));
      dia = alvo;
      pastaPronta ??= mkdir(o.pasta, { recursive: true }).catch((err) => falha(`pasta: ${String(err).slice(0, 120)}`));
      const caminho = path.join(o.pasta, nomeDoDia(new Date(`${dia}T00:00:00Z`)));
      arquivo = createWriteStream(caminho, { flags: "a" });
      arquivo.on("error", (err) => falha(`arquivo: ${String(err).slice(0, 120)}`));
    }
    arquivo!.write(`${JSON.stringify({ em: e.em.toISOString(), nivel: e.nivel, assistente: e.assistente, msg: e.msg, ...e.dados })}\n`);
  }

  /** Apaga da pasta o que passou da retenção (pelo nome, que tem o dia). */
  async function limparPasta() {
    if (!o.pasta) return;
    const limite = new Date(agora().getTime() - RETENCAO_DIAS * 86400_000).toISOString().slice(0, 10);
    const nomes = await readdir(o.pasta).catch(() => [] as string[]);
    for (const n of nomes) {
      const m = /^teo-(\d{4}-\d{2}-\d{2})\.jsonl(\.gz)?$/.exec(n);
      if (!m) continue;
      if (m[1] < limite) await unlink(path.join(o.pasta, n)).catch(() => undefined);
      // Arquivo de um dia passado que ficou sem compactar (o processo caiu na virada).
      else if (!m[2] && m[1] < dia && !nomes.includes(`${n}.gz`)) await compactar(path.join(o.pasta, n));
    }
  }

  // ── tabela ──
  let fila: Evento[] = [];
  let minuto = 0;
  let noMinuto = 0;
  let descartados = 0;

  function enfileirar(e: Evento) {
    if (!o.db || e.nivel < 40) return;
    const m = Math.floor(agora().getTime() / 60_000);
    if (m !== minuto) {
      minuto = m;
      noMinuto = 0;
    }
    if (noMinuto >= teto || fila.length >= 2000) {
      descartados += 1;
      return;
    }
    noMinuto += 1;
    fila.push(e);
  }

  async function gravarFila() {
    if (!o.db) return;
    if (descartados) {
      fila.push({ em: agora(), nivel: 40, msg: "registro: linhas acima do teto não gravadas", assistente: null, dados: { descartados } });
      descartados = 0;
    }
    if (!fila.length) return;
    const lote = fila.splice(0, 500);
    const valores: unknown[] = [];
    const linhas = lote.map((e, i) => {
      valores.push(e.em, e.nivel, e.assistente, e.msg, JSON.stringify(e.dados));
      const b = i * 5;
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}::jsonb)`;
    });
    try {
      await o.db.query(`INSERT INTO log_eventos (em, nivel, assistente, msg, dados) VALUES ${linhas.join(", ")}`, valores);
    } catch (err) {
      falha(`gravar ${lote.length} eventos: ${String(err).slice(0, 160)}`);
    }
  }

  async function limparTabela() {
    if (!o.db) return;
    await o.db.query(`DELETE FROM log_eventos WHERE em < now() - make_interval(days => ${RETENCAO_DIAS})`).catch((err) => falha(`limpar: ${String(err).slice(0, 120)}`));
  }

  // ── alertas ──
  const pendentes = new Map<string, Pendente>();

  function anotarAlerta(e: Evento) {
    if (!o.alertar) return;
    const regra = regraDe(e);
    if (!regra) return;
    // O erro genérico agrupa pela mensagem; os outros, pelo assunto.
    const chave = `${regra.id}:${e.assistente ?? "produto"}${regra.id === "erro" ? `:${e.msg.slice(0, 60)}` : ""}`;
    const p = pendentes.get(chave);
    if (p) {
      p.vezes += 1;
      p.ultimo = e.em;
    } else pendentes.set(chave, { regra, assistente: e.assistente, msg: e.msg, vezes: 1, ultimo: e.em });
  }

  /**
   * Junta o que acumulou numa mensagem só. Cada assunto respeita a própria espera
   * (`alertas_enviados`, no banco: um deploy não zera e não repete o alerta).
   */
  async function enviarAlertas(): Promise<string | null> {
    if (!o.alertar || !pendentes.size) return null;
    const prontos = [...pendentes.entries()].filter(([, p]) => p.vezes >= (p.regra.minimo ?? 1));
    // O que não chegou ao mínimo na rodada recomeça a contar (5 falhas espalhadas num dia não alertam).
    pendentes.clear();
    const linhas: string[] = [];
    for (const [chave, p] of prontos) {
      if (o.db) {
        const r = await o.db
          .query(
            `INSERT INTO alertas_enviados (chave, enviado_em, vezes) VALUES ($1, now(), $2)
             ON CONFLICT (chave) DO UPDATE SET enviado_em = now(), vezes = EXCLUDED.vezes
             WHERE alertas_enviados.enviado_em < now() - make_interval(mins => $3::int)
             RETURNING chave`,
            [chave, p.vezes, p.regra.esperaMin],
          )
          .catch((err) => (falha(`alertas_enviados: ${String(err).slice(0, 120)}`), { rows: [{ chave }] }));
        if (!r.rows.length) continue;
      }
      const nome = p.assistente ? await (o.nomeDe?.(p.assistente) ?? Promise.resolve(null)).catch(() => null) : null;
      const quem = p.assistente ? `${nome ? `${nome} · ` : ""}${p.assistente}` : "produto";
      const detalhe = p.regra.id === "erro" ? ` · ${p.msg.slice(0, 80)}` : "";
      linhas.push(`${p.regra.icone} *${p.regra.titulo}*${detalhe}\n   ${quem}${p.vezes > 1 ? ` · ${p.vezes}×` : ""}`);
    }
    if (!linhas.length) return null;
    const texto = `🚨 *Teo · ${linhas.length === 1 ? "1 alerta" : `${linhas.length} alertas`}*\n\n${linhas.join("\n\n")}\n\n🔎 Registro: /api/teo/admin/erros`;
    await o.alertar(texto).catch((err) => falha(`alertar: ${String(err).slice(0, 120)}`));
    return texto;
  }

  const registro = {
    /** Um evento já montado (o produto avisa direto, sem passar por texto). */
    evento(e: Evento) {
      try {
        gravarArquivo(e);
      } catch (err) {
        falha(`arquivo: ${String(err).slice(0, 120)}`);
      }
      enfileirar(e);
      anotarAlerta(e);
    },
    /** Uma linha do log, do produto ou de um assistente. */
    linha(texto: string, origem: { assistente?: string | null; stderr?: boolean } = {}) {
      const e = lerLinha(texto, origem);
      if (e) registro.evento(e);
    },
    /**
     * Um fluxo de texto (stdout de um processo): junta os pedaços até a quebra de linha e
     * agrupa o texto solto seguido numa linha só (uma pilha de erro vira um evento, não vinte).
     */
    leitor(origem: { assistente?: string | null; stderr?: boolean } = {}) {
      let resto = "";
      return (pedaco: string) => {
        const partes = (resto + pedaco).split("\n");
        resto = partes.pop() ?? "";
        if (resto.length > 64_000) resto = "";
        let solto: string[] = [];
        const soltar = () => {
          if (solto.length) registro.linha(solto.slice(0, 6).join(" | "), origem);
          solto = [];
        };
        for (const l of partes) {
          const sem = l.replace(PREFIXO, "");
          if (sem.trim().startsWith("{")) {
            soltar();
            registro.linha(l, origem);
          } else if (sem.trim()) solto.push(l);
        }
        soltar();
      };
    },
    gravarFila,
    enviarAlertas,
    async limpar() {
      await limparPasta();
      await limparTabela();
    },
    /** Liga as rodadas: grava a cada 2 s, alerta a cada 5 min, limpa de hora em hora. */
    iniciar(): () => void {
      const t = [
        setInterval(() => void gravarFila(), 2_000),
        setInterval(() => void enviarAlertas(), 5 * 60_000),
        setInterval(() => void registro.limpar(), 60 * 60_000),
      ];
      for (const x of t) x.unref();
      setTimeout(() => void registro.limpar(), 60_000).unref();
      return () => {
        for (const x of t) clearInterval(x);
        arquivo?.end();
      };
    },
    /** Para os testes e o desligamento: grava o que está na fila e fecha o arquivo. */
    async fechar() {
      await gravarFila();
      await new Promise<void>((ok) => (arquivo ? arquivo.end(() => ok()) : ok()));
      arquivo = null;
      dia = "";
    },
  };
  return registro;
}

export type Registro = ReturnType<typeof criarRegistro>;

// ─── Consulta (rota do admin) ────────────────────────────────────────────────────

export interface FiltroEventos {
  assistente?: string;
  desde?: Date;
  ate?: Date;
  nivelMinimo?: number;
  busca?: string;
  limite?: number;
}

export async function consultarEventos(db: DbRegistro, f: FiltroEventos) {
  const cond: string[] = ["e.nivel >= $1"];
  const p: unknown[] = [f.nivelMinimo ?? 40];
  if (f.assistente) cond.push(`e.assistente = $${p.push(f.assistente)}`);
  if (f.desde) cond.push(`e.em >= $${p.push(f.desde)}`);
  if (f.ate) cond.push(`e.em < $${p.push(f.ate)}`);
  if (f.busca) cond.push(`e.msg ILIKE $${p.push(`%${f.busca.replace(/[%_\\]/g, "\\$&")}%`)}`);
  const where = cond.join(" AND ");
  const limite = Math.min(Math.max(f.limite ?? 200, 1), 1000);
  const eventos = await db.query(
    `SELECT e.em, e.nivel, e.assistente, a.nome, e.msg, e.dados FROM log_eventos e
       LEFT JOIN assistentes a ON a.id = e.assistente
      WHERE ${where} ORDER BY e.em DESC LIMIT ${limite}`,
    p,
  );
  // O resumo: quantas vezes cada mensagem, por assistente, no período (o quadro do admin).
  const resumo = await db.query(
    `SELECT e.assistente, a.nome, e.msg, max(e.nivel)::int AS nivel, count(*)::int AS vezes, max(e.em) AS ultimo
       FROM log_eventos e LEFT JOIN assistentes a ON a.id = e.assistente
      WHERE ${where}
      GROUP BY e.assistente, a.nome, e.msg ORDER BY vezes DESC LIMIT 100`,
    p,
  );
  const primeiroNome = (n: unknown) => (typeof n === "string" ? n.split(/\s+/)[0] : null);
  return {
    eventos: eventos.rows.map((r) => ({ ...r, nome: primeiroNome(r.nome) })),
    resumo: resumo.rows.map((r) => ({ ...r, nome: primeiroNome(r.nome) })),
  };
}
