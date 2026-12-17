/**
 * KoreOS Teo (F2): um assistente por pessoa, cada um num processo próprio.
 *
 * O assistente de sempre (`index.ts`, ~7.800 linhas pensadas para um dono só) roda sem
 * mudança dentro de cada processo, com o ambiente daquela pessoa: o número dela, a
 * instância dela na Evolution GO e um schema e um usuário do Postgres próprios (a_<id>).
 * O usuário do Postgres só enxerga o próprio schema: nem um erro de consulta lê o dado de
 * outra pessoa. O produto (`produto.ts`) guarda a tabela `assistentes`, sobe e vigia os
 * processos e faz o pareamento do WhatsApp.
 */
import { numeroCanonico } from "./cobranca.js";
import { direitosDe, ehPlano, numerosDaConta, type AjusteDeDireitos, type Direitos, type Plano } from "./planos.js";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import type { Cofre } from "./cofre.js";
import type { Db } from "./db.js";

export type Estado = "novo" | "pareando" | "conectado" | "parado";

export interface Assistente {
  id: string;
  user_id: string;
  nome: string;
  numero: string | null;
  esquema: string;
  senha_db: string;
  token_instancia: string;
  webhook_token: string;
  instancia: string;
  porta: number;
  estado: Estado;
  conectado_em?: Date | null;
  google_refresh?: string | null;
  env_extra?: string | null;
  google_email?: string | null;
  atualizado_em?: Date | null;
  /** Grupo "🤖 Teo" e o número da frota que está nele (frota.ts). */
  frota_id?: string | null;
  grupo_teo?: string | null;
  grupo_erro?: string | null;
  /**
   * Perfil (multi WhatsApp, 047_perfis.sql): cada número da conta é um assistente. O principal é o
   * de sempre e guarda o que é da conta (grupo 🤖 Teo, frota, avisos); os outros consultam ele.
   */
  perfil_nome: string;
  perfil_letra: string;
  perfil_cor: string;
  principal: boolean;
  ordem: number;
  /** Número secundário que já entrou no grupo 🤖 Teo do principal (F9) e o LID dele lá. */
  no_grupo_em?: Date | null;
  lid?: string | null;
}

/** Cores dos perfis no site (tokens perfil-1 a perfil-5), na ordem em que são criados. */
export const CORES_DE_PERFIL = ["perfil-1", "perfil-2", "perfil-3", "perfil-4", "perfil-5"] as const;

/** Só dígitos, com DDI. Número brasileiro sem o 55 ganha o 55. Inválido: null. */
/** Número provisório do processo que pareia pelo QR sem número digitado (não é de ninguém). */
export const NUMERO_A_CONFERIR = "0000000000";

export function normalizarNumero(entrada: unknown): string | null {
  const d = String(entrada ?? "").replace(/\D/g, "");
  const n = d.length === 10 || d.length === 11 ? `55${d}` : d;
  return /^\d{12,15}$/.test(n) ? n : null;
}

const ESQUEMA_OK = /^a_[0-9a-f]{12}$/;

/**
 * Cria o usuário e o schema do assistente no Postgres. O usuário é dono só do schema dele
 * e não tem acesso ao public (onde ficam o login e a tabela de assistentes).
 */
export async function prepararBanco(db: Db, esquema: string, senha: string): Promise<void> {
  if (!ESQUEMA_OK.test(esquema)) throw new Error("nome de schema inválido");
  const existe = await db.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [esquema]);
  const senhaSql = `'${senha.replace(/'/g, "''")}'`;
  if (!existe.rowCount) await db.query(`CREATE ROLE ${esquema} LOGIN PASSWORD ${senhaSql}`);
  else await db.query(`ALTER ROLE ${esquema} LOGIN PASSWORD ${senhaSql}`);
  await db.query(`CREATE SCHEMA IF NOT EXISTS ${esquema} AUTHORIZATION ${esquema}`);
  // O schema public fica fechado para os assistentes (o PUBLIC ainda tem USAGE por padrão). Só
  // quando ainda está aberto: repetir o REVOKE a cada cadastro, com dois ao mesmo tempo, dava
  // "tuple concurrently updated" (047_perfis.sql já fecha de vez).
  const aberto = await db.query("SELECT has_schema_privilege('public', 'public', 'USAGE') AS sim");
  if (aberto.rows[0]?.sim) await db.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
  await db.query(`ALTER ROLE ${esquema} SET search_path = ${esquema}`);
}

/** URL do banco para o processo do assistente: o usuário dele, com a senha dele. */
export function urlDoAssistente(urlDoProduto: string, esquema: string, senha: string): string {
  const u = new URL(urlDoProduto);
  u.username = esquema;
  u.password = senha;
  return u.toString();
}

// ─── Evolution GO (chave global para criar; token da instância para o resto) ────────

