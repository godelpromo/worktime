/**
 * schema.org nodes for the JSON-LD block every page carries. Everything here describes
 * what is visible on the page; nothing claims ratings, reviews or prices that do not exist.
 * Google shows FAQ and HowTo rich results only for a few kinds of site, so these are not
 * expected to change how results look there. Other search and answer engines read them.
 */
import type { QuestionAnswer } from './markdown';

export type JsonLdNode = Record<string, unknown>;

export interface SiteIdentity {
  name: string;
  description: string;
  email: string | null;
  /** The person who runs the site when there is no company behind it; shown as the brand's founder. */
  founder?: string | null;
}

export const organizationId = (origin: URL) => new URL('/#organization', origin).href;
export const websiteId = (origin: URL) => new URL('/#website', origin).href;

export function organizationNode(site: SiteIdentity, origin: URL): JsonLdNode {
  return {
    '@type': 'Organization',
    '@id': organizationId(origin),
    name: site.name,
    url: new URL('/', origin).href,
    logo: new URL('/logo.png', origin).href,
    ...(site.email ? { email: site.email } : {}),
    ...(site.founder ? { founder: { '@type': 'Person', name: site.founder } } : {}),
  };
}

export function websiteNode(site: SiteIdentity, origin: URL): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': websiteId(origin),
    name: site.name,
    url: new URL('/', origin).href,
    description: site.description,
    inLanguage: 'en',
    publisher: { '@id': organizationId(origin) },
  };
}

export interface ToolPageInput {
  name: string;
  description: string;
  url: string;
  updated: Date;
}

/**
 * The calculator page with its modified date. There is deliberately no SoftwareApplication or
 * WebApplication node: Google treats those as Software App items that need ratings or reviews,
 * and this site has neither, so they would show as errors in Search Console.
 */
export function toolNodes(tool: ToolPageInput, origin: URL): JsonLdNode[] {
  return [
    {
      '@type': 'WebPage',
      '@id': `${tool.url}#webpage`,
      url: tool.url,
      name: tool.name,
      description: tool.description,
      inLanguage: 'en',
      isPartOf: { '@id': websiteId(origin) },
      publisher: { '@id': organizationId(origin) },
      dateModified: isoDate(tool.updated),
    },
  ];
}

/** A guide. It is attributed to the site, because the guides carry no personal byline. */
export function articleNode(page: ToolPageInput, origin: URL): JsonLdNode {
  return {
    '@type': 'Article',
    '@id': `${page.url}#article`,
    mainEntityOfPage: page.url,
    headline: page.name,
    description: page.description,
    inLanguage: 'en',
    author: { '@id': organizationId(origin) },
    publisher: { '@id': organizationId(origin) },
    dateModified: isoDate(page.updated),
  };
}

export function faqNode(questions: QuestionAnswer[], pageUrl: string): JsonLdNode | null {
  if (questions.length === 0) return null;
  return {
    '@type': 'FAQPage',
    '@id': `${pageUrl}#faq`,
    mainEntity: questions.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function howToNode(name: string, steps: string[], pageUrl: string): JsonLdNode | null {
  if (steps.length < 2) return null;
  return {
    '@type': 'HowTo',
    '@id': `${pageUrl}#how-to`,
    name,
    step: steps.map((text, index) => ({ '@type': 'HowToStep', position: index + 1, text })),
  };
}

export function breadcrumbNode(trail: { name: string; path: string }[], origin: URL): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: new URL(crumb.path, origin).href,
    })),
  };
}

/** One JSON-LD document. `<` is escaped so page text can never close the script element. */
export function jsonLdScript(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}

/** YYYY-MM-DD in UTC, which is how the content dates are written. */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "December 11, 2026", read in UTC so the shown day matches the content date. */
export function displayDate(date: Date): string {
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
