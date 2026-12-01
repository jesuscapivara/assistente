# Construído a partir da raiz do repo (contexto `.`), por causa dos workspaces do npm:
#   docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
RUN npm ci -w api --include-workspace-root=false
COPY apps/api/tsconfig.json ./apps/api/
COPY apps/api/src ./apps/api/src
# --omit=peer: o Better Auth declara Next, React e outros como pares (para as integrações
# dele); a API não usa nenhum, e eles somavam ~450 MB à imagem.
RUN npm run build -w api && npm prune --omit=dev --omit=peer -w api --no-audit --no-fund \
 && mkdir -p apps/api/node_modules

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
# O que o npm não conseguiu subir para a raiz (versões em conflito) fica aqui; o Better
# Auth é um deles.
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY apps/api/scripts ./apps/api/scripts
COPY apps/api/package.json ./apps/api/
WORKDIR /app/apps/api
# Pasta do registro (registro.ts, LOG_PASTA): o volume `logs` do compose herda este dono na criação.
RUN mkdir -p /logs && chown node:node /logs
USER node
EXPOSE 3100
CMD ["node", "dist/index.js"]
