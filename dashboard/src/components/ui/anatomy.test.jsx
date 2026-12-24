// The card shell's own test (consolidated-design-fable.md §2 and §6; push C,
// lane C0): every chart card on Explore and Method is the one Card, its
// slots in order, with one title icon, a title with no full stop, at most
// one unit line, at most one legend, one closed "More info" and a short
// unit (item-36-fable.md: 60 characters or fewer). A Finding lead takes no
// full stop. The joins rule: a label and its figure never run together in
// a card's text.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { NavProvider } from '@/lib/nav.jsx';
import Card from '@/components/ui/Card.jsx';
import Finding from '@/components/ui/Finding.jsx';
import Legend from '@/components/ui/Legend.jsx';
import ModelLine from '@/components/ui/ModelLine.jsx';
import ResultsTab from '@/tabs/ai/ResultsTab.jsx';
import AllScenarios, { AcrossDebt } from '@/tabs/explore/AllScenarios.jsx';
import WhoGainsTab from '@/tabs/cohorts/CohortsTab.jsx';
import MethodTab from '@/tabs/method/MethodTab.jsx';
import MethodOverview from '@/tabs/method/MethodOverview.jsx';
import InputsPage from '@/tabs/method/InputsPage.jsx';
import HouseholdsMethod from '@/tabs/households/HouseholdsMethod.jsx';
import StudiesTab from '@/tabs/literature/LiteratureTab.jsx';
import HouseholdsExplore from '@/tabs/households/HouseholdsExplore.jsx';
import CodeTab from '@/tabs/code/CodeTab.jsx';
import { ruleSolved } from '@/tabs/ai/surprise.js';

afterEach(cleanup);

// the slot a direct child of a card fills (null: not a slot, e.g. a
// Households flag kept in `foot` until item 24)
const SLOT = [
  ['card-head', 1],
  ['card-model-row', 2],
  ['card-finding', 3],
  ['card-unit', 4],
  ['chart-plot', 5],
  // a chart's key sits centred under its plot (11 Dec 2026)
  ['card-legend', 6],
  ['more-info', 8],
  ['story-link', 9],
];
const FIXED = ['In short', 'How to read', 'The numbers', 'How it’s calculated', 'Caveats'];
const slotOf = (el) => SLOT.find(([c]) => el.classList.contains(c))?.[1] ?? null;
const outsideFold = (card, sel) => [...card.querySelectorAll(sel)].filter((e) => !e.closest('[data-more-info]'));
const flat = (el) => el.textContent.replace(/\s+/g, ' ').trim();

// every card on a page, with what breaks the anatomy
function audit(container) {
  const out = [];
  for (const card of container.querySelectorAll('article.card:not(.info)')) {
    const id = card.id || flat(card.querySelector('.card-head h3') ?? card).slice(0, 30);
    const why = [];
    const slots = [...card.children].map(slotOf).filter((x) => x != null);
    if (slots.some((x, i) => i && x < slots[i - 1])) why.push(`slots out of order: ${slots.join(',')}`);
    const head = card.querySelector('.card-head h3');
    if (head && head.querySelectorAll('.card-icon').length > 1) why.push('more than one title icon');
    const title = head ? [...head.children].find((c) => c.tagName === 'SPAN' && !c.matches('.card-icon, [aria-hidden="true"], [data-source-line]')) : null;
    if (title && /\.$/.test(flat(title))) why.push('title ends in a full stop');
    if (card.querySelectorAll(':scope > .card-unit').length > 1) why.push('two unit lines');
    const legends = outsideFold(card, '.ch-legend, .line-key, .ex-wall-legend');
    if (legends.length > 1) why.push(`${legends.length} legends`);
    const folds = [...card.querySelectorAll('.disclosure')];
    if (folds.length > 1) why.push(`${folds.length} folds`);
    for (const f of folds) {
      const t = f.querySelector('.disclosure-title > span');
      if (flat(t) !== 'More info') why.push(`fold titled "${flat(t)}"`);
      if (f.querySelector('.disclosure-toggle').getAttribute('aria-expanded') !== 'false') why.push('fold open on load');
      // no preview: the button reads exactly "More info" (ruling 2)
      if (f.querySelector('.disclosure-preview') || f.querySelector('button.disclosure-toggle').textContent.trim() !== 'More info') why.push('fold button is not exactly "More info"');
    }
    // the fixed heads only, in order, none twice (ruling 3)
    const heads = [...card.querySelectorAll('[data-more-info] .ex-fin-more-head')].map(flat);
    const order = heads.map((h) => FIXED.indexOf(h));
    if (order.some((k, i) => k < 0 || (i && k <= order[i - 1]))) why.push(`More info heads ${heads.join(' / ')}`);
    const unit = card.querySelector(':scope > .card-unit');
    if (unit && flat(unit).length > 60) why.push(`unit ${flat(unit).length} characters: ${flat(unit)}`);
    // check_sources.mjs: a chart card has one Sources and notes button
    // (links only now: a card with no links would lose it)
    if (card.querySelector(':scope > .chart-plot') && card.querySelectorAll('[data-source-line]').length !== 1) why.push(`${card.querySelectorAll('[data-source-line]').length} sources buttons`);
    const link = card.querySelector(':scope > .story-link');
    if (link && slotOf([...card.children].filter((c) => slotOf(c) != null).at(-1)) !== 9) why.push('story link not last');
    if (why.length) out.push(`${id}: ${why.join('; ')}`);
  }
  return out;
}

