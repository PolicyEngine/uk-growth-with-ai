'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { tabById, CLOSURES, RULES, WG_ARM, ARM_OF_WG } from '@/lib/labels.js';
import { SCENARIOS, ARMS, S } from '@/tabs/ai/surprise.js';
import { revealAnchor } from '@/lib/scroll.js';

// One reader and one writer for the address. Everything a reader can choose
// is in it, so any view can be shared as a link:
//   ?tab=  &sub=           the tab and its sub-tab (Explore, Method and sources)
//   &s=    &closure=       the settings pill: scenario, capital closure
//   &arm=  &rule=          the settings pill: one arm and one
//                          fiscal rule for every Explore page
//   &arms=                 the arms drawn on Results' charts (series shown)
//   &groups=               Who gains' earnings groups shown
//   #anchor                a section on the page
// One store: every page reads the same &arm= and &rule=. Until the reader
// picks a rule each page keeps its own default (Results: the common rule;
// Who gains: debt-neutral transfers, as the paper's incidence tables); once
// one is picked on any page (`ruleSet`) it holds on every page that has it.
// Old parameters redirect: &wrule= (Who gains' own rule) becomes &rule=;
// Who gains' arm ids (zfixed, stress) become the model's (tz, ss). For the
// pages that still name them, the state also carries `wrule` (the rule as
// Who gains has it: common or debt-neutral) and `arm` in Who gains' ids;
// `armId` is the model's id.
// Defaults are left out. A change of tab or sub-tab is a history entry
// (pushState), so Back steps through the tabs; pickers and control bars
// replace the current entry.

const ARM_IDS = ARMS.map((a) => a.id);
export const WG_ARMS = ['tfp', 'zfixed', 'stress'];
export const WG_GROUPS = ['0', '1', '2', '3', '4', '5', '6', 'all'];
// Earnings group is one choice (item-20-fable.md): every group (the
// default), or one group with the average. An old list naming exactly one
// group reads as that group; anything else as every group.
const WG_GROUPS_DEFAULT = WG_GROUPS;
export const groupsOf = (xs) => {
  const g = (xs ?? []).filter((x) => x !== 'all');
  return g.length === 1 ? [g[0], 'all'] : WG_GROUPS;
};

export const DEFAULTS = {
  tab: 'story',
  sub: null, // null = the tab's first sub-tab
  s: S.default_scenario,
  closure: 'central',
  arms: ARM_IDS,
  rule: 'common',
  arm: 'tfp', // Who gains' id (tfp, zfixed, stress); armId is the model's
  armId: 'tfp',
  ruleSet: false, // the reader has picked a rule (it is then in the address)
  wrule: 'dn', // derived: the rule as Who gains has it
  groups: WG_GROUPS_DEFAULT,
  anchor: null,
};

// The one store's derived fields, from &arm= and &rule= (see above).
export function normalize(st) {
  const armId = ARM_IDS.includes(st.armId) ? st.armId : DEFAULTS.armId;
  const ruleSet = Boolean(st.ruleSet);
  return { ...st, armId, ruleSet, arm: WG_ARM[armId], wrule: ruleSet && (st.rule === 'dn' || st.rule === 'common') ? st.rule : 'dn' };
}
// A write from any control: Who gains' keys map onto the one store.
function applyPatch(cur, patch) {
  const p = { ...patch };
  if ('wrule' in p) {
    p.rule = p.wrule;
    delete p.wrule;
  }
  if ('rule' in p) p.ruleSet = true;
  if ('arm' in p) {
    p.armId = ARM_OF_WG[p.arm] ?? (ARM_IDS.includes(p.arm) ? p.arm : cur.armId);
    delete p.arm;
  }
  return normalize({ ...cur, ...p });
}

