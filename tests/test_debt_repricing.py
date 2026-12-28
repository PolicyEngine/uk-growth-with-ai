"""Debt repriced at the OBR's speed: analysis/surprise/debt_repricing.py matches
the dashboard, keeps the 2028 figures, agrees with a
separate derivation, and is what docs/debt_repricing.md prints."""
import importlib.util
import json
from functools import lru_cache
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location(
    "debt_repricing", ROOT / "analysis" / "surprise" / "debt_repricing.py")
dr = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(dr)

NOTE = ROOT / "docs" / "debt_repricing.md"
WORDS = {10: "ten", 11: "eleven", 12: "twelve", 16: "sixteen", 19: "nineteen", 20: "twenty",
         24: "twenty-four"}


@lru_cache(maxsize=None)
def result(year):
    return dr.compute(year)


def row(res, closure, scenario, arm="tfp"):
    return next(r for r in res["rows"]
                if (r["closure"], r["scenario"], r["arm"]) == (closure, scenario, arm))


# --- the dashboard's values --------------------------------------------------------

@pytest.mark.parametrize("year", [2027, 2028])
def test_matches_every_repriced_value_on_the_dashboard(year):
    site = json.loads((ROOT / f"dashboard/src/data/surprise{year}.json").read_text())
    want = {(cl, sid, arm): c for sid, arms in site["results"].items()
            for arm, cls in arms.items() for cl, c in cls.items()}
    want |= {(cl, sid, arm): c for cl, s in site["sensitivity"].items()
             for sid, arms in s["results"].items() for arm, c in arms.items()}
    rows = {(r["closure"], r["scenario"], r["arm"]): r for r in result(year)["rows"]}
    assert rows.keys() == want.keys() and len(rows) == 36
    for key, c in want.items():
        r = rows[key]
        assert r["label"] == c["label"], key
        assert abs(r["obr"][2036] - c["debt_gdp_pp_obr_repricing_late"]) <= 1e-12, key
        for y, x in r["model"].items():
            assert abs(x - c["gaps"]["debt_gdp_pp"][site["years"].index(y)]) <= 1e-9, (key, y)


# --- the 2028 figures --------------------------------------------------------------

# The gaps moved when net debt became the published GBP bn row (were 0.21, 0.58, -0.69
# and -2.77 in the first draft). The break-even shares do not use net debt.

@pytest.mark.parametrize("scenario,gap,share", [
    ("uk_low", 0.21, 21.7), ("uk_central", 0.56, 17.7),
    ("uk_high", -0.73, 56.6), ("korinek", -2.82, 83.4)])
def test_2028_main_arm_at_the_central_closure(scenario, gap, share):
    r = row(result(2028), "zk0.1", scenario)
    assert round(r["obr"][2036], 2) == gap
    assert round(100 * r["break_even"][2036], 1) == share


# --- a separate derivation ---------------------------------------------------------

# Written out here, not imported: OBR table 5.1 (gilt + short, GBP bn) and public
# sector net debt in GBP bn at the end of 2025-26 .. 2031-32 (October 2026 Outlook,
# Table A.9, p.188).
COST = [1.1313 + 6.5150, 3.7303 + 7.1503, 6.4512 + 6.6096, 8.6640 + 6.1767,
        10.5657 + 5.5172, 12.6125 + 5.2053]
PSND = [2918, 3082, 3239, 3384, 3487, 3583, 3695]


