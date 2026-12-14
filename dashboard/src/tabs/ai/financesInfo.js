// Explore > Public finances, item 17: the Debt/GDP and Tax/GDP charts'
// titles and their closed "More info" text, from the economics review
// (ugai-reviews/public-finances-moreinfo-fable.md). Pure: every year comes
// from the data's constants and every side from the data, so a control
// change or the 2027 data swap never leaves a false sentence. Each
// sentence is gated on the conditions that file sets; a sentence whose
// condition fails is left out or replaced by the file's alternative.
import {
  S, YEARS, HEADLINE_YEAR, LATE_YEAR, FIRST_YEAR, CHART_START, STARTS_APART, SURPRISE_YEAR, CENTRAL, BOUND, ARMS, SCENARIOS, resultAt, gap, signed, R4_TOL_PP,
} from '@/tabs/ai/surprise.js';
import { closuresFor, primaryClosure, side } from '@/tabs/ai/lines.js';
import { signMayFlip } from '@/lib/obrOverlap.js';

// OG-UK's own debt-rule start: tG1 = 4 periods from 2026 (scenarios.py).
// The one home of this constant; FinancesSection imports it.
export const OGUK_TG1_YEAR = 2030;

const COUNT = ['', 'one', 'two', 'three', 'four'];
const nameOf = (a) => a.short || a.label;
const andList = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
const NAMES = Object.fromEntries(ARMS.map((a) => [a.id, nameOf(a)]));
// "the Stress test" in running text, as the review writes it
const inText = (id) => (id === 'ss' ? `the ${NAMES[id]}` : NAMES[id]);
const pp = (x, dp = 2) => `${signed(x, dp)}pp`;
const abs1 = (x) => `${Math.abs(x).toFixed(1)}pp`;
const sideWord = (x) => (side(x) === 'on' ? 'on' : side(x));
const where = (x) => (side(x) === 'on' ? 'on the path' : `${side(x)} the path`);

// The values of one measure, per arm, at a closure, rule and year
function byArm(sid, cl, v, year, rule) {
  return ARMS.map((a) => ({ id: a.id, x: gap(sid, a.id, cl, v, year, rule) })).filter((c) => c.x != null);
}
const solved = (sid, cl, rule) => ARMS.every((a) => resultAt(sid, a.id, cl, rule).status === 'done');

// A one-line title from the sides of every version (and every closure
// shown) in `year`: "Debt/GDP is above the path by 2036 in every version",
// or the exceptions by name.
function sidesTitle(name, sid, closure, rule, v, year, by) {
  const cls = closuresFor(closure);
  const cells = cls.flatMap((cl) => byArm(sid, cl, v, year, rule).map((c) => ({ ...c, cl })));
  if (!cells.length) return null;
  const sides = new Set(cells.map((c) => side(c.x)));
  const Name = name.charAt(0).toUpperCase() + name.slice(1);
  if (sides.size === 1) {
    const s = [...sides][0];
    return `${Name} is ${s === 'on' ? 'on the path' : `${s} the path`} ${by} ${year} in every version`;
  }
  if (cls.length > 1) return `${by === 'by' ? 'By' : 'In'} ${year}, ${name}’s side of the path varies`;
  const groups = ['below', 'above', 'on'].map((s) => ({ s, ids: cells.filter((c) => side(c.x) === s).map((c) => c.id) })).filter((g) => g.ids.length);
  // the larger group is the rule, the rest the exceptions
  groups.sort((a, b) => b.ids.length - a.ids.length);
  const [main] = groups;
  const say = (s) => (s === 'on' ? 'on the path' : `${s} the path`);
  return `${Name} is ${say(main.s)} ${by} ${year} in ${COUNT[main.ids.length]} of ${COUNT[ARMS.length]} versions`;
}

// Debt-neutral transfers hold debt/GDP on the path in every version, every
// year after the shock's to the debt rule's.
export function debtHeld(sid, closure, rule) {
  if (rule !== 'dn') return false;
  const cls = closuresFor(closure);
  const after = YEARS.filter((y) => y > SURPRISE_YEAR && y <= LATE_YEAR);
  return cls.every((cl) =>
    ARMS.every((a) =>
      after.every((y) => {
        const x = gap(sid, a.id, cl, 'debt_gdp_pp', y, rule);
        return x != null && side(x) === 'on';
      }),
    ),
  );
}
export function debtTitle(sid, closure, rule) {
  if (debtHeld(sid, closure, rule)) return `Debt/GDP is on the path from ${SURPRISE_YEAR + 1} in every version`;
  return sidesTitle('debt/GDP', sid, closure, rule, 'debt_gdp_pp', LATE_YEAR, 'by');
}

