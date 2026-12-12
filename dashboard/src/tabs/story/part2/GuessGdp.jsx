'use client';

import { useId, useState } from 'react';
import IconLine from '@/components/ui/IconLine.jsx';
import { setGuess, clearGuess } from '@/components/story/guesses.js';
import { HEADLINE_YEAR } from '@/tabs/ai/surprise.js';

// A second, earlier guess (Vahid, 12 Dec: "another thing like this sooner
// in the story"): before the GDP scene the reader says how far above the
// forecast path GDP ends in the headline year. Like the lost-pound card, it
// never prints the model's figure; the scene answers it, and GuessCompare
// after the scene sets the guess beside the result.
export const GDP_MAX = 3;
export default function GuessGdp() {
  const id = useId();
  const [v, setV] = useState(1);
  const [moved, setMoved] = useState(false);
  const [locked, setLocked] = useState(false);
  const show = `+${v.toFixed(1)}%`;
  return (
    <section className="p3-guess p2-guess" aria-labelledby={`${id}-h`} data-no-axes="A question for the reader, not a result">
      <IconLine as="h3" concept="question" tier="body" className="p3-guess-h" id={`${id}-h`}>
        Take a guess first
      </IconLine>
      <label className="p3-guess-q" htmlFor={`${id}-r`}>
        In the UK central scenario, how far above the OBR’s forecast path is GDP by {HEADLINE_YEAR}?
      </label>
      <div className="p2-guess-scale" aria-hidden="true" data-axis="" style={{ '--g': `${(v / GDP_MAX) * 100}%` }}>
        <span className="p2-guess-fill" />
        <span className="p2-guess-val">{moved ? <b data-input="">{show}</b> : null}</span>
      </div>
      <div className="p3-guess-ends" aria-hidden="true" data-axis="">
        <span>On the path</span>
        <span>{`+${GDP_MAX}% or more`}</span>
      </div>
      <input
        id={`${id}-r`}
        className="p3-guess-range"
        type="range"
        min="0"
        max={GDP_MAX}
        step="0.1"
        value={v}
        aria-valuetext={`${show} above the path`}
        onChange={(e) => {
          setV(Number(e.target.value));
          setMoved(true);
          setLocked(false);
          clearGuess('gdp');
        }}
      />
      <div className="p3-guess-foot">
        <button
          type="button"
          className="p3-guess-btn"
          onClick={() => {
            setMoved(true);
            setLocked(true);
            setGuess('gdp', v);
          }}
          aria-disabled={locked || undefined}
        >
          {locked ? 'Guess locked in' : 'Lock in my guess'}
        </button>
        <p className="p3-guess-reply" role="status" data-axis="">
          {locked ? <>You said <span data-input="">{show}</span>. The next scene shows the answer.</> : moved ? null : 'Drag the dot to set your guess.'}
        </p>
      </div>
    </section>
  );
}
