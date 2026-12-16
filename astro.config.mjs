import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://gr8gray.dev",
  vite: {
    plugins: [tailwindcss()],
  },
});
