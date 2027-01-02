import { defineConfig, type Plugin } from "vite-plus";

const PORT = Number(process.env.PORT ?? 47130);

/** Where the page will live: `SITE_URL`, or the project's own address when Vercel builds it. Undefined until there is one. */
function siteUrl({ SITE_URL, VERCEL_PROJECT_PRODUCTION_URL }: NodeJS.ProcessEnv): URL | undefined {
  const address = SITE_URL || (VERCEL_PROJECT_PRODUCTION_URL && `https://${VERCEL_PROJECT_PRODUCTION_URL}`);
  return address ? new URL(address) : undefined;
}

/** Link previews need whole addresses, which the document itself can't know. */
const linkPreview = (site = siteUrl(process.env)): Plugin => ({
  name: "zoomies-link-preview",
  transformIndexHtml: () =>
    site
      ? [
          { tag: "link", attrs: { rel: "canonical", href: site.href } },
          { tag: "meta", attrs: { property: "og:url", content: site.href } },
          { tag: "meta", attrs: { property: "og:image", content: new URL("social.png", site).href } },
        ]
      : [],
});

export default defineConfig({
  // Relative addresses, so the page also works from a folder of a site.
  base: "./",
  plugins: [linkPreview()],
  server: { host: "127.0.0.1", port: PORT, strictPort: true },
  preview: { host: "127.0.0.1", port: PORT, strictPort: true },
});