// Addresses from before the redesign keep working. Each entry points at a
// final address: [tab, sub, anchor].
// The hash keys below and ALIAS's keys are also listed in layout.tsx's
// NAV_PENDING script, which hides the Story while an old address resolves.
const LEGACY_TAB = {
  cohorts: ['explore', 'who'],
  households: ['explore', 'households'],
  literature: ['method', 'studies'],
  finances: ['explore', 'finances'],
  'public-finances': ['explore', 'finances'],
  growth: ['explore'],
  'growth/results': ['explore'],
  // the macro model's method; ?tab=method alone is the landing
  'growth/method': ['method', 'how'],
  methodology: ['method'],
  'methodology/how': ['method', 'how'],
  'methodology/code': ['method', 'code'],
  'methodology/coverage': ['method', 'studies'],
  'methodology/obr': ['method', 'how'],
  coverage: ['method', 'studies'],
};
const STUDY_SUBS = { coverage: 'coverage', numbers: 'numbers', sources: 'sources', matrix: 'coverage' };
const LEGACY_SUB = {
  results: { overview: ['story'], summary: ['story'], variables: ['explore', 'economy', 'explore-part-economy'], income: ['explore', 'economy', 'economy-wall'], economy: ['explore', 'economy', 'explore-part-economy'] },
  // Income and output was its own sub-tab until it joined Economy
  // Income and output was its own sub-tab until it joined Economy; its eight
  // charts are now one wall. All scenarios folded into Economy as "Across
  // scenarios" (November 2026, 11 views to 9).
  explore: { income: ['explore', 'economy', 'economy-wall'], all: ['explore', 'economy', 'ex-across'] },
  method: {
    built: ['method', null, 'm-closures'],
    limits: ['method', null, 'm-limits'],
    // the revision history is the changelog on Data and code
    history: ['method', 'code', 'changelog'],
    // Detail and sources is a card on Data and code (Method redesign, M2)
    detail: ['method', 'code', 'detail-sources'],
    // Scenarios folded into OG-UK method; its old ids (s-*, scen-*, arm-*,
    // timing, m-jump) are kept there, so a named anchor is kept
    scenarios: ['method', null, 'm-scenarios'],
  },
  code: { reproduce: ['method', 'code'], oguk: ['method', 'code', 'use-oguk'] },
};
// The tabs before they were consolidated (November 2026): Results and Who
// gains are in Explore; Scenarios, Other studies and Code are in Method and
// sources. Used for old addresses and for links that name an old tab.
const ALIAS = {
  results: (sub, anchor) => ['explore', sub, anchor],
  who: (sub, anchor) => ['explore', 'who', anchor],
  scenarios: (sub, anchor) => ['method', null, anchor ?? 'm-scenarios'],
  studies: (sub, anchor) => ['method', 'studies', anchor ?? STUDY_SUBS[sub] ?? null],
  literature: (sub, anchor) => ['method', 'studies', anchor ?? STUDY_SUBS[sub] ?? null],
  code: (sub, anchor) => ['method', 'code', anchor],
};
// The anchors that live on Inputs (they were on the macro model's page):
// the section, its old sub-heading, the table, its groups and its rows.
const INPUT_ANCHOR = /^(m-inputs(-head)?|inputs-table|mx-group-[a-z-]+|in-[a-z0-9-]+)$/;
const own = (o, k) => (k != null && Object.hasOwn(o, k) ? o[k] : undefined);

// One step from any named place to a current one. An anchor on Method and
// sources with no sub-tab named is a Method section.
export function resolve(tab, sub = null, anchor = null) {
  const legacy = own(own(LEGACY_SUB, tab) ?? {}, sub);
  if (legacy) {
    anchor = (tab === 'method' && sub === 'scenarios' ? anchor : null) ?? legacy[2] ?? anchor;
    sub = legacy[1] ?? null;
    tab = legacy[0];
  }
  else if (own(ALIAS, tab)) [tab, sub, anchor] = ALIAS[tab](sub, anchor);
  if (tab === 'method' && anchor === 'm-history') [sub, anchor] = ['code', 'changelog'];
  // Detail and sources is a section of Data and code
  if (tab === 'method' && anchor === 'detail-sources') sub = 'code';
  // moved anchors: the income charts are the Economy wall
  if (tab === 'explore' && anchor === 'income') anchor = 'economy-wall';
  if (tab === 'method' && anchor && (!sub || sub === 'how') && INPUT_ANCHOR.test(anchor)) sub = 'inputs';
  if (tab === 'method' && anchor && !sub) sub = 'how';
  return [tab, sub, anchor];
}

