/**
 * Reads the question-and-answer and step sections out of a tool page's Markdown, so the
 * structured data is built from exactly the text that is visible on the page.
 */

export interface QuestionAnswer {
  question: string;
  answer: string;
}

/** Markdown inline syntax reduced to plain text: links keep their text, emphasis and code marks go. */
export function toPlainText(markdown: string): string {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/\*(\S(?:.*?\S)?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The lines under a `## heading`, up to the next `## ` heading or the end. Null when the heading is absent. */
export function section(markdown: string, heading: string): string | null {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

/** Each `### question` under "## Common questions" with the paragraphs beneath it as the answer. */
export function extractQuestions(markdown: string, heading = 'Common questions'): QuestionAnswer[] {
  const body = section(markdown, heading);
  if (body === null) return [];
  return body
    .split(/^###\s+/m)
    .slice(1)
    .map((block) => {
      const [first = '', ...rest] = block.split(/\r?\n/);
      return { question: toPlainText(first), answer: toPlainText(rest.join('\n')) };
    })
    .filter((item) => item.question !== '' && item.answer !== '');
}

/**
 * The numbered list items under "## How to use it", as plain text. A bulleted list there
 * describes alternatives rather than a sequence, so it gives no steps.
 */
export function extractSteps(markdown: string, heading = 'How to use it'): string[] {
  const body = section(markdown, heading);
  if (body === null) return [];
  return body
    .split(/\r?\n/)
    .map((line) => /^\s*\d+\.\s+(.*)$/.exec(line)?.[1])
    .filter((item): item is string => item !== undefined)
    .map(toPlainText)
    .filter((item) => item !== '');
}
