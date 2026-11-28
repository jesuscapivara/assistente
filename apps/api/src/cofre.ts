import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

/**
 * Segredos de cada assistente guardados no banco (senha do Postgres dele, token da
 * instância, token do webhook), cifrados com AES-256-GCM. A chave é derivada do
 * BETTER_AUTH_SECRET: quem lê só o banco (um backup vazado, por exemplo) não tem os tokens.
 */
export function criarCofre(segredo: string) {
  const chave = Buffer.from(hkdfSync("sha256", segredo, "koreos-teo", "segredos-dos-assistentes", 32));
  return {
    /** Segredo estável derivado de um rótulo (ex.: o token do MCP de cada assistente). */
    derivar(rotulo: string): string {
      return createHmac("sha256", chave).update(rotulo).digest("hex");
    },
    cifrar(texto: string): string {
      const iv = randomBytes(12);
      const c = createCipheriv("aes-256-gcm", chave, iv);
      const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
      return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), dados.toString("base64")].join(".");
    },
    decifrar(guardado: string): string {
      const [versao, iv, tag, dados] = guardado.split(".");
      if (versao !== "v1" || !iv || !tag || !dados) throw new Error("segredo em formato desconhecido");
      const d = createDecipheriv("aes-256-gcm", chave, Buffer.from(iv, "base64"));
      d.setAuthTag(Buffer.from(tag, "base64"));
      return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
    },
  };
}

export type Cofre = ReturnType<typeof criarCofre>;
