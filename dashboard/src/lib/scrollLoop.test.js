// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The loop keeps its state in the module, so each test loads a fresh copy.
// Frames are run by hand (one queued callback) and the clock is set.
let queued = null;
let t = 0;
const frame = () => {
  const cb = queued;
  queued = null;
  cb?.(t);
};
const at = (y) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true });

beforeEach(() => {
  vi.resetModules();
  queued = null;
  t = 1000;
  vi.stubGlobal('requestAnimationFrame', (cb) => {
    queued = cb;
    return 1;
  });
  vi.spyOn(performance, 'now').mockImplementation(() => t);
});
afterEach(() => {
  at(0);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// A page at scroll position y when the loop starts; relayout() runs one
// frame with no scroll (a box resized under the reader), and says whether
// the subscriber saw it as a landing.
async function load(y) {
  at(y);
  const { subscribe } = await import('./scrollLoop.js');
  const seen = [];
  const off = subscribe({ read: (f) => f.jumped, write: (j) => seen.push(j) });
  expect(seen).toEqual([true]);
  return (ms) => {
    t += ms;
    off.invalidate();
    frame();
    return seen.at(-1);
  };
}

describe('scroll loop: a page already scrolled when it starts', () => {
  it('counts a layout change under the reader as a landing, with no scroll', async () => {
    const relayout = await load(3791);
    expect(relayout(60)).toBe(true);
  });

  it('does not at the top of the page', async () => {
    const relayout = await load(0);
    expect(relayout(60)).toBe(false);
  });

  it('stops once the reader touches the wheel', async () => {
    const relayout = await load(3791);
    window.dispatchEvent(new Event('wheel'));
    expect(relayout(60)).toBe(false);
  });

  it('stops when the load is over', async () => {
    const relayout = await load(3791);
    expect(relayout(2600)).toBe(false);
  });
});
