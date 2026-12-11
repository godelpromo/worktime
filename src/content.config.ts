import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Page copy for each calculator: examples, method, limits and common questions. */
const tools = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tools' }),
  schema: z.object({
    /** <title> text, without the site name. 49 leaves room for " | HourTidy" within the 60 characters search results show. */
    title: z.string().max(49),
    /** Visible H1. */
    heading: z.string(),
    /** Meta description. */
    description: z.string().min(70).max(160),
    /** Date the page content last changed (YYYY-MM-DD). Shown on the page and used as the sitemap lastmod. */
    updated: z.coerce.date(),
    /** One or two sentences under the H1, above the calculator. */
    intro: z.string(),
    /** Slugs of the tools to link as the next task. */
    related: z.array(z.string()).min(1),
  }),
});

/** Long-form supporting pages written in Markdown. */
const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string().max(49),
    heading: z.string(),
    description: z.string().min(70).max(160),
    /** Date the page content last changed (YYYY-MM-DD). Shown on the page and used as the sitemap lastmod. */
    updated: z.coerce.date(),
  }),
});

export const collections = { tools, pages };
