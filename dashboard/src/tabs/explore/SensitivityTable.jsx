'use client';

import { useState } from 'react';
import { MEASURE, UNIT } from '@/lib/labels.js';
import Card from '@/components/ui/Card.jsx';
import { Items } from '@/components/story/Items.jsx';
import { iconFor } from '@/lib/concepts.js';
import { S, ARMS, ARM_COLOR, SCENARIOS, SCEN_NAME, YEARS, HEADLINE_YEAR, CENTRAL, ZETA, fmt, resultAt, foreignShareOf, holeText, storedAt } from '@/tabs/ai/surprise.js';
import Icon from '@/components/ab/Icon.jsx';
import { side } from '@/tabs/ai/lines.js';
import { ext } from '@/tabs/shared/ui.jsx';
import { URLS } from '@/tabs/ai/links.js';
import { sourcesItems } from './sources.jsx';
import { docItem } from '@/lib/sourceItems.js';
import { investmentFlags } from './caveats.js';
import { OG_RESULT_URLS } from '@/tabs/ai/links.js';
import { NavLink, useNav } from '@/lib/nav.jsx';
import IconLine from '@/components/ui/IconLine.jsx';
import ChartHover from '@/components/story/chart/ChartHover.jsx';
import { fracWord, PAY_EDGE } from '@/tabs/story/part2/caveats.js';
import MathSym, { symText } from '@/components/ui/MathSym.jsx';

// The foreign-owned share of the added capital in the headline year: the
// data file's foreign-share key (lib/dataKeys.js) for UK central's main version, the same
// cell as the 77% at zeta_K 0.1 (Method, FOREIGN_DK), as words and a whole
// per cent (zk05-share-fable.md). The share drifts above 100% after the
// headline year, so the line carries the year.
export function foreignShareLine(res) {
  const x = foreignShareOf(res?.uk_central?.tfp);
  if (x == null) return null;
  const w = fracWord(x / 100, { all: true });
  const pct = `${Math.round(x)}%`;
  return w ? `In ${HEADLINE_YEAR} ${w} of the added capital (${pct}) ends up foreign-owned.` : `In ${HEADLINE_YEAR}, ${pct} of the added capital ends up foreign-owned.`;
}

// The zk0.5 sensitivity (surprise2028.json `sensitivity`, common fiscal
// rule): foreign investors supply half of the extra capital firms want. It has no
// header option and no other home, so its figures print here only.
export const SENS = 'zk0.5';
// names from lib/labels.js MEASURE (R1-14): national income (NNI) first
const VARS = ['Y', 'NNI', 'GNI', 'w'].map((v) => ({ v, label: v === 'NNI' || v === 'GNI' ? `${MEASURE[v].short} (${MEASURE[v].abbr})` : MEASURE[v].short }));
const at = (r, v) => (r?.status === 'done' ? r.gaps[v][YEARS.indexOf(HEADLINE_YEAR)] : null);
const cls = (x) => (x == null ? '' : x > 0.005 ? ' is-gain' : x < -0.005 ? ' is-loss' : '');

// What the sensitivity changes in every scenario's main arm, each claim
// computed from the signs (headline year, common fiscal rule): the capital
// stock and GDP against some foreign capital, the pay rate's side of the
// path, and GNI against GDP. The icon follows the same comparison.
// the scenario's name in running text: "Korinek et al." without its tag
const inText = (sid) => (sid === 'korinek' ? 'Korinek et al.' : SCEN_NAME[sid]);
function mainRows(res) {
  return SCENARIOS.map((s) => ({ name: inText(s.id), sens: res?.[s.id]?.tfp, central: resultAt(s.id, 'tfp', CENTRAL, 'common') })).filter((r) => r.sens?.status === 'done' && r.central.status === 'done');
}
// "in every scenario" holds only when every scenario is solved at both
// closures: on a partial file (the 2027 export) no claim is made.
const complete = (rows) => rows.length === SCENARIOS.length;
export function sensTitle() {
  return 'With much more foreign capital: a sensitivity';
}