export interface EvolutionAdmin {
  criarInstancia(nome: string, token: string): Promise<void>;
  conectar(token: string, webhookUrl: string): Promise<void>;
  parear(token: string, numero: string): Promise<string>;
  status(token: string): Promise<{ conectado: boolean; logado: boolean }>;
  /** QR code de pareamento como data URI (PNG). Muda a cada ~20 s. */
  qr(token: string): Promise<string>;
  sair(token: string): Promise<void>;
  /**
   * Apaga a instância (sessão e dados do número) na Evolution: a exclusão de um perfil ou da conta
   * não deixa instância órfã. Instância que não existe mais não é erro.
   */
  apagarInstancia(nome: string): Promise<void>;
  /** O número que de fato conectou na instância (do jid), ou null se ainda sem login. */
  numeroDaInstancia(nome: string): Promise<string | null>;
}

/** Mensagens, histórico do pareamento e estado da sessão: o que o assistente usa. */
const EVENTOS = ["MESSAGE", "HISTORY_SYNC", "CONNECTION"];

export function criarEvolutionAdmin(base: string, chaveGlobal: string, fetchImpl: typeof fetch = fetch): EvolutionAdmin {
  const raiz = base.replace(/\/+$/, "");
  async function chamar(metodo: "GET" | "POST" | "DELETE", caminho: string, chave: string, corpo?: unknown) {
    const r = await fetchImpl(`${raiz}${caminho}`, {
      method: metodo,
      headers: { apikey: chave, "Content-Type": "application/json", Accept: "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(30_000),
    });
    const texto = await r.text();
    if (!r.ok) throw new Error(`Evolution ${metodo} ${caminho}: ${r.status} ${texto.slice(0, 200)}`);
    return texto ? (JSON.parse(texto) as Record<string, unknown>) : {};
  }
  const dados = (r: Record<string, unknown>) => ((r.data ?? r) as Record<string, unknown>) ?? {};
  return {
    async criarInstancia(nome, token) {
      const todas = dados(await chamar("GET", "/instance/all", chaveGlobal));
      const lista = Array.isArray(todas) ? (todas as Array<{ name?: string }>) : [];
      if (!lista.some((i) => i?.name === nome)) await chamar("POST", "/instance/create", chaveGlobal, { name: nome, token });
    },
    async conectar(token, webhookUrl) {
      await chamar("POST", "/instance/connect", token, { webhookUrl, subscribe: EVENTOS, immediate: true });
    },
    async parear(token, numero) {
      const r = dados(await chamar("POST", "/instance/pair", token, { phone: numero, subscribe: EVENTOS }));
      const codigo = String(r.PairingCode ?? r.pairingCode ?? r.code ?? "");
      if (!codigo) throw new Error("a Evolution não devolveu o código de pareamento");
      return codigo;
    },
    async status(token) {
      const d = dados(await chamar("GET", "/instance/status", token));
      return { conectado: Boolean(d.Connected ?? d.connected), logado: Boolean(d.LoggedIn ?? d.loggedIn) };
    },
    async qr(token) {
      const d = dados(await chamar("GET", "/instance/qr", token));
      const qr = String(d.qrcode ?? d.Qrcode ?? d.QRCode ?? "");
      if (!qr.startsWith("data:image/")) throw new Error("a Evolution não devolveu o QR code");
      return qr;
    },
    async sair(token) {
      await chamar("DELETE", "/instance/logout", token).catch(() => chamar("POST", "/instance/logout", token));
    },
    async numeroDaInstancia(nome) {
      const todas = dados(await chamar("GET", "/instance/all", chaveGlobal));
      const lista = Array.isArray(todas) ? (todas as Array<{ name?: string; jid?: string }>) : [];
      // "5565999990000:1@s.whatsapp.net": o número é o que vem antes de ":" (aparelho) e de "@".
      const jid = String(lista.find((i) => i?.name === nome)?.jid ?? "");
      const numero = jid.split("@")[0].split(":")[0].replace(/\D/g, "");
      return jid.endsWith("@s.whatsapp.net") && numero.length >= 10 ? numero : null;
    },
    async apagarInstancia(nome) {
      // A rota pede o id (UUID) da instância; o produto guarda o nome.
      const todas = dados(await chamar("GET", "/instance/all", chaveGlobal));
      const lista = Array.isArray(todas) ? (todas as Array<{ id?: string; name?: string }>) : [];
      const inst = lista.find((i) => i?.name === nome);
      if (!inst?.id) return;
      await chamar("DELETE", `/instance/delete/${encodeURIComponent(inst.id)}`, chaveGlobal);
    },
  };
}

// ─── Registro ──────────────────────────────────────────────────────────────────

/**
 * O assistente principal da pessoa (o número de sempre). Tudo que ainda não conhece perfis usa este:
 * com um número só, é o mesmo de antes do multi WhatsApp.
 */
export async function assistenteDoUsuario(db: Pick<Db, "query">, userId: string): Promise<Assistente | null> {
  const r = await db.query<Assistente>("SELECT * FROM assistentes WHERE user_id = $1 AND principal", [userId]);
  return r.rows[0] ?? null;
}

/** Todos os perfis da conta: o principal primeiro, depois na ordem em que foram criados. */
export async function assistentesDoUsuario(db: Pick<Db, "query">, userId: string): Promise<Assistente[]> {
  const r = await db.query<Assistente>("SELECT * FROM assistentes WHERE user_id = $1 ORDER BY principal DESC, ordem, criado_em", [userId]);
  return r.rows;
}

/**
 * Um perfil da conta pelo id, conferindo o dono: id de outra conta é null, nunca o assistente de
 * outra pessoa. Sem id, o principal. Toda rota que recebe o perfil passa por aqui.
 */
export async function assistenteDoPerfil(db: Db, userId: string, perfilId?: string | null): Promise<Assistente | null> {
  if (!perfilId) return assistenteDoUsuario(db, userId);
  if (!/^[0-9a-f]{12}$/.test(perfilId)) return null;
  const r = await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1 AND user_id = $2", [perfilId, userId]);
  return r.rows[0] ?? null;
}

/**
 * Os perfis que o plano deixa rodar, do principal para os outros na ordem de criação: ao descer de
 * plano, o principal nunca é o que fica de fora.
 */
export function perfisQueCabem<T extends Pick<Assistente, "principal" | "ordem">>(perfis: T[], limite: number): T[] {
  const ordenados = [...perfis].sort((a, b) => Number(b.principal) - Number(a.principal) || a.ordem - b.ordem);
  return ordenados.slice(0, Math.max(1, limite));
}

/** Os estados em que um perfil deve ter o processo de pé. */
const ESTADOS_QUE_RODAM = new Set(["pareando", "conectado"]);

/**
 * O que fazer com os perfis de uma conta (multi WhatsApp, F2): roda só quem tem acesso, cabe no
 * plano (`perfisQueCabem`) e está pareando ou conectado. `parar` são os que estão rodando sem
 * poder; `fora` são os que o plano deixa de fora (para avisar a pessoa). Puro: o produto aplica.
 */
export function planoDosPerfis<T extends Pick<Assistente, "id" | "principal" | "ordem" | "estado">>(
  perfis: T[],
  o: { limite: number; acesso: boolean; rodando: (id: string) => boolean },
): { rodar: T[]; parar: T[]; fora: T[] } {
  const cabem = new Set(perfisQueCabem(perfis, o.limite).map((a) => a.id));
  const fora = perfis.filter((a) => !cabem.has(a.id));
  const rodar = o.acesso ? perfis.filter((a) => cabem.has(a.id) && ESTADOS_QUE_RODAM.has(a.estado)) : [];
  const deve = new Set(rodar.map((a) => a.id));
  return { rodar, parar: perfis.filter((a) => !deve.has(a.id) && o.rodando(a.id)), fora };
}

/**
 * Quantos números a conta pode ter ligados: o plano (ou `plano`, para conferir uma troca antes de
 * fazê-la) com o ajuste do admin, mais os extras comprados (`numerosDaConta`).
 */
export async function limiteDeNumeros(db: Pick<Db, "query">, userId: string, plano?: Plano): Promise<number> {
  const atual = await planoDoUsuario(db, userId);
  const direitos = plano && ehPlano(plano) && plano !== atual.plano ? direitosDe(plano, atual.pacote, atual.ajuste) : atual.direitos;
  const r = await db.query<{ n: number }>("SELECT numeros_extras AS n FROM assinaturas WHERE usuario_id = $1", [userId]).catch(() => null);
  return numerosDaConta(direitos, Number(r?.rows[0]?.n ?? 0));
}

/**
 * O mesmo WhatsApp já está em outro perfil desta conta (pareando ou conectado)? Um número em dois
 * perfis seriam dois processos lendo e respondendo pelo mesmo WhatsApp. Com e sem o 9º dígito é o mesmo.
 */
export async function numeroEmOutroPerfil(db: Pick<Db, "query">, userId: string, numero: string, assistenteId: string | null): Promise<boolean> {
  const r = await db.query(
    `SELECT 1 FROM assistentes
      WHERE user_id = $1 AND id <> $3 AND estado IN ('pareando', 'conectado')
        AND (CASE WHEN numero LIKE '55%' AND length(numero) IN (12, 13) THEN left(numero, 4) || right(numero, 8) ELSE numero END) = $2`,
    [userId, numeroCanonico(numero.replace(/\D/g, "")), assistenteId ?? ""],
  );
  return Boolean(r.rowCount);
}

/** "Empresa" → "E"; letra já usada na conta, a próxima livre do alfabeto. */
export function letraDoPerfil(nome: string, usadas: Iterable<string>): string {
  const ja = new Set([...usadas].map((l) => l.toUpperCase()));
  const inicial = nome
    .normalize("NFD")
    .replace(/[^A-Za-z]/g, "")
    .charAt(0)
    .toUpperCase();
  if (inicial && !ja.has(inicial)) return inicial;
  for (let c = 65; c <= 90; c++) if (!ja.has(String.fromCharCode(c))) return String.fromCharCode(c);
  throw new ErroDePerfil("SEM_LETRA", "A conta já usa todas as letras de perfil.");
}

export class ErroDePerfil extends Error {
  constructor(
    public codigo: "LIMITE" | "NOME_REPETIDO" | "NOME_INVALIDO" | "SEM_LETRA" | "SEM_PRINCIPAL",
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** Insere o registro (o banco já preparado). A porta vem da sequência: nunca colide. */
async function inserirAssistente(
  db: Pick<Db, "query">,
  cofre: Cofre,
  d: { id: string; userId: string; nome: string; esquema: string; senha: string; perfil: { nome: string; letra: string; cor: string; principal: boolean; ordem: number } },
): Promise<Assistente> {
  const r = await db.query<Assistente>(
    `INSERT INTO assistentes (id, user_id, nome, esquema, senha_db, token_instancia, webhook_token, instancia, porta,
                              perfil_nome, perfil_letra, perfil_cor, principal, ordem)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, nextval('assistentes_porta_seq'), $9, $10, $11, $12, $13)
     RETURNING *`,
    [
      d.id,
      d.userId,
      d.nome,
      d.esquema,
      cofre.cifrar(d.senha),
      cofre.cifrar(randomBytes(24).toString("hex")),
      cofre.cifrar(randomBytes(24).toString("hex")),
      `teo-${d.id}`,
      d.perfil.nome,
      d.perfil.letra,
      d.perfil.cor,
      d.perfil.principal,
      d.perfil.ordem,
    ],
  );
  return r.rows[0]!;
}

/** Trava por conta (transação): duas criações ao mesmo tempo não passam do limite. */
async function comTravaDaConta<T>(db: Db, userId: string, fazer: (q: Pick<Db, "query">) => Promise<T>): Promise<T> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`perfis:${userId}`]);
    const r = await fazer(c);
    await c.query("COMMIT");
    return r;
  } catch (err) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}

