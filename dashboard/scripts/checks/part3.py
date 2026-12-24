import json, os, re
import checks
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', '..', 'src', 'data')


def signed(x, dp):
    # the same as check_numbers.signed
    if abs(x) < 0.5 * 10 ** -dp:
        return f"{0:.{dp}f}"
    return ("+" if x >= 0 else "−") + f"{abs(x):.{dp}f}"


def rnd(x, dp=0):
    # half up, as Math.round; these values are never on a binary tie
    return Decimal(repr(x)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP)


# Story part 3 (#story-part-3) and Explore > Households
# (#explore-sub-households): the uk-ai-study figures (main at a554f43, FY 2027-28), against
# aiStudy2425.json with the formats of part3/format.js. Every figure has one
# home: the story prints the headline findings, Explore the rest, and the two
# are counted together so nothing is printed twice. Axis text and quoted
# inputs ([data-axis], [data-input]) are hidden by dumptabs. Explore keeps
# several tables in closed More info folds: each of its figures must be on the
# page, in view or in a fold, and none there may be missing from the data. Method and
# sources > Household method must render, with no NaN or result figure.
AI = json.load(open(os.path.join(DATA, 'aiStudy2425.json')))
def m(x): return f"{x:.2f}m"
def bn(x): return ('−' if x < 0 else '') + f"£{rnd(abs(x), 1)}bn"
def bn2(x): return ('−' if x < 0 else '') + f"£{rnd(abs(x), 2)}bn"
def pp(x): return signed(x, 2) + 'pp'
def pts(x): return signed(x, 2) + ' points'  # the Gini, 0 to 100 (review round 1, R1-06)
def pence(x): return f"{rnd(x)}p"
def share(x): return f"{rnd(x)}%"
def pct1(x): return f"{rnd(x, 1)}%"
def gbp(x): return f"£{int(rnd(x)):,}"
def dpct(x): return signed(x, 2) + '%'
H3 = AI['headline']; LAD = {r['id']: r for r in AI['ladder']}; RUL = {r['id']: r for r in AI['rules']}
PP = {r['id']: r for r in AI['per_pound']}; CH = {r['id']: r for r in AI['channels']['rows']}
RK = {r['id']: r['values'] for r in AI['rankings']}
S = AI['sankey']; J = AI['per_pound_20']['job_loss']

story = Counter()
# 1 the central case, with its baselines
for x in [m(H3['central_displaced']['value']), bn(H3['central_cost']['value']), pp(H3['central_poverty']['value']),
          pct1(AI['baseline']['absolute_bhc_pct']['value']), pp(H3['central_poverty_relative']['value']),
          pct1(AI['baseline']['relative_bhc_pct']['value']), pts(H3['central_gini']['value']), bn(H3['central_cost']['sd']),
          pp(H3['central_poverty_ahc']['value'])]:
    story[x] += 1
# the cost's single-draw range, in the figure's notes (Fable round 7, N3)
for x in H3['central_cost'].get('range') or []:
    story[bn(x)] += 1
# 2 the three channels, their sum and interaction (20 draws)
for k in ('displacement', 'wage', 'capital'): story[bn(CH[k]['cost_bn'])] += 1
story[bn(AI['channels']['sum_bn'])] += 1; story[bn2(AI['channels']['interaction_bn'])] += 1
# 3 deciles 2-10, and decile 1 under the three rankings in its caveat
for x in AI['deciles']['values']: story[dpct(x)] += 1
story[dpct(RK['pre_pension'][0])] += 1; story[dpct(RK['hbai_excl_large_ppc'][0])] += 1
# 4 what changes the answer: four stylised rules (exposure: step 1; restated there as an axis label)
for k in ('uniform', 'junior'): story[bn(RUL[k]['cost_bn'])] += 1; story[pp(RUL[k]['poverty_pp'])] += 1  # poverty by rule: the story since round 2 (B10)
#   job loss against wage cuts, 20-draw bases
for x in [pence(J['min_p']), pence(J['max_p']), pence(J['government_p']),
          pence(PP['wage_cuts']['government_p']),  # employer NI on neither side since round 2 (job loss's 42p includes it too)
          bn(LAD['central_20']['cost_bn']), pp(LAD['central_20']['poverty_pp']), bn(LAD['wage_cuts']['cost_bn']),
          pp(LAD['wage_cuts']['poverty_pp'])] + ([bn(AI['per_pound_20']['gross_cut_bn'])] if 'gross_cut_bn' in AI['per_pound_20'] else []):
    story[x] += 1
