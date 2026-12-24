// The figures story part 3 and Explore > Households print, as strings in
// their printed formats, each listed once at its home. Used by the tests
// (part3.test.jsx, households.test.jsx); scripts/checks/part3.py rebuilds
// the same lists independently from aiStudy2425.json for the rendered dump.
import D from '@/data/aiStudy2425.json';
import { MINUS, fmtBn, fmtBn2, fmtDecilePct, fmtGbp, fmtMillions, fmtPct1, fmtPctSigned1, fmtPence, fmtPp, fmtShare } from '@/tabs/story/part3/format.js';

// The displacement rules' names, one map for every tab (review round 1,
// R1-15): the plain name first, as the Story names them; the study's own
// term once, in brackets, on Household method (`methodName`). `short` is
// the plane's direct label.
export const RULE_NAMES = {
  uniform: { plain: 'Uniform', short: 'Uniform', study: null },
  junior: { plain: 'Younger workers', short: 'Younger workers', study: 'junior-tilted' },
  exposure: { plain: 'By AI exposure', short: 'By AI exposure (benchmark case)', study: 'exposure-proportional' },
};
export const ruleName = (id) => RULE_NAMES[id]?.plain ?? id;
// What each rule does, in Household method's words: the one home of these
// definitions, which Explore > Households' rule card also prints (María
// re-review M11: one line per rule, no new definitions).
export const RULE_DEFS = {
  exposure: 'in proportion to exposure',
  junior: 'higher odds under 25, same occupation quotas',
  uniform: 'every employee equally likely',
};
// Card 4's title (Explore > Households): the margin a rule's poverty rise
// must clear above the main rule's before the title calls the main rule the
// least (Fable round 6, S4), and the largest gap, as printed ("0.03pp"), of
// the rules within it; null when none is.
export const RULE_MARGIN_PP = 0.1;
export function rulesGap(rules, central = 'exposure') {
  const c = rules.find((r) => r.id === central);
  const gaps = rules.filter((r) => r.id !== central).map((r) => r.poverty_pp - c.poverty_pp).filter((g) => g >= 0 && g < RULE_MARGIN_PP);
  return gaps.length ? `${Math.max(...gaps).toFixed(2)}pp` : null;
}
export const methodName = (id) => (RULE_NAMES[id]?.study ? `${RULE_NAMES[id].plain} (${RULE_NAMES[id].study})` : ruleName(id));

// What the number check counts: £ amounts, pp, Gini points, pence, per
// cent, millions.
export const FIG = /−?£[\d,]+(?:\.\d+)?(?:bn)?|[+−]?\d+\.\d\dpp|[+−]\d+\.\d\d points|\b\d+p(?![A-Za-z])|[+−]?\d+(?:\.\d+)?%|\d+\.\d\dm/g;

// The Gini on its 0 to 100 scale (review round 1, R1-06): a change in
// points, "+1.76 points", and a level with one decimal, "30.3". The study
// prints Gini changes x100; "pp" would read as a percentage.
export const fmtGiniPts = (v) => (typeof v === 'number' && Number.isFinite(v) ? `${v < 0 ? MINUS : '+'}${Math.abs(v).toFixed(2)} points` : '');
export const fmtGiniLevel = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(1) : '');
// the baseline level, 0 to 100 (the data's value_points; an older file
// carries the 0 to 1 value only)
export const giniLevel = (g) => g?.value_points ?? (Number.isFinite(g?.value) ? g.value * 100 : NaN);

const lad = (id) => D.ladder.find((r) => r.id === id);
const rule = (id) => D.rules.find((r) => r.id === id);
const pp = (id) => D.per_pound.find((r) => r.id === id);
const ch = (id) => D.channels.rows.find((r) => r.id === id);
const rk = (id) => D.rankings.find((r) => r.id === id).values;

export function storyFigures() {
  const H = D.headline;
  const J = D.per_pound_20.job_loss;
  return [
    // 1 the benchmark case
    fmtMillions(H.central_displaced.value), fmtBn(H.central_cost.value), fmtPp(H.central_poverty.value), fmtPct1(D.baseline.absolute_bhc_pct.value),
    fmtPp(H.central_poverty_relative.value), fmtPct1(D.baseline.relative_bhc_pct.value), fmtGiniPts(H.central_gini.value), fmtBn(H.central_cost.sd),
    fmtPp(H.central_poverty_ahc.value),
    // ... the single-draw range of the cost, in the figure's notes (Fable round 7, N3)
    ...(Array.isArray(H.central_cost.range) ? H.central_cost.range.map(fmtBn) : []),
    // 2 channels
    ...['displacement', 'wage', 'capital'].map((k) => fmtBn(ch(k).cost_bn)), fmtBn(D.channels.sum_bn), fmtBn2(D.channels.interaction_bn),
    // 3 deciles 2-10, and decile 1 under the three rankings in its caveat
    ...D.deciles.values.slice(1).map(fmtDecilePct), fmtDecilePct(D.deciles.values[0]), fmtDecilePct(rk('pre_pension')[0]),
    fmtDecilePct(rk('hbai_excl_large_ppc')[0]),
    // 4 what changes the answer: four stylised rules (exposure: step 1, restated as an axis label)
    ...['uniform', 'junior'].flatMap((k) => [fmtBn(rule(k).cost_bn), fmtPp(rule(k).poverty_pp)]),
    // ... job loss against wage cuts
    fmtPence(J.min_p), fmtPence(J.max_p), fmtPence(J.government_p),
    // the gross pay each pair removes, in the margin panel's definition line once the build carries it
    ...(Number.isFinite(D.per_pound_20.gross_cut_bn) ? [fmtBn(D.per_pound_20.gross_cut_bn)] : []),
    fmtPence(pp('wage_cuts').government_p), fmtBn(lad('central_20').cost_bn), fmtPp(lad('central_20').poverty_pp), fmtBn(lad('wage_cuts').cost_bn),
    fmtPp(lad('wage_cuts').poverty_pp),
    // ... break-evens (take-up and JSA: Explore > Households since round 1)
    fmtPctSigned1(D.breakeven.wage.value_pct), `+${Math.round(D.breakeven.capital.value_pct)}%`,
    // 5 where a lost pound goes (the OBR-sized Sankey, back in the Story: item 19;
    // employer NI in the figure's notes)
    fmtBn(D.sankey.total.earnings_lost_bn), ...['disposable_bn', 'benefits_bn', 'tax_ni_bn', 'other_bn'].map((k) => fmtBn(D.sankey.total[k])),
    fmtShare(D.sankey.tax_benefit_share_pct), fmtBn(D.sankey.employer_ni_bn),
    // ... the same pound with employers' NI, in pence (Fable round 7, N2)
    fmtPence(((D.sankey.total.tax_ni_bn + D.sankey.total.benefits_bn + D.sankey.employer_ni_bn) / D.sankey.total.earnings_lost_bn) * 100),
  ];
}