/** Desfaz o prepararBanco de um assistente que não chegou a ser registrado. */
async function apagarBanco(db: Db, esquema: string): Promise<void> {
  if (!ESQUEMA_OK.test(esquema)) throw new Error("nome de schema inválido");
  await db.query(`DROP SCHEMA IF EXISTS ${esquema} CASCADE`);
  if ((await db.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [esquema])).rowCount) await db.query(`DROP ROLE ${esquema}`);
}

/** Cria o registro (e o banco) do assistente de quem ainda não tem um: o perfil principal. */
export async function criarAssistente(db: Db, cofre: Cofre, userId: string, nome: string): Promise<Assistente> {
  const ja = await assistenteDoUsuario(db, userId);
  if (ja) return ja;
  const id = randomBytes(6).toString("hex");
  const esquema = `a_${id}`;
  const senha = randomBytes(24).toString("hex");
  let novo: Assistente | null;
  try {
    await prepararBanco(db, esquema, senha);
    novo = await comTravaDaConta(db, userId, async (q) => {
      // Outra chamada criou o principal enquanto este banco era preparado: fica o dela.
      if (await assistenteDoUsuario(q, userId)) return null;
      return inserirAssistente(q, cofre, { id, userId, nome, esquema, senha, perfil: { nome: "Pessoal", letra: "P", cor: CORES_DE_PERFIL[0], principal: true, ordem: 0 } });
    });
  } catch (err) {
    // Falhou no meio: o papel com login e o schema preparados não podem ficar órfãos.
    await apagarBanco(db, esquema).catch(() => undefined);
    throw err;
  }
  if (novo) return novo;
  await apagarBanco(db, esquema).catch(() => undefined);
  return (await assistenteDoUsuario(db, userId))!;
}

