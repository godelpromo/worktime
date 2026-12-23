/**
 * /llms.txt: a short Markdown guide to the site for AI assistants and answer engines
 * (https://llmstxt.org). Built from the same tool list and page copy as the site.
 */
import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';
import { site } from '../config/site';
import { toolPath, tools } from '../config/tools';

export const GET: APIRoute = async ({ site: origin }) => {
  const entries = new Map((await getCollection('tools')).map((entry) => [entry.id, entry]));
  const method = await getEntry('pages', 'how-calculations-work');
  const printable = await getEntry('pages', 'printable-timesheets');
  const guides = await getCollection('guides');
  const url = (path: string) => new URL(path, origin).href;

  const toolLines = tools.map((tool) => {
    const entry = entries.get(tool.slug);
    if (!entry) throw new Error(`Missing content for ${tool.slug}`);
    return `- [${tool.name}](${url(toolPath(tool))}): ${entry.data.description}`;
  });

  const body = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    'Each calculator page explains its method with worked examples, states its limits and answers common questions in plain HTML. Rules shared by every tool:',
    '',
    '- Durations are exact whole minutes. Decimal hours are the minute total divided by 60, rounded once at the end (two places by default, four on request).',
    '- An end time earlier than the start time is an error unless the shift is marked as ending the next day. 12-hour times need AM or PM.',
    '- Times are plain clock differences: no daylight-saving or time-zone adjustment.',
    `- ${site.name} calculates durations only. It does not calculate pay, overtime, tax or employer rounding, and it is not payroll or legal advice.`,
    '- Calculations run in the browser. No account is needed and entries are not sent to a server.',
    '',
    '## Calculators',
    '',
    ...toolLines,
    '',
    '## Method',
    '',
    `- [${method?.data.heading ?? 'How calculations work'}](${url('/how-calculations-work/')}): ${method?.data.description ?? ''}`.trimEnd(),
    `- [Full text of every tool page](${url('/llms-full.txt')}): the method, worked examples, limits and questions for every calculator in one Markdown file.`,
    '',
    '## Guides and printable sheets',
    '',
    `- [${printable?.data.heading ?? 'Printable timesheets'}](${url('/printable-timesheets/')}): ${printable?.data.description ?? ''}`.trimEnd(),
    ...guides.map((guide) => `- [${guide.data.heading}](${url(`/guides/${guide.id}/`)}): ${guide.data.description}`),
    '',
    '## Optional',
    '',
    `- [About](${url('/about/')}): who runs ${site.name} and what it deliberately does not do.`,
    `- [Privacy](${url('/privacy/')})`,
    `- [Contact](${url('/contact/')}): how to report a wrong result.`,
    '',
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