export function taxTitle(sid, closure, rule) {
  const cls = closuresFor(closure);
  const yrs = YEARS.filter((y) => y >= SURPRISE_YEAR && y <= HEADLINE_YEAR);
  const all = cls.flatMap((cl) => ARMS.flatMap((a) => yrs.map((y) => gap(sid, a.id, cl, 'tax_gdp_pp', y, rule))));
  if (all.length && all.every((x) => x != null && side(x) === 'below')) return `Tax/GDP is below the path in every version, ${SURPRISE_YEAR}–${HEADLINE_YEAR}`;
  return sidesTitle('tax/GDP', sid, closure, rule, 'tax_gdp_pp', HEADLINE_YEAR, 'in');
}

// --- More info -------------------------------------------------------------
// Each item: { key, head?, text }. Groups: { key, title, items }.

function refLines(sid, closure, rule, chart) {
  const cl = primaryClosure(closure);
  const before = YEARS.filter((y) => y >= FIRST_YEAR && y < SURPRISE_YEAR);
  const flat = before.every((y) => ARMS.every((a) => {
    const x = gap(sid, a.id, cl, chart === 'debt' ? 'debt_gdp_pp' : 'tax_gdp_pp', y, rule);
    return x == null || side(x) === 'on';
  }));
  const items = [
    {
      key: 'ai',
      head: `Extra AI starts (${SURPRISE_YEAR}).`,
      text: `The year the scenario’s extra AI begins, unannounced before then.${flat ? ' Before it, every line is on the forecast path.' : ''} The date is assumed.`,
    },
  ];
  if (chart === 'debt')
    items.push({
      key: 'rule',
      head: `Debt rule starts (${LATE_YEAR}).`,
      text: `${rule === 'common' ? 'Until this year, government spending keeps pace with GDP. ' : ''}From this year, the model changes spending to steer debt towards its long-run level.`,
    });
  return items;
}

function ruleYear() {
  return [
    { key: 'set', text: `The ${LATE_YEAR} start is set in this study, not taken from the OBR. The macro model’s own default is ${OGUK_TG1_YEAR}.` },
    { key: 'fixed', text: 'It is a fixed calendar year. It does not move with the year extra AI starts.' },
  ];
}

