'use client';

import WiderReading from './WiderReading.jsx';
import { Fragment } from 'react';
import Icon from '@/components/ab/Icon.jsx';
import { TipBox } from '@/components/ab/Tip.jsx';
import { SOURCES, MODELS, CHANNELS } from '@/data/literature.js';
import { REPO } from '@/tabs/ai/links.js';
import { ext, useHover } from '../shared/ui.jsx';
import { CHART_COLOURS } from '@/lib/chartTheme.js';
import { esc } from '@/lib/download.js';
import Card, { InfoCard, SectionHeading } from '@/components/ui/Card.jsx';
import { NavLink } from '@/lib/nav.jsx';
import EvidenceLanes from './EvidenceLanes.jsx';
import Near2030, { nearImf, sensGdp } from './Near2030.jsx';
import RelatedWork from './RelatedWork.jsx';
import IMF from './imfGap.json';
import GrowthCheck from './GrowthCheck.jsx';
import EvidenceMap from './EvidenceMap.jsx';
import Points from '@/components/ui/Points.jsx';
import PageIntro from '@/components/ui/PageIntro.jsx';
import OnThisPage from '@/components/ui/OnThisPage.jsx';
import { Items } from '@/components/story/Items.jsx';
import { iconFor } from '@/lib/concepts.js';
import IconText from '@/tabs/method/IconText.jsx';
import { SRC } from '@/tabs/method/sources.js';
import RefList from '@/components/ui/RefList.jsx';
import { REF_GROUPS } from '@/data/references.js';
import { CENTRAL, HEADLINE_YEAR, SURPRISE_YEAR, gap } from '@/tabs/ai/surprise.js';
import { NOTES_REF, SET } from '@/lib/dataKeys.js';
import { MACRO_ABOUT, MACRO_FOLLOWS } from '@/lib/labels.js';

// Why UK central's GDP gap is below the IMF's for the same productivity gain
// (results sanity audit, SET.sanityDoc section 7). The IMF
// year-4 output figure (digitised from SIP/2026/072 Figure 9) and the
// unchanged-return bound (arithmetic, not a solve) are read from
// imfGap.json, which carries each one's source.
const IMF_Y4 = IMF.imf_y4_output_pct;
const BOUND_GDP = IMF.unchanged_return_gdp_pct;
const pct1 = (x) => `+${x.toFixed(1)}%`;
// The bound's own shock year, read from its source (the results sanity
// audit it comes from); until it is recomputed for the active set, the
// card says which timing it is from (review round 2, readiness list).
const BOUND_YEAR = Number(/results_sanity_(\d{4})/.exec(IMF.unchanged_return_source ?? '')?.[1]) || null;
// No note when the active set has its own audit (both sets since the swap):
// the 2028 and 2027 audits give the same bound (results_sanity_2027.md,
// ruling 5).
const boundNote = () => (BOUND_YEAR && BOUND_YEAR !== SURPRISE_YEAR && !SET.sanityDoc.includes(String(SURPRISE_YEAR)) ? `; from the runs with the shock in ${BOUND_YEAR}, not yet recomputed for ${SURPRISE_YEAR}` : '');
function ImfGap() {
  const y = gap('uk_central', 'tfp', CENTRAL, 'Y');
  if (y == null) return null;
  const z = sensGdp();
  return (
    <InfoCard icon={iconFor('foreign')} title="Why UK central GDP is below the IMF’s" className="imf-gap" id="imf-gap">
      <Items
        items={[
          {
            icon: 'gdp',
            text: (
              <>
                UK central&rsquo;s {HEADLINE_YEAR} GDP gain (
                <NavLink tab="explore" sub="economy" anchor="economy-wall" patch={{ s: 'uk_central' }}>Explore</NavLink>): roughly{' '}
                {Math.round((y / IMF_Y4) * 3) === 1 ? 'a third' : `${Math.round((y / IMF_Y4) * 100)}%`} of the IMF&rsquo;s.
              </>
            ),
          },
          { icon: 'foreign', text: <>IMF: about <span data-path="imfGap.imf_y4_output_pct">+{IMF_Y4.toFixed(1)}%</span> at year 4, read off its {ext(SRC.imfSipFig9.url, 'Figure 9')}.</> },
          { icon: 'closure', text: 'Arithmetic suggests foreign capital (the capital closure) could account for the difference.' },
          // the solved zeta-K 0.5 sensitivity, as in the table's note
          // (María's approval note, 11 Dec); no item while it is pending
          ...(z != null
            ? [{ icon: 'foreign', text: `Solved with far more foreign capital: about ${pct1(z)}${nearImf(z) ? ', close to the IMF’s' : ''}.` }]
            : []),
          // review round 2, R2-10 (with M1's overlap statement): the
          // baselines differ too, in two items of at most 12 words
          { icon: 'compare', text: 'The baselines differ too: the IMF’s has no AI.' },
          {
            icon: 'forecast',
            text: (
              <>
                The forecast path includes the OBR&rsquo;s own (
                <NavLink tab="method" sub="how" anchor="m-shock">
                  Method: the shock
                </NavLink>
                ).
              </>
            ),
          },
          {
            icon: 'interest',
            text: (
              <>
                Here the return on capital rises with capital’s share; the capital added only partly brings it down (
                <NavLink tab="explore" sub="economy" anchor="explore-part-economy" patch={{ s: 'uk_central' }}>Explore, economy</NavLink>).
              </>
            ),
          },
          {
            icon: 'arithmetic',
            text: (
              <>
                At an unchanged return on capital, separate arithmetic calculations give GDP{' '}
                <span data-path="imfGap.unchanged_return_gdp_pct.hi">{pct1(BOUND_GDP.hi)}</span> with labour unchanged,{' '}
                <span data-path="imfGap.unchanged_return_gdp_pct.lo">{pct1(BOUND_GDP.lo)}</span> with UK central&rsquo;s labour change (not model runs{boundNote()}).
              </>
            ),
          },
        ]}
      />
      <p className="mx-src">
        <IconText icon="source">{ext(`${REPO}/blob/${SET.sanityRef}/${SET.sanityDoc}`, 'Results sanity audit, section 7')}; IMF
        figure read from SIP/2026/072, Figure 9.</IconText>
      </p>
    </InfoCard>
  );
}