// A decile that gains under every ranking by less than this, in %, is
// said to move "by less than 0.2%" (review round 1, R1-03; item 24).
export const SMALL_DECILE_PCT = 0.2;

export function householdsFigures() {
  const X = D.displaced;
  // a cost line under £0.05bn in size prints two decimals (item 24)
  const small = (v) => (Math.abs(v) < 0.05 ? fmtBn2(v) : fmtBn(v));
  const MC = D.main_case;
  const last = (k) => D.five_years[k].years[D.five_years[k].years.length - 1];
  return [
    // 0 the main case at both ends, and the fifth year on both paths
    ...[MC.ai_free, MC.ai_costly].flatMap((x) => [fmtBn(x.cost_bn), fmtPp(x.poverty_pp), fmtGiniPts(x.gini_pp)]),
    fmtBn(MC.ai_free.full_year_out.cost_bn), fmtPp(MC.ai_free.full_year_out.poverty_pp), fmtGiniPts(MC.ai_free.full_year_out.gini_pp),
    ...['even', 'survey'].flatMap((k) => { const y = last(k); return [...[y.cost_a_free_bn, y.cost_a_costly_bn, y.cost_b_free_bn, y.cost_b_costly_bn].map(fmtBn), fmtPp(y.poverty_pp)]; }),
    // 1 the cost lines (the net: the Story's, restated)
    ...D.cost_components.rows.map((r) => small(r.cost_bn)),
    // and how far it moves with dividends scaled to HMRC's figures, rounded
    `£${Math.abs(Math.round(D.cost_components.dividends_scaled.difference_bn))}bn`,
    // 2 per pound: the wage cuts' household part (the totals and the 20-draw
    // job loss: the Story's), and the three seed-0 rows
    fmtPence(pp('wage_cuts').household_p),
    ...['job_loss', 'job_loss_takeup', 'job_loss_takeup_jsa'].flatMap((k) => [fmtPence(pp(k).government_p), fmtPence(pp(k).household_p)]),
    // 3 every variant: the Gini of the benchmark case and wage cuts (their cost
    // and poverty: the Story's), and every value of the others
    ...['central_20', 'wage_cuts'].map((k) => fmtGiniPts(lad(k).gini_pp)),
    ...['takeup', 'takeup_jsa', 'obr', 'obr_takeup', 'obr_takeup_jsa'].flatMap((k) => [fmtBn(lad(k).cost_bn), fmtPp(lad(k).poverty_pp), fmtGiniPts(lad(k).gini_pp)]),
    // 4 the rules: the Gini of the two rules other than the benchmark's
    ...['uniform', 'junior'].map((k) => fmtGiniPts(rule(k).gini_pp)),
    // the title's gap to the rules within the margin of the main one: in
    // card 4's More info since push D (Q8.2), restated, not counted
    // 5 who the displaced are
    ...['claim_uc', 'claim_uc_entitled', 'existing_unemployed_claim', 'capital_over_limit', 'other_earner', 'homeowner'].map((k) => fmtShare(X[k].value)),
    ...['uc_per_displaced', 'uc_per_displaced_takeup', 'uc_per_existing_unemployed'].map((k) => fmtGbp(X[k].value)),
    // 7 the policy responses
    ...D.policy.rows.flatMap((r) => [fmtBn(r.cost_bn), fmtPp(r.poverty_pp), fmtGiniPts(r.gini_pp)]),
  ];
}

export const counts = (xs) => xs.reduce((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {});

// The main case's Gini change at both ends of AI's cost to firms, "+0.05 to
// +0.11" (the unit is in the label beside it).
export const giniRange = (m) => {
  const v = [m.ai_free.gini_pp, m.ai_costly.gini_pp].sort((a, b) => a - b).map((x) => `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(2)}`);
  return `${v[0]} to ${v[1]}`;
};