// 2.3: why the debt lines move as they do. Common rule only; under the other
// rules, the file's alternative.
export function debtWhy(sid, closure, rule) {
  const cl = primaryClosure(closure);
  if (!solved(sid, cl, rule)) return [];
  if (rule === 'dn') {
  const after = YEARS.filter((y) => y > SURPRISE_YEAR && y <= LATE_YEAR);
    const held = ARMS.every((a) => after.every((y) => side(gap(sid, a.id, cl, 'debt_gdp_pp', y, rule)) === 'on'));
    return held ? [{ key: 'dn', text: `Under debt-neutral transfers, debt/GDP is on the path from ${SURPRISE_YEAR + 1} by construction: transfers to households adjust each year to hold it there.` }] : [];
  }
  if (rule === 'fixed') {
    const late = byArm(sid, cl, 'debt_gdp_pp', LATE_YEAR, rule);
    const tfp = late.find((c) => c.id === 'tfp');
    return tfp
      ? [{ key: 'fixed', text: `Under fixed spending, spending stays at its baseline level and does not grow with GDP. In ${LATE_YEAR}, debt/GDP is ${where(tfp.x)} in ${NAMES.tfp} (${pp(tfp.x)}).` }]
      : [];
  }
  const out = [];
  const first = byArm(sid, cl, 'debt_gdp_pp', SURPRISE_YEAR, rule);
  const y0 = byArm(sid, cl, 'Y', SURPRISE_YEAR, rule);
  // 1. the first year: every version's side, and why (GDP up, stock set)
  const s1 = new Set(first.map((c) => side(c.x)));
  const allBelow = s1.size === 1 && s1.has('below');
  if (first.length) {
    const sides = s1.size === 1
      ? `${where(first[0].x)} in all three versions`
      : ['below', 'above', 'on'].map((s) => ({ s, ids: first.filter((c) => side(c.x) === s).map((c) => inText(c.id)) })).filter((g) => g.ids.length).map((g) => `${g.s === 'on' ? 'on the path' : `${g.s} the path`} in ${andList(g.ids)}`).join(', and ');
    const why = allBelow && y0.length === first.length && y0.every((c) => c.x > 0) ? ': GDP is higher and the debt stock has not yet changed' : '';
    out.push({ key: 's1', text: `In ${SURPRISE_YEAR}, debt/GDP is ${sides}${why}.` });
  }
  // 2. then it rises every year, from the first year after which every
  //    version rises to the debt rule's year (read from the data)
  const span = YEARS.filter((y) => y >= SURPRISE_YEAR && y <= LATE_YEAR);
  const path = (id) => span.map((y) => gap(sid, id, cl, 'debt_gdp_pp', y, rule));
  let from = null;
  for (let k = 0; k < span.length - 1 && from == null; k += 1)
    if (ARMS.every((a) => path(a.id).slice(k).every((x, i, xs) => i === 0 || x > xs[i - 1]))) from = span[k];
  const hy = (v) => byArm(sid, cl, v, HEADLINE_YEAR, rule);
  // the reason holds in every year it covers: from the "rises from" year to
  // the debt rule's year, for every version
  const every = (v, test) => from != null && ARMS.every((a) => YEARS.filter((y) => y >= from && y <= LATE_YEAR).every((y) => {
    const x = gap(sid, a.id, cl, v, y, rule);
    return x != null && test(x);
  }));
  const rUp = every('r_bp', (x) => x > 0);
  const taxDown = every('tax_gdp_pp', (x) => side(x) === 'below');
  if (from != null) {
    const lead = from === SURPRISE_YEAR ? 'After that it rises against the path every year.' : `After ${from} it rises against the path every year in every version.`;
    const why = rUp && taxDown ? ` The interest rate is higher and tax/GDP is lower, while spending keeps pace with GDP until ${LATE_YEAR}.` : '';
    out.push({ key: 's2', text: `${lead}${why}` });
  }
  // 3. the headline year, by sign
  const h = hy('debt_gdp_pp');
  const below = h.filter((c) => side(c.x) === 'below');
  const above = h.filter((c) => side(c.x) === 'above');
  if (h.length) {
    const parts = [];
    const verb = (xs) => (xs.length > 1 ? 'are' : 'is');
    if (below.length) parts.push(`By ${HEADLINE_YEAR}, ${andList(below.map((c) => inText(c.id)))} ${verb(below)} ${allBelow ? 'still ' : ''}below the path (${below.map((c) => pp(c.x)).join(', ')}).`);
    if (above.length) {
      const yh = Object.fromEntries(hy('Y').map((c) => [c.id, c.x]));
      const smaller = below.length && above.every((c) => below.every((b) => yh[c.id] < yh[b.id]));
      const zeroSs = above.some((c) => c.id === 'ss') && Math.abs(yh.ss ?? 1) <= R4_TOL_PP;
      // "gap is lower": in some cells Technology unchanged has no GDP gain
      // (review round 1, R1-04)
      const why = smaller ? `: their GDP gap is lower${zeroSs ? ', and zero in the stress test' : ''}` : '';
      const lead = below.length ? `${andList(above.map((c) => inText(c.id))).replace(/^./, (x) => x.toUpperCase())} ${verb(above)} ${allBelow ? 'already ' : ''}above it` : `By ${HEADLINE_YEAR}, debt/GDP is above the path in ${above.length === ARMS.length ? 'all three versions' : andList(above.map((c) => inText(c.id)))}`;
      parts.push(`${lead} (${above.map((c) => pp(c.x)).join(', ')})${why}.`);
    }
    if (parts.length) out.push({ key: 's3', text: parts.join(' ') });
  }
  // 4. the OBR's repricing pace first (Maria, point 5), then the model
  const obr = ARMS.map((a) => ({ id: a.id, x: resultAt(sid, a.id, cl, rule).debt_gdp_pp_obr_repricing_late })).filter((c) => typeof c.x === 'number');
  const late = byArm(sid, cl, 'debt_gdp_pp', LATE_YEAR, rule);
  if (obr.length === ARMS.length && late.length === ARMS.length) {
    const [m, ...rest] = obr;
    const restText = rest.map((c) => `${abs1(c.x)}${side(c.x) === side(m.x) ? '' : ` ${sideWord(c.x)}`} in ${inText(c.id)}`).join(', ');
    out.push({ key: 's4', text: `At the pace the OBR expects debt to reprice, debt/GDP in ${LATE_YEAR} is ${abs1(m.x)} ${sideWord(m.x)} the path in ${NAMES[m.id]} (${restText}).` });
    // each model figure says its side when it differs from that version's
    // side at the OBR's pace (UK high, Korinek: below at the OBR's pace,
    // above in the model)
    const sideOfObr = Object.fromEntries(obr.map((c) => [c.id, side(c.x)]));
    const f = (c) => `${abs1(c.x)}${side(c.x) === sideOfObr[c.id] ? '' : ` ${sideWord(c.x)} the path`}`;
    // the at-once assumption is most of the main version's rise: the gap at
    // the OBR's pace is on the same side and under half the model's
    const most = late[0].x > 0 && m.x > 0 && m.x < 0.5 * late[0].x;
    out.push({ key: 's5', text: `In the model all debt pays the higher rate at once, which gives ${f(late[0])} (${late.slice(1).map(f).join(', ')}).${most ? ' That assumption accounts for most of the rise.' : ''}` });
  }
  return out;
}