def derive(year, closure, scenario):
    """Main arm.  Follow only E, the slower-repricing debt less the model's.  A
    rate rise is held as yearly slices, each reaching debt by its own age."""
    out = ROOT / "analysis" / ("surprise" if year == 2028 else f"surprise{year}") / "output" / closure
    arm = json.loads((out / f"{scenario}_share_shift_tfp_ramp.json").read_text())["series"]
    ref = json.loads((out / "continuation.json").read_text())["series"]
    phi = [100 * c / ((a + z) / 2) for c, a, z in zip(COST, PSND, PSND[1:])]
    phi += [phi[5] + j * (phi[5] - phi[2]) / 3 for j in (1, 2, 3)]
    slices, E, steps = [], 0.0, []
    for i in range(year - 2026, 10):
        market = arm["r_gov"][i] - ref["r_gov"][i]
        slices.append(market - sum(slices))
        paid = sum(x * phi[age] for age, x in enumerate(reversed(slices)))
        deficit = (ref["G"][i] + ref["I_g"][i] + ref["TR"][i] + ref["agg_pension_outlays"][i]
                   - ref["total_tax_revenue"][i])
        growth = (ref["D"][i] * (1 + ref["r_gov"][i]) + deficit) / ref["D"][i + 1]
        E = (E * (1 + ref["r_gov"][i] + paid) + (paid - market) * arm["D"][i]) / growth
        steps.append((2026 + i, market, paid, 100 * E / arm["Y"][i + 1]))
    model = 100 * (arm["D"][10] / arm["Y"][10] - ref["D"][10] / ref["Y"][10])
    return steps, model + steps[-1][3]


def worked_table():
    out = ["| Interest paid in | Market rate gap, bp | Gap reaching debt, bp "
           "| Debt/GDP a year later, less the model's, pp |", "|---|---:|---:|---:|"]
    for y, market, paid, e in derive(2027, "zk0.1", "uk_central")[0]:
        out.append(f"| {y} | {1e4 * market:.1f} | {1e4 * paid:.1f} | {dr.pp(e)} |")
    return "\n".join(out)


@pytest.mark.parametrize("year", [2027, 2028])
@pytest.mark.parametrize("closure,scenario", [("zk0.1", "uk_central"), ("zk0", "korinek")])
def test_separate_derivation_agrees(year, closure, scenario):
    assert derive(year, closure, scenario)[1] == pytest.approx(
        row(result(year), closure, scenario)["obr"][2036], abs=1e-9)


def test_budget_residual_figures_in_the_note():
    """Debt rebuilt from the arm's own primary deficit, not from its debt path."""
    note = NOTE.read_text()
    out = ROOT / "analysis" / "surprise2027" / "output" / "zk0.1"
    ref = json.loads((out / "continuation.json").read_text())["series"]
    deficit = lambda x, i: (x["G"][i] + x["I_g"][i] + x["TR"][i] + x["agg_pension_outlays"][i]
                            - x["total_tax_revenue"][i])
    got = {}
    for sid in ("uk_central", "korinek"):
        arm = json.loads((out / f"{sid}_share_shift_tfp_ramp.json").read_text())["series"]
        D = arm["D"][1]
        for y, _, paid, _ in derive(2027, "zk0.1", sid)[0]:
            i = y - 2026
            growth = (ref["D"][i] * (1 + ref["r_gov"][i]) + deficit(ref, i)) / ref["D"][i + 1]
            D = (D * (1 + ref["r_gov"][i] + paid) + deficit(arm, i)) / growth
        got[sid] = dr.pp(100 * (D / arm["Y"][10] - ref["D"][10] / ref["Y"][10]))
    k = dr.pp(row(result(2027), "zk0.1", "korinek")["obr"][2036])
    assert (f"gives {got['uk_central']}pp for that cell and {got['korinek']}pp in place of "
            f"{k}pp for Korinek et al.") in note
    steps, total = derive(2027, "zk0.1", "uk_central")
    assert f"model's {total - steps[-1][3]:+.3f}pp in 2036 to {total:+.3f}pp" in note


# --- schedule ----------------------------------------------------------------------

def test_published_schedule_ends_where_the_note_says():
    """Changing only the extended years moves no gap up to 2033, and does in 2034."""
    b = dr.builder(2027)
    _, _, _, rec, ref = next(c for c in dr.cells(b) if c[:3] == ("zk0.1", "korinek", "tfp"))
    gap = lambda y: b.repriced_debt_pp(rec["series"], ref["series"], y)
    usual = {y: gap(y) for y in (2033, 2034)}
    with dr.passthrough(b, dr.flat_tail(b)):
        assert gap(2033) == usual[2033] and gap(2034) != usual[2034]
    assert gap(2034) == usual[2034]                   # the swap is undone
    last = result(2027)["last_debt_year_on_published_schedule"]
    assert last == 2033 and f"so {last} is the last debt/GDP figure" in NOTE.read_text()
    # debt in year y rests on interest paid in 2027 .. y-1
    assert [y - 1 - (last - 1) for y in (2035, 2036)] == [2, 3]
    assert "2035 figure uses two extended years" in NOTE.read_text()


