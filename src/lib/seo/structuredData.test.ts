import { describe, expect, it } from 'vitest';
import { contentLastModified } from '../../config/lastmod.mjs';
import { displayDate, faqNode, howToNode, isoDate, jsonLdScript, organizationNode, toolNodes, websiteNode } from './structuredData';

const origin = new URL('https://hourtidy.com');
const identity = { name: 'HourTidy', description: 'Calculators.', email: 'hello@hourtidy.com' };

describe('structured data', () => {
  it('links the website to its publisher', () => {
    expect(websiteNode(identity, origin).publisher).toEqual({ '@id': 'https://hourtidy.com/#organization' });
    expect(organizationNode(identity, origin)).toMatchObject({ '@id': 'https://hourtidy.com/#organization', logo: 'https://hourtidy.com/logo.png' });
    expect(organizationNode({ ...identity, email: null }, origin)).not.toHaveProperty('email');
  });

  it('describes a tool as a free web application with no ratings', () => {
    const [page, app] = toolNodes(
      { name: 'Work Hours Calculator', description: 'd', url: 'https://hourtidy.com/work-hours-calculator/', updated: new Date('2026-12-11') },
      origin,
    );
    expect(page).toMatchObject({ '@type': 'WebPage', dateModified: '2026-12-11', mainEntity: { '@id': 'https://hourtidy.com/work-hours-calculator/#app' } });
    expect(app).toMatchObject({ '@type': 'WebApplication', isAccessibleForFree: true, offers: { price: '0' } });
    expect(app).not.toHaveProperty('aggregateRating');
  });

  it('skips empty FAQ and one-step HowTo nodes', () => {
    expect(faqNode([], 'u')).toBeNull();
    expect(howToNode('n', ['one'], 'u')).toBeNull();
    expect(howToNode('n', ['one', 'two'], 'u')).toMatchObject({ step: [{ position: 1, text: 'one' }, { position: 2 }] });
  });

  it('cannot close its own script element', () => {
    expect(jsonLdScript([{ text: '</script><b>' }])).not.toContain('</');
    expect(JSON.parse(jsonLdScript([{ text: '</script>' }]))['@graph'][0].text).toBe('</script>');
  });

  it('formats dates in UTC', () => {
    expect(isoDate(new Date('2026-12-11'))).toBe('2026-12-11');
    expect(displayDate(new Date('2026-12-11'))).toBe('December 11, 2026');
  });
});

describe('sitemap lastmod', () => {
  it('has a date for every tool page, the method page and the home page', () => {
    const dates = contentLastModified(new URL('../../content', import.meta.url).pathname);
    for (const path of ['/', '/work-hours-calculator/', '/time-duration-calculator/', '/how-calculations-work/']) {
      expect(dates.get(path), path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
