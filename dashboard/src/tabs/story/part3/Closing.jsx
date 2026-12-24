'use client';

import { useState } from 'react';
import Icon from '@/components/ab/Icon.jsx';
import IconLine from '@/components/ui/IconLine.jsx';
import { iconFor } from '@/lib/concepts.js';
import { hy } from '@/components/story/Hy.jsx';
import { useEntry, useSnap } from '@/components/story/motion.js';
import { NavLink } from '@/lib/nav.jsx';

// After part 3, its own section (StoryTab, push D Q4: a full-width band
// between part 3 and the bridge to part 4, with a section-level h2): not
// sticky, no figures. What the one-year test leaves out (paper
// discussion.tex and results.tex; Method > Household method, #hm-out, has
// the full list), as eight tiles with dashed edges, drawn as gaps: pick one
// and the line below says what the study assumes in its place (Vahid, 11
// Dec 2026: "dont like this box … make it better, considate"). It replaces
// an amber table of three groups. Every line is in the page, stacked in one
// cell, so the panel keeps its height whichever tile is picked.
// Corporation tax is not repeated here: the three-channels scene says, where
// it matters, that dividend tax is counted and corporation tax is not.
// Re-employment's home is this list (Two lenses names only the years after
// the first). One "See also" line carries the two links onward.

// `text` keeps the whole row as one line (16 words or fewer) for tests.
export const LEFT_OUT = [
  { id: 'reemploy', icon: 'labour', left: 'Finding another job', assumes: 'In the benchmark, no one returns to work that year' },
  { id: 'partners', icon: 'households', left: 'Partners working more', assumes: 'Partners’ hours do not change' },
  { id: 'savings', icon: 'savings', left: 'Drawing on savings', assumes: 'No household runs down its savings' },
  { id: 'redundancy', icon: 'benefits', left: 'Redundancy pay', assumes: 'None is paid' },
  // reported awards are paid; only the newly jobless get none (discussion.tex:14)
  { id: 'jsa', icon: 'takeUp', left: 'New-style Jobseeker’s Allowance', assumes: 'In the benchmark, paid only where the survey records it' },
  { id: 'young', icon: 'young', left: 'Fewer young people hired', assumes: 'Only existing jobs are lost, not jobs never offered' },
  { id: 'self', icon: 'business', left: 'The self-employed', assumes: 'Job loss and pay changes apply to employees only' },
  { id: 'occ', icon: 'occupations', left: 'Differences within each job group', assumes: 'AI exposure is one score for each of nine groups' },
].map((t) => ({ ...t, text: `${t.left}: ${t.assumes}` }));

// A level-(b) topic header (item 1).
export const CLOSING_SUB = {
  title: 'What this one-year test leaves out',
};

// The panel fades in once as it enters (no movement; none under reduced
// motion).
export default function Closing() {
  const [ref, entry] = useEntry({ line: 0.85 });
  const snap = useSnap(ref, entry);
  // once: the panel stays shown after its first entry
  const [seen, setSeen] = useState(false);
  if (entry.entered && !seen) setSeen(true);
  const [pick, setPick] = useState(LEFT_OUT[0].id);
  return (
    <div className={`p3-close p3-close-panel${seen ? ' is-seen' : ''}`}>
      <header className="topic-head p3-close-head" data-scene={CLOSING_SUB.title} id="q-p3-close">
        <IconLine as="h2" concept="excluded" tier="body" className="p3-close-title" id="p3-close-h">
          {hy(CLOSING_SUB.title)}
        </IconLine>
      </header>
      <div ref={ref} className={`p3-close-card${entry.entered ? ' is-in' : ''}${snap ? ' is-snap' : ''}`}>
        <p className="p3-close-lead">One year only, before anyone adapts. Pick a gap to see what the study assumes instead.</p>
        <div className="p3-gaps" role="group" aria-labelledby="p3-close-h">
          {LEFT_OUT.map((t) => (
            <button key={t.id} type="button" className="p3-gap" aria-pressed={t.id === pick} aria-controls="p3-gap-says" onClick={() => setPick(t.id)}>
              <Icon name={iconFor(t.icon)} size={20} />
              <span>{t.left}</span>
            </button>
          ))}
        </div>
        <div id="p3-gap-says" className="p3-gap-says" aria-live="polite">
          {LEFT_OUT.map((t) => (
            <p key={t.id} className={`p3-gap-say${t.id === pick ? ' is-on' : ''}`} data-item={t.id} aria-hidden={t.id === pick ? undefined : 'true'}>
              <span className="p3-gap-tag">In this test</span> <span className="p3-gap-text">{t.assumes}</span>
            </p>
          ))}
        </div>
        <p className="p3-close-foot p3-close-panel-foot">
          <span className="p3-close-see">See also:</span>{' '}
          <NavLink tab="explore" sub="households" anchor="hh-ladder">
            what full take-up changes
          </NavLink>{' '}
          ·{' '}
          <NavLink tab="method" sub="households" anchor="hm-out">
            every limit
          </NavLink>
        </p>
      </div>
    </div>
  );
}
