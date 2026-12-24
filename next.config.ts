import type { NextConfig } from "next";

// Стенд, открытый через туннель: без этого Next не отдаёт своё живое обновление чужому адресу.
const devHost = process.env.DEV_HOST;

const config: NextConfig = {
  poweredByHeader: false,
  // Прод-образ несёт только нужное приложению.
  output: "standalone",
  allowedDevOrigins: devHost ? [devHost] : [],
  // Иначе next dev сам пишет в репозиторий AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