const page = (el, query = '') => {
  window.history.replaceState(null, '', `/?${query}`);
  return render(<NavProvider>{el}</NavProvider>);
};

describe('the card shell', () => {
  it('draws the slots in order, the unit line above the chart and the legend below it', () => {
    const { container } = page(
      <Card
        id="x"
        icon="gdp"
        title="GDP is above the path"
        model="oguk"
        controls={<button type="button">pill</button>}
        lead="One sentence."
        unit="% gap vs forecast path"
        legend={<Legend items={[{ key: 'a', label: 'A', color: 'red' }]} />}
        about={{ caveats: 'A caveat.' }}
        notes={[{ icon: 'caveat', text: 'A note with 1.2%.' }]}
        more={[{ label: 'Compared with', text: 'The path.' }]}
        sources={[{ label: 'Method', nav: { tab: 'method', anchor: 'm-model' } }]}
        story={{ anchor: 'p2-shock', name: 'the shock' }}
      >
        <svg />
      </Card>,
    );
    const card = container.querySelector('#x');
    // the story link is More info's last line where the card has one (push D, Q5a)
    expect([...card.children].map(slotOf)).toEqual([1, 2, 3, 4, 5, 6, 8]);
    const more = card.querySelector(':scope > .more-info [data-more-info]');
    expect(more.lastElementChild.matches('.story-link')).toBe(true);
    const a = more.lastElementChild.querySelector('a.story-link-a');
    expect(a.textContent.trim()).toBe('See this in the story');
    expect(a.getAttribute('href').endsWith('#p2-shock')).toBe(true);
    expect(card.querySelectorAll('.story-link')).toHaveLength(1);
    expect(card.querySelector('.card-model-row .model-line').textContent).toContain('Macro model');
    expect(audit(container)).toEqual([]);
  });

  it('keeps the story link last in a card with no More info', () => {
    const { container } = page(
      <Card id="z" title="T" story={{ anchor: 'p2-shock', name: 'the shock' }}>
        <svg />
      </Card>,
    );
    const card = container.querySelector('#z');
    expect(card.querySelector('.more-info')).toBeNull();
    expect(card.lastElementChild.matches('.story-link')).toBe(true);
    expect(card.querySelector('.story-link a').getAttribute('href').endsWith('#p2-shock')).toBe(true);
  });

  it('routes every word into one closed More info, in the fixed sub-head order; the book icon keeps the sources', () => {
    const { container } = page(
      <Card
        id="y"
        title="T"
        about={{ how: 'How.', caveats: 'Caveat.', read: 'Read.', sources: 'Source words.' }}
        notes={[{ icon: 'caveat', text: 'Note.' }]}
        essential="Essential."
        more={[{ label: 'Measure', text: 'M.' }]}
        sources={[{ label: 'Method', nav: { tab: 'method', anchor: 'm-model' } }]}
      >
        <svg />
      </Card>,
    );
    const fold = container.querySelector('#y-more');
    expect(fold.querySelector('.disclosure-toggle').textContent.trim()).toBe('More info');
    expect(fold.querySelector('.disclosure-content').hidden).toBe(true);
    const more = fold.querySelector('[data-more-info]');
    expect([...more.querySelectorAll('.ex-fin-more-head')].map(flat)).toEqual(['How to read', 'How it’s calculated', 'Caveats']);
    // item 36's rows first under How to read, each head and text with a space
    expect(flat(more.querySelector('[data-group="read"] .ex-fin-more-line'))).toBe('Measure M.');
    for (const t of ['Read.', 'How.', 'Caveat.', 'Note.', 'Essential.']) expect(more.textContent).toContain(t);
    // source words stay with the links, behind the book icon
    expect(more.textContent).not.toContain('Source words.');
    // no hidden duplicate record, no essential line outside the fold
    expect(container.querySelectorAll('[data-source-notes], .src-essential')).toHaveLength(0);
    expect(container.querySelector('.src-line-btn')).not.toBeNull();
  });

  it('the audit catches a broken card', () => {
    const { container } = page(
      <article className="card" id="bad">
        <header className="card-head">
          <h3>
            <span className="card-icon" />
            <span className="card-icon" />
            <span>A title.</span>
          </h3>
        </header>
        <div className="chart-plot" />
        <p className="card-unit">A unit line that is far too long to stay outside More info, so it fails</p>
        <p className="card-unit">Two</p>
        <div className="card-legend">
          <Legend items={[{ key: 'a', label: 'A' }]} />
          <Legend items={[{ key: 'b', label: 'B' }]} />
        </div>
      </article>,
    );
    const [line] = audit(container);
    for (const w of ['slots out of order', 'more than one title icon', 'title ends in a full stop', 'two unit lines', '2 legends', 'unit 7']) expect(line).toContain(w);
  });

  it('a card with nothing to say has no fold, and no model row without a model or a pill', () => {
    const { container } = page(
      <Card id="z" title="T">
        <svg />
      </Card>,
    );
    expect(container.querySelector('.disclosure')).toBeNull();
    expect(container.querySelector('.card-model-row')).toBeNull();
  });

  it('a Finding lead has no full stop; its lines keep theirs', () => {
    const { container } = render(<Finding lead="Pay falls." lines={['A line.']} />);
    expect(container.querySelector('.finding-lead').textContent).toBe('Pay falls');
    expect(container.querySelector('.finding-lines li').textContent).toBe('A line.');
    const { container: c2 } = render(<Finding lead={<span data-claim="lead">Pay rises.</span>} />);
    expect(c2.querySelector('[data-claim="lead"]').textContent).toBe('Pay rises');
  });

  it('the model line keeps a space between its segments', () => {
    const { container } = page(<ModelLine />);
    expect(flat(container.querySelector('.model-line'))).toMatch(/^Household study PolicyEngine UK \S/);
  });

  it('the legend draws one swatch and one name per entry, the current one marked', () => {
    const { container } = render(<Legend label="Versions" items={[{ key: 'a', label: 'A', color: 'red', current: true }, { key: 'b', label: 'B', kind: 'dashed' }, null]} />);
    const lis = container.querySelectorAll('li');
    expect(lis).toHaveLength(2);
    expect(lis[0].getAttribute('aria-current')).toBe('true');
    expect(lis[1].querySelector('.ch-swatch.is-dashed')).not.toBeNull();
  });
});

