/**
 * Servidor OAuth 2.1 do MCP do KoreOS Teo: o "Conectar" do claude.ai e do Claude Code.
 *
 * Portado do KoreOS (backend/services/mcp/mcpOAuthService.js), com o mesmo fluxo e as
 * mesmas regras: registro dinâmico (RFC 7591), metadados (RFC 8414 e 9728), PKCE S256
 * obrigatório, código de 10 min de uso único, access token de 1 h e refresh de 60 dias
 * rotativo, no máximo 10 conexões por pessoa. Diferenças: Postgres no lugar do MongoDB, e
 * o token preso ao assistente da pessoa (não a uma organização).
 *
 * A pessoa sempre passa por uma tela de consentimento do Teo (por isso não o plugin do
 * Better Auth, que autoriza sem tela quando o cliente não pede `prompt=consent`).
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Db } from "./db.js";
import { MARCA } from "./marca.js";

export const ESCOPO = "mcp";
const CODIGO_MS = 10 * 60 * 1000;
const ACCESS_S = 60 * 60;
const REFRESH_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_CONEXOES = 10;
const PREFIXO_ACCESS = "teo_mcp_";
const PREFIXO_REFRESH = "teo_mcprt_";

/** O que a conexão do agente pode: ler, rascunhar ou enviar (o padrão, como era antes). */
export type Permissao = "ler" | "rascunhar" | "enviar";
export function permissaoValida(bruto: unknown): Permissao {
  return bruto === "ler" || bruto === "rascunhar" ? bruto : "enviar";
}

/**
 * Permissão pedida numa conexão nova: valor fora da lista vira "ler", nunca o poder maior
 * (auditoria de 13/12/2026). `permissaoValida` segue para o que já está gravado, em que vazio
 * era "enviar" antes de a permissão existir.
 */
export function permissaoPedida(bruto: unknown): Permissao {
  return bruto === "enviar" || bruto === "rascunhar" ? bruto : "ler";
}

export class ErroOAuth extends Error {
  constructor(
    readonly codigo: string,
    descricao: string,
    readonly status = 400,
  ) {
    super(descricao);
  }
}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const aleatorio = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function metadadosDoRecurso(origem: string) {
  return {
    resource: `${origem}/mcp`,
    authorization_servers: [origem],
    bearer_methods_supported: ["header"],
    // offline_access: o ChatGPT pede para receber refresh token (o Teo sempre entrega).
    scopes_supported: [ESCOPO, "offline_access"],
    resource_name: `${MARCA.nomeCompleto}`,
  };
}

