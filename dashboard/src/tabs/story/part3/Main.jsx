'use client';

import Scrolly from '@/components/story/Scrolly.jsx';
import CountUp from '@/components/story/CountUp.jsx';
import { ChartHover } from '@/components/story/chart/index.js';
import { Essential } from '@/components/ui/SourceLine.jsx';
import { NavLink } from '@/lib/nav.jsx';
import { giniRange } from '@/tabs/households/figures.js';
import { fmtBn, fmtInputPct, fmtPct1, fmtPp, fmtPpSpread, fmtShare } from './format.js';
import { AxisTitle, D, FigureHead, HBar, Key, MarkProvider, MODEL_YEAR, Source, asLines, entryClass, markProps, useBeat } from './shared.jsx';

// Step 0, the study's main case (results.tex, "The main case"): the lead
// scene since 24 Dec 2026 (Vahid: lead with the new case). The benchmark
// scenes follow, because the study's breakdowns by channel and by decile are
// for the benchmark only. The graphic is how long the displaced are out of
// work (an input, ONS durations) beside the results at both ends of what AI
// costs firms. The results' home is Explore > Households (hh-main-case):
// restated here (data-axis).
export const MC = D.main_case;
const A = MC.ai_free;
const C = MC.ai_costly;
const SPELLS = MC.time_out;
export const COSTLY_PCT = 100 - C.saving_kept_by_firms_pct;
const share = (m) => SPELLS.find((s) => s.months === m)?.share_pct;
const SPELL_MAX = 40;
const spellName = (m) => (m === 0 ? 'Straight to a new job' : m === 12 ? 'Out all year' : `Back after ${m} months`);
// the title is a finding: more than half are back within three months
const EARLY = share(0) + share(3);
const MOST_EARLY = EARLY > 50;
// AI's price moves the cost, and barely moves poverty
export const PRICE_MOVES_COST = C.cost_bn > 1.5 * A.cost_bn && Math.abs(C.poverty_pp - A.poverty_pp) < 0.05;

const FACTS = [
  { key: 'm-poverty', value: fmtPp(A.poverty_pp), label: 'absolute poverty, before housing costs', sub: <>from <span data-axis="">{fmtPct1(D.baseline.absolute_bhc_pct.value)}</span> of people</> },
  { key: 'm-gini', value: giniRange(MC), label: 'points on the 0 to 100 Gini scale' },
  { key: 'm-cost', value: fmtBn(A.cost_bn), label: 'cost to government a year, if AI is free to firms' },
  { key: 'm-cost-ai', value: fmtBn(C.cost_bn), label: <>cost a year, if AI takes <span data-input="">{COSTLY_PCT}%</span> of pay saved</> },
];

const TIPS = SPELLS.map((s) => ({
  head: spellName(s.months),
  rows: [{ name: 'Share of those displaced', value: fmtShare(s.share_pct), icon: 'timing' }],
  unit: `Main case, ${MODEL_YEAR}. The household study, from ONS unemployment durations.`,
  kind: 'input',
}));

