'use client';

import { Fragment } from 'react';
import IconLine from '@/components/ui/IconLine.jsx';
import Card, { SectionHeading } from '@/components/ui/Card.jsx';
import Legend from '@/components/ui/Legend.jsx';
import { NavLink } from '@/lib/nav.jsx';
import { ModelLine, PageNotes } from '@/components/ui/PageIntro.jsx';
import { linkAiFiles } from '@/tabs/explore/sources.jsx';
import { ext } from '@/tabs/shared/ui.jsx';
import { URLS, efo, EFO_PAGE } from '@/tabs/ai/links.js';
import { D, MODEL_YEAR, OBR_SCENARIO, OUTSIDE_REBUILD, PAPER_URL, entryClass, ladder, perPound, rule, useSeenBeat } from '@/tabs/story/part3/shared.jsx';
import { fmtBn, fmtBn2, fmtDecilePct, fmtGbp, fmtInputPct, fmtPence, fmtPp, fmtPpSpread, fmtShare } from '@/tabs/story/part3/format.js';
import { Bar, Plane, STEP, ValueTable, signedTick } from './charts.jsx';
import SummaryStrip from './SummaryStrip.jsx';
import { RULE_DEFS, RULE_MARGIN_PP, RULE_NAMES, SMALL_DECILE_PCT, fmtGiniPts, ruleName, rulesGap } from './figures.js';
import { REFS } from '@/tabs/story/part3/sources.jsx';
import { iconFor } from '@/lib/concepts.js';

// Explore > Households (item-24-fable.md): the household study's detail,
// apart from story part 3. Seven cards in three sections. Each card's
// title is its finding (a sentence, data-gated with a neutral fallback);
// its lead gives the figures; one unit line; the key above the chart;
// every value in its own table cell; one closed More info; one link to the
// Story scene that tells the same result. Each fact is printed once
// across part 3 and this page: a value whose home is the Story, restated
// here, carries data-axis (scripts/dumptabs.mjs and the tests skip it), as
// does a number in a sentence that the same card's chart prints. No
// control on the page: two states with room are both drawn (section 5).
// Figures from data/aiStudy2425.json (docs/story/part3-notes.md).

// The study's model year and status come from the data file.
const YEAR = D.model_year_label ?? MODEL_YEAR;
const STATUS = D.provisional === false ? (D.status ?? null) : 'provisional';
const PAPER = D.source.paper_url ?? PAPER_URL;
const CTX = `Household study PR #${D.source.pr}${STATUS ? ` (${STATUS})` : ''}, ${D.source.dataset}, ${YEAR}, commit ${D.source.commit.slice(0, 7)}`;
// a figure restated from its home (the Story, or this card's own chart)
const Ax = ({ children }) => <span data-axis="">{children}</span>;

