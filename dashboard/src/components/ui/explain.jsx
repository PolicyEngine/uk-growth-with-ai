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

// Every other card, by its id (Fable 5.2's plan, section 8; each claim was
// checked against the card's own file)
const HH = 'The household study: a tax-benefit model run on survey data, with some employees assumed to lose their jobs.';
const RUNS = 'Each filled cell is its own run of the macro model; a hatched one is not solved.';
const how = (anchor, text) => more('method', 'how', anchor, `Method: ${text}`);
const hm = (anchor, text) => more('method', 'households', anchor, `Household method: ${text}`);
const row = (what, from, why, link) => ({ what, from, why, more: link });

export const EXPLAIN = {
  // Explore > Economy
  measures: row('Pay, national income and GDP in the headline year, for each version.', MACRO, 'The three can move in different directions, so no single one gives the whole result.', how('m-measures', 'the income measures')),
  'all-scenarios': row('One measure in the headline year, in every case the study ran.', RUNS, 'It shows whether a result holds in every case or rests on one choice.', how('m-sens', 'sensitivities')),
  'closure-sensitivity': row('The same results if foreign investors supplied half of the extra capital firms want.', 'A separate set of macro-model runs, with spending following GDP.', 'It tests how far the results lean on the foreign-capital choice; it is a test, not a scenario.', how('m-closures', 'closures and income measures')),
  // Explore > Public finances
  'debt-gdp': row('Public debt as a share of GDP, year by year, against the forecast path.', 'The macro model’s government, which taxes, spends and borrows in every run.', 'It shows whether extra AI eases or strains the public finances, and from when a debt rule steps in.', how('m-rules', 'fiscal rules and public finances')),
  'tax-gdp': row('All the model’s taxes as a share of GDP, against the forecast path.', MACRO, 'The model taxes pay and profits at different rates, so a shift between them moves revenue.', how('m-tax', 'how labour is taxed')),
  'tax-gap': row('A cross-check of the model’s tax result against a rough scaling from OBR tax rates.', 'The macro model’s result, OBR rates and PolicyEngine UK’s average employer NI rate; the scaling is arithmetic, not a model run.', 'It shows where the model may understate or overstate the fall in revenue.', how('m-limits', 'what the model leaves out')),
  'debt-cells': row('Debt as a share of GDP in the headline year, in every case the study ran.', RUNS, 'It shows how far the debt result depends on the budget assumption chosen.', how('m-rules', 'fiscal rules and public finances')),
  // Explore > Who gains
  'welfare-breakdown': row('The average gain or loss for adults alive when the extra AI starts, split into spending, free time and bequests.', 'The macro model’s own measure of how well off each household is over the rest of its life.', 'It shows what kind of gain it is: money spent, time off, or money left to heirs.', how('m-generations', 'many generations at once')),
  'who-heatmap': row('The gain or loss for each age and each lifetime-earnings group.', 'The macro model follows households of every adult age in seven earnings groups.', 'An average hides who loses; this shows which ages and earnings groups they are.', how('m-generations', 'many generations at once')),
  'welfare-chart': row('The same gain or loss by year of birth, including people who become adults later.', 'The macro model, for one scenario only.', 'It sets today’s adults beside the generations that follow them.', how('m-generations', 'many generations at once')),
  'who-why-card': row('Four pieces of evidence for why the result looks as it does.', 'The same macro-model runs as the charts above.', 'The ranking by earnings group comes from how the model’s households are built, so it needs explaining.', how('m-limits', 'what the model leaves out')),
  // Explore > Households
  'hh-cost-lines': row('The yearly cost to the public finances, split by tax and by benefit.', `${HH} Averaged over many random draws of who loses a job.`, 'It shows which taxes and benefits make up the cost and which offset it.', hm('hm-shock', 'the shock')),
  'hh-per-pound': row('What each pound of lost pay costs the public finances, for job loss and for wage cuts.', 'Household-study runs of each kind of pay loss on its own.', 'The same lost pay costs a different amount depending on whether jobs go or wages fall.', hm('hm-rules', 'who loses the job')),
  'hh-ladder': row('Cost against the rise in poverty when benefit take-up or the kind of shock changes.', 'Household-study runs on the same random draws as the benchmark case.', 'It shows how far the headline depends on who claims the benefits they are entitled to.', hm('hm-takeup', 'benefits and take-up')),
  'hh-rules': row('Cost and the rise in poverty under three rules for who loses a job.', 'Household-study runs; every rule displaces the same expected number of employees.', 'It tests whether the result depends on who is assumed to be displaced.', hm('hm-rules', 'who loses the job')),
  'hh-displaced': row('How many benefit units (families) with a displaced worker would claim Universal Credit, and what limits it.', 'The household study’s smaller, OBR-sized run, with take-up as recorded in the survey data.', 'Savings, a partner’s earnings and owning a home limit what Universal Credit replaces.', hm('hm-takeup', 'benefits and take-up')),
  'hh-rankings': row('The change in income for each tenth of households, under three ways of ranking them.', HH, 'The bottom tenth’s direction depends on the ranking, so no conclusion is drawn for it.', hm('hm-out', 'what it leaves out')),
  'hh-policy': row('Three example policy responses added to the benchmark case: cost, poverty and inequality.', 'The household study’s own designs, each run on top of the benchmark case.', 'They show how design changes cost and poverty; they are not recommendations.', hm('hm-out', 'what it leaves out')),
  // Method cards that show figures
  'sens-grid': row('The main scenario’s results with one setting changed at a time.', 'Macro-model runs that change foreign capital, the budget rule or the version alone.', 'It shows which assumption moves the results most.', more('explore', 'economy', 'ex-across', 'Explore: every case')),
  'scenario-map': row('Each scenario’s two inputs: the fall in labour’s share of income and the gain in output.', 'Worked out by this study from OBR and IMF figures; the upper case is from Korinek et al.', 'Every macro-model result follows from these two numbers.', more('method', 'inputs', 'm-inputs', 'Inputs: every input and its source')),
  timing: row('How much of the scenario is in force in each year.', 'A choice made in this study; no published source sets the start year.', 'The start date is assumed, so every year-by-year result depends on it.', more('method', 'inputs', 'm-inputs', 'Inputs: every input and its source')),
  'inputs-table': row('Every scenario input and model setting, with its value and its source.', 'Published figures, this study’s own working, the model’s defaults and modelling choices; each row says which.', 'It lets you check where each number comes from.', more('method', 'studies', 'sources', 'Evidence: sources')),
  'growth-check': row('GDP growth on the model’s path with no extra AI, beside the OBR’s growth forecast.', 'The macro model’s baseline run and the OBR’s published forecast.', 'The model’s path is not fitted to the OBR’s growth, so this shows how close it comes.', how('m-model', 'how the model works')),
  'evidence-lanes': row('Published estimates of AI’s effects, one row per measure, with the macro model’s beside them where comparable.', 'The published figures in the evidence map and the macro model’s own results.', 'It shows where this study sits among other estimates; each uses its own baseline.', more('method', 'studies', 'evidence-map', 'Evidence: the evidence map')),
  'gdp-near-2030': row('Published estimates of the GDP gain around the headline year, beside the macro model’s.', 'Each study’s own figure against its own baseline; derived ones say so.', 'Baselines and dates differ, so these are neighbours, not like-for-like comparisons.', more('method', 'studies', 'evidence-map', 'Evidence: the evidence map')),
  'uk-evidence-map': row('A table of published estimates of AI’s economic effects.', 'Each row links to the page or table it was read from.', 'It is the list behind the comparison charts on this page.', more('method', 'studies', 'sources', 'Evidence: sources')),
};
