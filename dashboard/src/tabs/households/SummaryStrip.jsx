'use client';

import IconLine from '@/components/ui/IconLine.jsx';
import { iconFor } from '@/lib/concepts.js';
import { NavLink } from '@/lib/nav.jsx';
import { D } from '@/tabs/story/part3/shared.jsx';
import { fmtBn, fmtPp } from '@/tabs/story/part3/format.js';
import { giniRange } from './figures.js';

// The headline strip at the head of Explore > Households (Households
// redesign, Fable 5.2 ruling for Vahid, R2): four link tiles, each a figure
// of the study's main case (the policy responses: the benchmark), and each a link to the card that prints
// that measure. Every value restates its home (the Story, or card 7), so it
// carries data-axis and adds nothing to the page's figure count. Not a
// card and not a figure: a list of links. No tint by sign: these are not
// gains or losses to colour.
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const inWords = (n) => WORDS[n] ?? String(n);

export function stripTiles(d = D) {
  const m = d.main_case;
  const resp = d.policy.rows.filter((r) => r.family === 'exposure');
  const costs = resp.map((r) => r.cost_bn);
  return [
    { key: 'cost', label: 'Net cost to the public finances', value: `${fmtBn(m.ai_free.cost_bn)} to ${fmtBn(m.ai_costly.cost_bn)}`, sub: 'a year, by what AI costs firms', icon: iconFor('finances'), anchor: 'hh-main-case' },
    { key: 'poverty', label: 'Absolute poverty', value: fmtPp(m.ai_free.poverty_pp), sub: 'before housing costs', icon: iconFor('poverty'), anchor: 'hh-main-case' },
    { key: 'gini', label: 'Gini', value: giniRange(m), sub: 'points, on its 0 to 100 scale', icon: iconFor('inequality'), anchor: 'hh-main-case' },
    {
      key: 'responses',
      label: `${inWords(resp.length)} policy responses`,
      value: `${fmtBn(Math.min(...costs))} to ${fmtBn(Math.max(...costs))}`,
      sub: resp.every((r) => r.poverty_pp < 0) ? 'cost a year on top of the benchmark case; each lowers poverty' : 'cost a year on top of the benchmark case; poverty effects vary',
      icon: iconFor('policy'),
      anchor: 'hh-policy',
      draws: resp.every((r) => r.draws === resp[0]?.draws) ? resp[0]?.draws : null,
    },
  ];
}

export default function SummaryStrip() {
  const tiles = stripTiles();
  return (
    <div className="hh-strip-wrap">
      <ul className="hh-strip" aria-label="Main case headlines">
        {tiles.map((t) => (
          <li key={t.key}>
            <NavLink tab="explore" sub="households" anchor={t.anchor} className="hh-tile">
              <IconLine as="span" icon={t.icon} tier="ui" className="hh-tile-label">
                {t.label}
              </IconLine>{' '}
              {/* spaces between the parts, so the text never runs a label
                  into its figure (label-joins) */}
              <span className="hh-tile-value" data-axis="">
                {t.value}
              </span>{' '}
              {/* the sub-line is its own block (a p), so the tile is not one
                  long list item to check_text */}
              <p className="hh-tile-sub">{t.key === 'responses' && t.draws ? `${t.sub}; ${t.draws} draws` : t.sub}</p>
            </NavLink>
          </li>
        ))}
      </ul>
      <p className="hh-strip-cap">Main case; the policy responses are for the benchmark case</p>
    </div>
  );
}
