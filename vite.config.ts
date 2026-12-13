import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import process from "node:process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

/**
 * public/local-models holds Julian's local 3D model for the browser preview. It is
 * licensed for his own use only, so it must never end up in a build: Vite copies
 * public/ into dist, and this removes the copy again.
 */
function dropLocalModels(): Plugin {
  return {
    name: "drop-local-models",
    apply: "build",
    closeBundle() {
      rmSync(resolve(import.meta.dirname, "dist", "local-models"), {
        recursive: true,
        force: true,
      });
    },
  };
}

const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), dropLocalModels()],

  // Pre-bundle every dependency at server start. Without this, Vite discovers the
  // 3D imports only when the lazy viewer loads, re-optimises mid-session, and on
  // Windows that can hang (deps_temp without _metadata.json) so the view never loads.
  optimizeDeps: {
    include: [
      "react",
      "react-dom/client",
      "react/jsx-dev-runtime",
      "i18next",
      "react-i18next",
      "zustand",
      "@tauri-apps/api/core",
      "@tauri-apps/plugin-sql",
      "three",
      "@react-three/fiber",
      "@react-three/drei",
      "three/examples/jsm/loaders/GLTFLoader.js",
    ],
  },

  // Tauri-specific options:
  // 1. do not clear the screen so Rust errors stay visible
  clearScreen: false,
  // 2. Tauri expects this fixed port
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    // 3. do not watch the Rust folder
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