#   break-evens (take-up and JSA moved to Explore > Households in round 1)
story[signed(AI['breakeven']['wage']['value_pct'], 1) + '%'] += 1
story[f"+{rnd(AI['breakeven']['capital']['value_pct'])}%"] += 1
# 5 where a lost pound goes: the OBR-sized Sankey, back in story part 3 (item 19);
#   employer NI in the figure's notes
story[bn(S['total']['earnings_lost_bn'])] += 1
for k in ('disposable_bn', 'benefits_bn', 'tax_ni_bn', 'other_bn'): story[bn(S['total'][k])] += 1
story[share(S['tax_benefit_share_pct'])] += 1; story[bn(S['employer_ni_bn'])] += 1
# the same pound with employers' NI, in pence (Fable round 7, N2)
story[pence((S['total']['tax_ni_bn'] + S['total']['benefits_bn'] + S['employer_ni_bn']) / S['total']['earnings_lost_bn'] * 100)] += 1
_gini_level = AI['baseline']['gini'].get('value_points', AI['baseline']['gini']['value'] * 100)
STORY_TEXT = [f"from {rnd(_gini_level, 1):.1f}", f"{rnd(AI['breakeven']['duration']['value_months'], 1)} months"]

hh = Counter()
# Explore > Households as rebuilt by item 24 (households/figures.js
# householdsFigures): values whose home is the Story are restated there
# with data-axis and not counted here; the Gini in points (R1-06)
for r in AI['cost_components']['rows']:
    hh[bn2(r['cost_bn']) if abs(r['cost_bn']) < 0.05 else bn(r['cost_bn'])] += 1
hh[pence(PP['wage_cuts']['household_p'])] += 1
for k in ('job_loss', 'job_loss_takeup', 'job_loss_takeup_jsa'): hh[pence(PP[k]['government_p'])] += 1; hh[pence(PP[k]['household_p'])] += 1
for k in ('central_20', 'wage_cuts'): hh[pts(LAD[k]['gini_pp'])] += 1
# full UC take-up and JSA: their home is Explore > Households (#hh-ladder) from round 1
for k in ('takeup', 'takeup_jsa', 'obr', 'obr_takeup', 'obr_takeup_jsa'):
    hh[bn(LAD[k]['cost_bn'])] += 1; hh[pp(LAD[k]['poverty_pp'])] += 1; hh[pts(LAD[k]['gini_pp'])] += 1
for k in ('uniform', 'junior'): hh[pts(RUL[k]['gini_pp'])] += 1
# the main case at both ends, the full-year variant, and the fifth year on both paths
MC = AI['main_case']; FY = AI['five_years']
for x in (MC['ai_free'], MC['ai_costly'], MC['ai_free']['full_year_out']):
    hh[bn(x['cost_bn'])] += 1; hh[pp(x['poverty_pp'])] += 1; hh[pts(x['gini_pp'])] += 1
for k in ('even', 'survey'):
    y = FY[k]['years'][-1]
    for c in ('cost_a_free_bn', 'cost_a_costly_bn', 'cost_b_free_bn', 'cost_b_costly_bn'): hh[bn(y[c])] += 1
    hh[pp(y['poverty_pp'])] += 1
# card 4's tie gap (Fable round 6, S4): in the card's More info since push D
# (Q8.2), restated with data-axis, so not counted here
for k in ('claim_uc', 'claim_uc_entitled', 'existing_unemployed_claim', 'capital_over_limit', 'other_earner', 'homeowner'):
    hh[share(AI['displaced'][k]['value'])] += 1
for k in ('uc_per_displaced', 'uc_per_displaced_takeup', 'uc_per_existing_unemployed'): hh[gbp(AI['displaced'][k]['value'])] += 1
for r in AI['policy']['rows']: hh[bn(r['cost_bn'])] += 1; hh[pp(r['poverty_pp'])] += 1; hh[pts(r['gini_pp'])] += 1
# the three rankings' threshold ("moves by less than 0.2%"): in the card's
# More info, marked data-axis, so not counted here
# the dividend-data caveat under the waterfall, whole £bn
hh[f"£{int(rnd(AI['cost_components']['dividends_scaled']['difference_bn']))}bn"] += 1
# where a lost pound goes: back in story part 3 (item 19); Explore links to it
HH_TEXT = []

FIG3 = re.compile(r"−?£[\d,]+(?:\.\d+)?(?:bn)?|[+−]?\d+\.\d\dpp|[+−]\d+\.\d\d points|\b\d+p(?![A-Za-z])|[+−]?\d+(?:\.\d+)?%|\d+\.\d\dm")


