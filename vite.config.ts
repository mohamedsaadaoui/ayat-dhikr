import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const srcRoot = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  root: srcRoot,
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  base: "./",
  resolve: {
    alias: {
      "@": srcRoot,
    },
  },
  build: {
    outDir: fileURLToPath(new URL("./dist", import.meta.url)),
    emptyOutDir: true,
    target: "chrome116",
    sourcemap: false,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        popup: fileURLToPath(new URL("./src/popup.html", import.meta.url)),
        newtab: fileURLToPath(new URL("./src/newtab.html", import.meta.url)),
        options: fileURLToPath(new URL("./src/options.html", import.meta.url)),
        offscreen: fileURLToPath(new URL("./src/offscreen.html", import.meta.url)),
        background: fileURLToPath(new URL("./src/background/index.ts", import.meta.url)),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "background" ? "background.js" : "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
  define: {
    __APP_ROOT__: JSON.stringify(projectRoot),
  },
});
