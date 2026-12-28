'use client';

import Icon from '@/components/ab/Icon.jsx';
import PageIntro from '@/components/ui/PageIntro.jsx';
import CiteFoot from '@/components/ui/CiteFoot.jsx';
import { InfoCard, SectionHeading } from '@/components/ui/Card.jsx';
import Points from '@/components/ui/Points.jsx';
import { NavLink } from '@/lib/nav.jsx';
import { iconFor } from '@/lib/concepts.js';
import { MACRO_ABOUT_CAP } from '@/lib/labels.js';
import { LATE_YEAR, SURPRISE_YEAR } from '@/tabs/ai/surprise.js';
import { SOURCES } from '@/data/literature.js';
import { LAST_UPDATED, MODEL_YEAR, longDate } from '@/tabs/code/ledger.js';
import { PARTS } from '@/tabs/story/StoryTab.jsx';
import { ROWS } from './inputs.js';

// Method and sources > Overview, "How the study works" (Method redesign,
// M1): the landing of the tab. Three cards for the study's three parts,
// each with what it is, the question it answers and its key assumption,
// then three cards for the pages every part shares: inputs, evidence and
// code. No result figure on the page, and no contents list.
//
// Each card is the text card (components/ui/Card.jsx InfoCard,
// article.card.info), not Card: Card puts its children in .chart-plot,
// which check_sources reads as a figure needing a sources button.
//
// The bullets shorten the questions and limits of the Story's part openers
// (StoryTab.jsx PARTS), which carry them in full.
const part = (n) => PARTS.find((p) => p.n === n);

const PART_CARDS = [
  {
    n: 1,
    title: 'Official statistics',
    icon: iconFor('record'),
    is: ['ONS, OBR and DSIT releases', 'The UK economy and jobs so far'],
    asks: ['Where do the economy and jobs stand today?'],
    limit: ['Published figures only', 'The one forecast shown is the OBR’s'],
    // Part 1 has no method page: its method is which release was read
    // when, which Data and code holds (the releases table)
    link: { text: 'Releases and the source ledger', tab: 'method', sub: 'code', anchor: 'releases' },
  },
  {
    n: 2,
    title: 'Macro model',
    icon: iconFor('model'),
    is: [MACRO_ABOUT_CAP, `Solved year by year to ${LATE_YEAR}`],
    asks: [`What if, from ${SURPRISE_YEAR}, AI does more than the OBR expects?`, 'Output, incomes and the public finances'],
    limit: ['No unemployment in the model', 'The shock shows up in pay, not job losses'],
    link: { text: 'Macro model method', tab: 'method', sub: 'how' },
  },
  {
    n: 3,
    title: 'Household study',
    icon: iconFor('households'),
    is: ['PolicyEngine UK, a tax-benefit model', `Microcosm UK survey data, ${MODEL_YEAR}`],
    asks: ['What if some employees lose their jobs to AI?', 'Public finances, poverty and incomes'],
    limit: ['One year only', 'Nobody changes behaviour'],
    link: { text: 'Household method', tab: 'method', sub: 'households' },
  },
];

// each part's three answers, as short bullets under an icon (Vahid, 11 Dec)
const ASKS = [
  ['is', 'answers', 'What it is'],
  ['asks', 'reading', 'What it asks'],
  ['limit', 'limit', 'Its main limit'],
];

const MORE_CARDS = [
  {
    id: 'inputs',
    title: 'Inputs and sources',
    icon: iconFor('source'),
    points: [
      ['measure', `${ROWS.length} inputs, each with its value`],
      ['source', 'Where each one comes from'],
      ['model', 'Which part uses it'],
    ],
    link: { text: 'Inputs and sources', tab: 'method', sub: 'inputs' },
  },
  {
    id: 'studies',
    title: 'Evidence',
    icon: iconFor('record'),
    points: [
      ['record', `${Object.keys(SOURCES).length} studies and official sources`],
      ['limit', 'What each can and cannot show'],
      ['compare', 'Where the macro model sits among them'],
    ],
    link: { text: 'Evidence', tab: 'method', sub: 'studies' },
  },
  {
    id: 'code',
    title: 'Data and code',
    icon: iconFor('code'),
    points: [
      ['code', 'The repository and every data file'],
      ['replication', 'The commands to rerun the results'],
      ['period', `Last updated ${longDate(LAST_UPDATED)}`],
    ],
    link: { text: 'Data and code', tab: 'method', sub: 'code' },
  },
];

function CardLink({ link }) {
  return (
    <p className="mx-ov-link">
      <NavLink tab={link.tab} sub={link.sub} anchor={link.anchor}>
        {link.text} <Icon name="arrowRight" size={14} strokeWidth={2} />
      </NavLink>
    </p>
  );
}

export default function MethodOverview() {
  return (
    <div className="mx-tab mx-ov">
      <div className="page-body">
        <PageIntro question="How does the study work?" answer={<Points boxed items={[['answers', 'For economists and policy teams studying what AI could do to UK output, pay, the public finances and household incomes'], ['stages', 'Three parts, each with its own method'], ['compare', 'Read side by side: their figures are not added together or compared']]} />} />
        <section>
          <SectionHeading id="ov-parts" icon={iconFor('answers')} title="The three parts" />
          <div className="card-grid mx-ov-grid">
            {PART_CARDS.map((c) => {
              const p = part(c.n);
              return (
                <InfoCard key={c.n} icon={c.icon} title={c.title} tag={p?.kicker ?? `Part ${c.n}`} className="mx-ov-card" foot={<CardLink link={c.link} />}>
                  <dl className="mx-ov-dl">
                    {ASKS.map(([k, concept, head]) => (
                      <div key={k}>
                        <dt>
                          <Icon name={iconFor(concept)} size={16} /> {head}
                        </dt>
                        <dd>
                          <ul>
                            {c[k].map((t) => (
                              <li key={t}>{t}</li>
                            ))}
                          </ul>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </InfoCard>
              );
            })}
          </div>
        </section>
        <section>
          <SectionHeading id="ov-more" icon={iconFor('source')} title="Inputs, evidence and code" />
          <div className="card-grid mx-ov-grid">
            {MORE_CARDS.map((c) => (
              <InfoCard key={c.id} icon={c.icon} title={c.title} className="mx-ov-card" foot={<CardLink link={c.link} />}>
                <Points items={c.points} />
              </InfoCard>
            ))}
          </div>
        </section>
        <CiteFoot />
      </div>
    </div>
  );
}
