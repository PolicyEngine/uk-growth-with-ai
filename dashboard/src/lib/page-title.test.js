// The site title (Vahid, 14 Dec): "AI and the UK economy", nothing after it.
import { describe, expect, it } from 'vitest';
import { PAGE_TITLE } from './labels.js';

describe('site title', () => {
  it('is "AI and the UK economy"', () => {
    expect(PAGE_TITLE).toBe('AI and the UK economy');
  });
});