// 2.4: why tax/GDP is below the path. Some foreign capital (ζK 0.1) only.
const ETR = S.closures[CENTRAL].reference_effective_tax_rates;
export function taxWhy(sid, closure, rule) {
  if (closure !== 'central') {
    // benchmarks review B4 (supersedes results review ruling 2): the
    // no-foreign-capital tax figures are a model limit. The scenarios whose
    // main-version tax/GDP gap is above the path with no foreign capital
    // are named from the data (UK high and Korinek et al. on both sets).
    const rises = SCENARIOS.filter((s) => {
      const a = gap(s.id, 'tfp', BOUND, 'tax_gdp_pp', HEADLINE_YEAR, rule);
      return a != null && side(a) === 'above';
    }).map((s) => (s.id === 'korinek' ? 'Korinek et al.' : s.label));
    // one full stop where the list ends in "et al."
    const lead = `So tax/GDP barely falls${rises.length ? `, and rises in the main version of ${andList(rises)}` : ''}`.replace(/\.?$/, '.');
    return [
      { key: 'closed', text: 'With no foreign capital, household capital income rises about as much as pay falls, and the model’s household income tax treats both alike.' },
      { key: 'closed2', text: `${lead} The OBR taxes profits less than wages: treat these figures as a model limit. See the card below.` },
    ];
  }
  const cl = CENTRAL;
  if (!solved(sid, cl, rule)) return [];
  const out = [];
  // to the year before the debt rule's first year (results review F7):
  // LATE_YEAR's flows carry the rule's step
  const yrs = YEARS.filter((y) => y >= SURPRISE_YEAR && y < LATE_YEAR);
  const every = ARMS.every((a) => yrs.every((y) => side(gap(sid, a.id, cl, 'tax_gdp_pp', y, rule)) === 'below'));
  if (every) out.push({ key: 't1', text: `Tax/GDP is below the path in every version, every year from ${SURPRISE_YEAR} to ${LATE_YEAR - 1}.` });
  const ls = gap(sid, 'tfp', cl, 'labour_share_pp', HEADLINE_YEAR, rule);
  if (ls != null && ls < 0 && ETR.labour > ETR.capital_gross)
    out.push({ key: 't2', text: `Income moves from pay to profits (${(-ls).toFixed(1)} points of GDP by ${HEADLINE_YEAR}), and the model taxes labour income more heavily than capital income: ${ETR.labour.toFixed(1)}% against ${ETR.capital_gross.toFixed(1)}%.` });
  const cLow = ARMS.every((a) => {
    const c = gap(sid, a.id, cl, 'C', HEADLINE_YEAR, rule);
    const y = gap(sid, a.id, cl, 'Y', HEADLINE_YEAR, rule);
    return c != null && y != null && c < y;
  });
  if (cLow) out.push({ key: 't3', text: 'Consumption also falls as a share of GDP, so consumption taxes raise less.' });
  const t = byArm(sid, cl, 'tax_gdp_pp', HEADLINE_YEAR, rule);
  if (t.length === ARMS.length && t.every((c) => side(c.x) === 'below')) {
    const sorted = [...t].sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
    const lo = sorted[0];
    const hi = sorted[sorted.length - 1];
    if (Math.abs(hi.x) - Math.abs(lo.x) >= 0.005) out.push({ key: 't4', text: `The gap is smallest in ${inText(lo.id)} (${pp(lo.x)}) and largest in ${inText(hi.id)} (${pp(hi.x)}).` });
  }
  return out;
}

