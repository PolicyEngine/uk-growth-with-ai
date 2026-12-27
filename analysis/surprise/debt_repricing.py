"""Debt/GDP gaps with the interest rate on debt phased in at the OBR's speed.

OG-UK's government debt is one-period: the whole stock pays the current
``r_gov`` every year, so a rise in the interest rate reaches all debt at once.
UK debt reprices more slowly.  This script reports the debt recursion redone on
the existing surprise solves with the rate *gap* (arm less no-shock restart)
reaching the stock at the speed of the OBR's debt interest ready reckoner.
Nothing is solved: GDP, the primary balance and the market rate are taken from
the solves as they are (first order, no feedback).

The recursion, the pass-through schedule and the OBR constants are not repeated
here.  They are ``repriced_debt_pp``, ``obr_passthrough`` and ``OBR_*`` in
``build_dashboard_data.py``, which also writes the dashboard's
``debt_gdp_pp_obr_repricing_late``.  This script loads that module for the
chosen shock year and adds the other years, the flat tail, the break-even share
and the counts.  Method, sources and results: docs/debt_repricing.md.

Run:  python analysis/surprise/debt_repricing.py [--year 2027|2028] [--json]
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from contextlib import contextmanager
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
OBR_YEARS = 6                       # years the ready reckoner publishes
EXTRA = 2035                        # reported beside LATE (2036), the debt rule's first year
ARM_NAMES = {"tfp": "Main", "tz": "Technology unchanged", "ss": "Stress test"}
SCENARIO_NAMES = {"uk_low": "UK low", "uk_central": "UK central", "uk_high": "UK high",
                  "korinek": "Korinek et al."}


def builder(year: int):
    """A fresh build_dashboard_data for this shock year.  It fixes its year from
    argv when it is loaded, so each year needs its own instance."""
    path = HERE / "build_dashboard_data.py"
    spec = importlib.util.spec_from_file_location(f"_build_dashboard_data_{year}", path)
    mod = importlib.util.module_from_spec(spec)
    with mock.patch.object(sys, "argv", [str(path), "--year", str(year)]):
        spec.loader.exec_module(mod)
    assert mod.SURPRISE == year
    return mod


@contextmanager
def passthrough(b, schedule):
    """Run ``b.repriced_debt_pp`` with another schedule: ``schedule(n)`` gives the
    share passed through in years 1..n.  Only this private instance is changed."""
    with mock.patch.object(b, "obr_passthrough", schedule):
        yield


def flat_tail(b):
    """The OBR's six years, then held at the sixth."""
    six = b.obr_passthrough(OBR_YEARS)
    return lambda n: (six + [six[-1]] * n)[:n]


def constant_share_pp(b, s, ref, y, x):
    """The gap when a constant share x of the model's rate gap reaches all debt."""
    with passthrough(b, lambda n: [x] * n):
        return b.repriced_debt_pp(s, ref, y)


def break_even(b, s, ref, y):
    """Constant share of the model's rate gap at which the debt gap in year y is
    zero; None when the gap has one sign at every share from 0 to 1."""
    f = lambda x: constant_share_pp(b, s, ref, y, x)
    lo, hi = 0.0, 1.0
    if f(lo) * f(hi) > 0:
        return None
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        lo, hi = (mid, hi) if f(lo) * f(mid) > 0 else (lo, mid)
    return 0.5 * (lo + hi)


def cells(b):
    """Every common-rule cell: (closure, scenario id, arm id, record, reference)."""
    for cl, *_ in b.CLOSURES + b.SENS_CLOSURES:
        ref = b.sp.reference_ext(b.OUT_DIR, cl)
        done = b.sp.load(b.OUT_DIR, cl)
        for sid, *_ in b.SCENARIOS:
            k = b.sp._keys(False, sid)
            recs = {"tfp": done.get(k["tfp"]), "tz": done.get(k["zfixed"]),
                    "ss": b.sp.accepted_r4(done, ref, False, b.SURPRISE, sid)}
            for arm, *_ in b.ARMS:
                if recs[arm] is None:
                    raise RuntimeError(f"{b.SURPRISE} {cl} {sid} {arm}: not solved")
                yield cl, sid, arm, recs[arm], ref


def compute(year: int) -> dict:
    b = builder(year)
    years = (b.HEADLINE, EXTRA, b.LATE)
    flat = flat_tail(b)
    rows = []
    for cl, sid, arm, rec, ref in cells(b):
        s, r = rec["series"], ref["series"]
        row = {"closure": cl, "scenario": sid, "arm": arm, "label": rec["label"],
               "model": {}, "obr": {}, "obr_flat": {}, "no_interest": {}, "rate_gap_bp": {}}
        for y in years:
            i = b.YEARS.index(y)
            row["model"][y] = (s["D"][i] / s["Y"][i] - r["D"][i] / r["Y"][i]) * 100
            assert abs(b.repriced_debt_pp(s, r, y, full=True) - row["model"][y]) < 1e-9, row
            row["obr"][y] = b.repriced_debt_pp(s, r, y)
            with passthrough(b, flat):
                row["obr_flat"][y] = b.repriced_debt_pp(s, r, y)
            row["no_interest"][y] = constant_share_pp(b, s, r, y, 0.0)
            row["rate_gap_bp"][y] = (s["r_gov"][i] - r["r_gov"][i]) * 1e4
        row["break_even"] = {y: break_even(b, s, r, y) for y in (EXTRA, b.LATE)}
        rows.append(row)
    n = b.LATE - year
    return {"shock_year": year, "headline_year": b.HEADLINE, "late_year": b.LATE,
            "main_closures": [c for c, *_ in b.CLOSURES],
            "passthrough": {"extended": b.obr_passthrough(n), "flat": flat(n)},
            # interest paid in year t uses schedule years 1..t-shock+1 and moves debt in t+1
            "last_debt_year_on_published_schedule": year + OBR_YEARS, "rows": rows}


