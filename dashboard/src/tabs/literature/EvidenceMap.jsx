'use client';

import { valueHref } from './pages.js';

import { iconFor } from '@/lib/concepts.js';
import IconText from '@/tabs/method/IconText.jsx';
import { Items } from '@/components/story/Items.jsx';

import { useState } from 'react';
import Card from '@/components/ui/Card.jsx';
import Pill from '@/components/ui/Pill.jsx';
import { NavLink } from '@/lib/nav.jsx';
import MAP from '@/data/site-evidence-map.json';
import { S, SCENARIOS, gap, fmt, CENTRAL, BOUND, HEADLINE_YEAR, SURPRISE_YEAR } from '@/tabs/ai/surprise.js';
import { DATA_FILE } from '@/lib/dataKeys.js';
import './evidence.css';

// The UK evidence map: one row per published figure on AI's economic
// effects (data/site-evidence-map.json), each against its own baseline and at
// its own horizon, with OG-UK's rows beside the GDP and wage figures. This
// table is the one home of the published figures; "Where OG-UK’s results sit"
// draws the GDP and wage rows. OG-UK's figures are printed on Explore, so its
// rows link there and carry the values only in the download (from
// the active set's data file, never typed).

const METRIC_LABEL = Object.fromEntries(MAP.metrics.map((m) => [m.id, m.label]));
const METRIC_ORDER = Object.fromEntries(MAP.metrics.map((m, i) => [m.id, i]));
const OUR_VARS = { gdp: ['Y', 'Real GDP'], wage: ['w', 'Average wage'] };

// Filters from the data, so new measures and institutions need no code
const MEASURES = [{ id: 'all', label: 'All' }, ...MAP.metrics.filter((m) => MAP.rows.some((r) => r.metric === m.id)).map((m) => ({ id: m.id, label: m.label }))];
const COUNTRIES = [
  { id: 'all', label: 'All' },
  { id: 'uk', label: 'UK' },
  { id: 'other', label: 'US and other' },
];
const SORTS = [
  { id: 'metric', label: 'Measure' },
  { id: 'institution', label: 'Institution' },
  { id: 'year', label: 'Newest' },
];
// each option's line in the pill (item-11-pill-fable.md section 5)
const MEASURE_DESC = {
  all: 'Every measure',
  gdp: 'Estimates of GDP or output',
  wage: 'Estimates of wages or earnings',
  productivity: 'Estimates of productivity',
  jobs: 'Estimates of jobs gained, lost or unemployed',
  fiscal: 'Estimates of tax, spending or borrowing',
  adoption: 'Shares of firms that use AI',
  exposure: 'Shares of jobs or tasks exposed to AI',
  distribution: 'Estimates of who gains and who loses',
  none: 'Studies that give no number',
};
const COUNTRY_DESC = { all: 'Every study', uk: 'Studies of the UK only', other: 'Studies of the US and other countries' };
const SORT_DESC = { metric: 'Grouped by what is measured', institution: 'Grouped by who published it', year: 'Latest study first' };
const SORT_WORDS = { metric: 'by measure', institution: 'by institution', year: 'newest first' };

export const isUK = (r) => r.country === 'UK';
// A row that prints a published number (not "No quantified estimate" or
// "No number published")
export const hasFigure = (r) => r.metric !== 'none' && /\d/.test(r.value);
export const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// OG-UK's rows: the main arm's headline-year gap in each scenario, at both
// closures, read through gap(). The page links to Explore; the values go to
// the download only.
export function ourRows() {
  return Object.entries(OUR_VARS).map(([metric, [v, label]]) => ({
    id: `oguk-${metric}`,
    ours: true,
    institution: 'PolicyEngine (this study)',
    study: `Macro model, extra AI from ${SURPRISE_YEAR}: automation + productivity`,
    url: null,
    year: Number(S.generated_utc.slice(0, 4)),
    metric,
    measure: `${label} in each scenario, UK low to Korinek et al., substantial (US)`,
    horizon: `${HEADLINE_YEAR}, year 4 of adoption`,
    baseline: 'OBR’s central forecast path',
    country: 'UK',
    loc: DATA_FILE,
    checked: S.generated_utc.slice(0, 10),
    how: 'solve',
    csv: SCENARIOS.map((s) => `${s.label}: ${fmt(gap(s.id, 'tfp', CENTRAL, v))} (some foreign capital), ${fmt(gap(s.id, 'tfp', BOUND, v))} (no foreign capital)`).join('; '),
  }));
}

