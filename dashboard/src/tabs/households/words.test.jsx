import { describe, it, expect } from 'vitest';
import D from '@/data/aiStudy2425.json';
import { rulesWords, rulesTieWords, rulesTieFinding, rankingsWords, rankingsLead, costWords, takeupWords, takeupLead, displacedWords, perPoundWords, policyWords } from './HouseholdsExplore.jsx';
import { linkAiFiles } from '@/tabs/explore/sources.jsx';
import { RULE_MARGIN_PP } from './figures.js';

// Every comparison the Households page states is computed from the data
// file, so these tests check the words against the data, not literal text.
const L = (id) => D.ladder.find((r) => r.id === id);

describe('households wording follows the data', () => {
  it('rules: "least under the benchmark rule" only when every other rule is at least the margin higher', () => {
    const c = D.rules.find((r) => r.id === 'exposure');
    const others = D.rules.filter((r) => r.id !== 'exposure');
    // T15 and Fable round 6 S4: "least" only when every other rule raises
    // poverty by at least RULE_MARGIN_PP more than the main rule
    const clear = others.every((r) => r.poverty_pp - c.poverty_pp >= RULE_MARGIN_PP);
    const close = others.every((r) => Math.abs(r.poverty_pp - c.poverty_pp) < RULE_MARGIN_PP);
    expect(rulesWords(D.rules).includes('least under the benchmark rule')).toBe(clear);
    expect(rulesWords(D.rules).includes('about the same')).toBe(close);
  });
  it('rules: with every rule inside the margin, above or below, none is ranked', () => {
    // pins aiStudy2425.json as committed: 2.33 uniform, 2.26 younger workers, 2.30 benchmark
    expect(rulesWords(D.rules)).toBe('Poverty rises by about the same under every displacement rule');
    expect(rulesTieFinding(D.rules).text).toBe('The rules give similar poverty rises, +2.26pp, +2.30pp and +2.33pp, too close to rank across draws.');
    expect(rulesTieFinding(D.rules).text.split(/\s+/).length).toBeLessThanOrEqual(25);
  });
  it('rules: a clear margin keeps "least under the benchmark rule"; a lower rule is counted', () => {
    const r = (id, poverty_pp) => ({ id, poverty_pp });
    expect(rulesWords([r('exposure', 2), r('junior', 2.1), r('uniform', 2.5)])).toBe('Poverty rises under every displacement rule, least under the benchmark rule');
    expect(rulesTieWords([r('exposure', 2), r('junior', 2.1), r('uniform', 2.5)])).toBeNull();
    // two rules tied with the main one: too long to name in 14 words, counted
    expect(rulesWords([r('exposure', 2), r('junior', 2.04), r('uniform', 2.08), r('compression', 3)])).toBe('Poverty rises under every displacement rule');
    expect(rulesTieWords([r('exposure', 2), r('junior', 2.04), r('uniform', 2.08), r('compression', 3)])).toBe('The younger workers and uniform rules are within 0.08pp of the benchmark rule on poverty.');
    expect(rulesWords([r('exposure', 2), r('junior', 1.9), r('uniform', 2.5)])).toBe('Poverty rises under every displacement rule; 1 of the other 2 raise it at least as much as the benchmark rule');
    expect(rulesTieWords([r('exposure', 2), r('junior', 1.9), r('uniform', 2.5)])).toBeNull();
  });
  it('rules: the title stays within the 14-word card-title limit in every tie', () => {
    const r = (id, poverty_pp) => ({ id, poverty_pp });
    const n = (t) => t.trim().split(/\s+/).length;
    for (const near of [['junior'], ['uniform'], ['compression'], ['klein_top_loaded'], ['junior', 'uniform'], ['junior', 'uniform', 'compression', 'klein_top_loaded']]) {
      const rules = [r('exposure', 2), ...near.map((id) => r(id, 2.05)), ...['junior', 'uniform', 'compression'].filter((id) => !near.includes(id)).map((id) => r(id, 3))];
      expect(n(rulesWords(rules)), near.join()).toBeLessThanOrEqual(14);
    }
    expect(n(rulesWords(D.rules))).toBeLessThanOrEqual(14);
  });
  it('rankings: deciles named as losing and changing sign are exactly those that do', () => {
    const at = (d) => D.rankings.map((r) => r.values[d - 1]);
    const all = Array.from({ length: 10 }, (_, i) => i + 1);
    const flips = all.filter((d) => new Set(at(d).map(Math.sign)).size > 1);
    const neg = all.filter((d) => at(d).every((v) => v < 0));
    const w = rankingsWords(D.rankings);
    if (!flips.length && !neg.length) expect(w).toMatch(/Every decile/);
    // a decile that changes sign is never named among the losers
    const named = [...w.matchAll(/(\d+) to (\d+)/g)].flatMap(([, a, b]) => all.filter((d) => d >= a && d <= b));
    for (const d of flips) expect(named).not.toContain(d);
    if (neg.length) expect(w).toMatch(/^Deciles? .* lose|^Decile \d+ loses/);
    // a decile positive under all three: "moves by less than 0.2%" when small in every ranking, never "gains"
    const pos = all.filter((d) => at(d).every((v) => v > 0));
    const lead = rankingsLead(D.rankings);
    if (!pos.length) expect(lead).toBeNull();
    else if (pos.every((d) => at(d).every((v) => Math.abs(v) < 0.2))) expect(lead).toMatch(/by less than 0\.2% under each ranking\.$/);
    else expect(lead).toMatch(/gains? under all three rankings\.$/);
  });
  it('cost lines, take-up, margin and policy follow the signs in the data', () => {
    const v = (id) => D.cost_components.rows.find((r) => r.id === id)?.cost_bn ?? 0;
    expect(costWords(D.cost_components.rows).startsWith('Lost')).toBe(v('other_income_tax') + v('employer_ni') + v('employee_ni') > -(v('dividend_tax') + v('savings_tax')));
    const c = L('central_20');
    const t = L('takeup');
    const j = L('takeup_jsa');
    const ok = c.cost_bn < t.cost_bn && t.cost_bn < j.cost_bn && c.poverty_pp > t.poverty_pp && t.poverty_pp > j.poverty_pp;
    expect(takeupWords().includes('costs more and raises poverty less')).toBe(ok);
    // push D, Q8.4: the lead supports the title, on the same draws; no wage-cut comparison
    expect(takeupLead().includes('raises the cost and lowers the poverty rise')).toBe(ok);
    expect(takeupLead()).toContain(`same ${c.draws} draws`);
    expect(takeupLead()).not.toMatch(/[Ww]age cut/);
    const p = (id) => D.per_pound.find((r) => r.id === id).government_p;
    expect(perPoundWords().includes('wage cuts costs more')).toBe(p('wage_cuts') > D.per_pound_20.job_loss.government_p);
    const main = D.policy.rows.filter((r) => r.family === 'exposure');
    expect(policyWords(main).startsWith('Each response lowers')).toBe(main.every((r) => r.poverty_pp < 0 && r.gini_pp < 0));
  });
  // Fable round 7, S6: the title leads with the entitled units' take-up
  // against the already unemployed, from the data, within 14 words
  it('displaced: the title compares entitled units with the already unemployed, as the data do', () => {
    const X = D.displaced;
    const t = displacedWords();
    expect(t.includes('less often')).toBe(X.claim_uc_entitled.value < X.existing_unemployed_claim.value);
    expect(t).toMatch(/^Entitled displaced workers would claim UC/);
    expect(t.split(/\s+/).length).toBeLessThanOrEqual(14);
    expect(t).not.toContain(`${Math.round(X.claim_uc.value)}%`);
  });
  it('result file names link to the study at the data file commit', () => {
    const parts = linkAiFiles('results/low.json: x');
    const a = parts.find((p) => typeof p !== 'string');
    expect(a.props.href).toContain(D.source.files_base_url ?? D.source.commit);
    expect(a.props.href.endsWith('results/low.json')).toBe(true);
  });
});
