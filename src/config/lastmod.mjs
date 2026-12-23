// @ts-check
/**
 * Last-modified dates for the sitemap, read from the `updated:` line of each Markdown
 * page's front matter. It is plain Node so astro.config.mjs can use it at build time
 * (the content collections are not available there).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Maps a site path ("/work-hours-calculator/") to its `updated` date (YYYY-MM-DD).
 * Tool pages live at /<slug>/, as do the long-form pages. The home page takes the
 * newest date of all, since it lists every tool, and /guides/ the newest of the guides.
 * @param {string} contentDir absolute path of src/content
 * @returns {Map<string, string>}
 */
export function contentLastModified(contentDir) {
  /** @type {Map<string, string>} */
  const dates = new Map();
  for (const [folder, prefix] of Object.entries({ tools: '/', pages: '/', guides: '/guides/' })) {
    const dir = join(contentDir, folder);
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.md'))) {
      const text = readFileSync(join(dir, file), 'utf8');
      const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
      const updated = /^updated:\s*['"]?(\d{4}-\d{2}-\d{2})['"]?\s*$/m.exec(frontMatter)?.[1];
      if (!updated) throw new Error(`src/content/${folder}/${file} needs an "updated: YYYY-MM-DD" line in its front matter.`);
      dates.set(`${prefix}${file.replace(/\.md$/, '')}/`, updated);
    }
  }
  const newestGuide = [...dates].filter(([path]) => path.startsWith('/guides/')).map(([, date]) => date).sort().at(-1);
  if (newestGuide) dates.set('/guides/', newestGuide);
  const newest = [...dates.values()].sort().at(-1);
  if (newest) dates.set('/', newest);
  return dates;
}