export function metadadosDoServidor(origem: string) {
  return {
    issuer: origem,
    authorization_endpoint: `${origem}/conectar-agente`,
    token_endpoint: `${origem}/oauth/token`,
    registration_endpoint: `${origem}/oauth/register`,
    revocation_endpoint: `${origem}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    // offline_access: o ChatGPT pede para receber refresh token (o Teo sempre entrega).
    scopes_supported: [ESCOPO, "offline_access"],
  };
}

/** https; http só em loopback; esquema de app (cursor://). Nunca javascript:, data:, file:. */
export function redirectPermitido(bruto: unknown): boolean {
  let u: URL;
  try {
    u = new URL(String(bruto));
  } catch {
    return false;
  }
  if (u.hash) return false;
  if (u.protocol === "https:") return true;
  if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  return !["javascript:", "data:", "file:", "vbscript:", "blob:", "about:"].includes(u.protocol);
}

function comParametros(uri: string, p: Record<string, string | undefined | null>) {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(p)) if (v != null && v !== "") u.searchParams.set(k, v);
  return u.toString();
}

export function pkceConfere(verificador: unknown, desafio: string): boolean {
  if (typeof verificador !== "string" || verificador.length < 43 || verificador.length > 128) return false;
  const a = Buffer.from(createHash("sha256").update(verificador).digest("base64url"));
  const b = Buffer.from(desafio);
  return a.length === b.length && timingSafeEqual(a, b);
}

interface Cliente {
  client_id: string;
  segredo_hash: string;
  metodo_auth: string;
  nome: string;
  redirect_uris: string[];
}

export function criarOAuth(db: Db) {
  async function cliente(clientId: unknown): Promise<Cliente | null> {
    if (typeof clientId !== "string" || !clientId) return null;
    const r = await db.query<Cliente>("SELECT * FROM mcp_clientes WHERE client_id = $1", [clientId]);
    return r.rows[0] ?? null;
  }

  async function autenticarCliente(corpo: Record<string, unknown>, authorization: unknown): Promise<Cliente> {
    let clientId = corpo.client_id as string | undefined;
    let segredo = corpo.client_secret as string | undefined;
    const basic = /^Basic\s+(.+)$/i.exec(String(authorization ?? ""));
    if (basic) {
      const [id, pw] = Buffer.from(basic[1]!, "base64").toString("utf8").split(":");
      clientId = decodeURIComponent(id ?? "");
      segredo = decodeURIComponent(pw ?? "");
    }
    const c = await cliente(clientId);
    if (!c) throw new ErroOAuth("invalid_client", "Cliente desconhecido.", 401);
    if (c.metodo_auth !== "none" && !(segredo && c.segredo_hash && sha256(segredo) === c.segredo_hash)) {
      throw new ErroOAuth("invalid_client", "Credencial do cliente inválida.", 401);
    }
    return c;
  }

  function respostaDeToken(access: string, refresh: string) {
    return { access_token: access, token_type: "Bearer", expires_in: ACCESS_S, refresh_token: refresh, scope: ESCOPO };
  }

  return {
    async registrar(corpo: Record<string, unknown>) {
      const uris = Array.isArray(corpo.redirect_uris) ? corpo.redirect_uris.map(String) : [];
      if (!uris.length || uris.length > 10) throw new ErroOAuth("invalid_redirect_uri", "Informe de 1 a 10 redirect_uris.");
      if (!uris.every(redirectPermitido)) throw new ErroOAuth("invalid_redirect_uri", "redirect_uri não permitido.");
      const grants = Array.isArray(corpo.grant_types) ? corpo.grant_types : ["authorization_code"];
      if (grants.some((g) => !["authorization_code", "refresh_token"].includes(String(g)))) {
        throw new ErroOAuth("invalid_client_metadata", "grant_type não suportado.");
      }
      const metodo = ["client_secret_post", "client_secret_basic"].includes(String(corpo.token_endpoint_auth_method))
        ? String(corpo.token_endpoint_auth_method)
        : "none";
      const clientId = `tmc_${aleatorio(18)}`;
      const segredo = metodo === "none" ? null : aleatorio(32);
      const nome = String(corpo.client_name || "Agente de IA").trim().slice(0, 120);
      await db.query("INSERT INTO mcp_clientes (client_id, segredo_hash, metodo_auth, nome, redirect_uris) VALUES ($1, $2, $3, $4, $5)", [
        clientId,
        segredo ? sha256(segredo) : "",
        metodo,
        nome,
        uris,
      ]);
      return {
        client_id: clientId,
        ...(segredo ? { client_secret: segredo, client_secret_expires_at: 0 } : {}),
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name: nome,
        redirect_uris: uris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: metodo,
        scope: ESCOPO,
      };
    },

    /** Para a tela de consentimento: quem pede, e se o endereço de volta confere. */
    async descrever(clientId: unknown, redirectUri: unknown) {
      const c = await cliente(clientId);
      if (!c) return { valido: false as const, motivo: "Aplicativo não reconhecido. Refaça a conexão pelo seu agente." };
      if (!c.redirect_uris.includes(String(redirectUri ?? ""))) {
        return { valido: false as const, motivo: "O endereço de retorno não confere com o aplicativo registrado." };
      }
      let host = "";
      try {
        const u = new URL(String(redirectUri));
        host = u.host || u.protocol.replace(":", "");
      } catch {
        /* fica vazio */
      }
      return { valido: true as const, nome: c.nome, host };
    },

    /** Chamado pela tela de consentimento, com a sessão da pessoa. Devolve para onde ir. */
    async autorizar(assistenteId: string, p: Record<string, unknown>) {
      const redirectUri = String(p.redirect_uri ?? "");
      const state = p.state == null ? undefined : String(p.state);
      const c = await cliente(p.client_id);
      if (!c || !c.redirect_uris.includes(redirectUri)) throw new ErroOAuth("invalid_request", "Aplicativo ou endereço de retorno inválido.");
      if (p.decisao === "negar") return comParametros(redirectUri, { error: "access_denied", state });
      if (p.response_type && p.response_type !== "code") return comParametros(redirectUri, { error: "unsupported_response_type", state });
      if (!p.code_challenge || String(p.code_challenge_method ?? "S256") !== "S256") {
        return comParametros(redirectUri, { error: "invalid_request", error_description: "PKCE S256 obrigatório", state });
      }
      const codigo = aleatorio(32);
      await db.query(
        "INSERT INTO mcp_codigos (codigo_hash, assistente_id, client_id, redirect_uri, desafio, expira_em, permissao) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [sha256(codigo), assistenteId, c.client_id, redirectUri, String(p.code_challenge), new Date(Date.now() + CODIGO_MS), permissaoPedida(p.permissao)],
      );
      return comParametros(redirectUri, { code: codigo, state });
    },

    async emitirToken(corpo: Record<string, unknown>, authorization: unknown) {
      const grant = String(corpo.grant_type ?? "");
      if (!["authorization_code", "refresh_token"].includes(grant)) throw new ErroOAuth("unsupported_grant_type", "grant_type não suportado.");
      const c = await autenticarCliente(corpo, authorization);
      const access = `${PREFIXO_ACCESS}${aleatorio(32)}`;
      const refresh = `${PREFIXO_REFRESH}${aleatorio(32)}`;

      if (grant === "authorization_code") {
        // Uso único: marca como usado no mesmo comando que lê.
        const r = await db.query<{ assistente_id: string; client_id: string; redirect_uri: string; desafio: string; expira_em: Date; permissao: string }>(
          `UPDATE mcp_codigos SET usado_em = now() WHERE codigo_hash = $1 AND usado_em IS NULL
           RETURNING assistente_id, client_id, redirect_uri, desafio, expira_em, permissao`,
          [sha256(String(corpo.code ?? ""))],
        );
        const linha = r.rows[0];
        if (!linha || linha.expira_em < new Date()) throw new ErroOAuth("invalid_grant", "Código inválido ou expirado.");
        if (linha.client_id !== c.client_id) throw new ErroOAuth("invalid_grant", "Código de outro cliente.");
        if (corpo.redirect_uri && corpo.redirect_uri !== linha.redirect_uri) throw new ErroOAuth("invalid_grant", "redirect_uri não confere.");
        if (!pkceConfere(corpo.code_verifier, linha.desafio)) throw new ErroOAuth("invalid_grant", "code_verifier inválido.");
        // No máximo 10 conexões ativas por pessoa: a mais antiga cai.
        await db.query(
          `UPDATE mcp_tokens SET revogado_em = now() WHERE id IN (
             SELECT id FROM mcp_tokens WHERE assistente_id = $1 AND revogado_em IS NULL ORDER BY criado_em DESC OFFSET $2)`,
          [linha.assistente_id, MAX_CONEXOES - 1],
        );
        await db.query(
          `INSERT INTO mcp_tokens (assistente_id, client_id, rotulo, token_hash, expira_em, refresh_hash, refresh_expira_em, permissao)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            linha.assistente_id,
            c.client_id,
            c.nome.slice(0, 80),
            sha256(access),
            new Date(Date.now() + ACCESS_S * 1000),
            sha256(refresh),
            new Date(Date.now() + REFRESH_MS),
            linha.permissao,
          ],
        );
        return respostaDeToken(access, refresh);
      }

      // Refresh rotativo: o usado morre, nasce um par novo no mesmo registro.
      const r = await db.query(
        `UPDATE mcp_tokens SET token_hash = $3, expira_em = $4, refresh_hash = $5, refresh_expira_em = $6
         WHERE refresh_hash = $1 AND client_id = $2 AND revogado_em IS NULL AND refresh_expira_em > now()`,
        [
          sha256(String(corpo.refresh_token ?? "")),
          c.client_id,
          sha256(access),
          new Date(Date.now() + ACCESS_S * 1000),
          sha256(refresh),
          new Date(Date.now() + REFRESH_MS),
        ],
      );
      if (!r.rowCount) throw new ErroOAuth("invalid_grant", "Refresh token inválido, expirado ou já usado.");
      return respostaDeToken(access, refresh);
    },

    /** RFC 7009: revoga pelo access ou pelo refresh. Sempre ok, exista ou não. */
    async revogar(token: unknown) {
      const t = String(token ?? "");
      if (!t) return;
      const coluna = t.startsWith(PREFIXO_REFRESH) ? "refresh_hash" : "token_hash";
      await db.query(`UPDATE mcp_tokens SET revogado_em = now() WHERE ${coluna} = $1 AND revogado_em IS NULL`, [sha256(t)]);
    },

    /**
     * Chave pessoal (como o PAT do KoreOS): um token sem prazo, revogável, para os
     * scripts e o Claude Code de quem prefere o cabeçalho Authorization ao OAuth.
     * Mostrada uma vez; o banco guarda só o hash.
     */
    async criarChavePessoal(assistenteId: string, rotulo: string, permissao: unknown = "enviar"): Promise<string> {
      await db.query(
        `INSERT INTO mcp_clientes (client_id, metodo_auth, nome, redirect_uris)
         VALUES ('teo-chave-pessoal', 'none', 'Chave pessoal', '{}') ON CONFLICT (client_id) DO NOTHING`,
      );
      const chave = `${PREFIXO_ACCESS}${aleatorio(32)}`;
      await db.query(
        `INSERT INTO mcp_tokens (assistente_id, client_id, rotulo, token_hash, expira_em, refresh_hash, refresh_expira_em, permissao)
         VALUES ($1, 'teo-chave-pessoal', $2, $3, 'infinity', $4, now(), $5)`,
        [assistenteId, rotulo.slice(0, 80), sha256(chave), sha256(`sem-refresh-${aleatorio(16)}`), permissaoPedida(permissao)],
      );
      return chave;
    },

    /** O assistente dono de um access token válido e o que a conexão pode, ou null. */
    async acessoDoToken(authorization: unknown): Promise<{ assistente: string; permissao: Permissao } | null> {
      const m = /^Bearer\s+(\S+)$/i.exec(String(authorization ?? ""));
      if (!m || !m[1]!.startsWith(PREFIXO_ACCESS)) return null;
      const r = await db.query<{ assistente_id: string; permissao: string }>(
        `UPDATE mcp_tokens SET usado_em = now() WHERE token_hash = $1 AND revogado_em IS NULL AND expira_em > now()
         RETURNING assistente_id, permissao`,
        [sha256(m[1]!)],
      );
      const t = r.rows[0];
      return t ? { assistente: t.assistente_id, permissao: permissaoValida(t.permissao) } : null;
    },

    /** O assistente dono de um access token válido, ou null. */
    async assistenteDoToken(authorization: unknown): Promise<string | null> {
      return (await this.acessoDoToken(authorization))?.assistente ?? null;
    },
  };
}

export type OAuth = ReturnType<typeof criarOAuth>;
