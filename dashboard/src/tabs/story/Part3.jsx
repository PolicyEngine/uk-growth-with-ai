'use client';

import PartHead from './PartHead.jsx';
import StoryBeat from '@/components/story/StoryBeat.jsx';
import { CENTRAL_RATE } from './part3/Central.jsx';
import { fmtInputPct, fmtPpSpread } from './part3/format.js';
import { NavLink } from '@/lib/nav.jsx';
import Central from './part3/Central.jsx';
import Channels from './part3/Channels.jsx';
import Deciles from './part3/Deciles.jsx';
import Pound from './part3/Pound.jsx';
import Changes from './part3/Changes.jsx';
import { MODEL_YEAR, PAPER_URL } from './part3/shared.jsx';
import { REFS } from './part3/sources.jsx';
import { OBR_MARCH_2026 } from './part1/data.js';
import IconLine from '@/components/ui/IconLine.jsx';
import D from '@/data/aiStudy2425.json';

const OBR_RATE = `${D.sankey.displacement_rate_pct.toFixed(2)}%`;

// Part 3: a model of households, the uk-ai-study PolicyEngine UK
// microsimulation of AI job displacement for one year, from
// data/aiStudy2425.json; docs/story/part3-notes.md defines every value.
// Four Scrolly scenes in the paper's order (results.tex): the benchmark case,
// its three channels, where the loss falls, and what changes the answer (who
// loses the job, job loss against wage cuts, the break-evens: one scene,
// round 2). What the study leaves out is its own section after the part
// (StoryTab, part3/Closing.jsx; push D, Q4). Where a lost pound
// goes (a smaller, OBR-sized run) is on Explore > Households, linked from
// the deciles scene. The change of model is said once, in the opener's
// handover line; the links onward are on the close (TwoLenses). Each figure
// is printed here once; the detail, including take-up and JSA, is on
// Explore > Households. Formats: part3/format.js.

export default function Part3({ part }) {
  return (
    <>
      {/* the change of model is the opener's handover line (StoryTab PARTS); no call-out */}
      <PartHead part={part}>
        In <a href={PAPER_URL} target="_blank" rel="noreferrer" title={REFS.ahmadi.title}>the household study (PolicyEngine UK)</a>, a one-year model of households, {MODEL_YEAR}, a share of employees are assumed to lose their jobs to AI.
      </PartHead>
      {/* beat B4: the rate is its home (data-path, data-input: a quoted
          input); no beat while the rate is unknown */}
      {CENTRAL_RATE != null ? (
        // the part's lead stat block (part openings, approved 22 Nov); its
        // sources are in the opener's "About this model" (StoryTab PARTS)
        <StoryBeat
          lead
          id="7pct"
          num={fmtInputPct(CENTRAL_RATE)}
          head="of employees assumed jobless for a year"
          line="The study’s benchmark case: a decade of AI adoption, squeezed into one year."
          numProps={{ 'data-input': '', 'data-path': 'headline.central_displaced.note' }}
        />
      ) : null}
      {/* the OBR's own scenario beside the 7% (Vahid, 12 Dec): Box 2.2's rise
          in equilibrium unemployment, 4.1% to 5.5%, as a share of employees.
          Its run is job loss only, later in this part (#beat-obr-run). The
          rate's one quoted home. */}
      <IconLine concept="compare" className="p3-lead-beside">
        The <a href={`${OBR_MARCH_2026}#page=35`} target="_blank" rel="noreferrer">OBR’s scenario</a> is smaller, <span data-input="">{OBR_RATE}</span>; <a href="#beat-obr-run">it is run later in this part</a>.
      </IconLine>
      {/* the study's main case, restated from its home (Explore > Households,
          hh-main-case): the scenes below are the benchmark */}
      <IconLine concept="scenario" className="p3-lead-beside">
        With UK evidence, most return to work within the year. The <NavLink tab="explore" sub="households" anchor="hh-main-case">study’s main case</NavLink> then raises poverty by <span data-axis="">{fmtPpSpread(D.main_case.ai_free.poverty_pp)}</span>.
      </IconLine>
      <Central />
      <Channels />
      <Deciles />
      <Pound />
      <Changes />
    </>
  );
}