// Literature: the comparison matrix first, then where our numbers sit, then
// the sources. Published figures come from data/literature.js (each with its
// location); ours from the active set's surprise and method-facts files.

// `key`: the download legend's label and mark (built from the levels used,
// as the on-page key is: review round 2, R2-15). `text`: the page key's
// gloss, empty where the label says it all (R2-25).
const LEVELS = {
  yes: { label: 'Modelled', text: '', key: { label: 'Modelled', shape: 'dot' } },
  part: { label: 'Partly', text: 'assumed, imposed or partial', key: { label: 'Partly: assumed, imposed or partial', shape: 'half' } },
  no: { label: 'Not in the model', text: '', key: { label: 'Not in the model', shape: 'ring', off: true } },
  na: { label: 'Not stated', text: 'the source does not say', key: { label: 'Not stated: the source does not say', shape: 'dash' } },
};

// Coverage marks: a filled, half or empty circle, or a dash. Shape and text
// carry the meaning; colour only repeats it.
export function Mark({ level, size = 14 }) {
  const r = size / 2 - 1.5;
  const c = size / 2;
  return (
    <svg className={`mx-mark mx-mark-${level}`} viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
      {level === 'na' ? (
        <line x1={c - r} x2={c + r} y1={c} y2={c} />
      ) : (
        <>
          <circle cx={c} cy={c} r={r} />
          {level === 'part' ? <path d={`M${c} ${c - r} A${r} ${r} 0 0 1 ${c} ${c + r} Z`} /> : null}
        </>
      )}
    </svg>
  );
}

// The key lists only the levels some cell uses.
const USED = new Set(CHANNELS.flatMap((ch) => Object.values(ch.cells).map((c) => c[0])));
function Legend() {
  return (
    <ul className="mx-legend" aria-label="Key">
      {Object.entries(LEVELS)
        .filter(([k]) => USED.has(k))
        .map(([k, v]) => (
          <li key={k}>
            <Mark level={k} />
            <span>
              <b>{v.label}</b>
              {v.text ? `: ${v.text}` : ''}
            </span>
          </li>
        ))}
    </ul>
  );
}

function Cell({ ch, m, hi, bind }) {
  const [level, label, note] = ch.cells[m.id];
  const key = `${ch.id}:${m.id}`;
  return (
    <span className={`mx-cell lv-${level}${hi === key ? ' is-hi' : ''}`} {...bind(key, `${m.label}, ${ch.label}: ${label}. ${note}`)}>
      <Mark level={level} />
      <span className="mx-cell-label">{label}</span>
      {hi === key ? (
        <TipBox className="mx-tip">
          <b>
            {m.short} · {ch.label}
          </b>
          <span>{note}</span>
        </TipBox>
      ) : null}
    </span>
  );
}

