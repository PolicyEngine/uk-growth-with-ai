// The site title (Vahid's pick, 12 Dec): the count and year come from the data.
import { describe, expect, it } from 'vitest';
import { PAGE_TITLE } from './labels.js';
import { LATE_YEAR, SCENARIOS } from '@/tabs/ai/surprise.js';

describe('site title', () => {
  it('reads "AI and the UK economy: four paths to <last year>" in lower case', () => {
    expect(SCENARIOS.length).toBe(4);
    expect(PAGE_TITLE).toBe(`AI and the UK economy: four paths to ${LATE_YEAR}`);
  });
});