// The pay rate's side at zeta_K 0.5, main version, per scenario, against
// PAY_EDGE: "about on" the path within it, else above or below (F4).
// "The pay rate is about on the forecast path in UK low and UK central,
// and above it in UK high and Korinek et al."
export function sensPayLine(rows) {
  const groups = [];
  for (const r of rows) {
    const x = at(r.sens, 'w');
    const g = Math.abs(x) < PAY_EDGE ? 'on' : x > 0 ? 'above' : 'below';
    const last = groups[groups.length - 1];
    if (last && last.g === g) last.n.push(r.name);
    else groups.push({ g, n: [r.name] });
  }
  const and = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
  const part = (gr, i) => `${gr.g === 'on' ? 'about on' : gr.g} ${i ? 'it' : 'the forecast path'} in ${and(gr.n)}`;
  return `The pay rate is ${groups.map(part).join(', and ')}`;
}

export function sensClaims(res = S.sensitivity?.[SENS]?.results) {
  if (!res) return [];
  const rows = mainRows(res);
  if (!complete(rows)) return [];
  const diff = (v) => rows.map((r) => at(r.sens, v) - at(r.central, v));
  const versus = (v, name) => {
    const d = diff(v);
    if (d.every((x) => x > 0.005)) return { icon: 'gapUp', text: `${name}: higher` };
    if (d.every((x) => x < -0.005)) return { icon: 'gapDown', text: `${name}: lower` };
    return { icon: 'compare', text: `${name}: no single direction` };
  };
  const w = rows.map((r) => at(r.sens, 'w'));
  const wage = { icon: w.some((x) => x <= -PAY_EDGE) ? 'gapDown' : w.every((x) => Math.abs(x) < PAY_EDGE) ? 'onPath' : 'gapUp', text: sensPayLine(rows) };
  // "more income goes abroad" compares with some foreign capital: GDP less
  // GNI is larger at ζK 0.5 than at ζK 0.1 in every scenario (review round
  // 2, R2-21)
  const abroad = (c) => at(c, 'Y') - at(c, 'GNI');
  const gniLess = rows.length > 0 && rows.every((r) => abroad(r.sens) > abroad(r.central) + 0.005);
  return [
    { key: 'k', ...versus('K', 'Capital stock') },
    { key: 'y', ...versus('Y', 'GDP') },
    { key: 'w', ...wage },
    gniLess ? { key: 'gni', icon: 'foreign', text: 'More income goes abroad, so GNI gains less than GDP' } : { key: 'gni', icon: 'gni', text: 'GNI does not gain less than GDP in every scenario' },
  ].filter(Boolean);
}

// The investment surge in the main arm (PR #41's third caveat, audit A7):
// the range over the scenarios of the investment gap in the shock year, at
// its peak before the headline year, and in the headline year, as items.
function investmentItems(res) {
  const year = (y) => YEARS.indexOf(y);
  const gaps = SCENARIOS.map((s) => res[s.id]?.tfp).filter((r) => r?.status === 'done').map((r) => r.gaps.I);
  if (!gaps.length) return [];
  const first = YEARS[YEARS.findIndex((y, i) => gaps.some((g) => Math.abs(g[i]) > 1e-9))];
  const range = (f) => {
    const xs = gaps.map(f);
    return `${Math.round(Math.min(...xs))}–${Math.round(Math.max(...xs))}%`;
  };
  const peak = (g) => Math.max(...g.slice(year(first), year(HEADLINE_YEAR)));
  return [
    { key: 'first', icon: 'investment', text: `Main-version investment: ${range((g) => g[year(first)])} above the forecast path in ${first}` },
    { key: 'peak', icon: 'timing', text: `${range(peak)} at its peak before ${HEADLINE_YEAR}` },
    { key: 'h', icon: 'path', text: `${range((g) => g[year(HEADLINE_YEAR)])} in ${HEADLINE_YEAR}, across the scenarios` },
    { key: 'cost', icon: 'excluded', text: <>{ext(URLS.ogCoreDocs, 'OG-Core')} has no capital adjustment cost</> },
    { key: 'artefact', icon: 'limit', text: 'Frictionless capital: an artefact, not a forecast; likely overstates speed and size' },
  ];
}

