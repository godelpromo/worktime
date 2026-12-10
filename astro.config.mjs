// @ts-check
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

/** "production" only for the real public site. Everything else is treated as a preview. */
const deployEnv = env.PUBLIC_DEPLOY_ENV ?? 'preview';
const isProduction = deployEnv === 'production';
const PLACEHOLDER_SITE = 'https://example.com';
const site = env.SITE_URL ?? PLACEHOLDER_SITE;

if (isProduction && (!env.SITE_URL || new URL(site).hostname.endsWith('example.com') || !site.startsWith('https://'))) {
  throw new Error(
    'PUBLIC_DEPLOY_ENV=production requires SITE_URL to be the final https:// origin, so canonical URLs and the sitemap use the real domain.',
  );
}

/**
 * Writes the Cloudflare static-assets `_headers` file. Non-production builds send
 * `X-Robots-Tag: noindex` on every response; production builds send it only on
 * workers.dev hostnames, so preview URLs of the production Worker stay out of search.
 * @returns {import('astro').AstroIntegration}
 */
function cloudflareHeaders() {
  return {
    name: 'cloudflare-headers',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const lines = [
          '/*',
          '  X-Content-Type-Options: nosniff',
          '  Referrer-Policy: strict-origin-when-cross-origin',
          '  X-Frame-Options: DENY',
          '  Permissions-Policy: geolocation=(), microphone=(), camera=()',
          ...(isProduction ? [] : ['  X-Robots-Tag: noindex']),
          '',
          '/_astro/*',
          '  Cache-Control: public, max-age=31536000, immutable',
          '',
          'https://:worker.:account.workers.dev/*',
          '  X-Robots-Tag: noindex',
          '',
        ];
        await writeFile(fileURLToPath(new URL('_headers', dir)), lines.join('\n'));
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
    sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/404') }),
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
      PUBLIC_ADSENSE_CLIENT: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_ADSENSE_SLOT_BELOW_TOOL: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_ADSENSE_SLOT_IN_CONTENT: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
});
