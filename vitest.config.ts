import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Node para la lógica y la API; los tests de componentes piden jsdom (`// @vitest-environment jsdom`)
    // y usan Testing Library (vitest.setup.ts).
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      // La cobertura mide la lógica y la API, no las páginas ni los componentes.
      include: ["src/lib/**/*.ts", "src/server/**/*.ts", "scripts/**/*.ts"],
      // Lo que solo se ejecuta en un navegador: e2e/offline.spec.ts, e2e/diccionario.spec.ts.
      exclude: ["**/*.test.ts", "src/generated/**", "scripts/serve.ts"],
      reporter: ["text-summary", "json-summary", "lcov", "html"],
    },
  },
});
