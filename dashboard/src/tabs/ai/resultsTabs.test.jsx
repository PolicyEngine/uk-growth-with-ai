// The Results tab prints what the data file holds, and every chart type's
// tooltip names the year or measure, the arm, the closure and the value with
// its unit. Rendered against a fixture with altered values.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { pickInPill } from '@/components/ui/pillTestUtils.js';

afterEach(cleanup);
import real from '@/lib/fixtureBase.js';

const fixture = JSON.parse(JSON.stringify(real));
const H = fixture.years.indexOf(fixture.headline_year);
const L = fixture.years.indexOf(fixture.late_year);
const base = fixture.results.uk_central.tfp['zk0.1'];
const tfpC = { status: 'done', label: 'fixture', gaps: Object.fromEntries(Object.keys(base.gaps).map((k) => [k, fixture.years.map(() => 0)])) };
tfpC.gaps.GNI[H] = 1.2345;
tfpC.gaps.Y[H] = 2.3456;
tfpC.gaps.debt_gdp_pp[L] = 7.7777;
tfpC.gaps.C[H] = 4.44;
fixture.results.uk_central.tfp['zk0.1'] = tfpC;
fixture.results.uk_central.tfp.zk0 = { status: 'pending' };

// the debt-neutral variant: an altered main-arm GDP gap with some foreign capital
fixture.rules.debt_neutral.results.uk_central.tfp['zk0.1'].gaps.Y[H] = 3.2109;

vi.doMock('@/lib/activeData.js', () => ({ default: fixture }));

const { default: ResultsTab } = await import('@/tabs/ai/ResultsTab.jsx');
const { default: LineChart } = await import('@/components/LineChart.jsx');
const { NavProvider } = await import('@/lib/nav.jsx');
const { path, CENTRAL, WINDOW_YEARS } = await import('@/tabs/ai/surprise.js');
const { ruleFinding } = await import('@/tabs/ai/FinancesSection.jsx');
const { ruleGapText } = await import('@/tabs/ai/lines.js');

// Render Results at an address: the tab reads every choice from the URL.
const at = (query) => {
  window.history.replaceState(null, '', `/?${query}`);
  return render(
    <NavProvider>
      <ResultsTab />
    </NavProvider>,
  );
};

describe('Results follows the data file', () => {
  it('shows the altered values and pending bounds', () => {
    const text = (query) => {
      const { container, unmount } = at(query);
      const t = container.textContent;
      unmount();
      return t;
    };
    // The headline tiles (and the pending no-foreign-capital value with Both)
    // live in story part 2: tested in tabs/story/part2.test.jsx.
    // Income and output: the four-measure card; the main arm's GNI, GDP and
    // pay rate have their home in the story: muted reference values here,
    // named once in a line linked there
    const income = text('sub=income&closure=both');
    expect(income.match(/\+1\.23%/g)).toHaveLength(1);
    // that line sits in the card's closed More info, under "How to read"
    // (the shell, push C: every word in More info, links behind the book)
    {
      const { container, unmount } = at('sub=income&closure=both');
      // the measures sentence runs the card's full width (push D, Q6b):
      // the modifier on this card's lead only
      expect(container.querySelector('#measures .card-finding').classList.contains('is-full')).toBe(true);
      expect(container.querySelectorAll('.card-finding.is-full')).toHaveLength(1);
      const fold = container.querySelector('#measures [data-more-info]');
      expect(fold.closest('.disclosure-content').hidden).toBe(true);
      expect(fold.textContent.match(/Story’s headline figures \(main version\)/g)).toHaveLength(1);
      expect(income.match(/Story’s headline figures \(main version\)/g)).toHaveLength(1);
      unmount();
    }
    {
      const { container, unmount } = at('sub=income&closure=both');
      const b = container.querySelector('#measures button.src-line-btn');
      fireEvent.click(b);
      const pop = document.getElementById(b.getAttribute('aria-controls')).textContent;
      // the book icon holds links only; the words are in More info
      expect(pop).not.toContain('How to read');
      expect(pop).toContain('Method: Closures and income measures');
      expect(pop.match(/Story’s headline figures \(main version\)/g)).toBeNull();
      unmount();
    }
    expect(income).toContain('no foreign capital not yet solved');
    // one chart, its measure picked (consumption here)
    {
      const { container, unmount } = at('sub=economy');
      if (!container.querySelector('[data-measure="C"]')) fireEvent.click(container.querySelector('.ex-pick-btn'));
      fireEvent.click(container.querySelector('[data-measure="C"]'));
      expect(container.textContent).toContain('+4.44%');
      unmount();
    }
    expect(text('sub=finances')).toContain('+7.78pp');
  });
});

