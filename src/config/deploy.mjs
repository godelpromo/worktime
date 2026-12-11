// @ts-check
/**
 * Build-time rules that decide what search engines may index. They live in one plain
 * module so both astro.config.mjs and the unit tests use the same code.
 */

/** Hostnames that are placeholders, local, or platform preview addresses. */
const UNUSABLE_HOST = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost|workers\.dev|pages\.dev)$/i;

/**
 * True when `origin` can be the canonical production origin: https, and a real hostname.
 * @param {string | undefined} origin
 * @returns {boolean}
 */
export function isUsableProductionOrigin(origin) {
  if (!origin) return false;
  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && !UNUSABLE_HOST.test(url.hostname);
}

/**
 * Contents of the Cloudflare static-assets `_headers` file. Non-production builds send
 * `X-Robots-Tag: noindex` on every response; production builds send it only on
 * workers.dev hostnames, so preview URLs of the production Worker stay out of search.
 * @param {{ isProduction: boolean }} options
 * @returns {string}
 */
export function headersFile({ isProduction }) {
  return [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: DENY',
    '  Permissions-Policy: geolocation=(), microphone=(), camera=()',
    ...(isProduction ? [] : ['  X-Robots-Tag: noindex']),
    '',
    // The full-text copy for AI assistants repeats the tool pages; keep it out of search results
    // so the pages themselves rank. Crawlers and assistants can still fetch and read it.
    '/llms-full.txt',
    '  X-Robots-Tag: noindex',
    '',
    '/_astro/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    'https://:worker.:account.workers.dev/*',
    '  X-Robots-Tag: noindex',
    '',
  ].join('\n');
}

/**
 * Production allows crawling and points to the sitemap. Every other build disallows everything.
 * @param {{ isProduction: boolean, site: string | URL | undefined }} options
 * @returns {string}
 */
export function robotsTxt({ isProduction, site }) {
  if (!isProduction || !site) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`;
}