const list = (text, allowed) => {
  if (text == null) return null;
  const got = text.split(',').filter((x) => allowed.includes(x));
  return allowed.filter((x) => got.includes(x));
};
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export function parseUrl(search, hash = '') {
  const q = new URLSearchParams(search);
  const h = hash.replace(/^#/, '');
  let [tab, sub, anchor] = resolve(q.get('tab'), q.get('sub'), h || null);
  if (!tabById(tab)) {
    const old = own(LEGACY_TAB, tab) || own(LEGACY_TAB, h) || own(LEGACY_TAB, h.split('/')[0]);
    if (old) {
      [tab, sub = sub] = old;
      if (own(LEGACY_TAB, h) || own(LEGACY_TAB, h.split('/')[0])) anchor = null;
    } else if (!q.get('tab') && own(ALIAS, h.split('/')[0])) {
      // an old hash address naming a tab from before the consolidation
      // (#scenarios, #code, #who, #results, #studies)
      [tab, sub, anchor] = resolve(h.split('/')[0], null, null);
    } else tab = sub && tabById('explore').subs.some((x) => x.id === sub) ? 'explore' : DEFAULTS.tab;
  }
  const subs = tabById(tab).subs;
  if (!subs?.some((x) => x.id === sub)) sub = null;
  if (sub && sub === subs[0].id) sub = null;
  const s = q.get('s');
  const closure = q.get('closure');
  // &wrule= is Who gains' old rule: it redirects to &rule= when no &rule= is given
  const rule = q.get('rule') ?? q.get('wrule');
  const armQ = q.get('arm');
  // &arm= in either naming; else an old &arms= naming a single arm
  const armsQ = list(q.get('arms'), ARM_IDS);
  const armId = ARM_OF_WG[armQ] ?? (ARM_IDS.includes(armQ) ? armQ : armsQ?.length === 1 ? armsQ[0] : DEFAULTS.armId);
  return normalize({
    tab,
    sub,
    s: SCENARIOS.some((x) => x.id === s) ? s : DEFAULTS.s,
    closure: CLOSURES.some((c) => c.id === closure) ? closure : DEFAULTS.closure,
    arms: list(q.get('arms'), ARM_IDS) ?? DEFAULTS.arms,
    rule: RULES.some((r) => r.id === rule && !r.disabled) ? rule : DEFAULTS.rule,
    ruleSet: RULES.some((r) => r.id === rule && !r.disabled),
    armId,
    groups: groupsOf(list(q.get('groups'), WG_GROUPS)),
    anchor,
  });
}

export function formatUrl(st, pathname = '/') {
  const q = new URLSearchParams();
  if (st.tab !== DEFAULTS.tab) q.set('tab', st.tab);
  if (st.sub) q.set('sub', st.sub);
  if (st.s !== DEFAULTS.s) q.set('s', st.s);
  if (st.closure !== DEFAULTS.closure) q.set('closure', st.closure);
  if (!same(st.arms, DEFAULTS.arms)) q.set('arms', st.arms.join(','));
  if (st.ruleSet || st.rule !== DEFAULTS.rule) q.set('rule', st.rule);
  if ((st.armId ?? DEFAULTS.armId) !== DEFAULTS.armId) q.set('arm', st.armId);
  if (!same(st.groups, DEFAULTS.groups)) q.set('groups', st.groups.join(','));
  const text = q.toString().replace(/%2C/g, ',');
  return `${pathname}${text ? `?${text}` : ''}${st.anchor ? `#${st.anchor}` : ''}`;
}

// The sub-tab in view on a tab (its first when none is named).
export const subOf = (st, tab = st.tab) => {
  const subs = tabById(tab).subs;
  if (!subs) return null;
  return tab === st.tab && st.sub ? st.sub : subs[0].id;
};

// Scroll back to a saved position once the page is tall enough for it
// (a tab that has just swapped in may still be laying out).
function restoreY(y) {
  let tries = 0;
  const step = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.min(y, Math.max(0, max)), behavior: 'instant' });
    if (max < y - 2 && tries++ < 40) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const NavContext = createContext(null);