const BY = {
  metric: (a, b) => METRIC_ORDER[a.metric] - METRIC_ORDER[b.metric] || Number(Boolean(b.ours)) - Number(Boolean(a.ours)) || isUK(b) - isUK(a),
  institution: (a, b) => a.institution.localeCompare(b.institution),
  year: (a, b) => b.year - a.year,
};

// Rows in view: filtered, then sorted (a stable sort keeps the file's order,
// which runs from official UK sources to academic studies, within ties).
export function view(rows, { measure = 'all', country = 'all', sort = 'metric' } = {}) {
  return rows
    .filter((r) => measure === 'all' || r.metric === measure)
    .filter((r) => country === 'all' || (country === 'uk' ? isUK(r) : !isUK(r)))
    .map((r, i) => ({ r, i }))
    .sort((x, y) => BY[sort](x.r, y.r) || x.i - y.i)
    .map((x) => x.r);
}

const HOW = { read: 'Re-read in the primary text', review: 'Confirmed in the 15 Nov 2026 UK-studies review', solve: 'Macro model solve output' };

export function mapTable(rows) {
  return {
    columns: ['Institution', 'Study', 'Year', 'Measure', 'What is measured', 'Value', 'Horizon', 'Baseline', 'Country', 'Where in the source', 'Link', 'Checked', 'How checked'],
    rows: rows.map((r) => [
      r.institution,
      r.study,
      r.year,
      METRIC_LABEL[r.metric],
      r.measure,
      r.ours ? r.csv : r.value,
      r.horizon,
      r.baseline,
      r.country,
      r.loc,
      r.url ?? '',
      r.checked,
      HOW[r.how] ?? '',
    ]),
  };
}

