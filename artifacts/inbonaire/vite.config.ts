import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import themePlugin from "@replit/vite-plugin-shadcn-theme-json";
import { botMetaPlugin } from "./bot-meta-plugin";
import { sentryVitePlugin } from "@sentry/vite-plugin";

const rawPort = process.env.PORT;

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH;

if (!basePath) {
  throw new Error(
    "BASE_PATH environment variable is required but was not provided.",
  );
}

// Sentry DSN is read at build time and injected as a global constant so the
// frontend can use it without exposing it via VITE_ prefix env vars.
const sentryDsn = process.env.SENTRY_DSN ?? "";

// Sentry Vite plugin: uploads source maps to Sentry on production builds.
// Requires SENTRY_AUTH_TOKEN, SENTRY_ORG, and SENTRY_PROJECT env vars.
// No-ops when auth token is absent (dev builds, CI without credentials).
const sentryPlugin =
  process.env.NODE_ENV === "production" && process.env.SENTRY_AUTH_TOKEN
    ? sentryVitePlugin({
        org:     process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
        sourcemaps: {
          // Ensure source maps are not publicly accessible after upload
          filesToDeleteAfterUpload: ["dist/public/**/*.map"],
        },
      })
    : null;

export default defineConfig({
  base: basePath,
  // Inject SENTRY_DSN as a compile-time constant accessible in frontend code.
  define: {
    __SENTRY_DSN__: JSON.stringify(sentryDsn),
  },
  plugins: [
    react(),
    themePlugin(),
    runtimeErrorOverlay(),
    botMetaPlugin(8080),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
    ...(sentryPlugin ? [sentryPlugin] : []),
  ],
  css: {
    postcss: {
      plugins: [
        (await import("autoprefixer")).default(),
        (await import("tailwindcss")).default(),
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
      "@shared": path.resolve(import.meta.dirname, "src", "shared"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // Source maps required for Sentry to resolve minified stack traces
    sourcemap: !!sentryPlugin,
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: false,
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
