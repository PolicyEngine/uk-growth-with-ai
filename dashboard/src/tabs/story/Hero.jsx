'use client';

import SourceLine from '@/components/ui/SourceLine.jsx';
import { TipTarget } from '@/components/ab/Tip.jsx';
import { ChartHover } from '@/components/story/chart/index.js';
import { asOfItems } from '@/components/story/AsOf.jsx';
import { docItem, navItem } from '@/lib/sourceItems.js';
import Icon from '@/components/ab/Icon.jsx';
import IconLine from '@/components/ui/IconLine.jsx';
import { NavLink, useNav } from '@/lib/nav.jsx';
import { REPO } from '@/tabs/ai/links.js';
import { METHOD, MEASURE } from '@/lib/labels.js';
import { primaryClosure } from '@/tabs/ai/lines.js';
import { iconFor } from '@/lib/concepts.js';
import { useSvgScale } from '@/lib/svgScale.js';
import { payCaveat, payWhy, payWords } from '@/tabs/story/part2/caveats.js';
import { LateLine, incomeNotes, overlapWords, signCaveat } from '@/tabs/ai/Landing.jsx';
import { BOUND, CHART_START as START_YEAR, HEADLINE_YEAR, LATE_YEAR, S, SCENARIOS, SCENARIO_COUNT_WORD, SCEN_NAME, SURPRISE_YEAR, YEARS, fmt, gap } from '@/tabs/ai/surprise.js';

// The first screen: the story's first question, then one result unit on
// the chart's own frame (hero-redesign-fable.md; no card, border or
// shadow): a plain muted kicker line (scenario, year, what the figures are
// gaps to, with the figure's one "Sources and notes" icon at its end), then
// three stats of one anatomy (name, number, one short line): GDP, pay rates
// and national income, the headline-year gaps against the OBR's central forecast
// path for the scenario and closure chosen in the header. Each number links
// to its home, part 2's headline ledger (#story-headline); each name opens
// its definition. Values are in neutral ink: the sign carries the
// direction. Then a chart of the four scenarios' GDP paths (main arm). Each
// line starts in the last year before the extra AI (START_YEAR), on the forecast
// path, the chosen one at a hollow dot. The zero line is that path, its own
// AI included. The first frame is the final one: the
// figures are printed as they are (no count-up) and nothing fades or draws
// in. Each line is labelled with its name and its headline-year value: at the line
// end on desktop, as a legend row under the chart at 600px and below (two
// drawings; CSS shows one, so the hidden one's text is not read).

// Korinek et al.'s US case is dashed (not calibrated to the UK)
const LINE = { uk_low: 'uk', uk_central: 'uk', uk_high: 'uk', korinek: 'us' };
export const HERO_AXIS_TITLE = 'Gap to the OBR’s central forecast path, %';
// the baseline's name, in full and short (Vahid's term)
const BASELINE = 'OBR’s central forecast path';
const BASELINE_SHORT = 'forecast path';
// The first year is labelled only when it is not next to the shock year:
// with the 2027 shock, "2026" and "2027" collide (check_fontsize, the swap).
// the start year, the headline year and the end: the shock year, one year
// after the start, is named on its guide instead ("20262027" ran together)
// eslint-disable-next-line no-unused-vars
const ticks0 = (wide) => [...new Set([START_YEAR, HEADLINE_YEAR, LATE_YEAR])];
const I0 = YEARS.indexOf(START_YEAR);

// The main arm's GDP path for each solved scenario at closure `cl`.
export const heroSeries = (cl) =>
  SCENARIOS.map((s) => {
    const r = S.results[s.id]?.tfp?.[cl];
    return r?.status === 'done'
      ? {
          id: s.id,
          name: SCEN_NAME[s.id],
          short: s.short ?? SCEN_NAME[s.id],
          y: r.gaps.Y,
          at: r.gaps.Y[YEARS.indexOf(HEADLINE_YEAR)],
        }
      : null;
  }).filter(Boolean);