def sankey_failures():
    """Inputs equal outputs at every node of the lost-pound Sankey (Explore > Households since round 2)."""
    bad = []
    keys = ('tax_ni_bn', 'benefits_bn', 'other_bn', 'disposable_bn')
    for i, f in enumerate(S['deciles']):
        if any(f[k] < 0 for k in keys):
            bad.append(f"decile {i + 1}: a negative flow")
        if abs(sum(f[k] for k in keys) - f['earnings_lost_bn']) > 1e-3:
            bad.append(f"decile {i + 1}: outflows {sum(f[k] for k in keys):.4f} != earnings lost {f['earnings_lost_bn']:.4f}")
    for k in keys + ('earnings_lost_bn',):
        tot = sum(f[k] for f in S['deciles'])
        if abs(tot - S['total'][k]) > 1e-3:
            bad.append(f"{k}: deciles sum to {tot:.4f}, total {S['total'][k]:.4f}")
    # printed values at uk-ai-study main a554f43 (results/next_runs/obr_household_deciles.csv, decile 'all';
    # obr_benchmark.json summary.employer_ni_change_bn), FY 2027-28
    for k, want in [('earnings_lost_bn', '£22.9bn'), ('tax_ni_bn', '£6.1bn'), ('benefits_bn', '£0.4bn'),
                    ('other_bn', '£1.1bn'), ('disposable_bn', '£15.2bn')]:
        if bn(S['total'][k]) != want:
            bad.append(f"{k} prints {bn(S['total'][k])}, expected {want}")
    if bn(S['employer_ni_bn']) != '£3.1bn':
        bad.append(f"employer NI prints {bn(S['employer_ni_bn'])}")
    return bad


def waterfall_failures():
    """The cost lines sum to the net (Explore > Households, card 1's waterfall: each line starts where the one above ends)."""
    cc = AI['cost_components']
    tot = sum(r['cost_bn'] for r in cc['rows'])
    return [] if abs(tot - cc['total_bn']) <= 1e-3 else [f"cost lines sum to {tot:.4f}, net {cc['total_bn']:.4f}"]


def check(dump):
    """Return the number of failures for story part 3 and the households views."""
    bad = 0
    for msg in sankey_failures():
        bad += 1; print("Households Sankey:", msg)
    for msg in waterfall_failures():
        bad += 1; print("Households waterfall:", msg)
    for sid in dump:
        t = dump[sid].get('story:part3')
        e = dump[sid].get('explore:households')
        mh = dump[sid].get('method:households')
        for name, x in [('story part 3', t), ('Explore > Households', e), ('Household method', mh)]:
            if not x:
                bad += 1; print(sid, name, 'not in the dump')
            elif 'NaN' in x or 'undefined' in x:
                bad += 1; print(sid, name, 'prints NaN/undefined')
        if not (t and e):
            break
        for x in STORY_TEXT:
            if t.count(x) != 1:
                bad += 1; print(sid, 'story part 3:', repr(x), 'printed', t.count(x), 'times')
        for x in HH_TEXT:
            if e.count(x) != 1:
                bad += 1; print(sid, 'Explore > Households:', repr(x), 'printed', e.count(x), 'times')
        got_s, got_e = Counter(FIG3.findall(t)), Counter(FIG3.findall(e))
        # Explore's figures with its folds' (the text dumptabs adds after its mark)
        all_e = Counter(FIG3.findall(checks.FULL[sid]['explore:households']))
        for name, got, exp in [('story part 3', got_s, story), ('Explore > Households', got_e, hh)]:
            if name.startswith('Explore') and all_e == exp and not (got - exp):
                print(sid, name, 'ok:', sum(got.values()), 'figures in view,', sum((exp - got).values()), 'in folds')
            elif name.startswith('Explore'):
                bad += 1
                print(sid, name, 'on the page nowhere:', dict(exp - all_e), 'in view or a fold, not in the data:', dict((all_e | got) - exp))
            elif got != exp:
                bad += 1
                print(sid, name, 'missing:', dict(exp - got), 'extra:', dict(got - exp))
            else:
                print(sid, name, 'ok:', sum(exp.values()), 'figures')
        # once across the two pages: a string at two homes is two quantities, each listed once
        if (got_s + got_e) - (story + hh):
            bad += 1; print(sid, 'part 3 + Households: a figure printed beyond its home')
        if mh and re.search(r"[+−]\d+\.\d\dpp|£\d+\.\dbn", mh):
            bad += 1; print(sid, 'Household method prints a result figure')
        break  # these views do not change with the scenario
    return bad
