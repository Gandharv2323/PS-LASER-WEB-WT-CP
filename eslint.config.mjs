import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Separate stacks (PHP/Laravel, Java, Vite React, Node) with their own tooling.
    "services/**",
    "docs/**",
    // Earlier Vite + React project kept for history; not part of the Next.js app.
    "legacy-vite-react/**",
  ]),
]);

export default eslintConfig;