// 2.5: the units detail
function units(chart, sid, closure) {
  const cl = primaryClosure(closure);
  const lv = S.closures[cl]?.reference_levels;
  const i = YEARS.indexOf(HEADLINE_YEAR);
  const items = chart === 'debt'
    ? [{ key: 'u', text: `pp of GDP, gap against the OBR’s central forecast path, ${CHART_START}–${LATE_YEAR}. Positive: debt/GDP is above the path.${STARTS_APART ? ` ${STARTS_APART}` : ''}` }]
    : [{ key: 'u', text: `pp of GDP, gap against the OBR’s central forecast path, ${CHART_START}–${HEADLINE_YEAR}. Positive: tax/GDP is above the path. Tax is all model taxes, employer NICs included.${STARTS_APART ? ` ${STARTS_APART}` : ''}` }];
  const ref = chart === 'debt' ? lv?.debt_gdp?.[i] : lv?.tax_gdp?.[i];
  items.push({ key: 'path', text: `The path is the model’s no-shock run on OBR March 2026 assumptions.${typeof ref === 'number' ? ` On it, ${chart === 'debt' ? 'debt/GDP' : 'tax/GDP'} is ${ref.toFixed(1)}% in ${HEADLINE_YEAR}.` : ''}` });
  return items;
}

// The cards' More info, keyed to the shell's fixed heads (Card.jsx
// cardMore; c0-rulings-opus.md ruling 3): the old group titles are bold
// heads on each part's first line, "Units" renamed "Measure" (item 36's
// label). The sentences are unchanged.
const headed = (items, head) => items.map((it, i) => (i || !head ? it : { ...it, head }));

export function debtMoreInfo(sid, closure, rule) {
  const why = debtWhy(sid, closure, rule);
  return [
    { key: 'read', items: [...headed(units('debt', sid, closure), 'Measure'), ...refLines(sid, closure, rule, 'debt')] },
    { key: 'how', items: [...headed(ruleYear(), 'The debt rule’s start year.'), ...headed(why, 'Why the lines move as they do.')] },
  ];
}

export function taxMoreInfo(sid, closure, rule) {
  const why = taxWhy(sid, closure, rule);
  return [
    { key: 'read', items: [...headed(units('tax', sid, closure), 'Measure'), ...refLines(sid, closure, rule, 'tax')] },
    why.length ? { key: 'how', items: headed(why, why.some((k) => k.key === 't1') ? 'Why tax/GDP is below the path.' : 'Why tax/GDP moves as it does.') } : null,
  ].filter(Boolean);
}