// The matrix as SVG, for the PNG and SVG downloads: the same marks.
function matrixSvg() {
  const C = CHART_COLOURS;
  const lw = 230;
  const cw = 110;
  const rh = 30;
  const W = lw + MODELS.length * cw;
  const mark = (lv, cx, cy) => {
    const ring = `<circle cx="${cx}" cy="${cy}" r="6" fill="${lv === 'yes' ? C.mark : C.surface}" stroke="${lv === 'no' ? C.markOff : C.mark}" stroke-width="1.5"/>`;
    if (lv === 'na') return `<line x1="${cx - 6}" x2="${cx + 6}" y1="${cy}" y2="${cy}" stroke="${C.muted}" stroke-width="1.5"/>`;
    if (lv === 'part') return `${ring}<path d="M${cx} ${cy - 6} A6 6 0 0 1 ${cx} ${cy + 6} Z" fill="${C.mark}"/>`;
    return ring;
  };
  let out = '';
  MODELS.forEach((m, j) => {
    out += `<text x="${lw + j * cw + cw / 2}" y="16" font-size="12" font-weight="600" text-anchor="middle" fill="${C.ink}">${esc(m.short)}</text>`;
  });
  CHANNELS.forEach((ch, i) => {
    const y = 30 + i * rh;
    out += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${C.grid}"/>`;
    out += `<text x="0" y="${y + 19}" font-size="12" fill="${C.ink}">${esc(ch.label)}</text>`;
    MODELS.forEach((m, j) => {
      out += mark(ch.cells[m.id][0], lw + j * cw + cw / 2, y + rh / 2);
    });
  });
  return { w: W, h: 30 + CHANNELS.length * rh + 4, markup: out };
}

