/// <reference types="vitest/config" />
import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    VitePWA({
      // Updates are applied when the user accepts the in-app prompt, never mid-workout.
      registerType: "prompt",
      injectRegister: false,
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        id: "/",
        name: "FitTune",
        short_name: "FitTune",
        description: "Log workouts, track activities and see your progress.",
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        theme_color: "#0a0a0a",
        background_color: "#0a0a0a",
        categories: ["health", "fitness", "sports"],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
        globIgnores: ["**/anatomy-viewer-*.js", "**/draco_*.js", "**/ocr/**", "**/nutrition-ocr-*.js", "**/recognize.worker-*.js"],
        navigateFallback: "/index.html",
        cleanupOutdatedCaches: true,
        // API responses are cached by TanStack Query (per user), never by the service worker. The
        // exception is exercise pictures: public and unchanging. Private photos are cached by the app
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/exercise-media\/[^/]+\/file$/.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "fittune.exercise-media",
              expiration: { maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  // Fixed, uncommon ports and a named host so FitTune never collides with other local apps on
  // 3000, 5173 or 8080; strictPort fails loudly instead of silently moving to another port
  server: { port: 4734, strictPort: true, allowedHosts: ["fittune.local"] },
  preview: { port: 4734, strictPort: true, allowedHosts: ["fittune.local"] },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
