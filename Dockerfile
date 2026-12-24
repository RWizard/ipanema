FROM node:24.24.0-alpine AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# Без скриптов: prepare включает сторожа коммита, в образе он не нужен.
RUN npm ci --ignore-scripts

# Стенд (compose.yaml): исходники берутся с диска.
FROM deps AS dev
EXPOSE 3095
CMD ["npx", "next", "dev"]

FROM deps AS build
COPY . .
RUN npm run build

# Прод: только то, что нужно собранному приложению.
FROM node:24.24.0-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3095 HOSTNAME=0.0.0.0
LABEL app=ipanema
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Миграции приложение применяет само при запуске.
COPY --from=build /app/drizzle ./drizzle
USER node
EXPOSE 3095
HEALTHCHECK --interval=10s --timeout=6s --start-period=30s CMD wget -qO /dev/null http://127.0.0.1:3095/api/health
CMD ["node", "server.js"]
