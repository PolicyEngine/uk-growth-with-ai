'use client';

import { useId, useState } from 'react';
import IconLine from '@/components/ui/IconLine.jsx';
import { D } from './shared.jsx';
import { setGuess, clearGuess } from '@/components/story/guesses.js';

// "Take a guess first" (design pass, 11 Dec 2026; Fable 5.2 ruling for
// Vahid): before the lost-pound scene the reader says how much of a lost
// pound the public finances absorb, then the scene answers. The card never
// prints the study's figure (its home is the next scene): the reply says
// only whether the study finds more, less or about the same. A native
// range input, so it works by keyboard, touch and screen reader.
const SHARE = D.sankey?.tax_benefit_share_pct ?? null;
export const CLOSE_P = 5;

// the reply's side, pure: 'close' within CLOSE_P pence, else which way the
// study lies from the guess
export function guessSide(guess, share = SHARE) {
  if (!Number.isFinite(guess) || !Number.isFinite(share)) return null;
  if (Math.abs(guess - share) <= CLOSE_P) return 'close';
  return share < guess ? 'less' : 'more';
}
const REPLY = {
  close: 'That is close; the next scene shows the figure.',
  less: 'The study finds less; the next scene shows how much.',
  more: 'The study finds more; the next scene shows how much.',
};

export default function GuessPound() {
  const id = useId();
  const [p, setP] = useState(50);
  // no pence until the reader moves the slider (Fable 5.2)
  const [moved, setMoved] = useState(false);
  const [locked, setLocked] = useState(false);
  if (SHARE == null) return null;
  const side = guessSide(p);
  return (
    <section className="p3-guess" aria-labelledby={`${id}-h ${id}-q`} data-no-axes="A question for the reader, not a result">
      <IconLine as="h3" concept="question" tier="body" className="p3-guess-h" id={`${id}-h`}>Take a guess first</IconLine>
      <label className="p3-guess-q" id={`${id}-q`} htmlFor={`${id}-r`}>
        When a pound of earnings is lost, how much do lower tax and higher benefits absorb, before employers’ NI?
      </label>
      {/* the reader's own number, not a result */}
      <div className="p3-guess-bar" aria-hidden="true" data-axis="" style={{ '--g': `${p}%` }}>
        <span className="p3-guess-public">{moved ? <b data-input="">{p}p</b> : null}</span>
        <span className="p3-guess-home">{moved ? <b data-input="">{100 - p}p</b> : null}</span>
      </div>
      <div className="p3-guess-ends" aria-hidden="true" data-axis="">
        <span>Absorbed by tax and benefits</span>
        <span>Not absorbed</span>
      </div>
      <input
        id={`${id}-r`}
        className="p3-guess-range"
        type="range"
        min="0"
        max="100"
        step="1"
        value={p}
        aria-valuetext={`${p} pence`}
        onChange={(e) => {
          setP(Number(e.target.value));
          setMoved(true);
          setLocked(false);
          clearGuess('pound');
        }}
      />
      <div className="p3-guess-foot">
        <button type="button" className="p3-guess-btn" onClick={() => {
          setMoved(true);
          setLocked(true);
          // the scene after it compares (GuessCompare in Pound.jsx)
          setGuess('pound', p);
        }} aria-disabled={locked || undefined}>
          {locked ? 'Guess locked in' : 'Lock in my guess'}
        </button>
        <p className="p3-guess-reply" role="status" data-axis="">
          {locked ? <>You said <span data-input="">{p}p</span>. {REPLY[side]}</> : moved ? null : 'Drag the dot to split the pound.'}
        </p>
      </div>
    </section>
  );
}
