import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["src/**/*.test.{ts,tsx}"], globalSetup: "./vitest.global-setup.ts", testTimeout: 20_000 },
});