export function NavProvider({ children }) {
  const [st, setSt] = useState(DEFAULTS);
  const ref = useRef(DEFAULTS);
  // the sub-tab last open on each tab, restored on return
  const lastSub = useRef({});
  // false until the address has been read once on the client
  const [ready, setReady] = useState(false);
  // The tab the reader has just changed to: its panel fades in once
  // (is-swap, page.jsx), and the fade's end clears it. Never set on the
  // first read, so a shared link opens at full opacity.
  const [swapTab, setSwapTab] = useState(null);
  const clearSwap = useCallback(() => setSwapTab(null), []);

  useEffect(() => {
    const read = (first) => {
      const next = parseUrl(window.location.search, window.location.hash);
      if (!first && next.tab !== ref.current.tab) setSwapTab(next.tab);
      ref.current = next;
      setSt(next);
      if (first) setReady(true);
      const url = formatUrl(next, window.location.pathname);
      // an old address is rewritten to its new form
      if (first && url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, '', url);
      // Back and Forward return to the exact place the reader left
      // (Vahid, 14 Dec): the position saved on that entry, else its anchor
      // on this entry the reader had already scrolled: go back there
      const y = window.history.state?.y;
      if (typeof y === 'number') restoreY(y);
      else if (next.anchor) revealAnchor(next.anchor, { smooth: false });
    };
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    read(true);
    const onPop = () => read(false);
    // any other link that leaves this place (a plain #anchor, another page
    // of the site): note the position on the entry first, for Back
    const onClick = (e) => {
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
      window.history.replaceState({ ...(window.history.state ?? {}), y: window.scrollY }, '', window.location.href);
    };
    window.addEventListener('popstate', onPop);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  // The named tab is now in the DOM: lift the head script's mark (layout.tsx),
  // which hid the content so a shared link never shows the Story first.
  useLayoutEffect(() => {
    if (ready) document.documentElement.removeAttribute('data-nav-pending');
  }, [ready]);

  // Pickers and control bars: replace the entry, keep the place on the page.
  const set = useCallback((patch) => {
    const next = { ...applyPatch(ref.current, patch), anchor: null };
    ref.current = next;
    setSt(next);
    window.history.replaceState(window.history.state, '', formatUrl(next, window.location.pathname));
  }, []);

  // A tab, a sub-tab or a section: a new history entry.
  const target = useCallback((name, { sub: named, anchor: at = null, patch } = {}) => {
    const cur = ref.current;
    const [tab, sub, anchor] = resolve(name, named ?? null, at);
    const subs = tabById(tab).subs;
    let nextSub = null;
    if (subs) {
      const want = sub ?? (tab === cur.tab ? cur.sub : lastSub.current[tab]) ?? null;
      nextSub = want && want !== subs[0].id && subs.some((x) => x.id === want) ? want : null;
    }
    return { ...applyPatch(cur, patch ?? {}), tab, sub: nextSub, anchor };
  }, []);
  const go = useCallback(
    (tab, opts = {}) => {
      const cur = ref.current;
      const next = target(tab, opts);
      if (cur.sub) lastSub.current[cur.tab] = cur.sub;
      const url = formatUrl(next, window.location.pathname);
      if (url !== formatUrl(cur, window.location.pathname)) {
        // keep where the reader is on the entry they leave, for Back
        window.history.replaceState({ ...(window.history.state ?? {}), y: window.scrollY }, '', window.location.href);
        // carry Next.js's own entry state, or it reloads the page on Back
        const { y: _y, ...keep } = window.history.state ?? {};
        window.history.pushState(keep, '', url);
      }
      if (next.tab !== cur.tab) setSwapTab(next.tab);
      ref.current = next;
      setSt(next);
      if (next.anchor) revealAnchor(next.anchor);
      else if (next.tab !== cur.tab || next.sub !== cur.sub) window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [target],
  );
  const href = useCallback((tab, opts = {}) => formatUrl(target(tab, opts), '/'), [target]);

  const value = useMemo(() => ({ st, set, go, href, swapTab, clearSwap }), [st, set, go, href, swapTab, clearSwap]);
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

const fallbackHref = (name, opts = {}) => {
  const [tab, sub, anchor] = resolve(name, opts.sub ?? null, opts.anchor ?? null);
  return formatUrl({ ...DEFAULTS, tab, sub: sub && sub !== tabById(tab).subs?.[0].id ? sub : null, anchor });
};
const FALLBACK = { st: DEFAULTS, set: () => {}, go: () => {}, href: fallbackHref, swapTab: null, clearSwap: () => {} };
export const useNav = () => useContext(NavContext) ?? FALLBACK;

// An internal link: a real <a href> (so it opens in a new tab on request)
// that a plain click handles in place, keeping every choice the reader made.
export function NavLink({ tab, sub, anchor, patch, className = 'nav-link', children, ...rest }) {
  const { go, href, st } = useNav();
  const to = tab ?? st.tab;
  return (
    <a
      {...rest}
      className={className}
      href={href(to, { sub, anchor, patch })}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(to, { sub, anchor, patch });
      }}
    >
      {children}
    </a>
  );
}
