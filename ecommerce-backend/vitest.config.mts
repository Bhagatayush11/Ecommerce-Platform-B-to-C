import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    setupFiles: ["./tests/setup/vitest.setup.ts"],
    clearMocks: true,
    restoreMocks: true,
    fileParallelism: false,
    testTimeout: 10_000,
    coverage: {
      provider: "v8",
      include: [
        "src/modules/auth/**/*.ts",
        "src/modules/users/**/*.ts",
        "src/modules/categories/**/*.ts",
      ],
      exclude: ["**/*.routes.ts", "**/*.dto.ts", "**/*.validation.ts"],
    },
  },
});
