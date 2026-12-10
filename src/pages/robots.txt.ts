import type { APIRoute } from 'astro';
import { PUBLIC_DEPLOY_ENV } from 'astro:env/client';
import { robotsTxt } from '../config/deploy.mjs';

export const GET: APIRoute = ({ site }) =>
  new Response(robotsTxt({ isProduction: PUBLIC_DEPLOY_ENV === 'production', site }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
