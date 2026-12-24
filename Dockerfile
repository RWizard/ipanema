FROM node:24.24.0-alpine
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# Без скриптов: prepare включает сторожа коммита, в образе он не нужен.
RUN npm ci --ignore-scripts
EXPOSE 3095
CMD ["npx", "next", "dev"]
