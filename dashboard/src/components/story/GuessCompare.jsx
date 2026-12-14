'use client';

import IconLine from '@/components/ui/IconLine.jsx';
import { useGuess } from './guesses.js';

// After a scene, the reader's locked-in guess beside the result (Vahid, 12
// Dec). Nothing shows until the reader has locked in a guess, so the page's
// figures are unchanged for anyone who skips the card. `fmt` prints a value;
// `close` is how near counts as "about right".
export default function GuessCompare({ k, actual, fmt, close, what }) {
  const g = useGuess(k);
  if (g == null || !Number.isFinite(actual)) return null;
  const d = actual - g;
  const verdict = Math.abs(d) <= close ? 'about what you guessed' : d < 0 ? 'less than you guessed' : 'more than you guessed';
  const pct = (v, lo, hi) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
  const lo0 = Math.min(0, g, actual);
  const hi0 = Math.max(0, g, actual);
  const pad = (hi0 - lo0) * 0.12 || 1;
  const lo = lo0 < 0 ? lo0 - pad : 0;
  const hi = hi0 + pad;
  return (
    <aside className="guess-compare" role="status" aria-label="Your guess against the result">
      <IconLine as="p" concept="question" className="guess-compare-line">
        You guessed <b data-axis="">{fmt(g)}</b>. {what}: <b data-axis="">{fmt(actual)}</b>, {verdict}.
      </IconLine>
      <div className="guess-compare-track" aria-hidden="true" data-axis="">
        <span className="guess-compare-dot is-guess" style={{ left: pct(g, lo, hi) }}>
          <i>You</i>
        </span>
        <span className="guess-compare-dot is-actual" style={{ left: pct(actual, lo, hi) }}>
          <i>Model</i>
        </span>
      </div>
    </aside>
  );
}
