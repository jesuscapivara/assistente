/**
 * Login do KoreOS Teo (F1 do docs/planos/PLANO-PRODUTO-MULTI-TENANT.md), com o Better Auth
 * sobre o mesmo Postgres do assistente. As regras vêm do backend do KoreOS
 * (ro7/vm/backend/lib/betterAuth.js e betterAuthConfig.js), portadas e não importadas:
 * o Teo não depende do KoreOS em tempo de execução.
 *
 * O que é diferente do KoreOS, e por quê:
 * - Cookie só do host (sem `crossSubDomainCookies`) e com prefixo `teo`. O Teo roda em
 *   teo.koreos.pro, debaixo do mesmo apex do KoreOS, que grava o cookie de sessão em
 *   `.koreos.pro`. Com o mesmo nome, os dois cookies chegariam juntos e um sobrescreveria
 *   o outro; com domínio do apex, o cookie do Teo valeria também no KoreOS.
 * - Origem confiável: só a URL pública do Teo. Nada de curinga do apex (o achado S-06 do
 *   KoreOS foi justamente esse).
 * - Cadastro: com a cobrança ligada, aberto (quem não paga não usa: o acesso é da assinatura);
 *   sem ela, só quem está em CADASTRO_PERMITIDO.
 */
import { betterAuth, APIError } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import type { Db } from "./db.js";
import { MARCA } from "./marca.js";

/** Rotas do Better Auth que recebem senha nova no corpo (mesma lista do KoreOS). */
export const ROTAS_COM_SENHA_NOVA = new Set(["/sign-up/email", "/reset-password", "/change-password"]);

/** Política de senha do KoreOS (utils/passwordPolicy.js), igual para não confundir quem usa os dois. */
export function conferirSenha(senha: unknown): string | null {
  const p = String(senha ?? "");
  if (p.length < 8) return "A senha deve ter no mínimo 8 caracteres.";
  if (p.length > 128) return "A senha deve ter no máximo 128 caracteres.";
  if (!/[a-z]/.test(p)) return "A senha deve incluir pelo menos uma letra minúscula.";
  if (!/[A-Z]/.test(p)) return "A senha deve incluir pelo menos uma letra maiúscula.";
  if (!/[0-9]/.test(p)) return "A senha deve incluir pelo menos um número.";
  if (!/[^A-Za-z0-9]/.test(p)) return "A senha deve incluir pelo menos um caractere especial.";
  return null;
}

/**
 * Lista do beta fechado: e-mails exatos ou `@dominio`. Vazia, ninguém se cadastra
 * (o padrão seguro: esquecer a variável não abre o cadastro ao público).
 */
export function cadastroPermitido(email: unknown, lista: string[]): boolean {
  const e = String(email ?? "").trim().toLowerCase();
  if (!e.includes("@")) return false;
  const dominio = e.slice(e.lastIndexOf("@"));
  return lista.some((item) => {
    const i = item.trim().toLowerCase();
    return i.startsWith("@") ? i === dominio : i === e;
  });
}

/** E-mail no log sem expor o endereço inteiro (como o KoreOS faz). */
export function mascararEmail(email: string): string {
  return email.replace(/(.{2}).*(@.*)/, "$1***$2");
}

export interface Email {
  para: string;
  assunto: string;
  texto: string;
  html: string;
}

export interface OpcoesAuth {
  db: Db;
  segredo: string;
  /** Endereço público do Teo (https://teo.koreos.pro). Base dos links e única origem confiável. */
  urlPublica: string;
  cadastroPermitido: string[];
  /** Cobrança ligada: qualquer um cria a conta e o acesso fica por conta da assinatura. */
  cadastroAberto?: boolean;
  enviarEmail(e: Email): Promise<void>;
  log?: { warn(o: object, m: string): void; error(o: object, m: string): void };
}

/** Revoga todas as chaves e conexões de agente (MCP) dos assistentes do usuário. */
export async function revogarConexoesDeAgente(db: Db, userId: string): Promise<number> {
  const r = await db.query(
    "UPDATE mcp_tokens SET revogado_em = now() WHERE revogado_em IS NULL AND assistente_id IN (SELECT id FROM assistentes WHERE user_id = $1)",
    [userId],
  );
  return r.rowCount ?? 0;
}

