import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Page copy for each calculator: examples, method, limits and common questions. */
const tools = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tools' }),
  schema: z.object({
    /** <title> text, without the site name. */
    title: z.string().max(60),
    /** Visible H1. */
    heading: z.string(),
    /** Meta description. */
    description: z.string().min(70).max(160),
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
    title: z.string().max(60),
    heading: z.string(),
    description: z.string().min(70).max(160),
  }),
});

export const collections = { tools, pages };