// A line from year index `from` on (form (b): no segment before it).
const pathD = (ys, X, Y, from = 0) =>
  ys
    .slice(from)
    .map((v, i) => `${i ? 'L' : 'M'}${X(i + from).toFixed(1)},${Y(v).toFixed(1)}`)
    .join('');

// End labels (two lines each) pushed apart so none overlaps the next, kept
// between lo and hi.
function spread(items, gap, lo, hi) {
  const out = [...items].sort((a, b) => a.y - b.y).map((d) => ({ ...d }));
  for (let i = 1; i < out.length; i++) if (out[i].y - out[i - 1].y < gap) out[i].y = out[i - 1].y + gap;
  const over = out.length ? out[out.length - 1].y - hi : 0;
  if (over > 0) out.forEach((d) => (d.y -= over));
  for (let i = out.length - 2; i >= 0; i--) if (out[i + 1].y - out[i].y < gap) out[i].y = out[i + 1].y - gap;
  out.forEach((d) => (d.y = Math.max(lo, d.y)));
  return out;
}

// One drawing. `wide`: a right gutter holding the end labels; otherwise
// none (the legend row under the chart names the lines).
function Fan({ lines, sid, wide, cl }) {
  const W = wide ? 1040 : 480;
  // one row of guide labels above the plot (T)
  const H = wide ? 420 : 350;
  // the chart type scale in user units: the viewBox is drawn scaled (about
  // 0.88 wide, 0.75 narrow), so sizes are divided by the measured scale
  const [svgRef, sz] = useSvgScale(W, wide ? 1 : 0.746);
  const fs = Math.round(sz.tick * 10) / 10;
  const lfs = Math.round(sz.label * 10) / 10;
  const L = wide ? 46 : 50;
  // the end-label gutter holds the longest name ("Korinek, substantial (US)")
  // at the label size, in bold (12.6 em clipped it by a few px: Vahid, 12 Dec)
  const R = wide ? W - Math.max(190, Math.round(lfs * 14)) : W - 16;
  // the guide labels' row clears the axis title above it at any type size
  // the guide labels ("Extra AI starts", "Extra AI in full") take two rows
  // when the guides are closer than the first label is wide
  const crowd = ((HEADLINE_YEAR - SURPRISE_YEAR) / (YEARS.length - 1 - I0)) * (R - L) < 15 * fs * 0.56 + 12;
  const row2 = crowd ? Math.round(fs * 1.25) : 0;
  // room under the guide labels before the top gridline (Vahid, 14 Dec: "fix space and gap")
  const T = Math.max(wide ? 60 : 64, Math.round(fs * 2.3 + 28)) + row2;
  const B = H - (wide ? 36 : 40);
  const all = lines.flatMap((l) => l.y);
  const top = Math.max(1, Math.ceil(Math.max(0, ...all)));
  const step = top > 4 ? 2 : 1;
  const hi = Math.ceil(top / step) * step;
  // room under the zero line for its label
  const lo = -hi * (wide ? 0.1 : 0.16);
  const last = YEARS.length - 1;
  const X = (i) => L + ((i - I0) / (last - I0)) * (R - L);
  const XY = (yr) => X(YEARS.indexOf(yr));
  const Y = (v) => B - ((v - lo) / (hi - lo)) * (B - T);
  const ticks = [];
  for (let v = 0; v <= hi + 1e-9; v += step) ticks.push(v);
  const byId = Object.fromEntries(lines.map((l) => [l.id, l]));
  const low = byId.uk_low;
  const high = byId.uk_high;
  // the UK range from START_YEAR on, where every line is on the path
  const band =
    low && high
      ? `${pathD(high.y, X, Y, I0)}L${low.y
          .map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`)
          .slice(I0)
          .reverse()
          .join('L')}Z`
      : null;
  const bandAt = YEARS.indexOf(LATE_YEAR - 2);
  const bandMid = band ? (Y(high.y[bandAt]) + Y((byId.uk_central ?? low).y[bandAt])) / 2 : 0;
  // end labels: two lines each, with clear space between blocks
  const labels = wide
    ? spread(
        lines.map((l) => ({ ...l, y: Y(l.y[last]) })),
        lfs * 3,
        T,
        B - lfs,
      )
    : [];
  const sel = byId[sid];
  // the chosen scenario drawn last, on top
  const order = [...lines].sort((a, b) => (a.id === sid) - (b.id === sid));
  const on = (l) => (l.id === sid ? ' is-on' : '');
  // hover (M4): each scenario's gap in the headline year, from the data
  const tipOrder = lines.map((l) => l.id);
  const tips = lines.map((l) => ({
    head: `${l.short ?? SCEN_NAME[l.id]}, ${HEADLINE_YEAR}`,
    rows: [{ name: 'GDP gap', value: fmt(l.at), icon: 'gdp', path: cl ? `results.${l.id}.tfp.${cl}.gaps.Y.${HEADLINE_YEAR}` : undefined }],
    unit: `Against the ${BASELINE}; main version. The macro model works it out.`,
  }));
  return (
    <ChartHover label={`GDP gap against the ${BASELINE}, four scenarios`} items={tips} className={`hf-hover ${wide ? 'is-wide' : 'is-narrow'}`}>
    <svg
      className={`story-svg hf-svg ${wide ? 'is-wide' : 'is-narrow'}`}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`GDP gap against the ${BASELINE}, ${START_YEAR} to ${YEARS[last]}, four scenarios, main version; the extra AI starts in ${SURPRISE_YEAR}; before it every scenario is on the ${BASELINE_SHORT}`}
      ref={svgRef}
      style={{ '--hf-fs': `${fs}px`, '--hf-lfs': `${lfs}px` }}
    >
      <text className="hf-axis-title" data-axis-title="y" data-axis="" x={2} y={fs + 2}>
        {wide ? HERO_AXIS_TITLE : 'Gap to the OBR’s path, %'}
      </text>
      {ticks.map((v) => (
        <g key={v} data-axis="">
          {v ? <line className="hf-grid" x1={L} x2={R} y1={Y(v)} y2={Y(v)} /> : null}
          {/* left-aligned on the axis title's edge: the result unit and the
              y labels share one left edge (polish D) */}
          <text className="hf-tick" x={2} y={Y(v)} dy="0.35em" textAnchor="start">
            {v ? `+${v}%` : '0%'}
          </text>
        </g>
      ))}
      <g data-axis="">
        {ticks0(wide).map((yr) => (
          <text key={yr} className="hf-tick" x={XY(yr)} y={B + fs + 8} textAnchor={!wide && yr === YEARS[last] ? 'end' : 'middle'}>
            {yr}
          </text>
        ))}
      </g>
      <g className="hf-ann" data-axis="">
        {/* one row: each label 5px right of its guide (the x ticks give the
            years); the guides end at the zero line, so the zero label under
            it crosses neither */}
        <line x1={XY(SURPRISE_YEAR)} x2={XY(SURPRISE_YEAR)} y1={T - 34 - row2} y2={Y(0)} />
        <text x={XY(SURPRISE_YEAR) + 5} y={T - 20 - row2} textAnchor="start">
          Extra AI starts, {SURPRISE_YEAR}
        </text>
        <line x1={XY(HEADLINE_YEAR)} x2={XY(HEADLINE_YEAR)} y1={T - 34} y2={Y(0)} />
        <text x={XY(HEADLINE_YEAR) + 5} y={T - 20} textAnchor="start">
          Extra AI in full
        </text>
      </g>
      <line className="hf-zero" x1={L} x2={R} y1={Y(0)} y2={Y(0)} />
      {band ? (
        <g className="hf-band-g">
          <path className="hf-band" d={band} />
          {/* ends inside the plot, clear of the end labels in the gutter */}
          <text className="hf-band-label" data-axis="" x={Math.min(X(bandAt) + 9 * fs * 0.55, R - 4)} y={bandMid} dy="0.35em" textAnchor="end">
            UK range, low to high
          </text>
        </g>
      ) : null}
      {order.map((l) => (
        <path key={l.id} d={pathD(l.y, X, Y, I0)} className={`hf-line is-${LINE[l.id]}${on(l)}`} data-mark={l.id} data-tip={tipOrder.indexOf(l.id)} />
      ))}
      {/* the chosen line's start: a hollow dot at its START_YEAR value */}
      {sel ? <circle className={`hf-dot-start is-${LINE[sel.id]}`} cx={X(I0)} cy={Y(sel.y[I0])} r={4} data-mark={sel.id} /> : null}
      {order.map((l) => (
        <circle key={l.id} className={`hf-dot is-${LINE[l.id]}${on(l)}`} cx={XY(HEADLINE_YEAR)} cy={Y(l.at)} r={l.id === sid ? 4.5 : 3.5} data-mark={l.id} data-tip={tipOrder.indexOf(l.id)} />
      ))}
      {labels.map((l) => (
        <text key={l.id} className={`hf-end is-${LINE[l.id]}${on(l)}`} x={X(last) + 10} y={l.y - lfs * 0.5} data-tip={tipOrder.indexOf(l.id)}>
          {/* the trailing space keeps name and value apart for a screen
              reader (the value's own x places it; nothing moves) */}
          <tspan className="hf-end-name">{`${l.short} `}</tspan>
          <tspan x={X(last) + 10} dy={lfs * 1.3} className="hf-end-value">
            {fmt(l.at)}
          </tspan>
        </text>
      ))}
    </svg>
    </ChartHover>
  );
}

// The three stats, one anatomy each: name (its definition in the tip),
// value (two decimals, signed, neutral ink) and one short line. Names and
// definitions are lib/labels.js MEASURE's. The pay line comes from the
// data (payLine: "slower growth, not a cut" only while pay still rises
// every year). National income leads as NNI, after the wear and tear on
// capital, with GNI, before depreciation, beside it (Maria's point 2); its
// line and tip are the ledger's (Landing.jsx incomeNotes), sign-aware.
// The headline year as years into the shock (the shock year is year 1): the figures
// are level gaps that year, not growth rates.
export const YEARS_ON = HEADLINE_YEAR - SURPRISE_YEAR + 1;
export function heroStats(sid, cl) {
  const y = gap(sid, 'tfp', cl, 'Y');
  const w = gap(sid, 'tfp', cl, 'w');
  const n = gap(sid, 'tfp', cl, 'NNI');
  if (y == null || w == null) return null;
  const pay = payWords(sid, cl, w);
  const inc = n == null ? null : incomeNotes(sid, cl);
  return [
    {
      id: 'gdp',
      v: 'Y',
      name: MEASURE.Y.name,
      x: y,
      line: 'produced in the UK',
      // the sign caveat where GDP's side may not survive netting the OBR's
      // own AI productivity (obr-overlap-fable.md, direction chips)
      tip: [`${MEASURE.Y.def} A gap in the level in year ${YEARS_ON} of the shock; not a growth rate.`, signCaveat(sid, cl, 'Y')].filter(Boolean).join(' '),
    },
    {
      id: 'pay',
      v: 'w',
      name: MEASURE.w.name,
      x: w,
      line: pay,
      tip: [
        'Pay per unit of labour, adjusted for skill; not average earnings.',
        pay === 'slower growth, not a cut' ? 'A gap in the level: pay still rises every year, more slowly.' : null,
        payCaveat(sid),
        payWhy(sid, cl),
      ]
        .filter(Boolean)
        .join(' '),
    },
    inc == null
      ? null
      : {
          id: 'nni',
          v: 'NNI',
          name: MEASURE.NNI.name,
          x: n,
          line: inc.line,
          beside: inc.beside,
          tip: inc.tip,
        },
  ].filter(Boolean);
}

// The landing introduction (María re-review M9).
// The introduction in two halves (Vahid, 11 Dec: "too crowded"): what the
// scenarios are, under the question; how to read the figures, as short
// icon lines under the chart they describe.
export const heroIntro = () => `${SCENARIO_COUNT_WORD} scenarios, not forecasts. In each, AI lowers labour’s share of income and raises productivity, partly overlapping what the OBR already expects.`;
export const heroRead = () => [
  { key: 'when', concept: 'timing', text: `The change starts in ${SURPRISE_YEAR}, unannounced before then, and is in full from ${HEADLINE_YEAR}.` },
  { key: 'gap', concept: 'compare', text: 'Each scenario figure is a gap against the OBR’s central forecast path, which already includes some AI.' },
  { key: 'zero', concept: 'path', text: `Zero is that path: every scenario follows it until ${SURPRISE_YEAR}.` },
];
// the chart's title: its finding when every line is above the path in the
// headline year, else what it shows (read from the lines drawn)
export const heroChartTitle = (lines) =>
  lines.length && lines.every((l) => l.at > 0)
    ? `GDP rises above the OBR’s path in every scenario`
    : `GDP against the OBR’s path, ${lines.length} scenarios`;
const STAT_ICON = { gdp: 'gdp', pay: 'pay', nni: 'gni' };

export default function Hero() {
  const { st } = useNav();
  const sid = st.s;
  const cl = primaryClosure(st.closure);
  const lines = heroSeries(cl);
  const sel = lines.find((l) => l.id === sid);
  const stats = sel ? heroStats(sid, cl) : null;
  const overlap = overlapWords(sid, cl);
  const closure = cl === BOUND ? 'no foreign capital' : 'some foreign capital';
  return (
    <section id="story-hero" className="story-hero hf" aria-labelledby="story-q">
      <div className="story-hero-text">
        <div className="hero">
          {/* the question alone: the page header above already carries
              the dashboard's name */}
          <h2 id="story-q" className="hero-q">
            <span className="hero-q-main">How could AI affect the UK economy?</span>
          </h2>
          {/* María re-review M9: how the scenarios are built, then how to
              read the page; count and years from the data */}
          <p className="hero-sub">{heroIntro()}</p>
        </div>
        <a className="story-scroll-cue" href="#story-part-1">
          <Icon name="arrowDown" size={16} /> Start with where the UK stands
        </a>
      </div>
      <figure className="story-hero-art hf-art hf-frame">
        <div className="hf-unit" role="group" aria-label={sel ? `The answer in ${HEADLINE_YEAR}, ${sel.name} scenario` : `The answer in ${HEADLINE_YEAR}`}>
          {/* the kicker: plain and muted, the figure's sources icon at its
              end. One line at every width: a figure under 480px drops the
              gap clause (the axis title under it says it), and Korinek's
              name, already a scenario's, goes without the word */}
          <p className="hf-kicker">
            {sel ? (
              <span className="hf-kicker-text">
                {sel.id === 'korinek' ? sel.short : `${sel.short} scenario`} · {HEADLINE_YEAR}
                <span className="hf-kicker-gap"> · gap to the {BASELINE_SHORT}</span> ·{' '}
              </span>
            ) : null}
            {/* the last words and the icon never part */}
            <span className="hf-kicker-end">
              {sel ? <span className="hf-kicker-text">not a forecast</span> : null}
              <SourceLine
                items={[
                  docItem('Macro model runs', REPO, 'PolicyEngine'),
                  navItem('Method: the model', 'method', 'm-model'),
                  navItem('Part 2: the headline figures', 'story', 'story-headline'),
                  ...asOfItems(),
                ]}
                groups={[
                  {
                    title: 'How to read',
                    notes: [
                      {
                        icon: 'closure',
                        text: `Main version, ${closure} (chosen in the header).`,
                      },
                      {
                        icon: 'path',
                        text: (
                          <>
                            The scenario&rsquo;s AI starts in {SURPRISE_YEAR}, unannounced before then, and is in full by {HEADLINE_YEAR}. Gaps are against the{' '}
                            <NavLink tab="method" anchor={METHOD.shock.id}>
                              OBR&rsquo;s central forecast path
                            </NavLink>
                            .
                          </>
                        ),
                      },
                    ],
                  },
                ]}
              />
            </span>
          </p>
          {stats ? (
            <dl className="hf-stats">
              {stats.map((m) => (
                <div key={m.id} className={`hf-stat is-${m.id}`}>
                  <dt className="hf-stat-name">
                    <Icon name={iconFor(STAT_ICON[m.id])} size={18} />
                    <TipTarget label={`What is ${m.name}?`} tip={<span>{m.tip}</span>}>
                      {m.name}
                    </TipTarget>
                  </dt>
                  <dd className="hf-stat-value">
                    <NavLink
                      tab="story"
                      anchor="story-headline"
                      className="hf-figure-value"
                      aria-label={`${m.name} ${fmt(m.x)} against the ${BASELINE} in ${HEADLINE_YEAR}: the headline figures in part 2`}
                    >
                      <span className="hf-num" data-path={`results.${sid}.tfp.${cl}.gaps.${m.v}.${HEADLINE_YEAR}`}>
                        {fmt(m.x)}
                      </span>
                    </NavLink>
                  </dd>
                  {m.line ? <dd className="hf-stat-line">{m.line}</dd> : null}
                  {m.beside ? (
                    <dd className="hf-stat-line hf-stat-beside">
                      {m.beside.label}{' '}
                      <span className="hf-num-beside" data-path={`results.${sid}.tfp.${cl}.gaps.${m.beside.v}.${HEADLINE_YEAR}`}>
                        {fmt(m.beside.x)}
                      </span>
                    </dd>
                  ) : null}
                </div>
              ))}
            </dl>
          ) : null}
          {/* national income's sign turns on how much of the gain the
              forecast path already has: the solved figure if it is all there */}
          {stats && overlap ? (
            <p className="hf-overlap">
              {overlap.lead}
              <span className="hf-num" data-path={overlap.path}>
                {fmt(overlap.x)}
              </span>
              {overlap.rest}
            </p>
          ) : null}
          {/* the same three figures in the late year, where the fan ends
              (Fable round 7, S2: the headline year is national income's
              best and pay's worst in the main case) */}
          {stats ? <LateLine sid={sid} cl={cl} className="hf-late" /> : null}
        </div>
        <div className="hf-chart">
        {/* the chart's own title, its finding (Vahid, 14 Dec: "better this
            title"); the axis title under it keeps the unit */}
        <h3 className="hf-chart-title">{heroChartTitle(lines)}</h3>
        <Fan lines={lines} sid={sid} cl={cl} wide />
        <Fan lines={lines} sid={sid} cl={cl} wide={false} />
        <ul className="hf-legend" aria-label={`The four scenarios, GDP gap in ${HEADLINE_YEAR}`}>
          {lines.map((l) => (
            <li key={l.id} className={`hf-chip is-${LINE[l.id]}${l.id === sid ? ' is-on' : ''}`} data-mark={l.id}>
              <span className="hf-swatch" aria-hidden="true" />
              <span className="hf-chip-name">{l.short}</span> <span className="hf-chip-value">{fmt(l.at)}</span>
            </li>
          ))}
        </ul>
          {/* how to read it, folded (Vahid, 14 Dec: explanations into
              "More info") */}
          <details className="hf-more">
            <summary>More info</summary>
            <div className="hf-read">
              {heroRead().map((r) => (
                <IconLine key={r.key} concept={r.concept} tier="ui">
                  {r.text}
                </IconLine>
              ))}
            </div>
          </details>
        </div>
      </figure>
    </section>
  );
}