def counts(res: dict, closures, y: int, key: str = "obr") -> dict:
    """How many cells keep debt/GDP higher in year y, and which do not."""
    rows = [r for r in res["rows"] if r["closure"] in closures]
    up = [r for r in rows if r["model"][y] > 0]
    kept = [r for r in up if r[key][y] > 0]
    ratio = [100 * r[key][y] / r["model"][y] for r in kept]
    return {"cells": len(rows), "model_higher": len(up),
            "higher": sum(r[key][y] > 0 for r in rows),
            "ratio_pct": (min(ratio), max(ratio)),
            "lower": [(r["closure"], r["scenario"], r["arm"]) for r in rows if r[key][y] <= 0]}


def pp(x: float) -> str:
    return f"{x:+.2f}".replace("-", "−")


def share(row: dict, y: int) -> str:
    x = row["break_even"][y]
    if x is not None:
        return f"{100 * x:.1f}%"
    return "none (higher)" if row["model"][y] > 0 else "none (lower)"


def schedule_table(res: dict) -> str:
    n, y0 = len(res["passthrough"]["flat"]), res["shock_year"]
    out = ["| Year of the rise | " + " | ".join(str(k) for k in range(1, n + 1)) + " |",
           "|---|" + "---|" * n,
           "| Calendar year | " + " | ".join(str(y0 + k) for k in range(n)) + " |",
           "| Source | " + " | ".join("OBR" if k < OBR_YEARS else "extended" for k in range(n)) + " |"]
    for name, key in (("Share passed through", "extended"), ("Share, flat tail", "flat")):
        out.append(f"| {name} | " + " | ".join(f"{100 * x:.1f}%" for x in res["passthrough"][key]) + " |")
    return "\n".join(out)


def results_table(res: dict, closures) -> str:
    h, e, l = res["headline_year"], EXTRA, res["late_year"]
    out = [f"| ζK | Scenario | Arm | {h} model | {h} OBR speed | {e} model | {e} OBR speed "
           f"| {l} model | {l} OBR speed | {l} OBR speed, flat tail | {l} break-even share |",
           "|---|---|---|" + "---:|" * 8]
    for r in res["rows"]:
        if r["closure"] in closures:
            v = [r["model"][h], r["obr"][h], r["model"][e], r["obr"][e], r["model"][l],
                 r["obr"][l], r["obr_flat"][l]]
            out.append(f"| {r['closure'][2:]} | {SCENARIO_NAMES[r['scenario']]} | {ARM_NAMES[r['arm']]} | "
                       + " | ".join(map(pp, v)) + f" | {share(r, l)} |")
    return "\n".join(out)


def count_table(res: dict) -> str:
    out = ["| Closures | Year | Cells | Higher in the model | Higher at the OBR's speed "
           "| Rise as a share of the model's |", "|---|---|---:|---:|---:|---:|"]
    sens = sorted({r["closure"] for r in res["rows"]} - set(res["main_closures"]))
    for closures in (res["main_closures"], sens):
        name = "ζK = " + " and ".join(c[2:] for c in closures)
        for y in (EXTRA, res["late_year"]):
            c = counts(res, closures, y)
            lo, hi = c["ratio_pct"]
            out.append(f"| {name} | {y} | {c['cells']} | {c['model_higher']} | {c['higher']} "
                       f"| {lo:.0f}–{hi:.0f}% |")
    return "\n".join(out)


def markdown(res: dict) -> str:
    sens = sorted({r["closure"] for r in res["rows"]} - set(res["main_closures"]))
    return "\n\n".join([
        f"Shock year {res['shock_year']}. Last debt/GDP year that uses only the OBR's "
        f"published schedule: {res['last_debt_year_on_published_schedule']}.",
        schedule_table(res), "Debt/GDP gap against the no-shock restart, percentage points:",
        results_table(res, res["main_closures"]), "Sensitivity closure:",
        results_table(res, sens), count_table(res)])


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--year", type=int, default=2027, choices=(2027, 2028),
                    help="shock year of the solves to read (default 2027)")
    ap.add_argument("--json", action="store_true", help="print the full results as JSON")
    a = ap.parse_args()
    res = compute(a.year)
    print(json.dumps(res, indent=1) if a.json else markdown(res))
