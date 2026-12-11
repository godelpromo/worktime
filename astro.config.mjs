// @ts-check
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';
import { headersFile, isUsableProductionOrigin } from './src/config/deploy.mjs';
import { contentLastModified } from './src/config/lastmod.mjs';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

/** "production" only for the real public site. Everything else is treated as a preview. */
const deployEnv = env.PUBLIC_DEPLOY_ENV ?? 'preview';
const isProduction = deployEnv === 'production';
const PLACEHOLDER_SITE = 'https://example.com';
const site = env.SITE_URL ?? PLACEHOLDER_SITE;
/** Sitemap lastmod dates from the Markdown front matter; pages without one (policies, contact) are listed without a date. */
const lastModified = contentLastModified(fileURLToPath(new URL('./src/content', import.meta.url)));

if (isProduction && !isUsableProductionOrigin(env.SITE_URL)) {
  throw new Error(
    'PUBLIC_DEPLOY_ENV=production requires SITE_URL to be the final https:// origin (not an example, local, or workers.dev address), so canonical URLs and the sitemap use the real domain.',
  );
}

/**
 * Writes the Cloudflare static-assets `_headers` file (see src/config/deploy.mjs).
 * @returns {import('astro').AstroIntegration}
 */
function cloudflareHeaders() {
  return {
    name: 'cloudflare-headers',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        await writeFile(fileURLToPath(new URL('_headers', dir)), headersFile({ isProduction }));
      },
    },
  };
}

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    react(),
    sitemap({
      filter: (page) => !new URL(page).pathname.startsWith('/404'),
      serialize: (item) => {
        const updated = lastModified.get(new URL(item.url).pathname);
        return updated ? { ...item, lastmod: updated } : item;
      },
    }),
    cloudflareHeaders(),
  ],
  env: {
    schema: {
      PUBLIC_DEPLOY_ENV: envField.enum({
        context: 'client',
        access: 'public',
        values: ['production', 'preview', 'development'],
        default: 'preview',
      }),
      PUBLIC_ADS_ENABLED: envField.boolean({ context: 'client', access: 'public', default: false }),
      PUBLIC_ADS_CONSENT_CONFIRMED: envField.boolean({ context: 'client', access: 'public', default: false }),
      PUBLIC_ADSENSE_CLIENT: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_ADSENSE_SLOT_BELOW_TOOL: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_ADSENSE_SLOT_IN_CONTENT: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_GA4_MEASUREMENT_ID: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
});