// Orderings in words, computed, so a rerun that moves them changes the text.
const span = (is) => {
  const runs = [];
  for (const i of is) {
    const last = runs[runs.length - 1];
    if (last && i === last[1] + 1) last[1] = i;
    else runs.push([i, i]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ');
};
const sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
const deciles = (R, test) => [...Array(10).keys()].filter((i) => test(R.map((r) => r.values[i]))).map((i) => i + 1);
const name = (is) => (is.length === 1 ? `Decile ${is[0]}` : `Deciles ${span(is)}`);

// Card 6's title: the deciles that lose under all three rankings, and those
// whose sign differs (item 24: "Deciles 2 to 10 have the same sign" hid
// that decile 10's sign is positive).
export function rankingsWords(R) {
  const neg = deciles(R, (vs) => vs.every((v) => v < 0));
  const flip = deciles(R, (vs) => new Set(vs.map(sgn)).size > 1);
  if (!neg.length) return flip.length ? `${name(flip)} ${flip.length === 1 ? 'changes' : 'change'} sign across the rankings` : 'Every decile has the same sign under all three rankings';
  const lose = `${name(neg)} ${neg.length === 1 ? 'loses' : 'lose'} income in every ranking`;
  return lose;
}
// Card 6's lead: the deciles positive under all three rankings. Under 0.2%
// in size in every ranking they "move by less than 0.2%", never "gain"
// (item 24; the HBAI interval spans zero; review round 1, R1-03).
export function rankingsLead(R) {
  const pos = deciles(R, (vs) => vs.every((v) => v > 0));
  if (!pos.length) return null;
  const small = pos.every((d) => R.every((r) => Math.abs(r.values[d - 1]) < SMALL_DECILE_PCT));
  const one = pos.length === 1;
  return small ? `${name(pos)} ${one ? 'moves' : 'move'} by less than ${SMALL_DECILE_PCT}% under each ranking.` : `${name(pos)} ${one ? 'gains' : 'gain'} under all three rankings.`;
}
// Card 1: lost income tax and NI against the higher tax on dividends and
// savings, from the cost components.
export function costWords(rows) {
  const v = (id) => rows.find((r) => r.id === id)?.cost_bn ?? 0;
  const lost = v('other_income_tax') + v('employer_ni') + v('employee_ni');
  const gained = -(v('dividend_tax') + v('savings_tax'));
  return lost > gained
    ? 'Lost tax on pay exceeds extra tax on dividends and savings'
    : 'Extra tax on dividends and savings exceeds lost tax on pay';
}
// Card 2: per pound of lost pay, wage cuts against job loss (20 draws).
export function perPoundWords() {
  return perPound('wage_cuts').government_p > D.per_pound_20.job_loss.government_p
    ? 'A pound lost to wage cuts costs more than one lost to job loss'
    : 'A pound lost to job loss costs at least as much as one lost to wage cuts';
}
// Card 3: full take-up and JSA against the benchmark case on the same draws.
const L = (id) => D.ladder.find((r) => r.id === id);
export function takeupWords() {
  const c = L('central_20');
  const vs = [L('takeup'), L('takeup_jsa')].filter(Boolean);
  const steps = [c, ...vs];
  const more = steps.every((r, i) => !i || r.cost_bn > steps[i - 1].cost_bn);
  const less = steps.every((r, i) => !i || r.poverty_pp < steps[i - 1].poverty_pp);
  return more && less ? 'Fuller benefit take-up costs more and raises poverty less' : 'Fuller benefit take-up changes both cost and poverty';
}
// Economics review, round 1 (words only, computed from the data): the
// top-loaded rule's poverty rise, which the stated routes do not explain,
// and the uniform rule's spread across draws.
export function rulesReviewWords(rules) {
  const u = rules.find((r) => r.id === 'uniform');
  const out = [];
  if (u && u.cost_sd_bn >= 0.8 * u.cost_bn) out.push('Uniform: the cost’s spread across draws is about its mean.');
  return out;
}
// The data's take-up decisions: full take-up and JSA raise the cost and
// lower the poverty rise, so the benchmark poverty rise is an upper bound
// on that count; its cost is not (economics review, round 1).
export function takeupBoundWords() {
  const c = L('central_20');
  const vs = [L('takeup'), L('takeup_jsa')].filter(Boolean);
  if (!c || !vs.length || !vs.every((r) => r.cost_bn > c.cost_bn && r.poverty_pp < c.poverty_pp)) return [];
  return ['With the data’s take-up decisions, the benchmark poverty rise is an upper bound; its cost is not.'];
}
// Card 7's caveat (Fable round 7, S5): the two UC changes reach every
// claimant, the displaced or not; wage insurance only the displaced. The
// study exports no split of their effects, so none is printed. [] unless
// both kinds of response are in the data.
export function policyReachWords(rows = D.policy.rows) {
  const wi = rows.some((r) => r.reform === 'R1_wage_insurance');
  const uc = rows.filter((r) => r.reform !== 'R1_wage_insurance' && /Universal Credit|UC/.test(r.label)).length;
  if (!wi || uc < 1) return [];
  return [
    `The ${uc === 2 ? 'two ' : ''}UC change${uc === 1 ? ' is' : 's are'} not limited to the displaced; wage insurance is paid only to the displaced.`,
    `So part of the UC change${uc === 1 ? '’s' : 's’'} cost and fall in poverty is among claimants who were not displaced; the study does not split it.`,
  ];
}
export function policyWords(main) {
  const all = main.every((r) => r.poverty_pp < 0 && r.gini_pp < 0);
  return all ? 'Each response lowers poverty; their costs differ' : 'The responses differ in cost and in what they do to poverty and the Gini';
}
// Card 4's title: "displacement rule" (item 24), the conditions as before.
export function rulesWords(rules, central = 'exposure') {
  const c = rules.find((r) => r.id === central);
  const others = rules.filter((r) => r.id !== central);
  const every = rules.every((r) => r.poverty_pp > 0);
  const atLeast = others.filter((r) => r.poverty_pp >= c.poverty_pp).length;
  const lead = every ? 'Poverty rises under every displacement rule' : 'Poverty does not rise under every displacement rule';
  // T15: "least under the main rule" only when every other rule raises it
  // by at least RULE_MARGIN_PP more (Fable round 6, S4: no paired interval
  // is exported, and the headline's spread across draws is about 0.2pp)
  if (others.every((r) => r.poverty_pp - c.poverty_pp >= RULE_MARGIN_PP)) return `${lead}, least under the benchmark rule`;
  // the main rule lowest, but others within the margin: a tie, named when
  // the names fit the 14-word title limit, else counted; the gap itself is
  // in the card's More info (rulesTieWords)
  if (every && others.every((r) => Math.abs(r.poverty_pp - c.poverty_pp) < RULE_MARGIN_PP)) return 'Poverty rises by about the same under every displacement rule';
  if (atLeast === others.length) {
    // María re-review M11: the title states the result only; the tie and
    // its reason are the card's visible finding (rulesTieFinding)
    return lead;
  }
  return `${lead}; ${atLeast} of the other ${others.length} raise it at least as much as the benchmark rule`;
}
// the other rules at or above the main rule but within RULE_MARGIN_PP of it
const nearRules = (rules, central) => {
  const c = rules.find((r) => r.id === central);
  return rules.filter((r) => r.id !== central && r.poverty_pp - c.poverty_pp >= 0 && r.poverty_pp - c.poverty_pp < RULE_MARGIN_PP);
};
// Card 4's finding, visible (María re-review M11): the main rule, with its
// definition, and the rules within RULE_MARGIN_PP of it give the smallest
// poverty rises, with each figure; the gap is within the spread across
// draws, so they are not ranked. null when no rule ties with the main one.
export function rulesTieFinding(rules, central = 'exposure') {
  const c = rules.find((r) => r.id === central);
  const others = rules.filter((r) => r.id !== central);
  if (c && others.every((r) => Math.abs(r.poverty_pp - c.poverty_pp) < RULE_MARGIN_PP)) {
    // every rule within the margin, above or below: none is ranked
    const figs = [...rules].sort((a, b) => a.poverty_pp - b.poverty_pp).map((r) => fmtPp(r.poverty_pp));
    const head = 'The rules give similar poverty rises, ';
    const tail = ', too close to rank across draws.';
    return { head, figs, tail, text: `${head}${figs.slice(0, -1).join(', ')} and ${figs[figs.length - 1]}${tail}` };
  }
  if (!c || others.every((r) => r.poverty_pp - c.poverty_pp >= RULE_MARGIN_PP) || others.some((r) => r.poverty_pp < c.poverty_pp)) return null;
  const near = nearRules(rules, central);
  const names = near.map((r) => `the ${ruleName(r.id).toLowerCase()} rule`);
  const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
  const figs = [c, ...near].map((r) => fmtPp(r.poverty_pp));
  // one sentence of at most 25 words (push D, Q8.2: one short lead line)
  const head = `The benchmark rule (${RULE_DEFS[central]}) and ${list(names)} give the smallest rises, `;
  const tail = ', too close to rank across draws.';
  return { head, figs, tail, text: `${head}${list(figs)}${tail}` };
}
// Card 4's tie, a sentence for its lead: the rules the title ties with the
// main one and the largest gap (rulesGap); null when the title names no tie.
export function rulesTieWords(rules, central = 'exposure') {
  const c = rules.find((r) => r.id === central);
  const others = rules.filter((r) => r.id !== central);
  if (others.every((r) => r.poverty_pp - c.poverty_pp >= RULE_MARGIN_PP) || others.some((r) => r.poverty_pp < c.poverty_pp)) return null;
  const near = nearRules(rules, central).map((r) => ruleName(r.id).toLowerCase());
  const list = near.length > 1 ? `${near.slice(0, -1).join(', ')} and ${near[near.length - 1]}` : near[0];
  return `The ${list} ${near.length > 1 ? 'rules are' : 'rule is'} within ${rulesGap(rules, central)} of the benchmark rule on poverty.`;
}
// The runs outside the study's rebuild: a caveat line while the data file
// lists any (method.outside_rebuild).
const FLAG = OUTSIDE_REBUILD ? ['Outside the study’s attested rebuild.'] : [];
const OBR_RATE = D.sankey.displacement_rate_pct;
// One More info per card (Card's `about`): how and caveats as lines; the
// sources are references, behind the card's book icon (c0-rulings-opus.md
// ruling 4); file paths linked.
const lines = (xs) => (xs?.length ? xs.map((t, i) => <p key={i}>{t}</p>) : null);
const about = ({ how, caveats, sources }) => ({
  how: lines(how),
  caveats: lines(caveats),
  sources: sources?.length ? <div data-reference="">{lines(sources.map((t) => (typeof t === 'string' ? linkAiFiles(t) : t)))}</div> : null,
});
// a lead of one or two sentences, each its own line
const Lead = ({ children }) => <>{[children].flat().filter(Boolean).map((s, i) => <p key={i} className="hh-lead-s">{s}</p>)}</>;

// --- 0. The study's main case, at both ends of AI's cost to firms -----------
// Beside it, the benchmark (the Story's figures, restated). The benchmark
// counts no corporation tax, so its cost is not set against the main case's.
const MC = D.main_case;
function MainCase() {
  const A = MC.ai_free;
  const B = MC.ai_costly;
  const H = D.headline;
  const row = (id, label, x, main) => ({ id, label, main, cells: [fmtBn(x.cost_bn), fmtPp(x.poverty_pp), fmtGiniPts(x.gini_pp)] });
  return (
    <Card
      id="hh-main-case"
      icon="users"
      title={A.cost_bn < B.cost_bn && Math.abs(A.poverty_pp - B.poverty_pp) < 0.05 ? 'AI’s price to firms moves the cost, and barely moves poverty' : 'The cost depends on AI’s price to firms'}
      about={about({
        how: [
          'Most displaced workers return within the year, at lower pay. Firms’ saving becomes taxable profit.',
          <>
            <NavLink tab="method" sub="households" anchor="hm-main">What the main case assumes</NavLink>
          </>,
        ],
        caveats: ['The benchmark counts no corporation tax, so the two costs are not directly comparable.', 'One year’s effect, with all job losses at its start.'],
        sources: [`${MC.file}: ${MC.key}`],
      })}
      download={{
        title: 'The main case at both ends',
        context: CTX,
        table: {
          columns: ['case', 'cost_bn', 'poverty_pp', 'gini_pp'],
          rows: [
            ['main case, AI free to firms', A.cost_bn, A.poverty_pp, A.gini_pp],
            ['main case, AI takes most of the saving', B.cost_bn, B.poverty_pp, B.gini_pp],
            ['main case, AI free, jobless all year', A.full_year_out.cost_bn, A.full_year_out.poverty_pp, A.full_year_out.gini_pp],
            ['benchmark case (no corporation tax)', H.central_cost.value, H.central_poverty.value, H.central_gini.value],
          ],
        },
      }}
    >
      <ValueTable
        caption="The main case and the benchmark: cost, poverty and Gini change"
        rowHead="Case"
        cols={COLS3}
        rows={[
          row('ai_free', 'Main case, AI free to firms', A, true),
          row('ai_costly', <>Main case, AI takes <span data-input="">{100 - B.saving_kept_by_firms_pct}%</span> of the saving</>, B, true),
          row('full_year', 'As the first, but jobless all year', A.full_year_out),
          { id: 'benchmark', label: 'Benchmark case', cells: [<Ax key="c">{fmtBn(H.central_cost.value)}</Ax>, <Ax key="p">{fmtPp(H.central_poverty.value)}</Ax>, <Ax key="g">{fmtGiniPts(H.central_gini.value)}</Ax>] },
        ]}
      />
      <IconLine concept="caveat" className="hh-note">
        The benchmark leaves out corporation tax, so compare its poverty rise, not its cost.
      </IconLine>
    </Card>
  );
}

// --- 0b. The same shock over five years ---------------------------------------
// The last year only; every year is in the download. Never added to or
// netted with the one-year results (the study's own caution).
const FY = D.five_years;
const lastYear = (k) => FY[k].years[FY[k].years.length - 1];
function FiveYears() {
  const E = lastYear('even');
  const S5 = lastYear('survey');
  const COSTLY = 100 - MC.ai_costly.saving_kept_by_firms_pct;
  const rows = (k, label, y) => [
    { id: k, group: label },
    { id: `${k}-a`, label: 'Firms save the pay lost that year', cells: [fmtBn(y.cost_a_free_bn), fmtBn(y.cost_a_costly_bn)] },
    { id: `${k}-b`, label: 'Firms save the full cost of every lost job', cells: [fmtBn(y.cost_b_free_bn), fmtBn(y.cost_b_costly_bn)] },
  ];
  return (
    <Card
      id="hh-five-years"
      icon="clock"
      title="Spread over years, the cost depends on what firms save"
      about={about({
        how: [
          'Even path: a tenth of the job losses each year. Slower path: what UK firms expect.',
          'The columns set what AI costs firms: nothing, or most of the saving. A negative cost is a gain.',
        ],
        caveats: ['Not to be added to the one-year results.', 'The gains are a limit, not an estimate: AI must be free and every return to work must add new output.'],
        sources: [<><a href={`${D.source.files_base_url}${FY.file}`} target="_blank" rel="noreferrer">{FY.file}</a>: {FY.key}</>],
      })}
      download={{
        title: 'The shock over five years',
        context: CTX,
        table: { columns: ['path', ...Object.keys(E)], rows: ['even', 'survey'].flatMap((k) => FY[k].years.map((y) => [k, ...Object.values(y)])) },
      }}
    >
      <ValueTable
        caption={`Net cost in ${E.year}, in ${FY.price_year} prices`}
        rowHead="Path and what firms save"
        cols={['AI free', <span key="c">AI takes <span data-input="">{COSTLY}%</span></span>]}
        rows={[...rows('even', 'Even path', E), ...rows('survey', 'Slower path', S5)]}
      />
      <IconLine concept="timing" className="hh-note">
        Net cost in {E.year}, the fifth year, in {FY.price_year} prices. Poverty: {fmtPp(E.poverty_pp)} on the even path, {fmtPp(S5.poverty_pp)} on the slower one.
      </IconLine>
    </Card>
  );
}

// --- 1. The cost by tax and benefit (50 draws): a diverging waterfall -------
// Each line grows from where the line above ends; the landing bar is the
// net, the benchmark cost, whose home is story step 1 (data-axis here).
const SHORT = { other_income_tax: 'Income tax on earnings (net)' };
// Grouped by sign (Households redesign, R5): the lines that add to the cost
// first, then those that lower it, each group in the data's order; no
// subtotals.
export const COST_GROUPS = [
  { id: 'add', name: 'Adds to the cost', test: (v) => v >= 0 },
  { id: 'lower', name: 'Lowers the cost', test: (v) => v < 0 },
];
export function costSteps() {
  const C = D.cost_components;
  let at = 0;
  const rows = COST_GROUPS.flatMap((g) =>
    C.rows
      .filter((r) => g.test(r.cost_bn))
      .map((r) => {
        const s = { ...r, group: g.id, from: at, to: at + r.cost_bn };
        at += r.cost_bn;
        return s;
      }),
  );
  return { rows, net: { from: 0, to: C.total_bn } };
}
// a line under £0.05bn in size prints two decimals, not a phrase
const bnLine = (v) => (Math.abs(v) < 0.05 ? fmtBn2(v) : fmtBn(v));

// The cost with dividends scaled to HMRC's figures (Vahid, 11 Dec 2026): in
// view as a round difference, since its 20-draw pair (£9.3bn against £7.2bn)
// would not match the 50-draw net above it; the pair is in More info.
export const DIV = D.cost_components.dividends_scaled;
export const divNote = `Depends on the dividend data: about £${Math.abs(Math.round(DIV.difference_bn))}bn a year ${DIV.difference_bn > 0 ? 'higher' : 'lower'} if dividends are scaled to HMRC’s figures.`;

function CostByTax() {
  const C = D.cost_components;
  const [ref, e] = useSeenBeat();
  const { rows, net } = costSteps();
  const ends = rows.flatMap((r) => [r.from, r.to]);
  const lo = Math.min(0, ...ends);
  const hi = Math.max(...ends) * 1.04;
  const X = (v) => ((v - lo) / (hi - lo)) * 100;
  // a 1px guide at each line's end, down to the next row's bar (longer
  // where a group head sits between them)
  const bar = (from, to, cls, i, guide = null) => (
    <span className="hh-wf-track" aria-hidden="true">
      <span className="hh-wf-zero" style={{ left: `${X(0)}%` }} />
      {guide ? <span className={`hh-wf-guide${guide === 'head' ? ' is-over-head' : ''}`} style={{ left: `${X(to)}%` }} /> : null}
      <span
        className={`hh-wf-bar ${cls}`}
        style={{ left: `${X(Math.min(from, to))}%`, width: `${Math.abs(X(to) - X(from))}%`, transformOrigin: to < from ? 'right center' : 'left center', transitionDelay: `${i * 140}ms` }}
      />
    </span>
  );
  return (
    <Card
      id="hh-cost-lines"
      icon="landmark"
      title={costWords(C.rows)}
      unit={<span data-axis-title="y">Change in each line, £bn a year</span>}
      more={[
        { label: 'Measure', text: 'Positive is a cost to the public finances.' },
        // the benchmark cost: its home is story step 1
        { label: 'The total', text: <>The eight lines sum to a net cost of <Ax>{fmtBn(C.total_bn)}</Ax> a year.</> },
        { label: 'Sample', text: `Mean of ${C.draws} draws.` },
        { label: 'How it is drawn', text: 'Each line starts where the line above ends; the net bar starts at zero. Lines that add to the cost come first.' },
      ]}
      download={{ title: 'Cost by tax and benefit', context: CTX, table: { columns: ['line', 'cost_bn_mean', 'cost_bn_sd'], rows: C.rows.map((r) => [r.label, r.cost_bn, r.sd_bn]) } }}
      about={about({
        how: [
          'Each line is that item of the government balance, baseline to shocked.',
          '“Income tax on earnings (net)” is net of tax on the wage gains of those who keep their jobs.',
          <>
            Tax on dividends and savings rises because the benchmark case raises interest and dividend income by <span data-input="">{fmtInputPct(D.method.capital_uplift_pct)}</span>.
          </>,
        ],
        caveats: [
          'The cost counts income tax, NI and benefits; it counts no corporation tax.',
          <>
            Dividends: among people with income of <Ax>£12,570</Ax> or more, the study’s data hold <Ax>{fmtBn(DIV.data_taxpayers_bn)}</Ax>; HMRC’s survey, projected to the same year, gives <Ax>{fmtBn(DIV.hmrc_bn)}</Ax>.
          </>,
          <>
            With dividends scaled to HMRC’s figures, the net cost is <Ax>{fmtBn(DIV.scaled_bn)}</Ax>, against <Ax>{fmtBn(DIV.main_bn)}</Ax> on the same {DIV.draws} draws.
          </>,
        ],
        sources: [`${C.file}: ${C.key}`, `Dividends: ${DIV.file}`],
      })}
      story={STEP.central}
    >
      <div className={entryClass(e, 'hh-wf')} ref={ref}>
        <ValueTable
          layout="inline"
          bar
          caption="Change in each line of the government balance, £bn a year"
          rowHead="Line"
          cols={['£bn']}
          rows={[
            ...rows.flatMap((r, i) => [
              ...(i === 0 || rows[i - 1].group !== r.group ? [{ id: `g-${r.group}`, group: COST_GROUPS.find((g) => g.id === r.group).name }] : []),
              {
                id: r.id,
                label: <span title={SHORT[r.id] ? r.label : undefined}>{SHORT[r.id] ?? r.label}</span>,
                bar: bar(r.from, r.to, r.cost_bn >= 0 ? 'is-loss' : 'is-gain', i, rows[i + 1] && rows[i + 1].group !== r.group ? 'head' : 'row'),
                cells: [bnLine(r.cost_bn)],
              },
            ]),
            // the net, the benchmark cost: its home is story step 1
            { id: 'net', main: true, label: 'Net cost (benchmark case)', bar: bar(net.from, net.to, 'is-net', rows.length), cells: [<Ax key="n">{fmtBn(net.to)}</Ax>] },
          ]}
        />
        <IconLine concept="caveat" className="hh-note" data-caveat="dividends">
          {divNote}
        </IconLine>
      </div>
    </Card>
  );
}

// --- 2. Cost per pound of pay lost: one table, two draw bases ----------------
// The 20-draw rows (job loss 42p, wage cuts 55p) have their home in the
// Story's margin step: restated, data-axis. The remainder segment
// (employer NI and other items) is drawn from unrounded values and never
// printed: printed parts would not add (41p + 15p against 55p).
const PP_LABEL = {
  job_loss: 'Job loss',
  job_loss_takeup: 'Job loss, full UC take-up',
  job_loss_takeup_jsa: 'Job loss, full UC take-up and JSA',
};
function PerPound() {
  const [ref, e] = useSeenBeat();
  const j20 = D.per_pound_20.job_loss;
  const w = perPound('wage_cuts');
  const seed0 = ['job_loss', 'job_loss_takeup', 'job_loss_takeup_jsa'].map(perPound);
  const rising = seed0.every((r, i) => !i || Math.round(r.government_p) > Math.round(seed0[i - 1].government_p));
  const split = (hh, total) => [
    [hh, 'is-hh'],
    [total - hh, 'is-gov'],
  ];
  return (
    <Card
      id="hh-per-pound"
      icon="banknote"
      title={perPoundWords()}
      unit={
        <span data-axis-title="y">
          Pence lost to the public finances per <Ax>£1</Ax> of pay lost
        </span>
      }
      legend={
        <Legend
          items={[
            { key: 'hh', label: 'Tax, employee NI and benefits', kind: 'block', color: 'var(--rank-3)' },
            { key: 'gov', label: 'Employer NI and other items', kind: 'block', color: 'var(--rank-1)' },
            { key: 'ref', label: 'Not split', kind: 'block', color: 'var(--pe-gray-400)' },
          ]}
        />
      }
      numbers={
        <ValueTable
          caption="Pence per pound of pay lost, with one-draw steps"
          rowHead="Case"
          cols={['Total', 'Tax, employee NI and benefits']}
          rows={[
            { id: 'g-20', group: `${D.per_pound_20.draws} draws` },
            { id: 'ppt-job', label: 'Job loss', cells: [<Ax key="t">{fmtPence(j20.government_p)}</Ax>, <span key="o" className="hh-muted">not split</span>] },
            { id: 'ppt-cut', label: 'Wage cuts', cells: [<Ax key="t">{fmtPence(w.government_p)}</Ax>, fmtPence(w.household_p)] },
            { id: 'g-0', group: 'One draw (seed 0)' },
            ...seed0.map((r) => ({ id: `pp-${r.id}`, label: PP_LABEL[r.id], cells: [fmtPence(r.government_p), fmtPence(r.household_p)] })),
          ]}
        />
      }
      more={[{ label: 'Sample', text: `The chart: ${D.per_pound_20.draws} draws. The table adds one draw (seed 0).` }]}
      download={{
        title: 'Cost per pound lost',
        context: CTX,
        table: {
          columns: ['case', 'draws', 'government_balance_p', 'household_basis_p', 'employer_ni_p', 'range_low_p', 'range_high_p'],
          rows: [
            ['Job loss', D.per_pound_20.draws, j20.government_p, '', '', j20.min_p, j20.max_p],
            ['Wage cuts', w.draws, w.government_p, w.household_p, D.per_pound_20.wage_cuts_employer_ni_p, '', ''],
            ...seed0.map((r) => [`${r.label} (seed 0)`, r.draws, r.government_p, r.household_p, '', '', '']),
          ],
        },
      }}
      about={about({
        how: [
          'Total: the fall in the government balance, employer NI included.',
          'Of which: the part of the lost pound that lower income tax, lower employee NI and higher benefits absorb for the household.',
          D.per_pound_20.note,
          <>
            Job loss on {D.per_pound_20.draws} draws ranges from <Ax>{fmtPence(j20.min_p)}</Ax> to <Ax>{fmtPence(j20.max_p)}</Ax> across draws.
          </>,
          // Fable round 7, N1: the one-draw steps, each figure's draw set named
          rising ? (
            <>
              On one draw (seed 0), job loss costs <Ax>{fmtPence(seed0[0].government_p)}</Ax>; full Universal Credit (UC) take-up raises it to <Ax>{fmtPence(seed0[1].government_p)}</Ax> and Jobseeker’s Allowance (JSA) to{' '}
              <Ax>{fmtPence(seed0[2].government_p)}</Ax>.
            </>
          ) : (
            'On one draw (seed 0), full Universal Credit (UC) take-up and Jobseeker’s Allowance (JSA) change the job-loss figure.'
          ),
        ],
        caveats: ['The seed-0 rows are one draw; compare them with each other, not with the 20-draw rows.', ...FLAG],
        sources: [`${j20.file} (run channel_displacement)`, `${D.per_pound_20.file} (variant cut_only)`, `seed 0: ${perPound('job_loss').file}`, 'results/takeup/takeup_draws.csv (scenario disp_only)'],
      })}
      story={STEP.margin}
    >
      <div className={entryClass(e, 'hh-pp')} ref={ref}>
        <ValueTable
          layout="barline"
          bar
          caption="Pence per pound of gross pay removed"
          rowHead="Case"
          cols={['Total']}
          rows={[
            {
              id: 'pp-job',
              label: 'Job loss',
              bar: <Bar value={j20.government_p} max={100} fill="is-ref" />,
              cells: [<Ax key="t">{fmtPence(j20.government_p)}</Ax>],
            },
            {
              id: 'pp-cut',
              label: 'Wage cuts',
              bar: <Bar parts={split(w.household_p, w.government_p)} max={100} />,
              cells: [<Ax key="t">{fmtPence(w.government_p)}</Ax>],
            },
          ]}
          foot={
            <span className="hh-scale" data-axis="">
              {[0, 50, 100].map((t) => (
                <span key={t} style={{ left: `${t}%` }}>
                  {t}p
                </span>
              ))}
            </span>
          }
        />
      </div>
    </Card>
  );
}

// --- 3. Every variant: one cost × poverty plane, then its table ---------------
// The benchmark case on 20 draws and wage cuts (their cost and poverty have
// their home in the Story's margin step: data-axis here), full take-up and
// JSA (home here), and the OBR-sized runs, a different, smaller shock in
// their own group and colour. Arrows: benchmark case to full take-up to JSA,
// within each group; none joins the groups.
const VARIANTS = [
  { id: 'central_20', n: 1, label: 'Job loss (benchmark case)', main: true, story: true, lab: 'Benchmark case', pos: 'l', npos: 't' },
  { id: 'takeup', n: 2, label: 'Full Universal Credit (UC) take-up for the displaced', lab: 'Full take-up', pos: 't', npos: 't' },
  { id: 'takeup_jsa', n: 3, label: 'Full take-up and 26 weeks of Jobseeker’s Allowance (JSA)', lab: 'Plus JSA', pos: 'r' },
  { id: 'wage_cuts', n: 4, label: 'Wage cuts of the same gross size', story: true, lab: 'Wage cuts', pos: 'tl', npos: 't' },
  { id: 'obr', n: 5, label: 'Job loss alone', group: 'b', npos: 'l' },
  { id: 'obr_takeup', n: 6, label: 'Full UC take-up', group: 'b', lab: 'OBR-sized shock', pos: 'b', npos: 't' },
  { id: 'obr_takeup_jsa', n: 7, label: 'Full take-up and JSA', group: 'b' },
];
export const VARIANT_ARROWS = [
  ['central_20', 'takeup'],
  ['takeup', 'takeup_jsa'],
  ['obr', 'obr_takeup'],
  ['obr_takeup', 'obr_takeup_jsa'],
];
// Card 3's lead (push D, Q8.4: it supports the title): full take-up, then
// JSA, against the benchmark case on the same draws, from the data.
export function takeupLead() {
  const c = L('central_20');
  const steps = [c, L('takeup'), L('takeup_jsa')].filter(Boolean);
  const up = steps.length > 1 && steps.every((r, i) => !i || (r.cost_bn > steps[i - 1].cost_bn && r.poverty_pp < steps[i - 1].poverty_pp));
  return up
    ? `On the same ${c.draws} draws, each step from the benchmark case raises the cost and lowers the poverty rise.`
    : `Full take-up and JSA are compared with the benchmark case on the same ${c.draws} draws.`;
}
// Card 3's More info: wage cuts against job loss on the same 20 draws.
function marginLead() {
  const j = L('central_20');
  const w = L('wage_cuts');
  if (!(w.cost_bn > j.cost_bn && w.poverty_pp < j.poverty_pp)) return 'Wage cuts of the same gross size are compared with job loss on the same draws.';
  return (
    <>
      Wage cuts of the same gross size cost <Ax>{fmtBn(w.cost_bn)}</Ax> and raise poverty by <Ax>{fmtPpSpread(w.poverty_pp)}</Ax>, against <Ax>{fmtBn(j.cost_bn)}</Ax> and <Ax>{fmtPpSpread(j.poverty_pp)}</Ax> for job loss on the same draws.
    </>
  );
}
const COLS3 = ['Cost', 'Poverty', 'Gini'];

function Variants() {
  const [ref, e] = useSeenBeat();
  const xs = VARIANTS.map((v) => ladder(v.id));
  const xMax = Math.max(...xs.map((r) => r.cost_bn)) * 1.08;
  const yMax = Math.max(...xs.map((r) => r.poverty_pp)) * 1.15;
  const row = (v) => {
    const r = ladder(v.id);
    // the benchmark case and wage cuts: cost and poverty restated from the Story
    const home = (x) => (v.story ? <Ax>{x}</Ax> : x);
    return {
      id: v.id,
      main: v.main,
      marker: { tone: v.group ?? 'a', ring: v.main, n: v.n },
      label: v.label,
      cells: [home(fmtBn(r.cost_bn)), home(fmtPp(r.poverty_pp)), fmtGiniPts(r.gini_pp)],
    };
  };
  return (
    <Card
      id="hh-ladder"
      icon="layers"
      title={takeupWords()}
      numbers={
        <ValueTable
          caption="Cost, poverty and Gini change for each variant"
          rowHead="Variant"
          cols={COLS3}
          rows={[
            { id: 'g-main', group: 'Benchmark shock' },
            ...VARIANTS.filter((v) => !v.group).map(row),
            {
              id: 'g-obr',
              group: (
                <>
                  OBR-sized shock, <span data-input="">{fmtInputPct(OBR_RATE)}</span> of employees displaced
                </>
              ),
            },
            ...VARIANTS.filter((v) => v.group).map(row),
          ]}
        />
      }
      more={[
        { label: 'Measure', text: 'Absolute poverty before housing costs; the Gini on its 0 to 100 scale.' },
        // the count from the variants drawn, not a literal (item 36, E12)
        { label: 'Sample', text: `${[...new Set(xs.map((r) => r.draws))].join(' or ')} draws, the same seeds as the benchmark case.` },
      ]}
      download={{
        title: 'Every variant of the shock',
        context: CTX,
        table: { columns: ['variant', 'draws', 'cost_bn', 'poverty_bhc_pp', 'gini_points'], rows: D.ladder.map((r) => [r.label, r.draws, r.cost_bn, r.poverty_pp, r.gini_pp]) },
      }}
      about={about({
        how: [
          takeupLead(),
          'Take-up, JSA and wage cuts reuse seeds 0 to 19 of the benchmark case.',
          marginLead(),
          <>
            On those {L('central_20').draws} draws the benchmark case costs <Ax>{fmtBn(L('central_20').cost_bn)}</Ax>; the {L('central_50')?.draws ?? D.cost_components.draws}-draw headline is <Ax>{fmtBn(D.cost_components.total_bn)}</Ax>.
          </>,
        ],
        caveats: ['The OBR-sized shock is a different, smaller shock (no wage or capital-income change), not a step from the benchmark case.', `It is sized to ${OBR_SCENARIO}.`, ...takeupBoundWords(), ...FLAG],
        sources: [
          'results/robustness/dividend_coverage_draws.csv (run central)',
          'results/takeup/takeup_draws.csv',
          'results/wage_cut/wage_cut_draws.csv (variant table3)',
          'results/next_runs/obr_benchmark.json',
          <>26 weeks: the {ext(URLS.jsa, 'new-style JSA limit (GOV.UK)')}</>,
          <>OBR-sized: the study&rsquo;s conversion of {ext(efo(EFO_PAGE.box22), 'OBR Box 2.2')}&rsquo;s unemployment rise</>,
        ],
      })}
      story={STEP.margin}
    >
      <div className={entryClass(e, 'hh-plane-wrap')} ref={ref}>
        <Plane
          on={e.on}
          label="Scatter: cost against the poverty rise for each variant; arrows run from the benchmark case to full take-up to JSA, within each group"
          points={VARIANTS.map((v) => ({ id: v.id, n: v.n, npos: v.npos, group: v.group, ring: v.main, name: v.label, lab: v.lab, pos: v.pos, x: ladder(v.id).cost_bn, y: ladder(v.id).poverty_pp }))}
          arrows={VARIANT_ARROWS}
          keyItems={[...VARIANTS.filter((v) => !v.group).map((v) => [v.n, v.lab]), ['5–7', 'OBR-sized shock: cases 1–3 again']]}
          xMax={xMax}
          yMax={yMax}
          xUnit={(t) => `£${t}bn`}
          yUnit="pp"
          yTitle="Rise in absolute poverty"
          xTitle="Cost to the public finances"
        />
      </div>
    </Card>
  );
}

// --- 4. Three displacement rules: the same plane, 50 draws --------------------
// Cost and poverty under the four stylised rules have their home in the
// Story's rules step, the main rule's three figures in step 1: restated,
// data-axis. The top-loaded extreme case is on the scale (x to £30bn).
// Younger workers and By AI exposure sit almost on one point: their labels
// go to opposite sides.
const RULES = [
  { id: 'uniform', n: 1, pos: 'br' },
  { id: 'junior', n: 2, pos: 'th', npos: 'l' },
  { id: 'exposure', n: 3, main: true, pos: 'rw', npos: 'r' },
];
// Card 4's lead: the cheapest and dearest of the four stylised rules, then
// the extreme case (its cost has its home in this card's table), then the
// title's tie, if any (rulesTieWords).
function rulesLead() {
  const four = RULES.filter((r) => !r.own).map((r) => rule(r.id));
  const lo = four.reduce((a, b) => (b.cost_bn < a.cost_bn ? b : a));
  const hi = four.reduce((a, b) => (b.cost_bn > a.cost_bn ? b : a));
  return {
    lead: (
      <>
        Across the three rules, the cost runs from <Ax>{fmtBn(lo.cost_bn)}</Ax> under {ruleName(lo.id)} to <Ax>{fmtBn(hi.cost_bn)}</Ax> under {ruleName(hi.id)}.
      </>
    ),
  };
}
// the tie finding, its figures marked as restated (their home is part 3)
function TieFinding({ f }) {
  return (
    <span data-claim="rules-tie">
      {f.head}
      {f.figs.map((x, i) => (
        <span key={x}>
          {i ? (i === f.figs.length - 1 ? ' and ' : ', ') : null}
          <Ax>{x}</Ax>
        </span>
      ))}
      {f.tail}
    </span>
  );
}
function Rules() {
  const [ref, e] = useSeenBeat();
  const all = RULES.map((r) => rule(r.id));
  const xMax = Math.ceil((Math.max(...all.map((r) => r.cost_bn)) * 1.05) / 10) * 10;
  const yMax = Math.max(...all.map((r) => r.poverty_pp)) * 1.12;
  const label = (x) => (x.main ? `${ruleName(x.id)} (benchmark case)` : ruleName(x.id));
  return (
    <Card
      id="hh-rules"
      icon="users"
      title={rulesWords(D.rules)}
      numbers={
        <>
          <ValueTable
            caption="Cost, poverty and Gini change under each displacement rule"
            rowHead="Displacement rule"
            cols={COLS3}
            rows={RULES.map((x) => {
              const r = rule(x.id);
              // the four stylised rules' cost and poverty, and all three of the
              // main rule's: their home is the Story
              const home = (v, gini = false) => (x.own || (gini && !x.main) ? v : <Ax>{v}</Ax>);
              return {
                id: x.id,
                main: x.main,
                marker: { tone: x.own ? 'off' : 'c', ring: x.main, n: x.n },
                label: label(x),
                cells: [home(fmtBn(r.cost_bn)), home(fmtPp(r.poverty_pp)), home(fmtGiniPts(r.gini_pp), true)],
              };
            })}
          />
          {/* what each rule does, in Household method's words (María re-review M11) */}
          <ul className="hh-rule-defs" aria-label="What each displacement rule does">
            {RULES.map((x) => (
              <li key={x.id}>
                <b>{label(x)}:</b> {RULE_DEFS[x.id]}.
              </li>
            ))}
          </ul>
        </>
      }
      more={[
        { label: 'Measure', text: 'Absolute poverty before housing costs; the Gini on its 0 to 100 scale.' },
        { label: 'Sample', text: `${rule('uniform').draws} draws, the same seeds for every rule.` },
        { label: 'Not ranked', text: `Rules whose poverty rises are within ${RULE_MARGIN_PP}pp of the benchmark rule’s are not ranked. The margin is this page’s choice, narrower than the spread of a single draw.` },
      ]}
      download={{
        title: 'Three rules for who loses the job',
        context: CTX,
        table: { columns: ['rule', 'draws', 'cost_bn', 'cost_sd_bn', 'poverty_bhc_pp', 'gini_points'], rows: D.rules.map((r) => [ruleName(r.id), r.draws, r.cost_bn, r.cost_sd_bn, r.poverty_pp, r.gini_pp]) },
      }}
      about={about({
        read: [rulesTieFinding(D.rules) ? <TieFinding key="tie" f={rulesTieFinding(D.rules)} /> : rulesLead().lead],
        how: ['Every rule displaces the same expected number of employees.', 'Wage and capital-income changes are the same under every rule.', ...(rulesTieFinding(D.rules) ? [rulesLead().lead] : [])],
        caveats: [
          'The rules are the study’s stylised designs.',
          ...rulesReviewWords(D.rules),
        ],
        sources: [`${D.rules[0].file}: exchequer_cost_bn, poverty_change_bhc_pp, gini_change_pp`],
      })}
      story={STEP.rules}
    >
      <div className={entryClass(e, 'hh-plane-wrap')} ref={ref}>
        <Plane
          on={e.on}
          label="Scatter: cost against the poverty rise under each displacement rule"
          points={RULES.map((x) => ({ id: x.id, n: x.n, npos: x.npos, ring: x.main, group: x.own ? 'off' : 'c', name: label(x), lab: RULE_NAMES[x.id].short, pos: x.pos, x: rule(x.id).cost_bn, y: rule(x.id).poverty_pp }))}
          xMax={xMax}
          yMax={yMax}
          xUnit={(t) => `£${t}bn`}
          yUnit="pp"
          yTitle="Rise in absolute poverty"
          xTitle="Cost to the public finances"
        />
      </div>
    </Card>
  );
}

// --- 5. Who the displaced are (OBR-sized run): three bar sets ----------------
// Not a funnel: the three claim shares have three bases, and 53% > 48%.
// The three limits overlap, so three separate bars, never stacked. UC per
// person is drawn for both take-up cases (item 24: a two-state switch that
// changes one number is drawn as two bars).
// Card 5's title (Fable round 7, S6): the take-up of entitled units, not
// the 48% of all units (which counts units with no entitlement), against
// entitled units with someone already unemployed. Within 14 words; UC is
// spelt out on the page above (card 3).
export function displacedWords(X = D.displaced) {
  return X.claim_uc_entitled.value < X.existing_unemployed_claim.value
    ? 'Entitled displaced workers would claim UC less often'
    : 'Entitled displaced workers would claim UC at least as often';
}
function Displaced() {
  const X = D.displaced;
  const [ref, e] = useSeenBeat();
  // the UC capital limit, stated in the data as text ("16,000")
  const limit = Number(String(D.method.uc_capital_limit_gbp).replace(/,/g, ''));
  const gbpMax = Math.max(X.uc_per_displaced.value, X.uc_per_displaced_takeup.value, X.uc_per_existing_unemployed.value) * 1.05;
  const set = (id, head, rows, max, fmt) => (
    <div className="hh-set" key={id}>
      <p className="hh-set-head" data-axis-title="y">{head}</p>
      <ValueTable
        layout="barline"
        bar
        caption={head}
        rowHead="Group"
        cols={['Value']}
        className="hh-set-tbl"
        rows={rows.map(([k, label, ref2], i) => ({
          id: k,
          label,
          bar: <Bar value={X[k].value} max={max} fill={ref2 ? 'is-ref' : 'is-neutral'} delay={i * 160} />,
          cells: [fmt(X[k].value)],
        }))}
      />
    </div>
  );
  return (
    <Card
      id="hh-displaced"
      icon="usersRound"
      title={displacedWords(X)}
      numbers={set(
          'limits',
          'What limits entitlement, % of units',
          [
            [
              'capital_over_limit',
              <>
                Capital above <span data-input="">{fmtGbp(limit)}</span> (no UC)
              </>,
            ],
            ['other_earner', 'Another earner in the benefit unit'],
            ['homeowner', 'Own their home (no housing element)'],
          ],
          100,
          fmtShare,
        )}
      more={[
        {
          label: 'Measure',
          text: (
            <>
              Among entitled units with a displaced worker, <Ax>{fmtShare(X.claim_uc_entitled.value)}</Ax> would claim Universal Credit (UC), against <Ax>{fmtShare(X.existing_unemployed_claim.value)}</Ax> with someone already unemployed. Counting units with no entitlement, <Ax>{fmtShare(X.claim_uc.value)}</Ax> of all units with a displaced worker would.
            </>
          ),
        },
        {
          label: 'Settings',
          text: (
            <>
              The OBR-sized shock, <span data-input="">{fmtInputPct(OBR_RATE)}</span> of employees displaced.
            </>
          ),
        },
      ]}
      download={{
        title: 'Who the displaced are',
        context: CTX,
        table: {
          columns: ['measure', 'value', 'unit'],
          rows: ['claim_uc', 'claim_uc_entitled', 'existing_unemployed_claim', 'capital_over_limit', 'other_earner', 'homeowner', 'uc_per_displaced', 'uc_per_displaced_takeup', 'uc_per_existing_unemployed'].map((k) => [X[k].label, X[k].value, X[k].unit]),
        },
      }}
      about={about({
        how: [
          'Each benefit unit keeps the UC take-up decision drawn for it in the data.',
          // Fable round 7, S6: what the all-units share counts
          'The share of all units counts every unit whose take-up decision is on, entitled or not; units with capital above the limit get no UC.',
          'So fewer units receive UC than the share of all units suggests; the data do not give the share receiving it.',
          'A partner’s earnings reduce the UC award; capital above the limit removes it; owners get no housing element.',
        ],
        caveats: ['Shares count benefit units, not persons.', 'The three groups in “What limits entitlement” overlap; the data give no cross-tabulation.', 'The take-up decisions are the dataset’s imputation, not DWP take-up statistics.', ...FLAG],
        sources: [`${X.claim_uc.file} (diagnostics.obr, existing_unemployed)`, `UC per worker: ${X.uc_per_displaced.file}`, 'results/takeup/takeup_draws.csv', <>Capital limit: {ext(URLS.ucEligibility, 'UC eligibility (GOV.UK)')}</>],
      })}
      story={STEP.pound}
    >
      <div className={entryClass(e, 'hh-disp')} ref={ref}>
        {set(
          'claim',
          'Would claim Universal Credit (UC), % of units',
          [
            ['claim_uc', 'All units with a displaced worker'],
            ['claim_uc_entitled', 'Those entitled to UC once displaced'],
            ['existing_unemployed_claim', 'Entitled units with someone already unemployed', true],
          ],
          100,
          fmtShare,
        )}
        {set(
          'uc',
          'UC added in a year, £ per person',
          [
            ['uc_per_displaced', 'Per displaced worker, take-up as in the data'],
            ['uc_per_displaced_takeup', 'Per displaced worker, full take-up'],
            ['uc_per_existing_unemployed', 'Per person already unemployed', true],
          ],
          gbpMax,
          fmtGbp,
        )}
      </div>
    </Card>
  );
}

// --- 6. Deciles under three rankings: three dots per decile -------------------
// The HBAI values have their home in the Story's deciles step: the value
// column restates them (data-axis). Decile 1 is grey in every ranking.
const RANK_FILL = ['p3-fill-rank-1', 'p3-fill-rank-2', 'p3-fill-rank-3'];
const RANK_COLOR = ['var(--rank-1)', 'var(--rank-2)', 'var(--rank-3)'];
const HBAI = (
  <abbr title="Households Below Average Income, the DWP’s official income measure" className="hh-abbr">
    HBAI
  </abbr>
);
// the legend's short names; the download keeps the data's labels
const RANK_SHORT = {
  hbai: <span>{HBAI} income (the study’s ranking)</span>,
  pre_pension: 'Income before pension contributions',
  hbai_excl_large_ppc: <span>{HBAI}, large pension contributors left out</span>,
};
// short ranking names for the hover tip (plain text: it is drawn by CSS)
const RANK_TIP = { hbai: 'Household income (the study)', pre_pension: 'Before pension contributions', hbai_excl_large_ppc: 'Large pension savers left out' };
function Rankings() {
  const R = D.rankings;
  const [ref, e] = useSeenBeat();
  const all = R.flatMap((r) => r.values);
  const lo = Math.floor(Math.min(0, ...all));
  const hi = Math.ceil(Math.max(0, ...all));
  const X = (v) => ((v - lo) / (hi - lo)) * 100;
  const tks = [];
  for (let t = lo; t <= hi; t += 1) tks.push(t);
  const lead = rankingsLead(R);
  return (
    <Card
      id="hh-rankings"
      icon="bars"
      title={rankingsWords(R)}
      unit={<span data-axis-title="y">% change in disposable income, by decile</span>}
      legend={<Legend label="Rankings" items={R.map((r, i) => ({ key: r.id, label: RANK_SHORT[r.id] ?? r.label, kind: i ? 'dot' : 'block', color: RANK_COLOR[i] }))} />}
      more={[
        { label: 'How to read', text: 'The bar is the study’s ranking; the dots are the two other rankings.' },
        ...(lead ? [{ label: 'The top', text: <Ax>{lead}</Ax> }] : []),
        { label: 'Measure', text: 'Disposable income before housing costs.' },
        { label: 'Settings', text: 'The benchmark case.' },
        { label: 'Sample', text: `${D.deciles.draws} draws.` },
      ]}
      download={{
        title: 'Deciles under three rankings',
        context: CTX,
        table: { columns: ['decile', ...R.map((r) => r.id)], rows: Array.from({ length: 10 }, (_, i) => [i + 1, ...R.map((r) => r.values[i])]) },
      }}
      about={about({
        how: [
          'Each household is weighted by its number of members.',
          'The rankings differ only in how households are placed in deciles.',
          // Fable round 7, N5: why the Gini can rise while a low decile gains
          'Deciles are by income before the shock; the Gini is measured after it, so it also counts the displaced who fall within and across deciles.',
          'The study does not decompose the Gini change.',
        ],
        caveats: [
          'Decile 1 includes households with large pension contributions that also receive capital income.',
          <>
            Decile 1 under the three rankings:{' '}
            {R.map((r, i) => (
              <Fragment key={r.id}>
                {i ? ', ' : ''}
                <Ax>{fmtDecilePct(r.values[0])}</Ax>
              </Fragment>
            ))}
            .
          </>,
        ],
        sources: ['results/appendix/decile_ranking_sensitivity.csv: disposable_change_pct'],
      })}
      story={STEP.deciles}
    >
      <div className={entryClass(e, 'hh-db')} ref={ref}>
        <div role="table" aria-label="Change in disposable income by decile, three rankings" className="hh-db-table">
          <div role="row" className="hh-db-axis">
            <span role="columnheader" className="hh-db-label">
              <span className="visually-hidden">Decile</span>
            </span>
            <span className="hh-db-ticks" aria-hidden="true" data-axis="">
              {tks.map((t) => (
                <span key={t} className={t % 2 ? 'is-odd' : undefined} style={{ left: `${X(t)}%` }}>
                  {signedTick(t)}%
                </span>
              ))}
            </span>
            <span role="columnheader" className="hh-db-head">
              {HBAI}
            </span>
            <span role="columnheader" className="visually-hidden">
              Other rankings
            </span>
          </div>
          {Array.from({ length: 10 }, (_, i) => {
            const vs = R.map((r) => r.values[i]);
            const first = i === 0;
            return (
              <div
                role="row"
                key={i}
                className={`hh-db-row has-hover-tip${first ? ' is-caveat' : ''}`}
                // every ranking's value on hover, drawn by CSS from this
                // attribute so the figure registry does not count it twice
                data-hover={[`Decile ${i + 1}`, ...R.map((r, k) => `${RANK_TIP[r.id] ?? r.label}: ${fmtDecilePct(vs[k])}`)].join('\n')}
                data-decile={i + 1} style={{ '--beat': `${(first ? 10 : i) * 60}ms` }}>
                <span role="rowheader" className="hh-db-label">
                  {i === 0 ? '1 (bottom)' : i === 9 ? '10 (top)' : i + 1}
                </span>{' '}
                {/* a diverging bar from zero for the study's ranking, the
                    two other rankings as dots on the same row (Households
                    redesign, R9: no toggle, so decile 1's sign change shows) */}
                <span className="hh-db-track" aria-hidden="true">
                  <span className="hh-db-zero" style={{ left: `${X(0)}%` }} />
                  <span
                    className={`hh-db-bar ${first ? 'p3-fill-muted' : RANK_FILL[0]}${vs[0] < 0 ? ' is-neg' : ''}`}
                    style={{ left: `${X(Math.min(0, vs[0]))}%`, width: `${Math.abs(X(vs[0]) - X(0))}%` }}
                  />
                  {vs.slice(1).map((v, k) => (
                    <span key={k} className={`hh-db-dot ${first ? 'p3-fill-muted' : RANK_FILL[k + 1]}`} style={{ left: `${X(v)}%` }} />
                  ))}
                </span>{' '}
                {/* the study's ranking, restated from the Story's deciles step
                    (its 20-draw values, deciles.values: the Story's figure
                    exactly; the rankings file agrees to within 0.01) */}
                <span role="cell" className={`hh-db-val${first ? ' hh-muted' : ''}`}>
                  <Ax>{fmtDecilePct(D.deciles.values[i])}</Ax>
                </span>
                {/* the two other rankings, drawn as dots, for screen readers
                    (dashboard review D9; an aria-label, so the figure
                    registry, which reads visible text, counts them once) */}
                <span role="cell" className="visually-hidden" aria-label={R.slice(1).map((r, k) => `${r.label}: ${fmtDecilePct(vs[k + 1])}`).join('; ')} />
              </div>
            );
          })}
        </div>
        {/* the shared IconLine takes the concept itself: this file names
            raw lucide icons in its section list, so it names no concept helper */}
        <IconLine concept="caveat" className="hh-note" data-caveat="bottom-decile">
          Decile 1, grey: its sign changes with the ranking, so no conclusion is drawn.
        </IconLine>
      </div>
    </Card>
  );
}

// --- 7. Policy responses (50 draws): the cost and poverty plane, then its table
// (Households redesign, R7). Three points, the responses on the benchmark
// shock, numbered in the study's order, no ring, no arrow, no guide: all
// three are on the benchmark case, so none is "the benchmark case". y is the change
// in absolute poverty, zero at the top. The costing basis is shown under
// the plane. The table keeps the study's order, with wage insurance under
// the two other displacement rules as indented sub-rows. No ranking words,
// no cost-per-point figure.
// direct labels in words; under 460px the numbers sit apart (2 right, 3
// left), as points 2 and 3 are close
const POLICY_LAB = {
  R1_wage_insurance: { lab: 'Wage insurance', pos: 'l', npos: 'l' },
  R2_uc_circuit_breaker: { lab: 'Higher UC allowance', pos: 'r', npos: 'r' },
  R3_cap_suspension_taper_cut: { lab: 'Cap suspended, lower taper', pos: 't', npos: 'l' },
};
function Policy() {
  const P = D.policy;
  const [ref, e] = useSeenBeat();
  const main = P.rows.filter((r) => r.family === 'exposure');
  const others = (reform) => P.rows.filter((r) => r.reform === reform && r.family !== 'exposure');
  const costs = main.map((r) => r.cost_bn);
  const xMax = Math.ceil((Math.max(...costs) * 1.05) / 10) * 10;
  const yMin = -Math.ceil((Math.abs(Math.min(0, ...main.map((r) => r.poverty_pp))) * 1.05) / 0.5) * 0.5;
  const n = Object.fromEntries(main.map((r, i) => [r.id, i + 1]));
  const row = (r, sub = false) => ({
    id: r.id,
    sub,
    label: sub ? `Under the ${ruleName(r.family).toLowerCase()} rule` : <span data-input="">{r.label}</span>,
    marker: sub ? undefined : { tone: 'c', n: n[r.id] },
    cells: [fmtBn(r.cost_bn), fmtPp(r.poverty_pp), fmtGiniPts(r.gini_pp)],
  });
  return (
    <Card
      id="hh-policy"
      icon="handshake"
      title={policyWords(main)}
      lead={
        <Lead>
          {/* María re-review M12 (Fable 5.2 ruling for Vahid): stylised
              illustrations, not recommendations, said on the card */}
          <span data-claim="policy-stylised">Stylised illustrations from the household study, not recommendations.</span>
        </Lead>
      }
      // the plane carries the axis titles, as on cards 3 and 4
      numbers={
        <ValueTable
          layout="stack"
          caption="Cost, poverty and Gini change for each policy response"
          rowHead="Response"
          cols={COLS3}
          rows={main.flatMap((r) => [row(r), ...others(r.reform).map((o) => row(o, true))])}
        />
      }
      more={[
        { label: 'How to read', text: 'Lower on the chart is a larger fall in poverty; further right is a higher cost.' },
        { label: 'Compared with', text: 'The benchmark case after the shock, not today.' },
        { label: 'Sample', text: `${P.rows[0].draws} draws.` },
      ]}
      download={{
        title: 'Policy responses',
        context: CTX,
        table: {
          columns: ['reform', 'displacement_rule', 'draws', 'cost_bn', 'cost_sd_bn', 'poverty_bhc_pp', 'poverty_sd_pp', 'gini_points'],
          rows: P.rows.map((r) => [r.reform, r.family, r.draws, r.cost_bn, r.cost_sd_bn, r.poverty_pp, r.poverty_sd_pp, r.gini_pp]),
        },
      }}
      about={about({
        how: [
          'Each response is simulated on top of the benchmark shock.',
          'Poverty lines are held at their shocked values.',
          'Wage insurance is an untaxed transfer that means tests ignore.',
          'The indented rows are wage insurance again, under the other two displacement rules.',
          <>
            The costs run from <Ax>{fmtBn(Math.min(...costs))}</Ax> to <Ax>{fmtBn(Math.max(...costs))}</Ax> a year.
          </>,
        ],
        caveats: ['The designs are the study’s own.', ...policyReachWords(P.rows), 'They differ in aim, take-up and administration.', 'Compared on cost, poverty and the Gini only; not ranked.'],
        sources: [`${P.file}: ${P.key}`],
      })}
    >
      <div className={entryClass(e, 'hh-plane-wrap')} ref={ref}>
        <Plane
          on={e.on}
          label="Scatter: cost against the change in absolute poverty for each policy response"
          points={main.map((r) => ({ id: r.id, n: n[r.id], group: 'c', name: r.label, lab: POLICY_LAB[r.reform]?.lab ?? r.label, pos: POLICY_LAB[r.reform]?.pos ?? 'r', npos: POLICY_LAB[r.reform]?.npos, x: r.cost_bn, y: r.poverty_pp }))}
          xMax={xMax}
          yMax={0}
          yMin={yMin}
          yStep={0.5}
          xUnit={(t) => `£${t}bn`}
          yUnit="pp"
          yTitle="Change in absolute poverty"
          xTitle="Cost to the public finances"
        />
        {/* the costing basis, shown once, under the plane (R7.3) */}
        <IconLine concept="caveat" className="hh-note" data-caveat="costing">
          Costs are not like for like: wage insurance is gross, the two UC changes are net of withdrawal elsewhere.
        </IconLine>
      </div>
    </Card>
  );
}

// --- page ------------------------------------------------------------------------
// The result files, the commit and how the page is built: on Method and
// sources > Detail and sources (item 23), one line here.
function DetailLink() {
  return (
    <div className="hh-detail-link mx-src-more">
      <IconLine concept="source">
        <NavLink tab="method" sub="code" anchor="detail-sources">
          Detail and sources: result files, commit, how the page is built
        </NavLink>
      </IconLine>
    </div>
  );
}

// The page's three sections, for the nav under the question: titles only.
export const SECTIONS = [
  { id: 'hh-main', title: 'The study’s main case', icon: iconFor('scenario'), sub: 'UK evidence on time out of work, pay on return and firms’ saving' },
  { id: 'hh-cost', title: 'What moves the cost', icon: iconFor('finances'), sub: 'The benchmark case: which taxes and benefits change, and what moves the total' },
  { id: 'hh-who', title: 'Who loses income', icon: iconFor('workers'), sub: 'Who would claim support, and which income groups lose' },
  { id: 'hh-responses', title: 'Policy responses', icon: iconFor('policy'), sub: 'Three examples, each added to the benchmark case' },
];

// The head: the question (with the sources-and-notes icon: the paper, the
// housing-costs basis, the story's headlines), the model row (the household
// study's model line, item 22), the three section links.
export default function HouseholdsExplore() {
  const [main, cost, who, resp] = SECTIONS;
  return (
    <div className="hh-page">
      <header className="hh-lead page-intro">
        <h2 className="hh-question page-q">
          <span>What moves the cost, and who loses income?</span>
          <PageNotes
            groups={[
              {
                title: 'About this page',
                notes: [
                  {
                    icon: 'source',
                    text: (
                      <a href={PAPER} target="_blank" rel="noreferrer">
                        {`${STATUS === 'provisional' ? 'Draft: ' : ''}${REFS.ahmadi.title} (PDF)`}
                      </a>
                    ),
                  },
                  {
                    icon: 'poverty',
                    text: (
                      <>
                        Poverty is{' '}
                        <a href={URLS.hbai} target="_blank" rel="noreferrer" title="DWP's HBAI publishes both bases; absolute poverty holds the line at its baseline value">
                          before housing costs
                        </a>
                      </>
                    ),
                  },
                  {
                    icon: 'link',
                    text: (
                      <NavLink tab="story" anchor="story-part-3">
                        Headlines in story part 3
                      </NavLink>
                    ),
                  },
                ],
              },
            ]}
          />
        </h2>
        <div className="model-row">
          <ModelLine link />
        </div>
        <SummaryStrip />
        {/* no section pills (Vahid, 14 Dec: "remove") */}
      </header>
      <SectionHeading id={main.id} icon={main.icon} title={main.title}>
        {main.sub}
      </SectionHeading>
      <div className="card-grid cols-2">
        <MainCase />
        <FiveYears />
      </div>
      <SectionHeading id={cost.id} icon={cost.icon} title={cost.title}>
        {cost.sub}
      </SectionHeading>
      {/* 2 × 2: the cost lines and per pound, then the two planes */}
      <div className="card-grid cols-2 hh-cost-grid">
        <CostByTax />
        <PerPound />
        <Variants />
        <Rules />
      </div>
      <SectionHeading id={who.id} icon={who.icon} title={who.title}>
        {who.sub}
      </SectionHeading>
      <div className="card-grid cols-2">
        <Displaced />
        <Rankings />
      </div>
      <SectionHeading id={resp.id} icon={resp.icon} title={resp.title}>
        {resp.sub}
      </SectionHeading>
      <Policy />
      <DetailLink />
    </div>
  );
}
