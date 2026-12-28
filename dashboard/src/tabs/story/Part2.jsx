'use client';

import Scrolly from '@/components/story/Scrolly.jsx';
import StoryBeat from '@/components/story/StoryBeat.jsx';
import { useNav } from '@/lib/nav.jsx';
import { HeadlineTiles } from '@/tabs/ai/Landing.jsx';
import { BOUND, HEADLINE_YEAR, SCEN_NAME, SURPRISE_YEAR, gap } from '@/tabs/ai/surprise.js';
import { dirWord } from './part2/dir.js';
import { primaryClosure } from '@/tabs/ai/lines.js';
import PartHead from './PartHead.jsx';
import ShockTiles from './part2/ShockTiles.jsx';
import { shockFor } from './part2/shock.js';
import { WelfareShape } from './part2/charts.jsx';
import { MorphChart } from './part2/Morph.jsx';
import OutputSplit from './part2/OutputSplit.jsx';
import { MarkProvider } from '@/components/story/highlight.jsx';
import GuessGdp, { gapWords } from './part2/GuessGdp.jsx';
import GuessCompare from '@/components/story/GuessCompare.jsx';
import { shockSteps, morphCardSteps, morphAnswer, whoAnswer, whoNote, MORPH_STATES, MORPH_SCRUB, whoCardSteps, partMarks, Say } from './part2/steps.jsx';

export { scenarioDir } from './part2/steps.jsx';

// Part 2: what OG-UK projects when the AI shock starts, unanticipated, in
// the shock year, against the forecast path. It is the one home of the
// three headline figures (HeadlineTiles and SummaryWhy, in #story-headline,
// the GDP scene's last step, which the Hero and Explore link to) and of
// where headline-year output goes (#story-output: the Sankey's shares and the
// waterfall's changes). Every other figure has its home on another tab:
// here the charts draw shapes only, the sentences give directions only.
// The header's scenario and closure apply throughout, except Who gains,
// which is solved for UK central only. Order: the model line, the shock
// (2S), the GDP canvas from the record to the four scenarios and the
// headline figures (2A), where output goes, who gains (2W). The three arms
// and public debt live on Explore (Economy, Public finances), linked from
// the headline step.

// Each block's opener (Scrolly renders it): a neutral question the block
// answers. Its key takeaway is the last card's closing line (takeaway()),
// not sub.takeaway: a line after the block would add height the Story has
// no room for, and the last cards sit below their minimum height.
export const SUBS = {
  shock: {
    title: 'The shock',
    icon: 'shock',
    question: 'What does the AI shock change?',
    // the first topic of part 2: the full pinned question screen, with part
    // 1's recap as the transition (Fable's decision); P1_RECAP is part 1's
    pin: 'full',
    hint: 'Watch small tiles cross from labour to capital, then new ones are added',
    // sign-driven at render (shockAnswer): without a gain, the first half
    // only. The mechanism is the scenarios' input, not a finding about the
    // UK (Maria's round, M1): "In the scenarios"
    answer: 'In the scenarios, income moves from labour to capital, and output grows',
    answerTo: { tab: 'method', sub: 'how', anchor: 'm-scenarios' },
  },
  morph: {
    title: 'GDP, scenario by scenario',
    icon: 'path',
    // one line at 390 (pushB-final-rulings-fable.md 1): the chart's axis
    // title and unit line name the forecast path
    question: 'How far does GDP move?',
    hint: 'Watch the axis switch from growth to a gap against the forecast path',
    // the title says the direction (story-finding-titles-fable.md); the
    // closing line is morphAnswer's, this its fallback
    answer: 'These are scenarios against a forecast, not forecasts.',
    // the caption is about every scenario's line
    answerHighlight: ['scen-uk_low', 'scen-uk_central', 'scen-uk_high', 'scen-korinek'],
  },
  who: {
    title: 'Gains and losses by generation',
    icon: 'age',
    question: 'Which generations gain, and which lose?',
    hint: 'Mark your birth year on the curve',
    // the fallback when whoAnswer() has no data (review round 1, R1-05):
    // neutral, true in every cell
    answer: 'Gains and losses differ by birth year and by measure',
    answerHighlight: ['cohort-adults'],
    // replaced by whoAnswer() at render, from the data
    answerTo: { tab: 'explore', sub: 'who' },
  },
};

// The shock scene's closing line, from the sign of the GDP change: it does
// not say labour income falls (the next scene's closing line).
export function shockAnswer(shock) {
  return shock.ch && shock.ch.gdp <= 0 ? 'In the scenarios, income moves from labour to capital' : SUBS.shock.answer;
}