// Item 38, reworked for the summary box (push D, Q6e): the box that opens
// Public finances, sign-aware, in words ("debt as a share of GDP" in this
// panel; the cards keep "debt/GDP"). The result leads, title-level with no
// full stop (Vahid, 18 Nov, as a Finding lead); the note says only
// what the productivity gain decides, without repeating it. Every branch
// is 25 words or fewer (check_text's cap for a block; Fable 5.2, fix list 6).
//   lead: In {H}, debt as a share of GDP is below the forecast path only
//         with automation and productivity gains; otherwise it is above
//         the path
//         (two sides, the smaller with more than one version: "... below
//         the forecast path in two versions; otherwise it is above the
//         path"; three sides: "... below the forecast path with
//         automation and productivity gains; the others are above and on
//         it")
//   note: Whether debt is below the path in {H} depends on the productivity
//         gain (compare “Technology unchanged”). Common rule only, where the
//         main version's side may not survive netting the OBR's own AI
//         productivity (signMayFlip); else null.
// { lead, note } or null (not solved).
const WITH = { tfp: 'with automation and productivity gains', tz: 'with technology unchanged', ss: 'in the stress test' };
const withArm = (id) => WITH[id] ?? `in ${inText(id)}`;
export const DEBT_SHARE = 'debt as a share of GDP';
export function debtLead(sid, cl, rule) {
  const h = byArm(sid, cl, 'debt_gdp_pp', HEADLINE_YEAR, rule);
  if (!h.length) return null;
  const groups = ['below', 'above', 'on'].map((s) => ({ s, ids: h.filter((c) => side(c.x) === s).map((c) => c.id) })).filter((g) => g.ids.length);
  const full = (s) => (s === 'on' ? 'on the forecast path' : `${s} the forecast path`);
  const short = (s) => (s === 'on' ? 'on the path' : `${s} the path`);
  const lead = `In ${HEADLINE_YEAR}, ${DEBT_SHARE} is`;
  if (groups.length === 1) return `${lead} ${full(groups[0].s)} in every version`;
  groups.sort((x, y) => x.ids.length - y.ids.length);
  if (groups.length === 2) {
    const [a, b] = groups;
    if (a.ids.length > 1) return `${lead} ${full(a.s)} in ${COUNT[a.ids.length] ?? a.ids.length} versions; otherwise it is ${short(b.s)}`;
    return `${lead} ${full(a.s)} only ${withArm(a.ids[0])}; otherwise it is ${short(b.s)}`;
  }
  // three sides, one version each
  const [a, ...rest] = groups;
  return `${lead} ${full(a.s)} ${withArm(a.ids[0])}; the others are ${rest[0].s} and ${rest[1].s} it`;
}
export function debtNote(sid, cl, rule) {
  if (rule !== 'common' || !signMayFlip(sid, cl, 'debt_gdp_pp')) return null;
  const x = gap(sid, 'tfp', cl, 'debt_gdp_pp', HEADLINE_YEAR, rule);
  if (x == null || side(x) === 'on') return null;
  return `Whether debt is ${side(x)} the path in ${HEADLINE_YEAR} depends on the productivity gain (compare “${NAMES.tz}”).`;
}
export function financesFinding(sid, closure, rule) {
  const cl = primaryClosure(closure);
  if (!solved(sid, cl, rule)) return null;
  if (debtHeld(sid, closure, rule)) {
    // R1-17 / R4-08: the lead says how, so it does not repeat the card title
    return { lead: `Under debt-neutral transfers, transfers to households hold ${DEBT_SHARE} on the forecast path from ${SURPRISE_YEAR + 1}; the tax share still moves`, note: null, held: true, headline: `Held on the forecast path from ${SURPRISE_YEAR + 1} by transfers to households`, sides: debtSides(sid, cl, rule) };
  }
  return { lead: debtLead(sid, cl, rule), note: debtNote(sid, cl, rule), headline: debtHeadline(sid, cl, rule), sides: debtSides(sid, cl, rule) };
}

// The summary box's headline (Fable 5.2's plan, 11 Dec 2026): the label
// above it names the measure and the year, the version strip beside it
// says each side, so the headline is short. One form per sign case.
const capSide = (s) => ({ below: 'Below', above: 'Above', on: 'On' })[s];
export function debtSides(sid, cl, rule) {
  return ARMS.map((a) => {
    const x = gap(sid, a.id, cl, 'debt_gdp_pp', HEADLINE_YEAR, rule);
    return { id: a.id, name: nameOf(a), side: x == null ? null : side(x) };
  });
}
export function debtHeadline(sid, cl, rule) {
  const h = debtSides(sid, cl, rule).filter((c) => c.side);
  if (!h.length) return null;
  const groups = ['below', 'above', 'on'].map((s) => ({ s, ids: h.filter((c) => c.side === s).map((c) => c.id) })).filter((g) => g.ids.length);
  if (groups.length === 1) return `${capSide(groups[0].s)} the forecast path in every version`;
  if (groups.length === 3) return 'Above, below and on the forecast path: one version each';
  const [a] = groups.sort((x, y) => x.ids.length - y.ids.length);
  return a.ids.length === 1 ? `${capSide(a.s)} the forecast path only ${withArm(a.ids[0])}` : `${capSide(a.s)} the forecast path in ${COUNT[a.ids.length]} versions of ${COUNT[ARMS.length]}`;
}
