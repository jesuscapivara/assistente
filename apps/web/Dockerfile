# Construído a partir da raiz do repo (contexto `.`), por causa dos workspaces do npm:
#   docker build -f apps/web/Dockerfile .
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/ui/package.json ./packages/ui/
RUN npm ci -w web -w ui --include-workspace-root=false
COPY packages/ui ./packages/ui
COPY apps/web ./apps/web
ENV NEXT_TELEMETRY_DISABLED=1
# Marca da instância (src/lib/marca.ts): o Next grava as NEXT_PUBLIC_* no código durante o build.
# Vazias, o build sai como o KoreOS Teo de sempre. O compose passa os valores do .env.
ARG NEXT_PUBLIC_MARCA_ID=""
ARG NEXT_PUBLIC_MARCA_NOME=""
ARG NEXT_PUBLIC_MARCA_NOME_COMPLETO=""
ARG NEXT_PUBLIC_MARCA_DESCRICAO=""
ARG NEXT_PUBLIC_MARCA_COR=""
ARG NEXT_PUBLIC_MARCA_COR_ESCURO=""
ARG NEXT_PUBLIC_MARCA_FUNDO=""
ARG NEXT_PUBLIC_MARCA_KOREOS=""
ARG NEXT_PUBLIC_MARCA_SITE=""
ENV NEXT_PUBLIC_MARCA_ID=$NEXT_PUBLIC_MARCA_ID \
    NEXT_PUBLIC_MARCA_NOME=$NEXT_PUBLIC_MARCA_NOME \
    NEXT_PUBLIC_MARCA_NOME_COMPLETO=$NEXT_PUBLIC_MARCA_NOME_COMPLETO \
    NEXT_PUBLIC_MARCA_DESCRICAO=$NEXT_PUBLIC_MARCA_DESCRICAO \
    NEXT_PUBLIC_MARCA_COR=$NEXT_PUBLIC_MARCA_COR \
    NEXT_PUBLIC_MARCA_COR_ESCURO=$NEXT_PUBLIC_MARCA_COR_ESCURO \
    NEXT_PUBLIC_MARCA_FUNDO=$NEXT_PUBLIC_MARCA_FUNDO \
    NEXT_PUBLIC_MARCA_KOREOS=$NEXT_PUBLIC_MARCA_KOREOS \
    NEXT_PUBLIC_MARCA_SITE=$NEXT_PUBLIC_MARCA_SITE
RUN npm run build -w web

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3200 HOSTNAME=0.0.0.0
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
# Ícones, manifesto e o service worker da notificação: o standalone não leva a public.
COPY --from=build /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3200
CMD ["node", "apps/web/server.js"]
