import { describe, expect, it } from 'vitest';
import { headersFile, isUsableProductionOrigin, robotsTxt } from './deploy.mjs';

describe('isUsableProductionOrigin', () => {
  it.each(['https://worktimetools.com', 'https://www.myexample.com', 'https://hours.example-tools.io'])('accepts %s', (origin) => {
    expect(isUsableProductionOrigin(origin)).toBe(true);
  });

  it.each([
    undefined,
    '',
    'not a url',
    'http://worktimetools.com',
    'https://example.com',
    'https://www.example.com',
    'https://example.org',
    'https://your-domain.example',
    'https://site.test',
    'https://thing.invalid',
    'https://localhost',
    'https://localhost:4321',
    'https://my-worker.account.workers.dev',
    'https://abc.pages.dev',
  ])('rejects %j', (origin) => {
    expect(isUsableProductionOrigin(origin)).toBe(false);
  });
});

describe('headersFile', () => {
  it('previews send noindex on every response', () => {
    const lines = headersFile({ isProduction: false }).split('\n');
    const global = lines.slice(lines.indexOf('/*') + 1, lines.indexOf('', lines.indexOf('/*')));
    expect(global).toContain('  X-Robots-Tag: noindex');
    expect(global).toContain('  X-Content-Type-Options: nosniff');
  });

  it('production keeps the llms-full.txt copy out of search results', () => {
    expect(headersFile({ isProduction: true })).toContain('/llms-full.txt\n  X-Robots-Tag: noindex\n');
  });

  it('production sends noindex on workers.dev hostnames but not on pages', () => {
    const text = headersFile({ isProduction: true });
    const lines = text.split('\n');
    const global = lines.slice(lines.indexOf('/*') + 1, lines.indexOf('', lines.indexOf('/*')));
    expect(global).not.toContain('  X-Robots-Tag: noindex');
    expect(global).toContain('  X-Content-Type-Options: nosniff');
    expect(text).toContain('https://:worker.:account.workers.dev/*\n  X-Robots-Tag: noindex\n');
  });

  it('caches fingerprinted assets for a year in every build', () => {
    for (const isProduction of [true, false]) {
      expect(headersFile({ isProduction })).toContain('/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n');
    }
  });
});

describe('robotsTxt', () => {
  it('production allows crawling and names the sitemap on the real origin', () => {
    expect(robotsTxt({ isProduction: true, site: 'https://worktimetools.com' })).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://worktimetools.com/sitemap-index.xml\n',
    );
  });

  it('every other build disallows everything', () => {
    expect(robotsTxt({ isProduction: false, site: 'https://example.com' })).toBe('User-agent: *\nDisallow: /\n');
    expect(robotsTxt({ isProduction: true, site: undefined })).toBe('User-agent: *\nDisallow: /\n');
  });
});
