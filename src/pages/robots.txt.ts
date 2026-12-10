import type { APIRoute } from 'astro';
import { PUBLIC_DEPLOY_ENV } from 'astro:env/client';

/** Production allows crawling and points to the sitemap. Every other build disallows everything. */
export const GET: APIRoute = ({ site }) => {
  const body =
    PUBLIC_DEPLOY_ENV === 'production' && site
      ? `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`
      : 'User-agent: *\nDisallow: /\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
