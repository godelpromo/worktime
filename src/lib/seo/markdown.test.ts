import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractQuestions, extractSteps, toPlainText } from './markdown';

const sample = `Intro.

## How to use it

1. Choose **12-hour** entry.
2. Type \`930\` for 9:30. See the [converter](/decimal-hours-converter/).

## Common questions

### Does it *round*?

No. It keeps exact minutes.

More detail here.

### Second?

Yes.

## Later section

### Not a question
Ignored.
`;

describe('toPlainText', () => {
  it('keeps link text and drops emphasis and code marks', () => {
    expect(toPlainText('See the [converter](/x/), **bold**, *italic* and `930`.')).toBe('See the converter, bold, italic and 930.');
  });

  it('leaves a lone asterisk or multiplication sign alone', () => {
    expect(toPlainText('1.25 × 60 = 75 and 2 * 3')).toBe('1.25 × 60 = 75 and 2 * 3');
  });
});

describe('extractQuestions', () => {
  it('reads each ### question and its paragraphs, stopping at the next ## section', () => {
    expect(extractQuestions(sample)).toEqual([
      { question: 'Does it round?', answer: 'No. It keeps exact minutes. More detail here.' },
      { question: 'Second?', answer: 'Yes.' },
    ]);
  });

  it('returns nothing when the section is missing', () => {
    expect(extractQuestions('## Other\n\n### Q\n\nA')).toEqual([]);
  });
});

describe('extractSteps', () => {
  it('reads numbered items as plain text and ignores bullets, which are alternatives', () => {
    expect(extractSteps(sample)).toEqual(['Choose 12-hour entry.', 'Type 930 for 9:30. See the converter.']);
    expect(extractSteps('## How to use it\n\n- **One:** a\n- Two\n')).toEqual([]);
  });
});

describe('every tool page', () => {
  const dir = new URL('../../content/tools/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.md'))) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    it(`${file} has three or more questions, and steps when its instructions are numbered`, () => {
      if (/^## How to use it\s+1\. /m.test(text)) expect(extractSteps(text).length).toBeGreaterThanOrEqual(2);
      const questions = extractQuestions(text);
      expect(questions.length).toBeGreaterThanOrEqual(3);
      for (const item of questions) {
        expect(item.question).toMatch(/\?$/);
        expect(item.answer).not.toMatch(/[[\]`]|\*\*/);
      }
    });
  }
});