/**
 * Um número a mais na conta (o segundo WhatsApp do Duo): outro assistente, com processo, schema e
 * instância próprios. Pede o principal já existente e confere o limite do plano (`numerosDaConta`)
 * dentro da trava da conta. O nome é o do perfil ("Empresa"); a letra sai dele.
 */
export async function criarPerfil(db: Db, cofre: Cofre, userId: string, p: { nome: string; limite: number }): Promise<Assistente> {
  const nome = p.nome.replace(/\s+/g, " ").trim();
  if (nome.length < 1 || nome.length > 30) throw new ErroDePerfil("NOME_INVALIDO", "O nome do perfil tem de ter de 1 a 30 letras.");
  const id = randomBytes(6).toString("hex");
  const esquema = `a_${id}`;
  const senha = randomBytes(24).toString("hex");
  try {
    await prepararBanco(db, esquema, senha);
    return await comTravaDaConta(db, userId, async (q) => {
      const perfis = await assistentesDoUsuario(q, userId);
      const principal = perfis.find((a) => a.principal);
      if (!principal) throw new ErroDePerfil("SEM_PRINCIPAL", "Conecte primeiro o seu WhatsApp principal.");
      if (perfis.length >= p.limite) throw new ErroDePerfil("LIMITE", `O seu plano permite ${p.limite} ${p.limite === 1 ? "número" : "números"} de WhatsApp.`);
      if (perfis.some((a) => a.perfil_nome.trim().toLowerCase() === nome.toLowerCase()))
        throw new ErroDePerfil("NOME_REPETIDO", `Você já tem um perfil chamado ${nome}.`);
      const letra = letraDoPerfil(nome, perfis.map((a) => a.perfil_letra));
      const ordem = Math.max(...perfis.map((a) => a.ordem)) + 1;
      return inserirAssistente(q, cofre, {
        id,
        userId,
        nome: principal.nome,
        esquema,
        senha,
        perfil: { nome, letra, cor: CORES_DE_PERFIL[ordem % CORES_DE_PERFIL.length], principal: false, ordem },
      });
    });
  } catch (err) {
    // Não entrou: o banco preparado para ele não pode ficar órfão.
    await apagarBanco(db, esquema).catch(() => undefined);
    throw err;
  }
}

