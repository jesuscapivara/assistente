/**
 * OAuth do MCP do KoreOS Teo, o fluxo do "Conectar" do claude.ai, contra Postgres
 * (DATABASE_URL_TESTE): registro, consentimento, código com PKCE, token, renovação
 * rotativa e revogação.
 */
import { createHash, randomBytes } from "node:crypto";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { criarAssistente } from "../src/assistentes.js";
import { criarCofre } from "../src/cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto, type Db } from "../src/db.js";
import { criarOAuth, pkceConfere, redirectPermitido } from "../src/oauth.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const VOLTA = "https://claude.ai/api/mcp/auth_callback";

describe("OAuth: regras", () => {
  it("endereço de volta: https, loopback e esquema de app; nunca javascript ou data", () => {
    expect(redirectPermitido(VOLTA)).toBe(true);
    expect(redirectPermitido("http://localhost:3000/cb")).toBe(true);
    expect(redirectPermitido("cursor://anysphere/cb")).toBe(true);
    expect(redirectPermitido("http://mal.com/cb")).toBe(false);
    expect(redirectPermitido("javascript:alert(1)")).toBe(false);
    expect(redirectPermitido("https://x.com/cb#frag")).toBe(false);
  });

  it("PKCE S256", () => {
    const v = randomBytes(40).toString("base64url");
    const d = createHash("sha256").update(v).digest("base64url");
    expect(pkceConfere(v, d)).toBe(true);
    expect(pkceConfere(v + "x", d)).toBe(false);
    expect(pkceConfere("curto", d)).toBe(false);
  });
});

describe.skipIf(!URL_TESTE)("OAuth com banco", () => {
  let db: Db;
  let assistenteId: string;
  const oauth = () => criarOAuth(db);

  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    const velhos = await db.query<{ rolname: string }>("SELECT rolname FROM pg_roles WHERE rolname ~ '^a_[0-9a-f]{12}$'");
    for (const { rolname } of velhos.rows) {
      await db.query(`DROP SCHEMA IF EXISTS ${rolname} CASCADE`);
      await db.query(`DROP ROLE ${rolname}`);
    }
    await migrar(db, pastaMigracoesProduto);
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ('u1', 'Ana', 'ana@x.com', true)`);
    assistenteId = (await criarAssistente(db, criarCofre("s".repeat(40)), "u1", "Ana")).id;
  });

  afterAll(async () => {
    await db?.end();
  });

  it("do registro ao token, renovação que gira e revogação", async () => {
    const o = oauth();
    const cliente = await o.registrar({ client_name: "Claude", redirect_uris: [VOLTA] });
    expect(cliente.client_id).toMatch(/^tmc_/);

    expect(await o.descrever(cliente.client_id, "https://outro.com/cb")).toMatchObject({ valido: false });
    expect(await o.descrever(cliente.client_id, VOLTA)).toMatchObject({ valido: true, nome: "Claude", host: "claude.ai" });

    // Sem PKCE, o código não sai.
    const semPkce = new URL(await o.autorizar(assistenteId, { client_id: cliente.client_id, redirect_uri: VOLTA, state: "s1" }));
    expect(semPkce.searchParams.get("error")).toBe("invalid_request");

    // Negar volta com access_denied.
    const negado = new URL(await o.autorizar(assistenteId, { client_id: cliente.client_id, redirect_uri: VOLTA, decisao: "negar", state: "s1" }));
    expect(negado.searchParams.get("error")).toBe("access_denied");

    const verificador = randomBytes(40).toString("base64url");
    const desafio = createHash("sha256").update(verificador).digest("base64url");
    const volta = new URL(
      await o.autorizar(assistenteId, { client_id: cliente.client_id, redirect_uri: VOLTA, state: "s2", code_challenge: desafio, code_challenge_method: "S256", response_type: "code" }),
    );
    expect(volta.searchParams.get("state")).toBe("s2");
    const code = volta.searchParams.get("code")!;

    await expect(o.emitirToken({ grant_type: "authorization_code", client_id: cliente.client_id, code, code_verifier: "x".repeat(50) }, undefined)).rejects.toThrow(/code_verifier/);
    // O código errado já marcou o uso: é de uso único mesmo quando a troca falha.
    await expect(o.emitirToken({ grant_type: "authorization_code", client_id: cliente.client_id, code, code_verifier: verificador }, undefined)).rejects.toThrow(/expirado/);

    const volta2 = new URL(
      await o.autorizar(assistenteId, { client_id: cliente.client_id, redirect_uri: VOLTA, code_challenge: desafio, code_challenge_method: "S256" }),
    );
    const t = await o.emitirToken(
      { grant_type: "authorization_code", client_id: cliente.client_id, code: volta2.searchParams.get("code"), code_verifier: verificador, redirect_uri: VOLTA },
      undefined,
    );
    expect(t.access_token).toMatch(/^teo_mcp_/);
    expect(await o.assistenteDoToken(`Bearer ${t.access_token}`)).toBe(assistenteId);
    expect(await o.assistenteDoToken("Bearer teo_mcp_falso")).toBeNull();

    const t2 = await o.emitirToken({ grant_type: "refresh_token", client_id: cliente.client_id, refresh_token: t.refresh_token }, undefined);
    expect(await o.assistenteDoToken(`Bearer ${t.access_token}`)).toBeNull();
    expect(await o.assistenteDoToken(`Bearer ${t2.access_token}`)).toBe(assistenteId);
    await expect(o.emitirToken({ grant_type: "refresh_token", client_id: cliente.client_id, refresh_token: t.refresh_token }, undefined)).rejects.toThrow(/já usado/);

    await o.revogar(t2.refresh_token);
    expect(await o.assistenteDoToken(`Bearer ${t2.access_token}`)).toBeNull();
  });
});
