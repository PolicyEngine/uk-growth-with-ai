'use client';

import { isValidElement } from 'react';
import Disclosure from '@/components/ab/Disclosure.jsx';
import IconLine from '@/components/ui/IconLine.jsx';
import { Items } from '@/components/story/Items.jsx';
import { mathNodes } from '@/components/ui/MathSym.jsx';

// A card's one "More info" (consolidated-design-fable.md §2, slot 8;
// item-36-fable.md §1.1): closed, its button text exactly "More info".
// No preview: item 36 §1.1 and probe 5b; c0-rulings-opus.md ruling 2. It holds every word about a card
// that is not its title, unit, legend or lead: how to read it, how it is
// calculated, its caveats and any source text. The card's book icon
// (SourceLine) keeps the links only.
//
//   <MoreInfo id groups={[{ key, title, items: [{ key, head?, text }] }]} />
//
// The sub-heads come in a fixed order (HEADS); a caller's groups are keyed
// to them (item 17's titles are bold heads on their lines, c0-rulings-opus.md
// ruling 3). Source words are not here: they stay behind the book icon
// with the links (ruling 4). An
// item's `head` is a short bold label before its text ("Measure",
// "Compared with", "Settings", "Period", "Sample", "How it is drawn":
// item 36's rows). The content is marked data-more-info, so the page dumps
// (scripts/dumptabs.mjs) read it while the fold is closed. `foot`: a last
// line after the groups (push D, Q5a: a card's "See this in the story"
// link, Card.jsx).
export const HEADS = [
  ['short', 'In short'],
  ['read', 'How to read'],
  ['data', 'The numbers'],
  ['how', 'How it’s calculated'],
  ['caveats', 'Caveats'],
];

// Every group and every row is led by an icon (Vahid, 11 Dec: "use icons").
const GROUP_ICON = { short: 'reading', read: 'canSay', data: 'table', how: 'arithmetic', caveats: 'limit' };
const LINE_ICON = { ...GROUP_ICON, caveats: 'caveat' };
const ROW_ICON = {
  'What this is': 'answers',
  'Where it comes from': 'source',
  'Why it matters': 'why',
  'Read more': 'deeper',
  Measure: 'measure',
  'Compared with': 'compare',
  Settings: 'scenario',
  Period: 'period',
  Sample: 'households',
  'How it is drawn': 'canSay',
  'Foreign capital': 'foreign',
  'What moves it': 'range',
};

// The four plain answers that open a card's More info (Vahid, 11 Dec): what
// it is, where it comes from, why it matters and where to read more.
export const EXPLAIN = [
  ['what', 'What this is'],
  ['from', 'Where it comes from'],
  ['why', 'Why it matters'],
  ['more', 'Read more'],
];
export const explainLines = (x) => (x ? EXPLAIN.filter(([k]) => x[k]).map(([k, head]) => ({ key: k, head, text: x[k] })) : []);

// item 36's row labels, in their fixed order within "How to read"
export const ROWS = ['Measure', 'Compared with', 'Settings', 'Period', 'Sample', 'How it is drawn'];

// A group's items from what a card is given: an array of rows ({ head or
// label, text }: plain lines), an array of note items ({ icon, text }: one
// icon-led list, as the card's notes were drawn behind the book icon), or
// any node (an <Items> list, a sentence) as one item.
export function asLines(node, key = 'n') {
  if (node == null || node === false || node === '') return [];
  if (Array.isArray(node)) {
    const xs = node.filter(Boolean);
    if (!xs.length) return [];
    if (xs.every((n) => typeof n === 'object' && !isValidElement(n) && 'text' in n && !(n.head ?? n.label) && n.icon)) return [{ key, text: <Items items={xs} /> }];
    return xs.flatMap((n, i) => (typeof n === 'object' && !isValidElement(n) && 'text' in n ? [{ key: `${key}${n.key ?? i}`, head: n.head ?? n.label, text: n.text }] : asLines(n, `${key}${i}`)));
  }
  return [{ key, text: node }];
}

const inline = (t) => typeof t === 'string' || typeof t === 'number';

const isItems = (n) => isValidElement(n) && n.type === Items;

function Line({ g, it }) {
  // a table of the chart's figures stands alone, the full width of the fold
  if (it.bare) return <div className="mi-data">{it.text}</div>;
  const claim = `${g.key}-${it.key}`;
  // a list of icon-led items brings its own icons
  if (isItems(it.text) && !it.head)
    return (
      <div className="ex-fin-more-line is-list" data-claim={claim}>
        {it.text}
      </div>
    );
  // a <p> only for plain text: a node may hold a list, which a <p> cannot
  return (
    <IconLine as={inline(it.text) ? 'p' : 'div'} concept={ROW_ICON[it.head] ?? LINE_ICON[g.key] ?? 'caveat'} className={`ex-fin-more-line${it.head ? ' has-head' : ''}`} data-claim={claim}>
      {it.head ? <b>{mathNodes(it.head)}</b> : null}
      {it.head ? ' ' : null}
      {/* one box for the text, so a headed row can lay out as head | text */}
      {it.head ? <span className="mi-text">{mathNodes(it.text)}</span> : mathNodes(it.text)}
    </IconLine>
  );
}

export default function MoreInfo({ id, groups = [], className = '', children, foot = null }) {
  const shown = groups.filter((g) => g && g.items?.length);
  if (!shown.length && !children) return null;
  return (
    <div className={`ex-fin-more more-info ${className}`.trim()}>
      <Disclosure inCard id={id} title="More info">
        <div data-more-info="">
          {shown.map((g) => (
            <div key={g.key} className="ex-fin-more-group" data-group={g.key}>
              <IconLine concept={GROUP_ICON[g.key] ?? 'caveat'} className="ex-fin-more-head">
                {g.title}
              </IconLine>
              {g.items.map((it) => (
                <Line key={it.key} g={g} it={it} />
              ))}
            </div>
          ))}
          {children}
          {foot}
        </div>
      </Disclosure>
    </div>
  );
}