describe('Public finances on the shell (c0-rulings-opus.md rulings 3 and 5)', () => {
  const heads = (card) => [...card.querySelectorAll('[data-more-info] .ex-fin-more-head')].map(flat);
  it('Debt/GDP and Tax/GDP: item 17 under the fixed heads, its titles as bold heads', () => {
    // a rule not yet solved in the active data file (the partial 2027 set)
    // draws no chart cards, only "not yet solved"
    for (const rule of ['common', 'dn'].filter((r) => ruleSolved(r, 'uk_central'))) {
      const { container, unmount } = page(<ResultsTab sub="finances" />, `tab=explore&sub=finances&s=uk_central&rule=${rule}`);
      const debt = container.querySelector('#debt-gdp');
      // its about.caveats and notes add Caveats after them
      expect(heads(debt).slice(0, 3), rule).toEqual(['In short', 'How to read', 'How it’s calculated']);
      expect(flat(debt.querySelector('[data-group="read"] .ex-fin-more-line b'))).toBe('Measure');
      expect([...debt.querySelectorAll('[data-group="how"] b')].map(flat)).toContain('The debt rule’s start year.');
      expect(heads(container.querySelector('#tax-gdp')).slice(0, 2)).toEqual(['In short', 'How to read']);
      unmount();
    }
  });
  it('the tax-gap card names its fixed case in its model row, not in the axis title', () => {
    const { container, unmount } = page(<ResultsTab sub="finances" />, 'tab=explore&sub=finances&closure=both');
    const card = container.querySelector('#tax-gap');
    const lines = card.querySelectorAll('.model-line');
    expect(lines).toHaveLength(1);
    expect(flat(lines[0])).toContain('Some foreign capital');
    expect(flat(lines[0])).toContain('main version');
    // how it is drawn is in More info, not a loose line above the rows
    // each row's own title carries its unit (check_axes, rule 1), and no case
    for (const t of card.querySelectorAll('[data-axis-title="y"]')) expect(flat(t)).not.toMatch(/foreign capital|main version/i);
    expect(flat(card.querySelector('[data-more-info]'))).toContain('Each row has its own scale');
    unmount();
    const { container: c2 } = page(<ResultsTab sub="finances" />, 'tab=explore&sub=finances&closure=central');
    expect(c2.querySelector('#tax-gap .model-line')).toBeNull();
  });
});

