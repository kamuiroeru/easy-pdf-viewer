import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, lazyPlugins, loadEnv } from "vite-plus";
import { networkEnvSchema } from "./src/shared/networkEnv.ts";

const testEnv = parseEnv(readFileSync(new URL("./.env.test", import.meta.url), "utf8"));

const resolve = {
  alias: {
    "@fe": fileURLToPath(new URL("./src/client", import.meta.url)),
    "@be": fileURLToPath(new URL("./src/server", import.meta.url)),
    "@s": fileURLToPath(new URL("./src/shared", import.meta.url)),
  },
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = networkEnvSchema.parse(loadEnv(mode, process.cwd(), "EPV_"));
  const devProxy = {
    "^/api(?:/|\\?|$)": `http://127.0.0.1:${env.EPV_DEV_API_PORT ?? 3000}`,
  } as const;

  return {
    root: "src/client",
    resolve,
    server: {
      host: env.EPV_HOST ?? "127.0.0.1",
      port: env.EPV_PORT ?? 5173,
      proxy: devProxy,
    },
    preview: {
      proxy: devProxy,
    },
    test: {
      root: fileURLToPath(new URL(".", import.meta.url)),
      projects: [
        {
          resolve,
          test: {
            name: "unit",
            env: testEnv,
            environment: "node",
            include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          },
        },
        {
          resolve,
          test: {
            name: "component",
            env: testEnv,
            environment: "jsdom",
            include: ["src/**/*.test.tsx"],
            setupFiles: ["./tests/setup-component.ts"],
          },
        },
      ],
    },
    build: {
      outDir: "../../dist/client",
      emptyOutDir: true,
    },
    fmt: {
      sortTailwindcss: {
        stylesheet: "./src/client/index.css",
      },
    },
    lint: {
      plugins: ["react", "typescript", "oxc"],
      rules: {
        "react/rules-of-hooks": "error",
        "react/only-export-components": [
          "warn",
          {
            allowConstantExport: true,
          },
        ],
        "vite-plus/prefer-vite-plus-imports": "error",
      },
      options: {
        typeAware: true,
        typeCheck: true,
      },
      jsPlugins: [
        {
          name: "vite-plus",
          specifier: "vite-plus/oxlint-plugin",
        },
      ],
    },
    plugins: lazyPlugins(() => [react(), tailwindcss()]),
  };
});
