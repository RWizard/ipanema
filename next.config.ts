import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Иначе next dev сам пишет в репозиторий AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