export default function EvidenceMap({ map = MAP }) {
  const [measure, setMeasure] = useState('all');
  const [country, setCountry] = useState('all');
  const [sort, setSort] = useState('metric');
  // A figure not confirmed in a primary text is left out (as the about fold
  // says); the count is of rows that print a number, from the data.
  const rows = map.rows.filter((r) => !r.unverified);
  const all = [...ourRows(), ...rows];
  const shown = view(all, { measure, country, sort });
  const figures = rows.filter(hasFigure);
  const published = figures.length;
  const bodies = new Set(figures.map((r) => r.institution)).size;
  return (
    <Card
      id="uk-evidence-map"
      icon={iconFor('table')}
      title="Published estimates of AI’s economic effects"
      className="ev-card"
      finding={<IconText icon="table">{`${published} published figures from ${bodies} institutions and authors, each on its own baseline and horizon; the macro model’s rows sit beside them.`}</IconText>}
      controls={
        <Pill
          className="is-card"
          title="Options for this table"
          name="Published estimates of AI’s economic effects"
          sections={[
            { id: 'measure', label: 'Measure', glyph: 'ruler', kind: 'one', value: measure, options: MEASURES.map((m) => ({ value: m.id, label: m.label, desc: MEASURE_DESC[m.id] ?? m.label })), onChange: setMeasure, seg: measure === 'all' ? 'All measures' : MEASURES.find((m) => m.id === measure).label, def: measure === 'all' },
            { id: 'country', label: 'Country', glyph: 'globe', kind: 'one', value: country, options: COUNTRIES.map((c) => ({ value: c.id, label: c.label, desc: COUNTRY_DESC[c.id] })), onChange: setCountry, seg: country === 'all' ? 'all countries' : COUNTRIES.find((c) => c.id === country).label, def: country === 'all' },
            { id: 'sort', label: 'Sort', glyph: 'list', kind: 'one', value: sort, options: SORTS.map((o) => ({ value: o.id, label: o.label, desc: SORT_DESC[o.id] })), onChange: setSort, seg: SORT_WORDS[sort], def: sort === 'metric' },
          ]}
        />
      }
      logo={false}
      aboutTitle="About this table"
      about={{
        how: (
          <Items
            items={[
              { icon: 'source', text: 'Each figure as published, against the study’s own baseline (mostly no AI).' },
              { icon: 'timing', text: 'Each at its own horizon; none is converted.' },
              { icon: 'foreign', text: 'Studies of the US or other economies are labelled.' },
              { icon: 'measure', text: 'Adoption and exposure rows are levels or shares, not effects.' },
              { icon: 'model', text: `Macro model rows: automation + productivity, ${HEADLINE_YEAR} gap.` },
              { icon: 'link', text: 'That gap is against the OBR’s central forecast path; figures on Explore, download.' },
              { icon: 'check', text: 'Read in the primary text, at the page or table given.' },
              { icon: 'period', text: 'Read on the date given.' },
              { icon: 'check', text: 'Or confirmed in the 15 November 2026 UK-studies review (marked “review”).' },
              { icon: 'excluded', text: 'A figure not yet confirmed in a primary text is left out.' },
            ]}
          />
        ),
        // how each figure was read: More info; the data file: the book
        // icon (c0-rulings-opus.md ruling 4)
        caveats: 'Bodies with no AI-specific estimate show their nearest output.',
        sources: (
          <Items
            items={[
              { icon: 'data', text: 'The table is data/site-evidence-map.json.' },
            ]}
          />
        ),
      }}
      download={{
        title: 'UK evidence map',
        context: `Published estimates of AI’s economic effects, each against its own baseline; macro model rows: ${HEADLINE_YEAR} gap against the OBR’s central forecast path, from ${DATA_FILE} (built from ${S.source_commit})`,
        table: () => mapTable(view(all)),
      }}
    >
      <p className="ev-count" aria-live="polite">
        <IconText icon="table">
          Showing {shown.length} of {all.length} rows
        </IconText>
      </p>
      <div className="ev-wrap" data-no-axes="A table of published figures">
        <table className="data-table evidence-table ev-table">
          <caption className="visually-hidden">Published estimates of AI’s economic effects, with the macro model’s results</caption>
          <thead>
            <tr>
              <th scope="col">Institution</th>
              <th scope="col">Study</th>
              <th scope="col">Measure</th>
              <th scope="col">Value</th>
              <th scope="col">Horizon and baseline</th>
              <th scope="col">Country</th>
              <th scope="col">Checked</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} id={`ev-row-${r.id}`} className={r.ours ? 'is-ours' : undefined} data-row={r.id}>
                <th scope="row" data-label="Institution">
                  {r.institution}
                </th>
                <td data-label="Study">
                  {r.url ? (
                    <a href={valueHref(r)} target="_blank" rel="noreferrer">
                      {r.study}
                    </a>
                  ) : (
                    r.study
                  )}
                  {r.url2 ? ' ' : null}
                  {r.url2 ? (
                    <span className="ev-loc">
                      Also:{' '}
                      <a href={r.url2} target="_blank" rel="noreferrer">
                        {r.url2Label}
                      </a>
                    </span>
                  ) : null}{' '}
                  <span className="ev-loc">
                    {r.year}
                    {r.ours ? '' : ` · ${r.loc}`}
                  </span>
                </td>
                <td data-label="Measure">
                  <span className="ev-metric">{METRIC_LABEL[r.metric]}</span>{' '}
                  <span className="ev-measure">{r.measure}</span>
                </td>
                <td data-label="Value" className="ev-value">
                  {r.ours ? (
                    <NavLink tab="explore" sub="economy" anchor="economy-wall">
                      On Explore
                    </NavLink>
                  ) : (
                    r.url ? (
                    <a href={valueHref(r)} target="_blank" rel="noreferrer" className="ev-value-link" title={`${r.study}, ${r.loc}`}>
                      <span data-path={`site-evidence-map.rows.${r.id}.value`}>{r.value}</span>
                    </a>
                  ) : (
                    <span data-path={`site-evidence-map.rows.${r.id}.value`}>{r.value}</span>
                  )
                  )}
                </td>
                <td data-label="Horizon">
                  {r.horizon}
                  {r.baseline !== '—' ? ' ' : null}
                  {r.baseline !== '—' ? <span className="ev-loc">Against: {r.baseline}</span> : null}
                </td>
                <td data-label="Country">{r.country}</td>
                <td data-label="Checked" className="ev-checked">
                  {day(r.checked)}
                  {r.how === 'review' ? <span className="ev-how"> · review</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
