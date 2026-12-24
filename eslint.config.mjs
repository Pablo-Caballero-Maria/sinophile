import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([".vercel/**", "coverage/**", "src/generated/**", "test-results/**", "playwright-report/**"]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    // Las reglas clásicas de los hooks, que Preact comparte; las del compilador de React no le aplican.
    rules: { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn" },
  },
  {
    rules: {
      // Lo que se recibe y no se usa se llama «_».
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // TypeScript ya avisa de lo que no existe.
      "no-undef": "off",
    },
  },
  // El formato lo decide Prettier: fuera las reglas de ESLint que chocarían con él.
  prettier,
]);
