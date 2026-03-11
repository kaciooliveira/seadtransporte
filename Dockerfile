# ============================================================
# SEAD Transporte — Dockerfile para produção
# ============================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Instala dependências nativas para better-sqlite3
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Imagem final ----
FROM node:20-alpine AS runner

WORKDIR /app

# Dependências nativas
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci --omit=dev

# Copia código-fonte (server.ts precisa de tsx em runtime)
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/routes ./routes
COPY --from=builder /app/server.ts ./
COPY --from=builder /app/tsconfig.json ./

# Volume para persistência do banco
VOLUME ["/data"]

ENV NODE_ENV=production
ENV DATA_DIR=/data
ENV PORT=3000

EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
