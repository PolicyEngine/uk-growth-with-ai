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
// below the path too (Vahid, 14 Dec: "user can select negative as well")
export const GDP_MIN = -2;
// a gap in words: "0.7% above the path", "0.4% below the path", "on the path"
export const gapWords = (x) => (Math.abs(x) < 0.05 ? 'on the path' : `${Math.abs(x).toFixed(1)}% ${x > 0 ? 'above' : 'below'} the path`);
const at = (x) => ((x - GDP_MIN) / (GDP_MAX - GDP_MIN)) * 100;
export default function GuessGdp() {
  const id = useId();
  const [v, setV] = useState(1);
  const [moved, setMoved] = useState(false);
  const [locked, setLocked] = useState(false);
  const show = gapWords(v);
  return (
    <section className="p3-guess p2-guess" aria-labelledby={`${id}-h`} data-no-axes="A question for the reader, not a result">
      <IconLine as="h3" concept="question" tier="body" className="p3-guess-h" id={`${id}-h`}>
        Take a guess first
      </IconLine>
      <label className="p3-guess-q" htmlFor={`${id}-r`}>
        In the UK central scenario, is GDP above or below the OBR’s forecast path in {HEADLINE_YEAR}, and by how much?
      </label>
      {/* what the path is (Vahid, 14 Dec) */}
      <p className="p2-guess-note">
        The path is the OBR’s central forecast for the UK economy. It already assumes AI raises productivity somewhat; the scenario adds a shift of income from labour to capital and more productivity on top.
      </p>
      <div className="p2-guess-scale" aria-hidden="true" data-axis="" style={{ '--g0': `${Math.min(at(0), at(v))}%`, '--g': `${Math.abs(at(v) - at(0))}%`, '--z': `${at(0)}%` }}>
        <span className="p2-guess-zero" />
        <span className={`p2-guess-fill${v < 0 ? ' is-below' : ''}`} />
        <span className="p2-guess-val">{moved ? <b data-input="">{show}</b> : null}</span>
      </div>
      <div className="p3-guess-ends" aria-hidden="true" data-axis="">
        <span>{`${-GDP_MIN}% or more below`}</span>
        <span className="p2-guess-mid" style={{ left: `${at(0)}%` }}>On the path</span>
        <span>{`${GDP_MAX}% or more above`}</span>
      </div>
      <input
        id={`${id}-r`}
        className="p3-guess-range"
        type="range"
        min={GDP_MIN}
        max={GDP_MAX}
        step="0.1"
        value={v}
        aria-valuetext={show}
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