export async function mudarEstado(db: Db, id: string, estado: Estado, numero?: string): Promise<void> {
  await db.query(
    `UPDATE assistentes SET estado = $2, numero = COALESCE($3, numero), atualizado_em = now(),
       conectado_em = CASE WHEN $2 IN ('pareando', 'conectado') THEN COALESCE(conectado_em, now()) ELSE conectado_em END
     WHERE id = $1`,
    [
    id,
    estado,
    numero ?? null,
  ]);
}

// ─── Supervisor ────────────────────────────────────────────────────────────────

/**
 * Variáveis da plataforma que o assistente recebe. Nada do login nem do produto (segredo
 * do Better Auth, chave do Resend, chave global da Evolution) passa para os processos.
 */
const HERDADAS = [
  "PATH",
  "NODE_ENV",
  "TZ",
  "LOG_LEVEL",
  "ANTHROPIC_API_KEY",
  "MODELO",
  "MODELO_EXTRACAO",
  "MODELO_LEVE",
  "OPENAI_API_KEY",
  "FUSO",
  "RESUMO_HORA",
  "RESUMO_IMAGEM",
  "AUTONOMIA_PADRAO",
  "JANELA_VETO_MIN",
  "EXPEDIENTE",
  "RETENCAO_DIAS",
  "IA_TETO_DIARIO_USD",
  "TRANSCRICAO_URL",
  "MODELO_TRANSCRICAO",
  "ENVIO_LIMITE_HORA",
];

/** Uma conexão da pessoa com outro serviço (tabela `conexoes`). */
export interface Conexao {
  provedor: "google" | "microsoft";
  refresh: string;
  conta: string | null;
  escopos: string[];
  padrao?: boolean;
}

/** Os apps OAuth da plataforma, que junto com o refresh token da pessoa ligam o serviço. */
export interface AppsOAuth {
  google?: { clientId: string; clientSecret: string };
  microsoft?: { clientId: string; clientSecret: string; tenant: string };
}

export async function conexoesDe(db: Db, assistenteId: string): Promise<Conexao[]> {
  // A padrão primeiro: é ela que vai nas variáveis de uma conta só (GOOGLE_REFRESH_TOKEN...).
  const r = await db.query<Conexao>(
    "SELECT provedor, refresh, conta, escopos, padrao FROM conexoes WHERE assistente_id = $1 ORDER BY padrao DESC, conectado_em",
    [assistenteId],
  );
  return r.rows;
}

export interface OpcoesSupervisor {
  apps?: AppsOAuth;
  db: Db;
  cofre: Cofre;
  urlDoBanco: string;
  evolutionUrl: string;
  /** Nome pelo qual a Evolution alcança este container (o serviço `api` no compose). */
  hostInterno: string;
  log: { info(o: object, m: string): void; warn(o: object, m: string): void; error(o: object, m: string): void };
  /** Para os testes: o que rodar no lugar de `node dist/index.js`. */
  comando?: string[];
  /** O registro (registro.ts): recebe o log de cada assistente, já com o id, para guardar e alertar. */
  registro?: { leitor(origem: { assistente: string; stderr?: boolean }): (pedaco: string) => void };
}

/** Token do MCP de cada assistente, estável entre reinícios e sem precisar guardar. */
export function tokenMcpDe(cofre: Pick<Cofre, "derivar">, id: string): string {
  return cofre.derivar(`mcp:${id}`);
}

/** Token do painel de cada assistente (vai no caminho: /painel/<token>). */
export function tokenPainelDe(cofre: Pick<Cofre, "derivar">, id: string): string {
  return cofre.derivar(`painel:${id}`);
}

/**
 * O que um assistente nunca recebe de env_extra: o que o isola dos outros e o liga ao
 * produto. Uma variável extra com esse nome é ignorada.
 */
const PROTEGIDAS = new Set([
  "PORT",
  "DATABASE_URL",
  "PGOPTIONS",
  "EVOLUTION_API_URL",
  "EVOLUTION_INSTANCE_TOKEN",
  "EVOLUTION_GLOBAL_API_KEY",
  "WEBHOOK_TOKEN",
  "WEBHOOK_URL_PUBLICA",
  "URL_INTERNA",
  "DONO_NUMERO",
  "MCP_TOKEN",
  "PAINEL_TOKEN",
  "TEO_LINK_BASE",
  "TEO_AGENTE_LIGADO",
  "TEO_AVISOS_URL",
  "TEO_PRODUTO",
  "TEO_CONECTADO_EM",
  "BETTER_AUTH_SECRET",
  "RESEND_API_KEY",
]);