// Beat B3's words from the signs (story-beats-fable.md): GDP above the
// path and 0 < GNI gap < GDP gap gives "Output is up. Part of the gain goes
// abroad."; otherwise the plain form. null while the solve is pending (no
// beat). Pay rates are left out on purpose: their sign can flip.
export function beatHeadline(sid, cl) {
  const y = gap(sid, 'tfp', cl, 'Y');
  const g = gap(sid, 'tfp', cl, 'GNI');
  if (y == null) return null;
  if (y > 0.005 && g != null && g > 0.005 && g < y) {
    return {
      head: 'Output is up. Part of the gain goes abroad.',
      line: `The shock is complete. More is produced than on the forecast path; ${cl === BOUND ? 'some of the extra income goes to holders of UK government debt abroad' : 'some of the extra income goes to owners abroad'}.`,
    };
  }
  return { head: 'The shock is complete', line: `GDP is ${dirWord(y)} the forecast path.` };
}

export default function Part2({ part }) {
  const { st } = useNav();
  const sid = st.s;
  const closure = st.closure;
  const cl = primaryClosure(closure);
  const marks = partMarks(sid);
  const b3 = beatHeadline(sid, cl);
  const shock = shockFor(sid, closure);
  return (
    <MarkProvider marks={marks}>
      {/* the part's model line is StoryTab's (PARTS[1].modelLine) */}
      <PartHead part={part} />
      {/* the part's lead stat block (part openings, approved 22 Nov): the
          surprise year, moved up from after the shock scene */}
      <StoryBeat lead id={String(SURPRISE_YEAR)} num={SURPRISE_YEAR} head="AI beyond the OBR’s forecast" line={`In every scenario, the economy follows the forecast path until ${SURPRISE_YEAR}.`} />

      <Scrolly
        id="p2-shock"
        scene
        sub={{ ...SUBS.shock, answer: shockAnswer(shock) }}
        label="The shock in two moves"
        steps={shockSteps(sid, closure)}
        graphic={(i, reduce, ctx) => <ShockTiles state={i} shock={shock} sid={sid} both={closure === 'both'} ctx={ctx} />}
      />

      {/* a guess before the GDP scene, answered after it (Vahid, 12 Dec) */}
      <GuessGdp />

      {/* the GDP scene: the gap, the four scenarios, then the headline
          figures as its last step (the tiles are in the DOM in every state) */}
      <Scrolly
        id="p2-morph"
        scene
        sub={{ ...SUBS.morph, answer: morphAnswer(cl) ?? SUBS.morph.answer }}
        label="From GDP growth to the gap against the OBR’s central forecast path, then the four scenarios and the headline figures"
        steps={[...morphCardSteps(sid, cl), headlineStep(sid)]}
        stepProgress
        graphic={(i, reduce, ctx) => <MorphChart state={MORPH_STATES[i] ?? 4} scrub={i === MORPH_SCRUB && !ctx?.once && !ctx?.inline} sid={sid} cl={cl} />}
      />
      <GuessCompare k="gdp" actual={gap('uk_central', 'tfp', 'zk0.1', 'Y', HEADLINE_YEAR)} fmt={gapWords} close={0.2} what={`The model, UK central, ${HEADLINE_YEAR}`} />

      {b3 ? <StoryBeat id={String(HEADLINE_YEAR)} num={HEADLINE_YEAR} head={b3.head} line={b3.line} from="above" /> : null}

      <OutputSplit sid={sid} closure={closure} />

      <Scrolly
        id="p2-who"
        scene
        sub={{ ...SUBS.who, answer: whoAnswer() ?? SUBS.who.answer, answerNote: whoNote(), answerNoteIcons: ['finances', 'age'] }}
        label="Welfare change by birth year"
        steps={whoCardSteps()}
        graphic={(i) => <WelfareShape state={i} />}
      />
    </MarkProvider>
  );
}

// The GDP scene's last step: the three headline figures (their one home,
// #story-headline, which the Hero, Explore and Headline link to): one
// sentence with no figure and no link that names the scenario, the year and
// the forecast path (headline-tiles-fable.md section 2; no chip), then a
// three-row ledger of label, number and note. Under it, the consumption
// line and the OBR-pace debt result (DebtPace); the model's at-once
// repricing (DebtNote) is in the GDP figure's More info with the headline
// state (R4-01; moved there so the last card fits: coordinator ruling).
// What the figures are measured against (main arm, forecast path) is in
// the GDP figure's notes (part2/Morph.jsx, morphGroups).
function headlineStep(sid) {
  return {
    id: 'p2-headline',
    icon: 'headline',
    title: `The headline figures: ${SCEN_NAME[sid]}, ${HEADLINE_YEAR}`,
    highlight: [`scen-${sid}`],
    body: (
      <>
        <Say>
          {SCEN_NAME[sid]} scenario, {HEADLINE_YEAR}: gaps against the OBR&rsquo;s central forecast path.
        </Say>
        <section id="story-headline" className="summary story-headline p2-headline-step" aria-label={`The headline figures: ${SCEN_NAME[sid]}, ${HEADLINE_YEAR}`}>
          {/* one stat list: GDP, pay rate, national income, consumption and
              public debt, one row shape each (Vahid, 22 Nov: "consilidate") */}
          <HeadlineTiles sid={sid} />
        </section>
      </>
    ),
  };
}