export function criarAuth(o: OpcoesAuth) {
  const origem = new URL(o.urlPublica).origin;
  return betterAuth({
    appName: `${MARCA.nomeCompleto}`,
    baseURL: origem,
    basePath: "/api/auth",
    secret: o.segredo,
    database: o.db,
    trustedOrigins: [origem],
    session: {
      // Mesma duração do padrão do KoreOS; a sessão se renova sozinha com o uso.
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 60,
      // Recuperar a senha derruba todas as sessões: sem isto, quem roubou a sessão
      // seguia dentro depois de a pessoa trocar a senha (B4 do KoreOS).
      revokeSessionsOnPasswordReset: true,
      // As chaves e conexões de agente (mcp_tokens) também caem: elas leem e enviam pelo WhatsApp
      // e valiam para sempre, mesmo depois de a pessoa recuperar a senha (auditoria de 13/12/2026).
      onPasswordReset: async ({ user }) => {
        await revogarConexoesDeAgente(o.db, String(user.id)).catch((err) => o.log?.error({ err: String(err).slice(0, 200) }, "revogar conexões de agente falhou"));
      },
      sendResetPassword: async ({ user, url }) => {
        const para = String(user?.email ?? "").trim();
        if (!para) return;
        const nome = String(user?.name ?? "").trim().split(/\s+/)[0] || "";
        try {
          await o.enviarEmail({
            para,
            assunto: `Redefinir sua senha do ${MARCA.nomeCompleto}`,
            texto: `${nome ? `Oi, ${nome}. ` : ""}Para criar uma senha nova, abra o link abaixo. Ele vale por 1 hora.\n\n${url}\n\nSe não foi você que pediu, ignore este e-mail: sua senha continua a mesma.`,
            html: emailDeSenha(nome, url),
          });
        } catch (err) {
          o.log?.error({ err: String(err).slice(0, 300), para: mascararEmail(para) }, "falha ao enviar o e-mail de senha");
          throw err;
        }
      },
    },
    // Confirmação do e-mail (auditoria do dinheiro, 29/11/2026): não bloqueia o login, mas a isenção
    // de convidado do beta só vale com o e-mail confirmado (cobranca.ts, `convidadoConfirmado`).
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        const para = String(user?.email ?? "").trim();
        if (!para) return;
        const nome = String(user?.name ?? "").trim().split(/\s+/)[0] || "";
        await o
          .enviarEmail({
            para,
            assunto: "Confirme o seu e-mail no KoreOS Teo",
            texto: `${nome ? `Oi, ${nome}. ` : ""}Para confirmar o seu e-mail no KoreOS Teo, abra o link abaixo.

${url}

Se não foi você que criou a conta, ignore este e-mail.`,
            html: emailDeSenha(nome, url, "Para confirmar o seu e-mail no KoreOS Teo, use o botão abaixo.", "Confirmar e-mail"),
          })
          .catch((err) => o.log?.error({ err: String(err).slice(0, 300), para: mascararEmail(para) }, "falha ao enviar o e-mail de confirmação"));
      },
    },
    advanced: {
      // O Better Auth desliga a conferência de origem (CSRF) sozinho quando acha que está
      // em teste (NODE_ENV=test, VITEST). Fixado aqui: um ambiente mal configurado não
      // desliga a proteção, e o teste prova o comportamento de produção.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      cookiePrefix: "teo",
      useSecureCookies: origem.startsWith("https://"),
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for", "x-real-ip"] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 10,
      max: 200,
      customRules: {
        "/get-session": { window: 10, max: 500 },
        "/sign-in/email": { window: 60, max: 15 },
        "/sign-up/email": { window: 60, max: 10 },
        "/request-password-reset": { window: 60, max: 5 },
        "/reset-password": { window: 60, max: 10 },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ROTAS_COM_SENHA_NOVA.has(ctx.path)) {
          const corpo = (ctx.body ?? {}) as { password?: unknown; newPassword?: unknown };
          const senha = corpo.password ?? corpo.newPassword;
          const erro = senha ? conferirSenha(senha) : null;
          if (erro) throw new APIError("BAD_REQUEST", { message: erro });
        }
        if (ctx.path === "/sign-up/email") {
          const email = (ctx.body as { email?: unknown } | undefined)?.email;
          if (!o.cadastroAberto && !cadastroPermitido(email, o.cadastroPermitido)) {
            throw new APIError("FORBIDDEN", {
              message: `O ${MARCA.nomeCompleto} está em beta fechado. Peça um convite para entrar.`,
            });
          }
        }
      }),
      // Trocar a senha logado também derruba as conexões de agente (ver onPasswordReset).
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password") return;
        const id = ctx.context.session?.user?.id ?? (ctx.context.newSession as { user?: { id?: string } } | null)?.user?.id;
        if (id) await revogarConexoesDeAgente(o.db, String(id)).catch((err) => o.log?.error({ err: String(err).slice(0, 200) }, "revogar conexões de agente falhou"));
      }),
    },
  });
}

export type Auth = ReturnType<typeof criarAuth>;

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function emailDeSenha(nome: string, url: string, frase = "Para criar uma senha nova, use o botão abaixo. O link vale por 1 hora.", botao = "Criar senha nova"): string {
  const link = escapar(url);
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f5ee;font-family:Inter,Arial,sans-serif;color:#0b0b0b">
<div style="max-width:480px;margin:32px auto;background:#fff;border-radius:16px;padding:32px">
<p style="font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:${MARCA.cor};margin:0 0 16px">${MARCA.nomeCompleto}</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${nome ? `Oi, ${escapar(nome)}.` : "Oi."} ${escapar(frase)}</p>
<p style="margin:24px 0"><a href="${link}" style="display:inline-block;background:#0b0b0b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">${escapar(botao)}</a></p>
<p style="font-size:13px;line-height:1.5;color:#616456;margin:0">Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.</p>
</div></body></html>`;
}