// Rows whose shock-year investment gap is above the project's flag
// (explore/caveats.js). Every row from UK central up is over it at zeta_K
// 0.5, so rows carry no mark (results review F4): the groups that fail the
// national-accounts check link to the note under the claims (#sens-flag).
const SENS_FLAGS = () => investmentFlags().filter((f) => f.cl === SENS);
// The two zeta_K 0.5 files that fail `check` (results review F4): Y - C -
// I - G, main arm, beyond the bound of +/-6% of GDP in the three ramp
// years, from the check log (docs/results_sanity_2027.md, "The `check`
// log on the assembled files"; the 2028 set's figures round the same:
// -9.1 to -9.3% and -13.8 to -14.4%). Investment peaks at 40.5% of GDP
// (Korinek et al.) in both sets. Not in the data file: a rerun that moves
// them must update these.
const FAILS = [
  { sid: 'uk_high', abroadPct: 9 },
  { sid: 'korinek', abroadPct: 14 },
];
const INVEST_MAX_PCT = 40;
const FAILS_IDS = new Set(FAILS.map((f) => f.sid));
const and = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
export function sensFlagItem() {
  const fl = SENS_FLAGS();
  if (!fl.length) return null;
  return {
    key: 'flag',
    icon: 'caveat',
    text: (
      <>
        A bound, not a scenario. In {and(FAILS.map((f) => inText(f.sid)))} the investment surge would have the UK borrowing about {and(FAILS.map((f) => `${f.abroadPct}%`))} of GDP a year from abroad in {S.surprise_year}–{S.surprise_year + 2}, with {ext(OG_RESULT_URLS.plausibility, `investment up to ${INVEST_MAX_PCT}% of GDP`)}; these two fail our {ext(OG_RESULT_URLS.checkLog, 'national-accounts check')}. {and(SCENARIOS.filter((s) => !FAILS.some((f) => f.sid === s.id)).map((s) => inText(s.id)))} pass it.
      </>
    ),
  };
}

// The grid: a compact heatmap, rows scenario x arm (grouped by scenario),
// columns the four measures, each cell the zeta_K 0.5 gap printed once on a
// diverging tint (teal above the path, amber below; strength against the
// column's largest absolute value). Beside each value an unvalued arrow says
// whether the gap is higher or lower than with some foreign capital (zeta_K
// 0.1, whose figures have their home on the four-measure card), and a dashed
// outline marks a sign flip between the two closures.
// Phone labels for the arm column (the full names are in the arm picker).
const ARM_SHORT = { tfp: 'Auto. + prod.', tz: 'Tech. unchanged', ss: 'Stress test' };
// The stress test's GDP: held on the path by construction.
export const held = (arm, v) => arm === 'ss' && v === 'Y';
const centralAt = (sid, arm, v) => at(resultAt(sid, arm, CENTRAL, 'common'), v);
// A pay-rate cell flips only beyond PAY_EDGE (results review sign-off,
// follow-up 2): within it the claims call the pay rate "about on the
// forecast path", so the grid does not mark it as a change of sign.
export function flipOf(x, c, v) {
  if (v === 'w' && x != null && Math.abs(x) < PAY_EDGE) return false;
  return x != null && c != null && side(x) !== 'on' && side(c) !== 'on' && side(x) !== side(c);
}
function colMax(res, v) {
  const xs = SCENARIOS.flatMap((s) => ARMS.map((a) => at(res[s.id]?.[a.id], v))).filter((x) => x != null);
  return Math.max(1e-9, ...xs.map(Math.abs));
}

