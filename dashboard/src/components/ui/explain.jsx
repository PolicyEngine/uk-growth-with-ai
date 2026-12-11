// Plain words for a card's More info (Card.jsx `explain`): what this is,
// where it comes from, why it matters and where to read more, one short
// sentence each (Vahid, 11 Dec 2026: "explain more in short bullets").
// No figures here: a card's numbers are in its chart.
import { NavLink } from '@/lib/nav.jsx';

const more = (tab, sub, anchor, text) => (
  <NavLink tab={tab} sub={sub} anchor={anchor}>
    {text}
  </NavLink>
);
const MACRO = 'The macro model: one run with the extra AI, set against one without it.';

// The economy chart, by measure
export const MEASURE_EXPLAIN = {
  NNI: {
    what: 'The income UK residents keep, after wear and tear on buildings and machines and after profits paid to owners abroad.',
    from: MACRO,
    why: 'It shows how much of any extra output stays with people in the UK.',
    more: more('method', 'how', 'm-closures', 'Method: closures and income measures'),
  },
  Y: {
    what: 'Everything produced in the UK in a year.',
    from: MACRO,
    why: 'It is the size of the economy, but not all of it is income for UK residents.',
    more: more('method', 'how', 'm-model', 'Method: the model'),
  },
  C: {
    what: 'What households spend on goods and services.',
    from: MACRO,
    why: 'It shows when households feel the change, not only how much is produced.',
    more: more('explore', 'who', null, 'Who gains and who loses'),
  },
  I: {
    what: 'Spending on new buildings, machines and software.',
    from: MACRO,
    why: 'New capital is how the extra AI turns into output. The first-year jump is a property of the model, not a forecast.',
    more: more('method', 'how', 'm-limits', 'Method: what the model leaves out'),
  },
  K: {
    what: 'All the buildings, machines and software firms use.',
    from: MACRO,
    why: 'More capital per worker supports pay; less of it holds pay back.',
    more: more('method', 'how', 'm-closures', 'Method: closures and income measures'),
  },
  L: {
    what: 'Hours worked, weighted by skill. It is not a count of jobs.',
    from: MACRO,
    why: 'The model has no unemployment, so the change shows up in hours and pay, not in job losses.',
    more: more('method', 'how', 'm-limits', 'Method: what the model leaves out'),
  },
  r_bp: {
    what: 'The return on capital, which also sets what borrowing costs.',
    from: MACRO,
    why: 'A higher rate rewards savers and makes public debt dearer.',
    more: more('explore', 'finances', null, 'Public finances'),
  },
  labour_share_pp: {
    what: 'The part of national output that is paid to workers.',
    from: 'It is set by the scenario: the study chooses it, the model does not work it out.',
    why: 'This is the main way AI enters the model: more income goes to capital and less to work.',
    more: more('method', 'how', 'm-shock', 'Method: the shock'),
  },
};