function Matrix() {
  const { hi, ref, bind } = useHover();
  return (
    <Card
      id="coverage-matrix"
      icon={iconFor('coverage')}
      title="Coverage by channel"
      className="mx-matrix-card"
      finding={<IconText icon="coverage">Whether each source models each channel.</IconText>}
      logo={false}
      // references behind the book icon, the method sentence in More info
      // (c0-rulings-opus.md ruling 4)
      about={{
        how: 'Each cell is read from the primary text or inferred from the model’s set-up.',
        sources: (
          <Items
            items={[
              { icon: 'forecast', text: 'OBR: March 2026 displacement scenario; July 2026 FRS labour-share box.' },
              { icon: 'foreign', text: 'IMF UK: SIP/2026/072 and its model, Rockall et al. (IMF WP/25/68).' },
            ]}
          />
        ),
      }}
      download={{
        title: 'Coverage by channel',
        table: () => ({
          columns: ['Channel', ...MODELS.map((m) => m.short)],
          rows: CHANNELS.map((ch) => [ch.label, ...MODELS.map((m) => ch.cells[m.id][1])]),
        }),
        svg: matrixSvg,
        legend: () =>
          Object.entries(LEVELS)
            .filter(([k]) => USED.has(k))
            .map(([, v]) => ({ label: v.key.label, color: v.key.off ? CHART_COLOURS.markOff : CHART_COLOURS.mark, shape: v.key.shape })),
      }}
    >
      <div ref={ref}>
      <div className="mx-matrix" data-no-axes="A table of channels by source" role="table" aria-label="Channels by source">
        <div className="mx-mrow mx-mhead" role="row">
          <span className="mx-mch" role="columnheader">
            Channel
          </span>
          {MODELS.map((m) => (
            <Fragment key={m.id}>
              {' '}
              <span className={`mx-mcol${m.id === 'oguk' ? ' is-ours' : ''}`} role="columnheader">
                {m.src ? ext(SOURCES[m.src].url, m.short) : m.short}
              </span>
            </Fragment>
          ))}
        </div>
        {CHANNELS.map((ch) => (
          <div key={ch.id} className="mx-mrow" role="row">
            <span className="mx-mch" role="rowheader">
              <Icon name={ch.icon} size={16} />
              <span>{ch.label}</span>
            </span>
            {MODELS.map((m) => (
              <span key={m.id} className={`mx-mcell${m.id === 'oguk' ? ' is-ours' : ''}`} role="cell" data-model={m.short}>
                <Cell ch={ch} m={m} hi={hi} bind={bind} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <Legend />
      </div>
    </Card>
  );
}

function Takeaways() {
  return (
    <div className="cards-grid">
      <InfoCard icon={iconFor('generations')} title="Of the five, only the overlapping-generations model has households by age">
        <Items
          items={[
            { icon: 'households', text: 'The IMF’s households differ by income and wealth, not by age.' },
            { icon: 'tax', text: 'Only the macro model and the OBR have a tax system.' },
          ]}
        />
      </InfoCard>
      <InfoCard icon={iconFor('labour')} title="Of the five, only Korinek et al.: new tasks and unemployment">
        <Items
          items={[
            { icon: 'excluded', text: 'The macro model has neither; the OBR assumes higher unemployment.' },
          ]}
        />
      </InfoCard>
      <InfoCard icon={iconFor('scarceGoods')} title="What none of the five models" className="mx-take-wide">
        <Items
          items={[
            { icon: 'scarceGoods', text: 'Demand shifting to goods that stay scarce.' },
            { icon: 'source', text: 'Moll and Imas argue it but do not model it.' },
          ]}
        />
      </InfoCard>
    </div>
  );
}

// One group of the reference list (Method redesign, M12): the registry
// (data/references.js) in its group, each entry #src-<id>; the first two
// groups keep their ids (#src-uk, #src-model).
function SourceList({ group, title, icon }) {
  return (
    <section className="mx-src-group" aria-labelledby={`src-${group}`}>
      <h3 id={`src-${group}`} className="mx-src-h">
        <Icon name={icon} size={18} />
        <span>{title}</span>
      </h3>
      <RefList group={group} />
    </section>
  );
}

// The page's four sections, for "On this page" (ids match the headings).
const SECTIONS = [
  { id: 'coverage', title: 'What each source can represent', icon: iconFor('coverage') },
  { id: 'numbers', title: 'Where the macro model’s results sit', icon: iconFor('measure') },
  { id: 'related-work', title: 'Related PolicyEngine work', icon: iconFor('external') },
  { id: 'evidence-map', title: 'UK evidence map', icon: iconFor('table') },
  { id: 'sources', title: 'Sources', icon: iconFor('source') },
];

export default function StudiesTab() {
  // Coverage, our numbers and sources, in order on one page (each was a
  // sub-tab until the tabs were consolidated; old links land on its anchor).
  return (
    <div className="page-with-contents mx-tab mx-lit">
      <OnThisPage tab="method" sub="studies" sections={SECTIONS} label="Evidence contents" />
      <div className="page-body">
        <PageIntro
          icon={iconFor('source')}
          question="How do the results compare with other studies?"
          answer={
            <Points
              boxed
              items={[
                ['model', <>The macro model is {MACRO_ABOUT}</>],
                ['households', <>{MACRO_FOLLOWS}</>],
                ['coverage', 'Other sources model different things: jobs, tasks or the world economy'],
                ['caveat', 'Each published figure keeps its own baseline'],
              ]}
            />
          }
        />
        <SectionHeading id="coverage" icon={iconFor('coverage')} title="What each source can represent">
            <IconText icon="coverage">Nine channels against five sources. The macro model is the first column.</IconText>
        </SectionHeading>
        <Matrix />
        <Takeaways />
        <SectionHeading id="numbers" icon={iconFor('measure')} title="Where the macro model’s results sit">
            <IconText icon="range">Published figures by measure, the macro model&rsquo;s beside them where comparable. Each row states its horizon.</IconText>
        </SectionHeading>
        <EvidenceLanes />
        <Near2030 />
        <ImfGap />
        <GrowthCheck />
        <RelatedWork />
        <WiderReading />
        <SectionHeading id="evidence-map" icon={iconFor('table')} title="UK evidence map">
            <IconText icon="source">Official, think-tank, international, private and academic estimates, each with baseline, horizon and check date. Published figures live here.</IconText>
        </SectionHeading>
        <EvidenceMap />
        <SectionHeading id="sources" icon={iconFor('source')} title="Sources">
            <IconText icon="link">Behind the coverage matrix and the growth check; figures in the evidence map. Earlier checks: {ext(`${REPO}/blob/${NOTES_REF}/docs/literature_comparison.md`, 'the literature comparison')}.</IconText>
        </SectionHeading>
        {REF_GROUPS.map((g) => (
          <SourceList key={g.id} group={g.id} title={g.title} icon={iconFor(g.icon)} />
        ))}
      </div>
    </div>
  );
}
