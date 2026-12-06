import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import tailwindcss from "tailwindcss";

const target = process.env.ROOM_SERVER_ORIGIN ?? "http://127.0.0.1:3001";
const proxy = { "/room": target, "/live": { target, ws: true } };

export default defineConfig({
  server: { proxy },
  preview: { proxy },
  root: fileURLToPath(new URL(".", import.meta.url)),
  esbuild: { jsx: "automatic" },
  css: {
    postcss: {
      plugins: [tailwindcss({
        content: [fileURLToPath(new URL("./index.html", import.meta.url)), fileURLToPath(new URL("./src/**/*.{ts,tsx}", import.meta.url))],
      })],
    },
  },
  build: { outDir: fileURLToPath(new URL("../dist/web", import.meta.url)), emptyOutDir: true },
});
