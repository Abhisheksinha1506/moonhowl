# syntax=docker/dockerfile:1
# Builds the v2 application (server + client) from the v2/ directory.

# ---------- Build stage ----------
FROM node:22-alpine AS build
WORKDIR /app

# Install all dependencies (npm workspaces hoist to /app/node_modules)
COPY v2/package.json v2/package-lock.json ./
COPY v2/server/package.json server/
COPY v2/client/package.json client/
RUN npm ci

# Build server (tsc) and client (vite), generate Prisma client
COPY v2/ ./
RUN npm run build --workspace=server \
 && npm run build --workspace=client \
 && npm run db:generate --workspace=server

# ---------- Runtime stage ----------
FROM node:22-alpine AS runtime
WORKDIR /app

# Prisma engines need openssl on alpine
RUN apk add --no-cache openssl

ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/prisma ./server/prisma
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/package.json ./package.json

# SESSION_SECRET and ADMIN_PASSWORD must be provided at runtime.
# Set DATABASE_URL to enable accounts (Postgres); omit for in-memory sessions.
EXPOSE 8081

CMD ["node", "server/dist/index.js"]
