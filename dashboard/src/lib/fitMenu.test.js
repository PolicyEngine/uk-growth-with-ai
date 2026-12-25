import { describe, expect, it } from 'vitest';
import { fitMenu } from './fitMenu.js';

const at = (top) => ({ top, bottom: top + 30 });

describe('fitMenu', () => {
  it('opens below when the menu fits there', () => {
    expect(fitMenu(at(100), 330, 664)).toEqual({ above: false, max: null });
  });
  it('opens above near the foot of the screen', () => {
    expect(fitMenu(at(600), 330, 664)).toEqual({ above: true, max: null });
  });
  it('is no taller than the room when neither side fits it', () => {
    const { above, max } = fitMenu(at(310), 330, 664);
    expect(above).toBe(false);
    expect(340 + 4 + max).toBeLessThanOrEqual(664 - 8);
  });
});