describe('tooltips', () => {
  it('line chart: crosshair lists every series for the year, with unit and closure', () => {
    const values = path('uk_central', 'tfp', CENTRAL, 'GNI');
    const { container } = render(
      <LineChart
        x={WINDOW_YEARS}
        series={[{ key: 'a', label: 'Automation + productivity', closure: 'some foreign capital', color: 'red', values }]}
        unit="%"
        tipTitle="GNI"
        valueFormat={(x) => x.toFixed(2)}
        ariaLabel="GNI"
      />,
    );
    // the one tooltip (ChartHover, M4): the arrow keys walk the years,
    // the first press from the last year
    const chart = container.querySelector('.linechart .ch-hover');
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    const tip = container.querySelector('.ch-tip');
    expect(tip.textContent).toContain(`GNI, ${WINDOW_YEARS.at(-1)}`);
    expect(tip.textContent).toContain('some foreign capital');
    expect(tip.textContent).toContain('Automation + productivity');
    expect(tip.textContent).toContain('1.23%');
    expect(container.querySelector('[aria-live]').textContent).toContain('1.23%');
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(container.querySelector('.ch-tip').textContent).toContain(String(WINDOW_YEARS.at(-2)));
  });

  // a past year is not drawn (Vahid, 11 Dec 2026)
  it('no Explore chart draws a year before the last one on the path', async () => {
    const first = WINDOW_YEARS[0];
    expect(first).toBe((await import('@/tabs/ai/surprise.js')).SURPRISE_YEAR - 1);
    for (const sub of ['economy', 'finances']) {
      const { container, unmount } = at(`tab=explore&sub=${sub}`);
      const ticks = [...container.querySelectorAll('.linechart svg text')].map((t) => t.textContent.trim()).filter((t) => /^20\d\d$/.test(t));
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.every((t) => Number(t) >= first)).toBe(true);
      unmount();
    }
  });

  it('dumbbell dot and tax-gap bar: focus shows arm, closure and value', () => {
    const { unmount } = at('sub=income');
    const dot = screen.getByLabelText(/Automation \+ productivity, some foreign capital, National income before depreciation/);
    fireEvent.focus(dot);
    let tip = screen.getByRole('tooltip').textContent;
    expect(tip).toContain('Some foreign capital');
    expect(tip).toContain('+1.23% against the OBR’s central forecast path');
    fireEvent.blur(dot);
    unmount();
    at('sub=finances');
    const bar = screen.getByLabelText(/^OBR rates, differenced: 19–23pp/);
    fireEvent.focus(bar);
    tip = screen.getByRole('tooltip').textContent;
    expect(tip).toContain('OBR');
    expect(tip).toContain('19–23pp');
  });

  it('every chart follows the fiscal rule; the rule card prints its shift against the common rule', () => {
    const page = (query) => {
      const { container, unmount } = at(query);
      const box = container.querySelector('#fiscal-rule');
      const card = box ? box.textContent : null;
      const all = container.textContent;
      unmount();
      return { card, all };
    };
    // the four-measure card under debt-neutral transfers prints the main
    // arm's own GDP gap (the story shows the common rule only)
    const { container, unmount } = at('sub=income&rule=dn');
    expect(container.textContent).toContain('+3.21%');
    expect(container.textContent).not.toContain('in the story');
    unmount();
    const dn = page('sub=finances&s=uk_central&rule=dn').card;
    // the main arm's GDP shift: 3.2109 less the fixture's common-rule 2.3456
    expect(dn).toContain('+0.87pp');
    // 3 arms x 4 measures at one closure, twice that with both
    expect(dn.match(/[+−]?\d+\.\d\dpp/g)).toHaveLength(12);
    expect(page('sub=finances&s=korinek&closure=both&rule=fixed').card.match(/[+−]?\d+\.\d\dpp/g)).toHaveLength(24);
    const other = page('sub=finances&s=uk_high&rule=dn');
    // the reason is the page answer's (ExploreTab), once; the box keeps
    // only its lead
    // (review round 2, R2-12)
    expect(other.card).not.toContain('solved for UK central and Korinek et al., substantial (US) only');
    expect(other.card).not.toMatch(/\d\.\d\d/);
    // every chart on the page says so too, and none prints a figure
    expect(other.all).not.toMatch(/[+−]\d+\.\d+(%|pp)/);
    const low = page('sub=finances&s=uk_low&rule=fixed').card;
    // the lead is title-level: no full stop (Vahid, 18 Nov)
    expect(low).toContain('UK low is not yet solved under fixed spending');
    expect(low).not.toContain('UK low is not yet solved under fixed spending.');
    // R2-12: the reason is the page answer's (ruleGapText), once; the box
    // keeps only its lead
    expect(low).not.toContain('Fixed spending is solved for UK central and Korinek et al., substantial (US) only');
    expect(ruleFinding('fixed', 'uk_low', 'central').lines).toEqual([]);
    // R3-02: the advice points at a solved view only (here the common rule)
    expect(ruleGapText('fixed', 'uk_low')).toContain('Fixed spending is solved for UK central and Korinek et al., substantial (US) only');
    expect(ruleGapText('fixed', 'uk_low')).toContain('Choose the common fiscal rule.');
    // the common rule has nothing to compare: no box
    expect(page('sub=finances&s=uk_central').card).toBeNull();
    // the box prints no figures outside its dumbbells and table
    const { container: c2, unmount: u2 } = at('sub=finances&s=uk_central&rule=fixed');
    const words = [...c2.querySelectorAll('#fiscal-rule .finding-lead, #fiscal-rule .finding-lines li')].map((e) => e.textContent);
    u2();
    expect(words[0]).toMatch(/^Under fixed spending, debt\/GDP ends (higher|lower|where)/);
    // the lead is title-level, with no full stop (Vahid, 18 Nov); every line
    // under it is a sentence that ends in one
    expect(/\.$/.test(words[0])).toBe(false);
    expect(words.slice(1).every((w) => /\.$/.test(w))).toBe(true);
    expect(words.every((w) => !/\d\.\d/.test(w))).toBe(true);
  });

  it('the rule and the arms are in the address', async () => {
    // the rule is in the page's settings pill (components/ui/SettingsBar.jsx)
    const { PagePill } = await import('@/components/ui/SettingsBar.jsx');
    window.history.replaceState(null, '', '/?tab=explore&sub=finances');
    const { container } = render(
      <NavProvider>
        <div className="model-row">
          <PagePill pick={{ rule: true }} sub="finances" />
        </div>
        <ResultsTab sub="income" />
      </NavProvider>,
    );
    pickInPill(container.querySelector('.model-row'), 'Budget assumption', 'Debt-neutral');
    expect(window.location.search).toContain('rule=dn');
    // versions shown: the four-measure card's pill (tick any)
    pickInPill(container.querySelector('#measures'), 'Versions shown', 'Stress test');
    expect(window.location.search).toContain('arms=tfp,tz');
  });
});