export function extrasPermitidos(extras: Record<string, unknown>): Record<string, string> {
  const fora: Record<string, string> = {};
  for (const [k, v] of Object.entries(extras)) {
    if (/^[A-Z][A-Z0-9_]*$/.test(k) && !PROTEGIDAS.has(k) && v != null) fora[k] = String(v);
  }
  return fora;
}

export function webhookDe(a: Pick<Assistente, "porta">, host: string, token: string): string {
  return `http://${host}:${a.porta}/webhook/${token}`;
}

/** Outro número ligado da mesma conta, como o processo precisa saber dele. */
export type Irmao = Pick<Assistente, "id" | "numero" | "perfil_letra"> & { lid?: string | null };

/** Os outros perfis ligados (pareando ou conectados) da conta deste assistente. */
export async function perfisIrmaos(db: Pick<Db, "query">, a: Pick<Assistente, "id" | "user_id">): Promise<Irmao[]> {
  const r = await db.query<Irmao>(
    `SELECT id, numero, perfil_letra, lid FROM assistentes
     WHERE user_id = $1 AND id <> $2 AND estado IN ('pareando', 'conectado') ORDER BY ordem, criado_em`,
    [a.user_id, a.id],
  );
  return r.rows;
}

/** O que o processo sabe da conta: mudou (número novo, apagado, trocado), ele reinicia. */
export function assinaturaDaConta(irmaos: Irmao[]): string {
  return irmaos.map((i) => `${i.id}:${i.numero ?? ""}:${i.perfil_letra ?? ""}:${i.lid ?? ""}`).join("|");
}

export function ambienteDoAssistente(
  a: Assistente,
  o: Pick<OpcoesSupervisor, "cofre" | "urlDoBanco" | "evolutionUrl" | "hostInterno" | "apps">,
  base = process.env,
  conexoes: Conexao[] = [],
  plano: "solo" | "duo" | "completo" = "solo",
  pacote = false,
  direitos?: Direitos,
  irmaos: Irmao[] = [],
): Record<string, string> {
  const google = conexoes.find((c) => c.provedor === "google");
  const microsoft = conexoes.find((c) => c.provedor === "microsoft");
  // Todas as contas de cada provedor, a padrão primeiro (várias contas, 29/11/2026).
  const contas = (provedor: string) =>
    JSON.stringify(
      conexoes.filter((c) => c.provedor === provedor).map((c) => ({ conta: c.conta ?? "", refresh: o.cofre.decifrar(c.refresh), escopos: c.escopos })),
    );
  const env: Record<string, string> = {};
  for (const k of HERDADAS) if (base[k]) env[k] = base[k]!;
  const webhook = o.cofre.decifrar(a.webhook_token);
  const extras = a.env_extra ? extrasPermitidos(JSON.parse(o.cofre.decifrar(a.env_extra)) as Record<string, unknown>) : {};
  return {
    ...env,
    // Antes do resto: o que isola o assistente vem depois e não é sobrescrito.
    ...extras,
    PORT: String(a.porta),
    DATABASE_URL: urlDoAssistente(o.urlDoBanco, a.esquema, o.cofre.decifrar(a.senha_db)),
    // Reforço do ALTER ROLE ... SET search_path: o processo só enxerga o schema dele.
    PGOPTIONS: `-c search_path=${a.esquema}`,
    EVOLUTION_API_URL: o.evolutionUrl,
    EVOLUTION_INSTANCE_TOKEN: o.cofre.decifrar(a.token_instancia),
    WEBHOOK_TOKEN: webhook,
    WEBHOOK_URL_PUBLICA: webhookDe(a, o.hostInterno, webhook),
    URL_INTERNA: `http://${o.hostInterno}:${a.porta}`,
    // QR sem número (14/12/2026): o processo sobe no pareamento para receber o histórico, com um número
    // provisório; no login o produto lê o real na Evolution e reinicia com ele (produto.ts, aplicarNumeroReal).
    DONO_NUMERO: a.numero ?? NUMERO_A_CONFERIR,
    // Aquecimento do teto de envios: número recém-conectado envia menos por hora.
    TEO_CONECTADO_EM: new Date(a.conectado_em ?? a.atualizado_em ?? Date.now()).toISOString(),
    DONO_NOME: a.nome.split(/\s+/)[0] || a.nome,
    // MCP do assistente: só o produto chama (proxy de /mcp, depois do OAuth da pessoa).
    MCP_TOKEN: tokenMcpDe(o.cofre, a.id),
    // Painel de 4 abas do assistente, entregue pelo produto com o login da pessoa.
    PAINEL_TOKEN: tokenPainelDe(o.cofre, a.id),
    TEO_PRODUTO: "1",
    // O plano da assinatura (planos.ts): muda a franquia e o cérebro das perguntas no grupo.
    TEO_PLANO: plano,
    // Pacote "Teo responde no WhatsApp" (planos.ts): no Solo e no Duo, o Teo responde no grupo.
    TEO_PACOTE_IA: pacote ? "1" : "0",
    // Os direitos (planos.ts: recursos e limites, com o ajuste da conta feito no admin): o processo
    // decide por eles, não pelo nome do plano.
    TEO_DIREITOS: JSON.stringify(direitos ?? direitosDe(plano, pacote)),
    // Avisos vão para a central do produto (Telegram do Teo, notificação do site, WhatsApp do
    // KoreOS), no mesmo container; sem canal ligado, o assistente usa o chat consigo mesmo.
    TEO_AVISOS_URL: `http://127.0.0.1:${base.PORT || 3100}/interno/avisos/${a.id}`,
    // Perfil deste número na conta (Multi WhatsApp F3, perfil.ts): com 2 ou mais números ligados,
    // os ids que o dono vê levam a letra, e a conversa entre os números dele não vira contato.
    TEO_PERFIL_ID: a.id,
    TEO_PERFIL_NOME: a.perfil_nome ?? "Pessoal",
    TEO_PERFIL_LETRA: a.perfil_letra ?? "P",
    TEO_PERFIL_COR: a.perfil_cor ?? "perfil-1",
    TEO_PERFIS: String(1 + irmaos.length),
    // O número e, quando já está no grupo 🤖 Teo, o LID dele ali (o remetente no grupo vem por ele).
    TEO_OUTROS_DONOS: irmaos.flatMap((i) => [i.numero, i.lid]).filter(Boolean).join(","),
    // O grupo "🤖 Teo": o que a pessoa escreve nele é comando, como no chat consigo mesmo.
    // Só o principal tem o grupo (F4): o comando de outro perfil chega por ele e é encaminhado.
    ...(a.grupo_teo && a.principal !== false ? { TEO_GRUPO_JID: a.grupo_teo } : {}),
    // Links de arquivo que abrem no celular: o produto repassa /t/<id>/* a este processo.
    ...(base.URL_PUBLICA ? { TEO_LINK_BASE: `${base.URL_PUBLICA.replace(/\/+$/, "")}/t/${a.id}` } : {}),
    ...(o.apps?.google && google
      ? {
          GOOGLE_CLIENT_ID: o.apps.google.clientId,
          GOOGLE_CLIENT_SECRET: o.apps.google.clientSecret,
          GOOGLE_REFRESH_TOKEN: o.cofre.decifrar(google.refresh),
          GOOGLE_ESCOPOS: google.escopos.join(" "),
          GOOGLE_CONTAS: contas("google"),
        }
      : {}),
    ...(o.apps?.microsoft && microsoft
      ? {
          MICROSOFT_CLIENT_ID: o.apps.microsoft.clientId,
          MICROSOFT_CLIENT_SECRET: o.apps.microsoft.clientSecret,
          MICROSOFT_TENANT_ID: o.apps.microsoft.tenant,
          MICROSOFT_REFRESH_TOKEN: o.cofre.decifrar(microsoft.refresh),
          MICROSOFT_ESCOPOS: microsoft.escopos.join(" "),
          MICROSOFT_CONTAS: contas("microsoft"),
        }
      : {}),
  };
}

