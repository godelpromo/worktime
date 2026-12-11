/**
 * /llms-full.txt: the explanatory copy of every calculator page and the method page in
 * one Markdown file, for AI assistants that want the full text rather than a link list.
 */
import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';
import { site } from '../config/site';
import { toolPath, tools } from '../config/tools';

/** Moves Markdown headings down one level, so each page's "##" sections sit under its "##" title. */
const demote = (markdown: string) => markdown.replace(/^(#{1,5}) /gm, '#$1 ');

export const GET: APIRoute = async ({ site: origin }) => {
  const entries = new Map((await getCollection('tools')).map((entry) => [entry.id, entry]));
  const method = await getEntry('pages', 'how-calculations-work');
  const url = (path: string) => new URL(path, origin).href;
  // Site-relative links in the copy become absolute, so they still work outside the site.
  const absolute = (markdown: string) => markdown.replace(/\]\((\/[^)\s]*)\)/g, (_, path: string) => `](${url(path)})`);

  const sections = tools.map((tool) => {
    const entry = entries.get(tool.slug);
    if (!entry) throw new Error(`Missing content for ${tool.slug}`);
    return [`## ${tool.name}`, '', `URL: ${url(toolPath(tool))}`, '', entry.data.intro, '', absolute(demote(entry.body ?? '')).trim()].join('\n');
  });
  if (method) {
    sections.push([`## ${method.data.heading}`, '', `URL: ${url('/how-calculations-work/')}`, '', absolute(demote(method.body ?? '')).trim()].join('\n'));
  }

  const body = [`# ${site.name}`, '', `> ${site.description}`, '', ...sections.flatMap((text) => [text, '']), ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