function MainFigure({ ctx }) {
  const { attach, ...e } = useBeat(ctx?.entered ?? true);
  return (
    <figure ref={attach} className={entryClass(e, 'p3-figure p3-scene')}>
      <FigureHead
        icon="timing"
        title={MOST_EARLY ? 'Most of those displaced are back in work within three months' : `The main case, ${MODEL_YEAR}`}
        fallback={!MOST_EARLY}
        unit={`Assumed time out of work, and changes against the study’s baseline, ${MODEL_YEAR}. The household study.`}
        replay={e.replay}
        source={<MainSource />}
      />
      <div className="p3-central p3-main">
        <ChartHover label="Time out of work among those displaced, main case" items={TIPS}>
          <div {...markProps('spells', 'p3-main-spells')}>
            <p className="p3-tile-heads">
              <AxisTitle axis="y">Share of those displaced, %</AxisTitle>
            </p>
            <ul className="p3-rows">
              {SPELLS.map((s, i) => (
                <li key={s.months} className="p3-row" data-tip={i}>
                  <span className="p3-row-label">{spellName(s.months)}</span>{' '}
                  <HBar value={s.share_pct} max={SPELL_MAX} on={e.on} fill={s.months === 12 ? 'p3-main-out' : 'p3-fill-neutral'} delay={i * 80} />{' '}
                  <span className="p3-row-value" data-input="">{fmtShare(s.share_pct)}</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartHover>
        <ul className="story-facts p3-facts">
          {FACTS.map((f) => (
            <li key={f.key} {...markProps(f.key, 'story-fact')}>
              <span className="story-fact-value" data-axis=""><CountUp key={`${e.run}-${e.on}`} value={f.value} /></span>{' '}
              <span className="story-fact-label">{f.label}</span>
              {f.sub ? <>{' '}<span className="story-fact-sub">{f.sub}</span></> : null}
            </li>
          ))}
        </ul>
      </div>
      <Essential icon="caveat">What AI costs firms is the study’s choice</Essential>
    </figure>
  );
}

export const MAIN_SUB = {
  title: 'The main case',
  icon: 'scenario',
  question: 'What if most people find work again?',
  hint: 'Watch how long people are out of work',
  key: 'main',
  answerTo: 'p3-main-step',
  answer: PRICE_MOVES_COST
    ? 'Poverty rises by about the same either way; the cost to government depends on what AI costs firms.'
    : 'Poverty and the cost to government both depend on what AI costs firms.',
};

export const MAIN_STEPS = [
  {
    id: 'p3-main-step',
    icon: 'timing',
    highlight: ['spells'],
    title: (
      <>
        <span data-input="">{fmtShare(share(0))}</span> move <Key id="spells">straight to a new job</Key>; <span data-input="">{fmtShare(share(12))}</span> are out all year. Returners earn{' '}
        <span data-input="">{fmtInputPct(Math.abs(MC.pay_on_return_pct))}</span> less
      </>
    ),
  },
  {
    id: 'p3-main-step-2',
    icon: 'cost',
    highlight: ['m-poverty', 'm-gini', 'm-cost', 'm-cost-ai'],
    title: (
      <>
        Absolute poverty {A.poverty_pp > 0 ? 'rises' : 'falls'} by <span data-axis="">{fmtPpSpread(A.poverty_pp)}</span>. The cost is <span data-axis="">{fmtBn(A.cost_bn)}</span> a year, or{' '}
        <span data-axis="">{fmtBn(C.cost_bn)}</span> if AI is costly
      </>
    ),
  },
];

const ink = (label, shape = 'none') => ({ color: 'var(--pe-gray-800)', shape, label });
const MAIN_MARKS = {
  spells: ink('Time out of work'),
  'm-poverty': ink('absolute poverty'),
  'm-gini': ink('Gini coefficient'),
  'm-cost': ink('cost if AI is free to firms'),
  'm-cost-ai': ink('cost if AI is costly'),
};

function MainSource() {
  return (
    <Source
      files={[MC.file]}
      groups={[
        {
          title: 'Assumptions',
          notes: [
            { icon: 'timing', text: 'Time out of work is fitted to ONS unemployment durations. The shares are rounded, so they may not sum to 100.' },
            { icon: 'tax', text: 'Pay that firms save becomes profit, and corporation tax on it is counted.' },
            { icon: 'scenario', text: <NavLink tab="method" sub="households" anchor="hm-main">Method, the main case</NavLink> },
          ],
        },
        {
          title: 'How it’s counted',
          notes: [
            { icon: 'poverty', text: <>After housing costs, absolute poverty <span data-axis="">{fmtPp(A.poverty_ahc_pp)}</span>.</> },
            { icon: 'limit', text: <>If everyone displaced stayed out all year, <NavLink tab="explore" sub="households" anchor="hh-main-case">poverty would rise by more</NavLink>.</> },
          ],
        },
      ]}
    />
  );
}

export default function Main() {
  return (
    <MarkProvider marks={MAIN_MARKS}>
      <Scrolly
        id="p3-main"
        scene
        sub={MAIN_SUB}
        steps={asLines(MAIN_STEPS)}
        graphic={(i, r, ctx) => <MainFigure ctx={ctx} />}
        label="The main case: time out of work, poverty, inequality and cost"
      />
    </MarkProvider>
  );
}
