import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://chaimagharbi.com",
  // writes sitemap-index.xml at build: the list of pages search engines should read
  integrations: [sitemap()],
});