// Every Explore and Method page, default settings and the states that add
// lines (closure "both", the other budget assumptions)
const PAGES = [
  ['Explore, income and economy', <ResultsTab key="i" sub="income" />, 'tab=explore&sub=economy'],
  ['Explore, economy wall', <ResultsTab key="e" sub="economy" />, 'tab=explore&sub=economy'],
  ['Explore, economy, both', <ResultsTab key="ib" sub="income" />, 'tab=explore&sub=economy&closure=both'],
  ['Explore, public finances', <ResultsTab key="f" sub="finances" />, 'tab=explore&sub=finances'],
  // only while fixed spending is solved in the active data file
  ...(ruleSolved('fixed', 'uk_central') ? [['Explore, public finances, both, fixed', <ResultsTab key="ff" sub="finances" />, 'tab=explore&sub=finances&closure=both&rule=fixed']] : []),
  ['Explore, across scenarios', <AllScenarios key="a" />, 'tab=explore&sub=economy'],
  ['Explore, debt across scenarios', <AcrossDebt key="d" />, 'tab=explore&sub=finances'],
  ['Explore, who gains', <WhoGainsTab key="w" />, 'tab=explore&sub=who'],
  ['Explore, who gains, both', <WhoGainsTab key="wb" />, 'tab=explore&sub=who&closure=both'],
  ['Explore, households', <HouseholdsExplore key="h" />, 'tab=explore&sub=households'],
  ['Method, overview', <MethodOverview key="o" />, 'tab=method'],
  ['Method, OG-UK', <MethodTab key="m" />, 'tab=method&sub=how'],
  ['Method, inputs', <InputsPage key="in" />, 'tab=method&sub=inputs'],
  ['Method, household study', <HouseholdsMethod key="hm" />, 'tab=method&sub=households'],
  ['Method, evidence', <StudiesTab key="s" />, 'tab=method&sub=studies'],
  ['Method, data and code', <CodeTab key="c" />, 'tab=method&sub=code'],
];

describe('every Explore and Method card meets the anatomy', () => {
  for (const [name, el, query] of PAGES) {
    it(name, () => {
      const { container } = page(el, query);
      expect(container.querySelectorAll('article.card').length, name).toBeGreaterThan(0);
      expect(audit(container)).toEqual([]);
    });
  }
});