function SensGrid({ res, shown }) {
  const max = Object.fromEntries(VARS.map((c) => [c.v, colMax(res, c.v)]));
  // hover (M4): each cell's scenario, version, foreign capital, rule, value
  // (from the data, with its path) and the comparison with ζK 0.1
  const zk = S.sensitivity?.[SENS]?.zeta_K;
  const order = shown.flatMap((s) => ARMS.flatMap((a) => VARS.map((c) => ({ s, a, c }))));
  const tipAt = (sid, arm, v) => order.findIndex((o) => o.s.id === sid && o.a.id === arm && o.c.v === v);
  const tips = order.map(({ s, a, c }) => {
    const x = at(res[s.id]?.[a.id], c.v);
    const ce = centralAt(s.id, a.id, c.v);
    return {
      head: `${s.label}, ${c.label}`,
      rows: [
        { name: 'Version', value: a.short || a.label, color: ARM_COLOR[a.id] },
        { name: 'Foreign capital', value: symText('zetaK', zk), icon: 'closure' },
        { name: 'Budget', value: 'Common fiscal rule', icon: 'rule' },
        { name: 'Gap', value: x == null ? holeText(res[s.id]?.[a.id]) : fmt(x, 2), icon: 'gdp', path: x == null ? undefined : `sensitivity.${SENS}.results.${s.id}.${a.id}.gaps.${c.v}.${HEADLINE_YEAR}` },
        { name: `With ${symText('zetaK', ZETA[CENTRAL])}`, value: ce == null ? holeText(storedAt(s.id, a.id, CENTRAL)) : fmt(ce, 2), icon: 'compare' },
      ],
      unit: `% gap against the forecast path, ${HEADLINE_YEAR}. The macro model works it out.`,
    };
  });
  return (
    <ChartHover label={`${HEADLINE_YEAR} gaps with ${symText('zetaK', zk)}, by scenario, version and measure`} items={tips}>
    {/* a table, not a plotted scale: each column head carries its unit (%
        gap); the card's unit line above it names zeta_K, the year and the
        path (item 42) */}
    <div className="ex-sd ex-sg-wrap" role="group" aria-label={`${HEADLINE_YEAR} gaps with ζK = ${S.sensitivity?.[SENS]?.zeta_K}, % gap against the forecast path, by scenario, version and measure`}>
      <table className="ex-sg">
        <thead>
          <tr>
            <th scope="col" className="ex-sg-corner">
              Scenario and version
            </th>
            {VARS.map((c) => (
              <th key={c.v} scope="col">
                {c.v === 'w' ? (
                  <>
                    <span className="ex-mx-long">{c.label}</span>
                    <span className="ex-mx-short">Pay</span>
                  </>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        {shown.map((s) => {
          // the link sits on each group that fails the national-accounts
          // check (results review F4)
          const fl = FAILS_IDS.has(s.id) && SENS_FLAGS().length > 0;
          return (
            <tbody key={s.id}>
              <tr className="ex-sg-group">
                <th colSpan={VARS.length + 1} scope="rowgroup">
                  {s.label}
                  {fl ? ' ' : null}
                  {fl ? (
                    // through the nav's reveal path: the note sits in the
                    // closed More info fold, which a reveal opens
                    <NavLink tab="explore" sub="economy" anchor="sens-flag" className="ex-sg-implaus">
                      Fails the national-accounts check
                    </NavLink>
                  ) : null}
                </th>
              </tr>
              {ARMS.map((a) => {
                const r = res[s.id]?.[a.id];
                return (
                  <tr key={a.id}>
                    <th scope="row" className="ex-sg-arm">
                      <span className="swatch" style={{ borderTopColor: ARM_COLOR[a.id] }} aria-hidden="true" />
                      <span className="ex-mx-long">{a.short || a.label}</span>
                      <span className="ex-mx-short">{ARM_SHORT[a.id] ?? a.short}</span>
                    </th>
                    {VARS.map((c) => {
                      const x = at(r, c.v);
                      if (x == null)
                        return (
                          <td key={c.v} data-measure={c.label} className="ex-sg-cell is-pending" data-tip={tipAt(s.id, a.id, c.v)}>
                            not solved
                          </td>
                        );
                      // the stress test holds GDP on the path by design (the
                      // solver stops within 0.01pp): no tint, no comparison
                      if (held(a.id, c.v))
                        return (
                          <td key={c.v} data-measure={c.label} className="ex-sg-cell is-held" data-tip={tipAt(s.id, a.id, c.v)} title={`GDP held on the forecast path in ${HEADLINE_YEAR} by design, within the solver’s 0.01pp`}>
                            <span className="ex-sd-val" data-path={`sensitivity.${SENS}.results.${s.id}.${a.id}.gaps.${c.v}[${HEADLINE_YEAR}]`}>
                              {fmt(x, 2)}
                            </span>
                            <span className="ex-sg-held"> (held)</span>
                          </td>
                        );
                      const ce = centralAt(s.id, a.id, c.v);
                      const flip = flipOf(x, ce, c.v);
                      const d = ce == null ? null : x - ce;
                      const t = Math.round((Math.abs(x) / max[c.v]) * 38 + (Math.abs(x) < 0.005 ? 0 : 6));
                      const tone = Math.abs(x) < 0.005 ? '' : x > 0 ? ' is-gain' : ' is-loss';
                      const dirWord = d == null || Math.abs(d) < 0.005 ? null : d > 0 ? 'higher' : 'lower';
                      return (
                        <td key={c.v} data-measure={c.label} className={`ex-sg-cell${tone}${flip ? ' is-flip' : ''}`} data-tip={tipAt(s.id, a.id, c.v)} style={{ '--t': `${t}%` }} data-flip={flip ? '' : undefined}>
                          <span className={`ex-sd-val${cls(x)}`} data-path={`sensitivity.${SENS}.results.${s.id}.${a.id}.gaps.${c.v}[${HEADLINE_YEAR}]`}>
                            {fmt(x, 2)}
                          </span>
                          {ce == null ? null : (
                            <span className="ex-sg-was">
                          {dirWord ? (
                            <span className="ex-sg-dir" title={`${dirWord === 'higher' ? 'Higher' : 'Lower'} than with some foreign capital (${symText('zetaK', ZETA[CENTRAL])})${flip ? '; the sign flips' : ''}`}>
                              <Icon name={iconFor(dirWord === 'higher' ? 'gapUp' : 'gapDown')} size={12} />
                              <span className="visually-hidden">{`, ${dirWord} than with some foreign capital${flip ? ', sign flips' : ''}`}</span>
                            </span>
                          ) : null}{' '}
                              was <span data-axis="">{fmt(ce, 2)}</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
    </ChartHover>
  );
}

// The comparison every key item is against, named once (push D, Q6d):
// some foreign capital, with its zeta_K from the data.
export const CMP_NAME = `some foreign capital (${symText('zetaK', ZETA[CENTRAL])})`;

// The key under the grid, one short item per mark (Fable 5.2, 11 Dec).
function GridKeyLine({ res }) {
  // no key while every cell of the grid is pending (R3-14)
  if (!SCENARIOS.some((sc) => ARMS.some((a) => res?.[sc.id]?.[a.id]?.status === 'done'))) return null;
  const flips = gridKey(res).some((k) => k.key === 'flip');
  return (
    <p className="ex-sg-keyline">
      <span className="ex-sg-keyitem">
        <Icon name={iconFor('compare')} size={14} /> was = with some foreign capital
      </span>
      {flips ? (
        <span className="ex-sg-keyitem">
          <span className="ex-sg-keyswatch" aria-hidden="true" data-icon="" /> changes side of the path
        </span>
      ) : null}
      <span className="ex-sg-keyitem">
        <Icon name={iconFor('onPath')} size={14} /> held = fixed on the path by design
      </span>
    </p>
  );
}

// GDP in the scenario shown, main version, against the same version with
// some foreign capital, in words. Null while either is not solved.
export function sensRead(res, sid) {
  const x = at(res?.[sid]?.tfp, 'Y');
  const ce = centralAt(sid, 'tfp', 'Y');
  if (x == null || ce == null || side(x) === 'on' || side(ce) === 'on') return null;
  const arm = ARMS.find((a) => a.id === 'tfp');
  const say = (v) => `${Math.abs(v).toFixed(2)}% ${side(v)}`;
  return { lead: `In ${SCEN_NAME[sid]}, ${(arm.short || arm.label).toLowerCase()}, GDP is`, now: say(x), was: say(ce) };
}

// The grid's key: what the arrow and the outline mean, and how many cells
// flip sign (counted from the data).
export function gridKey(res) {
  const cells = SCENARIOS.flatMap((s) => ARMS.flatMap((a) => VARS.filter((c) => !held(a.id, c.v)).map((c) => ({ v: c.v, x: at(res[s.id]?.[a.id], c.v), c: centralAt(s.id, a.id, c.v) }))));
  const flips = cells.filter((k) => flipOf(k.x, k.c, k.v));
  const up = flips.length && flips.every((k) => k.x > 0);
  return [
    { key: 'arrow', icon: 'compare', text: `Arrows: higher or lower than with ${CMP_NAME}` },
    { key: 'held', icon: 'shock', text: 'Held: the stress test holds GDP on the forecast path by design' },
    flips.length ? { key: 'flip', icon: 'closure', text: `Dashed outline: the sign differs from ${CMP_NAME} (${flips.length} cells)` } : null,
    up ? { key: 'why', icon: 'capital', text: 'Each flip turns a fall into a rise: more capital per worker' } : null,
  ].filter(Boolean);
}

export default function SensitivityTable() {
  const { st } = useNav();
  // the scenario shown: the page's, until one is picked here (local, so the
  // card reads without moving the charts above); 'all' shows all four
  const [picked, setPicked] = useState(null);
  const sens = S.sensitivity?.[SENS];
  if (!sens) return null;
  const res = sens.results;
  const sid = picked ?? st.s;
  const shown = sid === 'all' ? SCENARIOS : SCENARIOS.filter((s) => s.id === sid);
  const read = sensRead(res, shown[0].id);
  const pct = (z) => `${Math.round(z * 100)}%`;
  return (
    <Card
      id="closure-sensitivity"
      icon={iconFor('foreign')}
      title={sensTitle()}
      unit={<span data-axis-title="y">{UNIT.pct(HEADLINE_YEAR)}</span>}
      // the definition, the claims, the grid's key, the flag and the
      // settings, in the card's one closed More info (item 14; item 36:
      // Card.jsx cardMore puts the rows under How to read, the flag under
      // Caveats): the title and the grid read alone
      moreId="sens-more"
      more={[
        {
          label: 'Measure',
          text: (
            <>
              <span className="ex-sg-def">
                {ext(URLS.ogCoreParams, <MathSym name="zetaK" />)} = {sens.zeta_K}: foreign investors supply half of the extra capital firms want, not half of added capital.
              </span>
              {foreignShareLine(res) ? (
                <>
                  {' '}
                  <span className="ex-sg-def">{foreignShareLine(res)}</span>
                </>
              ) : null}
            </>
          ),
        },
        { label: `In every scenario’s main version, against ${symText('zetaK', ZETA[CENTRAL])}`, text: <Items className="ex-notes" items={sensClaims(res)} /> },
        { label: 'How it is drawn', text: <Items className="ex-notes" items={gridKey(res)} /> },
        { label: 'Compared with', text: 'The forecast path for the same foreign-capital case.' },
        { label: 'Settings', text: 'Spending follows GDP.' },
      ]}
      essential={
        sensFlagItem() ? (
          // one flex item inside the note, as before: the sentence and its
          // two links wrap as text
          <span id="sens-flag" className="ex-sg-flagnote">
            <span>{sensFlagItem().text}</span>
          </span>
        ) : null
      }
      logo={false}
      about={{ caveats: <Items items={investmentItems(res)} /> }}
      sources={sourcesItems({ closures: ['zk0.1', 'zk0.5'], extra: [docItem('OG-UK default parameters', URLS.ogUkDefaults, 'OG-UK')], method: 'closures' })}
      download={{
        title: `Sensitivity: foreign investors supply half of the extra capital firms want (ζK = ${sens.zeta_K})`,
        context: () => `${HEADLINE_YEAR} · % difference from the OBR’s central forecast path · common fiscal rule`,
        table: () => ({
          columns: ['Scenario', 'Version', ...VARS.map((c) => `${c.label} (%)`)],
          rows: SCENARIOS.flatMap((s) => ARMS.map((a) => [s.label, a.label, ...VARS.map((c) => at(res[s.id]?.[a.id], c.v))])),
        }),
      }}
    >
      <IconLine concept="foreign" tier="ui" className="ex-sg-what">
        Foreign investors supply {sens.zeta_K === 0.5 ? 'half' : pct(sens.zeta_K)} of the extra capital firms want, not {pct(ZETA[CENTRAL])}
      </IconLine>
      <div className="ex-sg-chips" role="group" aria-label="Scenario shown in this table">
        {[...SCENARIOS.map((s) => ({ id: s.id, label: s.short ?? s.label })), { id: 'all', label: 'All scenarios' }].map((o) => (
          <button key={o.id} type="button" className={`ex-mx-chip${o.id === 'all' ? ' is-all' : ''}`} aria-pressed={o.id === sid} onClick={() => setPicked(o.id)}>
            {o.label}
            {FAILS_IDS.has(o.id) && SENS_FLAGS().length ? <Icon name={iconFor('limit')} size={12} /> : null}
          </button>
        ))}
      </div>
      {read ? (
        <IconLine concept="reading" tier="ui" className="ex-mx-read" aria-live="polite">
          {read.lead} <b data-axis="">{read.now}</b> the forecast path; with some foreign capital it was <b data-axis="">{read.was}</b>.
        </IconLine>
      ) : null}
      <SensGrid res={res} shown={shown} />
      <GridKeyLine res={res} />
    </Card>
  );
}
