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
    expect(organizationNode(identity, origin)).not.toHaveProperty('founder');
    expect(organizationNode({ ...identity, founder: 'Justin Felt' }, origin).founder).toEqual({ '@type': 'Person', name: 'Justin Felt' });
  });

  it('describes a tool page with its date and no software or rating claims', () => {
    const nodes = toolNodes(
      { name: 'Work Hours Calculator', description: 'd', url: 'https://hourtidy.com/work-hours-calculator/', updated: new Date('2026-12-11') },
      origin,
    );
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({ '@type': 'WebPage', dateModified: '2026-12-11', isPartOf: { '@id': 'https://hourtidy.com/#website' } });
    expect(JSON.stringify(nodes)).not.toMatch(/Application|aggregateRating|review/);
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
