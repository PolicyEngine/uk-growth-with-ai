import { expect, it } from 'vitest';
import { ledger } from './ledger.js';

it('every ledger link is one web address', () => {
  const bad = ledger().map((r) => r.url).filter((u) => u && (/[\s;]/.test(u) || !URL.canParse(u)));
  expect(bad).toEqual([]);
});