/** O plano da assinatura da pessoa e os direitos (com o ajuste do admin); sem linha (ou sem a tabela, nos testes), Solo. */
export async function planoDoUsuario(db: Pick<Db, "query">, usuarioId: string): Promise<{ plano: Plano; pacote: boolean; ajuste: AjusteDeDireitos | null; direitos: Direitos }> {
  const r = await db.query<{ plano: string; pacote_ia: boolean }>("SELECT plano, pacote_ia FROM assinaturas WHERE usuario_id = $1", [usuarioId]).catch(() => null);
  const p = r?.rows[0]?.plano;
  const plano = p === "duo" || p === "completo" ? p : "solo";
  const pacote = Boolean(r?.rows[0]?.pacote_ia);
  const aj = await db.query<AjusteDeDireitos>("SELECT recursos, limites FROM direitos_conta WHERE usuario_id = $1", [usuarioId]).catch(() => null);
  const ajuste = aj?.rows[0] ?? null;
  return { plano, pacote, ajuste, direitos: direitosDe(plano, pacote, ajuste) };
}

export function criarSupervisor(o: OpcoesSupervisor) {
  const processos = new Map<string, { filho: ChildProcess; parar: boolean; tentativas: number; conta: string }>();
  const entrada = fileURLToPath(new URL("./index.js", import.meta.url));

  const iniciando = new Set<string>();

  async function iniciar(a: Assistente): Promise<void> {
    if (!a.numero && a.estado !== "pareando") return;
    const atual = processos.get(a.id);
    if ((atual && !atual.parar) || iniciando.has(a.id)) return;
    iniciando.add(a.id);
    let conexoes: Conexao[];
    let plano: { plano: "solo" | "duo" | "completo"; pacote: boolean; direitos?: Direitos } = { plano: "solo", pacote: false };
    let irmaos: Irmao[] = [];
    let agente = false;
    try {
      conexoes = await conexoesDe(o.db, a.id);
      plano = await planoDoUsuario(o.db, a.user_id);
      irmaos = await perfisIrmaos(o.db, a);
      // Agente de IA já ligado à conta (o token é emitido pelo principal): o processo sabe na subida,
      // sem esperar a primeira chamada do MCP (controle.ts, `semAgenteLigado`).
      agente = await o.db
        .query("SELECT 1 FROM mcp_tokens t JOIN assistentes x ON x.id = t.assistente_id WHERE x.user_id = $1 AND t.revogado_em IS NULL LIMIT 1", [a.user_id])
        .then((r) => Boolean(r.rowCount))
        .catch(() => false);
    } finally {
      iniciando.delete(a.id);
    }
    if (processos.has(a.id)) return;
    const [cmd, ...args] = o.comando ?? [process.execPath, entrada];
    const env = ambienteDoAssistente(a, o, process.env, conexoes, plano.plano, plano.pacote, plano.direitos, irmaos);
    if (agente) env.TEO_AGENTE_LIGADO = "1";
    const filho = spawn(cmd!, args, { env, stdio: ["ignore", "pipe", "pipe"] });
    const reg = { filho, parar: false, tentativas: atual?.tentativas ?? 0, conta: assinaturaDaConta(irmaos) };
    processos.set(a.id, reg);
    // O log do assistente sai no log do produto, marcado com o id (nunca o número).
    for (const [fluxo, stderr] of [
      [filho.stdout, false],
      [filho.stderr, true],
    ] as const) {
      const ler = o.registro?.leitor({ assistente: a.id, stderr });
      fluxo?.on("data", (b: Buffer) => {
        const texto = b.toString();
        process.stdout.write(texto.replace(/^(?=.)/gm, `[${a.id}] `));
        ler?.(texto);
      });
    }
    filho.on("exit", (codigo) => {
      if (reg.parar) return;
      // Caiu: volta sozinho, esperando mais a cada queda seguida (até 5 min).
      reg.tentativas += 1;
      const espera = Math.min(5 * 60_000, 2_000 * 2 ** Math.min(reg.tentativas, 8));
      o.log.warn({ assistente: a.id, codigo, espera }, "assistente caiu; reinicio agendado");
      setTimeout(async () => {
        const fresco = await o.db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [a.id]).then((r) => r.rows[0]);
        // Outro processo já subiu no lugar deste (parar e iniciar no meio da espera): ele fica.
        if (processos.get(a.id) !== reg) return;
        processos.delete(a.id);
        // Apagado ou parado enquanto esperava: sai do mapa e fica parado (senão `rodando` mentia para sempre).
        if (fresco && (fresco.estado === "pareando" || fresco.estado === "conectado")) void iniciar(fresco);
      }, espera).unref();
    });
    filho.on("spawn", () => o.log.info({ assistente: a.id, porta: a.porta }, "assistente iniciado"));
  }

  function parar(id: string) {
    const reg = processos.get(id);
    if (!reg) return;
    reg.parar = true;
    reg.filho.kill("SIGTERM");
    processos.delete(id);
  }

  return {
    iniciar,
    parar,
    /** Na subida do produto: todo assistente pareando ou conectado volta a rodar. */
    /** Sobe os assistentes; `pode` filtra (por exemplo, só quem tem acesso pago). */
    async iniciarTodos(pode?: (a: Assistente) => Promise<boolean>) {
      const r = await o.db.query<Assistente>("SELECT * FROM assistentes WHERE estado IN ('pareando', 'conectado')");
      let n = 0;
      for (const a of r.rows) if (!pode || (await pode(a))) (await iniciar(a), n++);
      return n;
    },
    /**
     * A conta ganhou, perdeu ou trocou um número: o processo dos outros perfis reinicia para ler o
     * ambiente novo (TEO_PERFIS, TEO_OUTROS_DONOS). Chamado no laço de conexões do produto.
     */
    async conferirContas(): Promise<number> {
      let n = 0;
      for (const [id, reg] of [...processos]) {
        if (reg.parar) continue;
        const a = (await o.db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
        if (!a) continue;
        if (assinaturaDaConta(await perfisIrmaos(o.db, a)) === reg.conta) continue;
        o.log.info({ assistente: id }, "a conta mudou de números: reinicio o processo");
        parar(id);
        if (a.estado === "pareando" || a.estado === "conectado") await iniciar(a);
        n++;
      }
      return n;
    },
    pararTodos() {
      for (const id of [...processos.keys()]) parar(id);
    },
    rodando: (id: string) => processos.has(id),
  };
}

export type Supervisor = ReturnType<typeof criarSupervisor>;

/**
 * Apaga tudo de um assistente no banco: o schema e o usuário dele (conversas, fichas,
 * perfil) e a linha em `assistentes` (que leva os tokens do MCP junto). LGPD: o que a
 * pessoa pediu para apagar some de verdade, não fica marcado como apagado.
 */
export async function apagarAssistente(db: Db, a: Pick<Assistente, "id" | "esquema">): Promise<void> {
  if (!ESQUEMA_OK.test(a.esquema)) throw new Error("nome de schema inválido");
  await db.query(`DROP SCHEMA IF EXISTS ${a.esquema} CASCADE`);
  const existe = await db.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [a.esquema]);
  if (existe.rowCount) await db.query(`DROP ROLE ${a.esquema}`);
  await db.query("DELETE FROM assistentes WHERE id = $1", [a.id]);
}
