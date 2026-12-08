// The build for the home page (languages.robdev.uk): site/ -> dist-home/. See site/Home.jsx.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const here = path => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: here("./site"),
  envDir: here("./"), // the same .env.development / .env.production as the sites (auth and API addresses)
  plugins: [react()],
  base: "./",
  build: { outDir: here("./dist-home"), emptyOutDir: true },
  server: { fs: { allow: [here("./")] } }, // the page imports from ../src
  resolve: { alias: { "@language": here("./site/language.js") } },
});
