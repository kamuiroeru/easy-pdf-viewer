import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, lazyPlugins } from "vite-plus";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { networkEnvSchema } from "./src/shared/networkEnv.ts";

const envFile = new URL("./.env", import.meta.url);
const fileEnv = existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {};
const env = networkEnvSchema.parse({ ...fileEnv, ...process.env });
const pwaEnabled = (process.env.EPV_PWA_ENABLED ?? fileEnv.EPV_PWA_ENABLED) === "true";
const devProxy = {
  "^/api(?:/|\\?|$)": `http://127.0.0.1:${env.EPV_DEV_API_PORT ?? 3000}`,
} as const;

const testEnv = parseEnv(readFileSync(new URL("./.env.test", import.meta.url), "utf8"));

const resolve = {
  alias: {
    "@fe": fileURLToPath(new URL("./src/client", import.meta.url)),
    "@be": fileURLToPath(new URL("./src/server", import.meta.url)),
    "@s": fileURLToPath(new URL("./src/shared", import.meta.url)),
  },
};

// https://vite.dev/config/
export default defineConfig({
  root: "src/client",
  resolve,
  server: {
    host: env.EPV_HOST,
    port: env.EPV_PORT,
    strictPort: env.EPV_PORT !== undefined,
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
  plugins: lazyPlugins(() => [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: ["cmaps", "standard_fonts", "wasm", "iccs", "web/images"].map((directory) => ({
        src: fileURLToPath(new URL(`./node_modules/pdfjs-dist/${directory}/*`, import.meta.url)),
        dest: `assets/pdfjs/${directory.split("/").at(-1)}`,
        rename: { stripBase: true },
      })),
    }),
    pwaEnabled && {
      name: "epv-pwa",
      transformIndexHtml: () => [
        {
          tag: "link",
          attrs: {
            rel: "manifest",
            href: "/app.webmanifest",
            crossorigin: "use-credentials",
          },
        },
        {
          tag: "link",
          attrs: { rel: "apple-touch-icon", href: "/pwa-192.png" },
        },
      ],
    },
  ]),
});
