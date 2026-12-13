import path from "node:path";
import type { NextConfig } from "next";

// O login mora na API (Better Auth em /api/auth). O web repassa essas chamadas para ela,
// e o navegador só fala com um endereço: cookie do próprio host, sem CORS.
// API_INTERNA é lida no build: no Docker, http://api:3100; no dev, a API local.
const API_INTERNA =
  process.env.API_INTERNA ?? (process.env.NODE_ENV === "production" ? "http://api:3100" : "http://localhost:3100");

// `ui` é código-fonte (JSX e TS) do workspace, sem build próprio: o Next compila.
// `standalone` gera a pasta mínima para a imagem Docker; a raiz do rastreio é a do
// repo, por causa dos workspaces (o servidor sai em .next/standalone/apps/web).
const config: NextConfig = {
  transpilePackages: ["ui"],
  // Não anuncia o framework na resposta (auditoria de 13/12/2026).
  poweredByHeader: false,
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  async rewrites() {
    return [
      { source: "/api/auth/:caminho*", destination: `${API_INTERNA}/api/auth/:caminho*` },
      { source: "/api/teo/:caminho*", destination: `${API_INTERNA}/api/teo/:caminho*` },
      // Links temporários de arquivo (baixar e a página de envio): no Caddy vão direto à API.
      { source: "/t/:caminho*", destination: `${API_INTERNA}/t/:caminho*` },
    ];
  },
  // O painel antigo de quatro abas foi aposentado (28/11/2026): link salvo cai no Agora.
  async redirects() {
    return [{ source: "/painel/:caminho*", destination: "/inicio", permanent: true }];
  },
};

export default config;