def test_no_sign_depends_on_the_tail():
    for r in result(2027)["rows"]:
        for y in (2035, 2036):
            assert (r["obr"][y] > 0) == (r["obr_flat"][y] > 0), (r["label"], y)


# --- the note ----------------------------------------------------------------------

def set_comparison_table(r27, r28):
    out = ["| Scenario | 2028 set, 2036 | 2028 set, 2036 break-even share | 2027 set, 2035 "
           "| 2027 set, 2036 |", "|---|---:|---:|---:|---:|"]
    for sid, name in dr.SCENARIO_NAMES.items():
        a, b = row(r28, "zk0.1", sid), row(r27, "zk0.1", sid)
        out.append(f"| {name} | {dr.pp(a['obr'][2036])} | {dr.share(a, 2036)} | "
                   f"{dr.pp(b['obr'][2035])} | {dr.pp(b['obr'][2036])} |")
    return "\n".join(out)


def test_note_tables_are_the_scripts_output():
    note, r27, r28 = NOTE.read_text(), result(2027), result(2028)
    for table in (dr.schedule_table(r27), dr.results_table(r27, ["zk0.1", "zk0"]),
                  dr.results_table(r27, ["zk0.5"]), dr.count_table(r27), worked_table(),
                  set_comparison_table(r27, r28)):
        assert table in note, table.splitlines()[0]


def test_note_words_match_the_counts():
    note, res, main = NOTE.read_text(), result(2027), ["zk0.1", "zk0"]
    exceptions = {(cl, sid, "tfp") for cl in main for sid in ("uk_high", "korinek")}
    for y in (2035, 2036):
        c, s = dr.counts(res, main, y), dr.counts(res, ["zk0.5"], y)
        assert set(c["lower"]) == exceptions and c["model_higher"] == c["cells"] == 24
        # UK high in 2035 is level with the path: +0.006pp before the net debt fix, -0.003pp after
        level = [("zk0.5", "uk_high", "tfp")] if y == 2035 else []
        assert s["lower"] == level + [("zk0.5", "korinek", "tfp")]
        assert f"**{WORDS[c['higher']]} of the {WORDS[c['cells']]} cells**" in note
        assert f"**{WORDS[s['higher']]} of {WORDS[s['cells']]} cells**" in note
    near = row(res, "zk0.5", "uk_high")["obr"][2035]
    assert note.count(f"{near:+.3f}pp".replace("-", "−")) == 2
    lo, hi = c["ratio_pct"]                           # 2036
    assert note.count(f"{lo:.0f}–{hi:.0f}% of the model's") == 2

    def ratios(arms):
        x = [100 * r["obr"][2036] / r["model"][2036] for r in res["rows"]
             if r["closure"] in main and r["arm"] in arms and r["obr"][2036] > 0]
        return len(x), f"at {min(x):.0f}–{max(x):.0f}% of the model's rise"
    n, text = ratios(("tfp",))
    assert n == 4 and text in note
    n, text = ratios(("tz", "ss"))
    assert f"all {WORDS[n]} cells, {text}" in note

    flips = {(r["closure"], r["scenario"], r["arm"]) for r in res["rows"]
             if r["model"][2030] > 0 > r["obr"][2030]}
    assert flips == {("zk0.1", s, "tz") for s in ("uk_central", "uk_high", "korinek")} | {
        ("zk0", s, "tfp") for s in ("uk_low", "uk_central")}
    old = result(2028)
    assert [dr.counts(old, main, y)["higher"] for y in (2036, 2035)] == [20, 19]
    gap = max(abs(row(res, "zk0.1", s)["obr"][2035] - row(old, "zk0.1", s)["obr"][2036])
              for s in dr.SCENARIO_NAMES)
    assert f"at most {gap:.3f}pp in these four cells" in note
    # "without it, debt/GDP ends below the path in all eight cells"
    assert all(r["no_interest"][2036] < 0 for r in res["rows"]
               if r["arm"] == "tfp" and r["closure"] in main)
