"""Emit paper/values_generated.tex from the committed 2027-surprise solves.

Every number in the paper's text is a LaTeX macro defined here, so no result is
typed into a .tex file by hand.  Run from the repo root:

    python paper/make_values.py                 # writes paper/values_generated.tex
    python paper/make_values.py --check         # exits 1 if the file is stale

Design (docs/surprise_2027.md, docs/uk_calibration.md, #27):

* AI is an unanticipated shock announced at the start of 2027.  2026 equals the
  OBR-central path (which already includes the OBR's own AI assumption); gamma and Z ramp
  with weights 0/.25/.5/.75/1 over 2026-2030; the headline year is 2030 and the report
  window 2026-2030.
* Four scenarios: UK low / UK central (headline) / UK high, calibrated to
  IMF UK 2026, OBR FRS 2026 and BP9, and Korinek et al.'s US "substantial"
  case as the labelled upper scenario.
* Three arms per scenario: "automation + productivity" (``_share_shift_tfp_ramp``,
  the main arm), "automation, technology unchanged" (``_share_shift_ramp_zfixed``)
  and the "OBR-style stress test: no output gain" (the accepted R4 iteration,
  ``surprise.accepted_r4``; headline-year GDP held at the no-shock path).
* Two closures: zeta_K = 0.1 (central) and 0 (closed-capital bound); 0.5 is a sensitivity.
* Gaps are measured against the gated no-shock restart (``surprise.reference_ext``),
  by calendar year from each record's 2026-2036 ``series``.
* Debt/GDP is quoted for 2035, the like-for-like late year, beside 2036, the debt rule's
  first year, and always with the figure repriced at the OBR's speed
  (``repriced_debt_pp`` of analysis/surprise/build_dashboard_data.py, imported, not copied).
  No other series is quoted for 2036 (checked: only Debt macros may carry a Rule suffix).

The per-solve records are read from ``analysis/surprise2027/output/<closure>/``.  A record
that is missing or fails its checks is a hard error.  The fiscal variants (``_dn``, ``_fs``)
exist for UK central and the upper case only (``VARIANT_SCEN``).

Every sentence the paper states in words is checked in ``check_claims``.  If a
new solve breaks one, the build stops: rewrite the sentence, do not publish it.
paper/check_site_values.py compares the printed macros with the dashboard's data files.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import re
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from uk_growth_with_ai import obr as obr_mod  # noqa: E402
from uk_growth_with_ai import scenarios as scen  # noqa: E402
from uk_growth_with_ai import surprise as sp  # noqa: E402
from uk_growth_with_ai.data_access import DATA, normalise_arms  # noqa: E402

# The paper reports the 2027-surprise set.  Both modules below fix the year when they are
# imported, so it is set here (not taken from the caller's environment).
SURPRISE = 2027
os.environ["UGAI_SURPRISE_YEAR"] = str(SURPRISE)
sys.path.insert(0, str(ROOT / "paper"))
sys.path.append(str(ROOT / "analysis" / "surprise"))
import build_dashboard_data as bdd  # noqa: E402  (the debt-repricing recursion lives there)
import cohort_welfare as cwf  # noqa: E402
if not SURPRISE == cwf.SHOCK_YEAR == bdd.SURPRISE:
    raise SystemExit(f"make_values: shock years differ: {SURPRISE}, {cwf.SHOCK_YEAR}, {bdd.SURPRISE}")

OUT = ROOT / "paper" / "values_generated.tex"
OUTDIR = cwf.OUTDIR                  # analysis/surprise2027/output
OUTREL = OUTDIR.relative_to(ROOT).as_posix()
NICS = ROOT / "analysis" / "nics"
# The committed R1-R4 baseline the surprise runs restart from (zeta_K = 0.1).
# Read for its calibration and for the OBR growth comparison only; the gaps
# are against the continuation.
BASELINE_FILE = DATA / "scenarios.json"

CLOSURES = {"zk0.1": ("Central", 0.1), "zk0": ("Bound", 0.0)}
# a sensitivity, not a reported closure: common fiscal rule only, no cohorts (results.tex)
HALF = ("zk0.5", "Half", 0.5)
ZETA = {**{k: z for k, (_, z) in CLOSURES.items()}, HALF[0]: HALF[2]}
SCEN = {"uk_low": "UkLow", "uk_central": "UkCentral", "uk_high": "UkHigh",
        "korinek": "Korinek"}
UK = ("uk_low", "uk_central", "uk_high")
ARMS = {"tfp": "Main", "zfixed": "Flat", "stress": "Stress"}
VARIANTS = {"": "", "dn": "Dn", "fs": "Fs"}
# The fiscal variants are solved for these scenarios only; everything else must be there.
VARIANT_SCEN = ("uk_central", "korinek")

W = sp.window(SURPRISE)
HEAD = W["headline_year"]            # 2030
SHOCK = W["surprise_year"]           # 2027
RAMP_ZERO = W["ramp_zero_year"]      # 2026
DEBT_RULE = W["debt_rule_year"]      # 2036
LAST_FLOW = DEBT_RULE - 1            # 2035: no flow is quoted for 2036
START = scen.START                   # 2026
# Shock-relative macros are named by role, so a shift of the shock year moves no macro name
# in the text; only calendar-fixed series (the OBR comparison) carry a year word.
ROLE = {RAMP_ZERO: "RampZero", SHOCK: "Shock", SHOCK + 1: "ShockPlusOne", SHOCK + 2: "ShockPlusTwo",
        HEAD: "Head", LAST_FLOW: "Late", DEBT_RULE: "Rule"}
YW = {2027: "TwentySeven", 2028: "TwentyEight", 2029: "TwentyNine", 2030: "Thirty"}
G0 = scen.G_BASE

# Published benchmarks.
OBR_EFF_RATE_LABOUR, OBR_EFF_RATE_PROFITS = 40.0, 17.0     # Nov 2025 EFO para 2.64
OBR_TAX_PER_PP = (0.19, 0.23)                              # FRS 2026 Box 4.1 / EFO rates
OBR_FRS_RATE_LABOUR, OBR_FRS_RATE_PROFITS = 46.0, 27.0     # FRS 2026 Box 4.1
OBR_WEDGE_PP = (19.0, 23.0)                                # FRS 46-27, EFO 40-17
IMF_OUTPUT_Y4_PCT, IMF_OUTPUT_Y5_PCT = 2.52, 3.26          # SIP/2026/072, uk_calibration.md
IMF_TFP_Y4_PCT = 0.42            # read off SIP/2026/072 Figure 9 (only years 5 and 10 are printed)
IMF_TFP_Y4_READ = (0.41, 0.44)   # the range of that reading
IMF_TFP_Y5_PCT = 0.53                                      # SIP/2026/072, five years after adoption starts
# OBR, October 2026 EFO, Table A.1 p.180 (comparison only; the baseline is calibrated to March)
OBR_OCT_GDP_GROWTH = {2027: 1.0, 2028: 1.6, 2029: 1.8, 2030: 1.7}
OBR_OCT_TREND_PROD_2027 = 0.7   # same row; para 2.42: slows in 2027 largely because of energy prices
OBR_OCT_TREND_PROD = {2028: 1.0, 2029: 1.1, 2030: 1.1, 2031: 1.1}   # trend productivity per hour
IMF_COST_SAVING_PCT = 27                                   # SIP/2026/072 para 44
# OBR FRS 2026 Box 4.1 "reduced labour share": wage and salary share of GDP. The box gives the
# two endpoints; the straight line between them is assumed here (it fits the box's Chart E)
OBR_WAGE_SHARE_PATH = ((2030, 40.0), (2075, 20.0))         # 2030-31 to 2075-76
# pp a year by year five, for the two scenarios whose TFP input is the OBR's linear ramp (BP9, FRS)
OBR_AI_BOOST_PP = {"uk_low": 0.1, "uk_high": 0.8}
OBR_CENTRAL_BOOST_PP = 0.2                                 # BP9 para B.14; EFO Oct 2026 para 1.27
# OBR BP9 Chart B.4 (p.51): level effect of AI on productivity, %, by OBR year 1-6, on its J- and
# S-curves, read off the chart's vector data (docs/uk_calibration.md section 2; the full series is
# in dashboard/src/lib/obrOverlap.js, which paper/check_site_values.py compares with these)
OBR_B4_LEVEL = {"J": (0.03, 0.06, 0.11, 0.19, 0.30, 0.47), "S": (0.03, 0.08, 0.17, 0.33, 0.57, 0.88)}
OBR_YEAR_ONE = 2026                                        # the calendar year of OBR year 1: inferred here, not the OBR's
OBR_CURVE_BOOST_PP = {"J": 0.1, "S": 0.25}                 # pp a year by year five, BP9 para B.12
IMF_LONGRUN_SHARE_PP, IMF_LONGRUN_YEARS = 10, 17          # SIP/2026/072 para 44
KORINEK_T5_WAGE_PCT = {"One": -1.6, "Three": 2.1, "Six": 3.7, "Inf": 5.6}
SHARE = "share"                      # Values.put format for a % of adults losing
COH_INCOME_AGE = 45                  # income-by-source illustration, age in the shock year


class ResultsError(SystemExit):
    """Any defect in the inputs: exits non-zero with a message, never a placeholder."""

    def __init__(self, msg: str):
        super().__init__(f"make_values: {msg}")


# --- loading ------------------------------------------------------------------

def ix(year: int) -> int:
    return year - START


def s_(rec: dict, k: str, year: int) -> float:
    if rec["years_series"][0] != START:
        raise ResultsError(f"{rec.get('label')}: series does not start in {START}")
    return float(rec["series"][k][ix(year)])


def labour_share(rec, year):
    return s_(rec, "w", year) * s_(rec, "L", year) / s_(rec, "Y", year)


def validate(rec: dict, ref: dict, base_ext: dict, cl: str, sc: str | None) -> None:
    """The record is the solve it claims to be (raises on any failure)."""
    lab = rec.get("label", "?")
    z = (rec.get("closure") or {}).get("zeta_K")
    if z is None or not math.isclose(float(z), ZETA[cl], abs_tol=1e-12):
        raise ResultsError(f"{cl}/{lab}: zeta_K {z}, expected {ZETA[cl]}")
    if rec.get("closure_label") != cl:
        raise ResultsError(f"{cl}/{lab}: closure_label {rec.get('closure_label')}")
    if not (rec.get("surprise") or {}).get("predetermined", {}).get("ok"):
        raise ResultsError(f"{cl}/{lab}: predetermined {SHOCK} stocks do not match the baseline")
    if not rec["diagnostics"].get("tpi_converged"):
        raise ResultsError(f"{cl}/{lab}: TPI did not converge")
    if rec.get("run_period0_year") != SHOCK:
        raise ResultsError(f"{cl}/{lab}: run starts in {rec.get('run_period0_year')}, not {SHOCK}")
    for v in ("Y", "K", "L", "C", "D", "w", "r", "GNI", "NNI"):
        for y in range(START, SHOCK):
            if s_(rec, v, y) != float(base_ext["series"][v][ix(y)]):
                raise ResultsError(f"{cl}/{lab}: {v} in {y} differs from the baseline")
    if sc is None:
        return
    fall = sp.scenario_grid()[sc]["labour_share_fall_pp"]
    if abs(rec["gamma_terminal"] - (G0 + fall / 100)) > 1e-9:
        raise ResultsError(f"{cl}/{lab}: gamma_terminal {rec['gamma_terminal']} for a {fall}pp fall")
    d = (labour_share(rec, HEAD) - labour_share(ref, HEAD)) * 100
    if abs(d + fall) > 0.02:
        raise ResultsError(f"{cl}/{lab}: {HEAD} labour-share gap {d:.3f}pp, target -{fall}")


def sanity_ok(cl: str, label: str) -> tuple[bool, str]:
    f = OUTDIR / cl / f"{label}.sanity.json"
    if not f.is_file():
        return False, "no sanity report"
    rep = json.loads(f.read_text())
    return (bool(rep.get("ok")), "; ".join(map(str, rep.get("fails") or [])) or "sanity failed")


def load_all() -> dict:
    """{cl: {"ref", "base_ext", "cont", "arms": {(sc, v): {arm: rec | None}}, "why": {...}}}"""
    out = {}
    for cl in CLOSURES:
        base_ext = sp.load_base_ext(OUTDIR, cl)
        gate = sp.read_gate(OUTDIR, cl)
        if gate is None or gate.get("reference") != "continuation":
            raise ResultsError(f"{cl}: the continuation gate is not approved with reference "
                               f"'continuation' ({gate})")
        ref = sp.reference_ext(OUTDIR, cl, base_ext)
        done = sp.load(OUTDIR, cl)
        cont = done["continuation"]
        validate(cont, ref, base_ext, cl, None)
        arms = {}
        for sc in SCEN:
            for v in VARIANTS:
                if v and sc not in VARIANT_SCEN:
                    continue
                k = sp._keys(v, sc)
                recs = {"tfp": done.get(k["tfp"]), "zfixed": done.get(k["zfixed"]),
                        "stress": sp.accepted_r4(done, ref, v, SURPRISE, scenario=sc)}
                missing = [a for a, r in recs.items() if r is None]
                if missing:
                    raise ResultsError(f"{cl}: {sc}{'_' + v if v else ''} lacks arm(s) {missing}")
                for r in recs.values():
                    ok, reason = sanity_ok(cl, r["label"])
                    if v == "dn" and not (r.get("dn_check") or {}).get("ok"):
                        ok, reason = False, "debt-neutral check failed"
                    if not ok:
                        raise ResultsError(f"{cl}/{r['label']}: {reason}")
                    validate(r, ref, base_ext, cl, sc)
                arms[(sc, v)] = recs
        out[cl] = {"ref": ref, "base_ext": base_ext, "cont": cont, "arms": arms}
    return out


def load_half() -> dict:
    """zeta_K = 0.5, common fiscal rule: every scenario and arm must be in and pass."""
    cl = HALF[0]
    base_ext = sp.load_base_ext(OUTDIR, cl)
    gate = sp.read_gate(OUTDIR, cl)
    if gate is None or gate.get("reference") != "continuation":
        raise ResultsError(f"{cl}: the continuation gate is not approved ({gate})")
    ref = sp.reference_ext(OUTDIR, cl, base_ext)
    done = sp.load(OUTDIR, cl)
    cont = done["continuation"]
    validate(cont, ref, base_ext, cl, None)
    arms = {}
    for sc in SCEN:
        k = sp._keys("", sc)
        recs = {"tfp": done.get(k["tfp"]), "zfixed": done.get(k["zfixed"]),
                "stress": sp.accepted_r4(done, ref, "", SURPRISE, scenario=sc)}
        for a, r in recs.items():
            if r is None:
                raise ResultsError(f"{cl}: {sc} lacks arm {a}")
            ok, reason = sanity_ok(cl, r["label"])
            if not ok:
                raise ResultsError(f"{cl}/{r['label']}: {reason}")
            validate(r, ref, base_ext, cl, sc)
        arms[(sc, "")] = recs
    return {"ref": ref, "base_ext": base_ext, "cont": cont, "arms": arms}


# --- measures -----------------------------------------------------------------

def pct(rec, ref, v, y):
    return (s_(rec, v, y) / s_(ref, v, y) - 1) * 100


def debt_pp(rec, ref, y):
    return (s_(rec, "D", y) / s_(rec, "Y", y) - s_(ref, "D", y) / s_(ref, "Y", y)) * 100


def repriced_debt_pp(rec, ref, y, full: bool = False) -> float:
    """Debt/GDP gap in year y with the rate gap reaching the stock at the speed of the OBR's
    debt interest ready reckoner: the site's own recursion (build_dashboard_data.py), which
    holds GDP, the primary balance and the market rate at the solve's values.  ``full=True``
    passes the whole gap through at once and returns the solve's own gap."""
    return bdd.repriced_debt_pp(rec["series"], ref["series"], y, full)


def tax_pp(rec, ref, y, base="total_tax_revenue"):
    return (s_(rec, base, y) / s_(rec, "Y", y) - s_(ref, base, y) / s_(ref, "Y", y)) * 100


def payroll_pp(rec, ref, y, tau):
    """Employer NICs (tau_payroll on wL), booked inside iit_revenue (frac_tax_payroll = 0)."""
    return tau * (labour_share(rec, y) - labour_share(ref, y)) * 100


def pay_growth(rec) -> list:
    """The real wage's growth on the year before, %, re-trended with e^{g_y} as in the paper's
    production function."""
    w, g = rec["series"]["w"], math.exp(rec["g_y_annual_used"])
    return [None] + [(w[i] / w[i - 1] * g - 1) * 100 for i in range(1, len(w))]


def measures(rec, ref, y) -> dict:
    m = {v: pct(rec, ref, k, y) for v, k in (
        ("Gdp", "Y"), ("Gni", "GNI"), ("Nni", "NNI"), ("Capital", "K"), ("Labour", "L"),
        ("Wage", "w"), ("Consumption", "C"), ("Investment", "I"))}
    m["InterestBp"] = (s_(rec, "r", y) - s_(ref, "r", y)) * 1e4
    m["DebtPp"] = debt_pp(rec, ref, y)
    m["TaxGdpPp"] = tax_pp(rec, ref, y)
    m["LabourSharePp"] = (labour_share(rec, y) - labour_share(ref, y)) * 100
    return m


FLOW_VARS = ("Gdp", "Gni", "Nni", "Capital", "Labour", "Wage", "Consumption",
             "Investment", "InterestBp", "TaxGdpPp")


def sci(x: float) -> str:
    m, e = f"{x:.1e}".split("e")
    return rf"${m}\times 10^{{{int(e)}}}$"


# --- macro store --------------------------------------------------------------

class Values(dict):
    def put(self, name: str, value, fmt: str = "{:.2f}") -> None:
        if name in self:
            raise KeyError(f"duplicate macro: {name}")
        if value is None or (isinstance(value, float) and not math.isfinite(value)):
            raise ResultsError(f"no value for macro \\gen{name}")
        if fmt == SHARE:   # a share of adults: "0" only when none, "$<$1" when some
            fmt = "{:.0f}"
            if not isinstance(value, str) and value > 0 and fmt.format(value) == "0":
                value = "$<$1"
        self[name] = value if isinstance(value, str) else fmt.format(value)

    def signed(self, name: str, x, fmt_signed="{:+.2f}", fmt_abs="{:.2f}",
               up="above", down="below") -> None:
        """Signed value (2dp; Short = 1dp), its magnitude and a direction word, so prose
        that reads "\\genXAbs{} per cent \\genXDir{} ..." stays true if the sign flips.
        ``x is None`` (no solve) is an error."""
        if x is None:
            raise ResultsError(f"no value for macro \\gen{name}")

        def typeset(t):   # typeset sign, not a hyphen; no sign on a printed zero
            if t.lstrip("+-").strip("0.") == "":
                return t.lstrip("+-")
            return f"${t[0]}${t[1:]}" if t[0] in "+-" else t
        self.put(name, typeset(fmt_signed.format(x)))
        self.put(name + "Short", typeset(("{:+.2f}" if abs(x) < 0.1 else "{:+.1f}").format(x)))
        self.put(name + "Abs", abs(x), fmt_abs)
        self.put(name + "Dir", up if x >= 0 else down)
        self.put(name + "Verb", "rises" if x >= 0 else "falls")


# --- emitters -----------------------------------------------------------------

def emit_grid(v: Values, R: dict) -> None:
    """Scenario x arm x closure x variant: headline-year gaps, shock-year response, late debt."""
    for cl, (cw, _) in CLOSURES.items():
        ref = R[cl]["ref"]
        for (sc, var), recs in R[cl]["arms"].items():
            for a, aw in ARMS.items():
                rec = recs[a]
                pre = f"{SCEN[sc]}{aw}{VARIANTS[var]}"
                m = measures(rec, ref, HEAD)
                for k in FLOW_VARS + ("DebtPp", "LabourSharePp"):
                    v.signed(f"{pre}{k}{cw}", m.get(k),
                             fmt_signed="{:+.0f}" if k == "InterestBp" else "{:+.2f}",
                             fmt_abs="{:.0f}" if k == "InterestBp" else "{:.2f}")
                v.signed(f"{pre}DebtPpRule{cw}", debt_pp(rec, ref, DEBT_RULE))
                v.signed(f"{pre}DebtPpLate{cw}", debt_pp(rec, ref, LAST_FLOW))
                if var:
                    continue
                for y, w in ((LAST_FLOW, "Late"), (DEBT_RULE, "Rule")):
                    v.signed(f"{pre}DebtRepriced{w}{cw}",
                             repriced_debt_pp(rec, ref, y))
                m28 = measures(rec, ref, SHOCK)
                for k in ("Gdp", "Capital", "Labour", "Consumption", "Investment"):
                    v.signed(f"{pre}{k}Shock{cw}", m28.get(k))
                v.signed(f"{pre}GdpLate{cw}", pct(rec, ref, "Y", LAST_FLOW))
                v.put(f"{pre}Z{cw}", f"{rec['Z_terminal']:.4f}")
                v.signed(f"{pre}TaxPerPp{cw}",
                         m["TaxGdpPp"] / sp.scenario_grid()[sc]["labour_share_fall_pp"],
                         fmt_signed="{:+.3f}", fmt_abs="{:.2f}")


def emit_net_input(v: Values, R: dict, fails: list) -> None:
    """UK central's headline-year GNI gap at the productivity input left after each reading of
    the OBR's curves: linear in ln Z between the committed arms (same gamma, different Z), and
    along the technology-unchanged-to-main line below the lowest arm.  No solve."""
    tfp = sp.scenario_grid()["uk_central"]["tfp_gain"] * 100
    gni, lowest, held, outside = {}, {}, {}, set()
    for cl, (cw, _) in CLOSURES.items():
        a, ref = R[cl]["arms"][("uk_central", "")], R[cl]["ref"]
        y = {k: pct(a[k], ref, "GNI", HEAD) for k in ARMS}
        x = {k: math.log(a[k]["Z_terminal"] / a["zfixed"]["Z_terminal"]) for k in ARMS}
        if not math.isclose(x["tfp"], math.log(1 + tfp / 100), rel_tol=1e-6):
            fails.append(f"{cl}: Z of the main arm is not the input above technology unchanged")
        slope = (y["tfp"] - y["zfixed"]) / x["tfp"]
        lowest[cl] = (math.exp(min(x.values())) - 1) * 100

        def at(net, x=x, y=y, slope=slope):
            z = math.log(1 + net / 100)
            if x["stress"] < 0 and x["stress"] <= z < 0:     # inside the stress-test segment
                return y["zfixed"] + (y["stress"] - y["zfixed"]) * z / x["stress"]
            return y["zfixed"] + slope * z
        # how linear: the stress test predicted from the other two arms, in points of GNI
        miss = abs(y["zfixed"] + slope * x["stress"] - y["stress"])
        v.put(f"NetInputMissPp{cw}", miss, "{:.3f}" if cl == "zk0.1" else "{:.4f}")
        v.put(f"NetInputStressInputPct{cw}", abs(math.exp(x["stress"]) - 1) * 100, "{:.2f}")
        if not miss < 0.005:
            fails.append(f"{cl}: 'the stress test lies on the line within 0.005 points' fails ({miss:.4f})")
        # two bases: the curves as output at given inputs, and times the path's labour share
        # (a labour-augmenting gain of x raises output at given inputs by (1 - gamma) x)
        for w, y1 in (("Later", OBR_YEAR_ONE + 1), ("", OBR_YEAR_ONE), ("Earlier", OBR_YEAR_ONE - 1)):
            for c in ("J", "S"):
                lvl = lambda n: OBR_B4_LEVEL[c][n - 1] if n > 0 else 0.0
                for basis, f in (("", 1.0), ("Conv", 1 - G0)):
                    held[basis, w, c] = f * (lvl(HEAD - y1 + 1) - lvl(SHOCK - y1))
                    net = tfp - held[basis, w, c]
                    gni[cl, basis, w, c] = at(net)
                    v.signed(f"NetInput{basis}{w}{c}Gni{cw}", at(net))
                    if net < lowest[cl]:
                        outside.add((cl, basis, w, c))
                    if cl == "zk0.1":
                        v.put(f"NetInput{basis}{w}{c}Pct", f"{net:.2f}".replace("-", "$-$"))
                        if basis:
                            v.put(f"ObrCalendarConv{w}{c}Pct", held[basis, w, c], "{:.2f}")
    v.put("ObrConvFactor", 1 - G0, "{:.2f}")
    sh = {k: x / tfp for k, x in held.items()}
    for c in ("J", "S"):
        v.put(f"ObrConvShare{c}Pct", 100 * sh["Conv", "", c], "{:.0f}")
    if outside != {("zk0", "", "", "S"), ("zk0", "", "Earlier", "J"), ("zk0", "", "Earlier", "S"),
                   ("zk0", "Conv", "Earlier", "S")}:
        fails.append(f"the readings starred as beyond the solved arms are not {sorted(outside)}")
    if not (0.5 < sh["", "", "J"] < 1 < sh["", "", "S"]):
        fails.append("'most of UK central's input (J) or more than all of it (S)' fails")
    conv = [x for k, x in sh.items() if k[0] == "Conv"]
    if not (0.4 < sh["Conv", "", "J"] < 0.5 < 0.75 < sh["Conv", "", "S"] < 1):
        fails.append("'scaled by the labour share, about half to most of it' fails")
    if not (0.28 < min(conv) < 0.37 and max(conv) > 1):
        fails.append("'scaled, from about a third to more than all across the dates' fails")
    if not 0.3 < G0 < 0.37:
        fails.append("'scaled, each reading holds about a third less' fails")
    pick = lambda cl, basis: {k[2:]: x for k, x in gni.items() if k[:2] == (cl, basis)}
    c, b, cc, bc = pick("zk0.1", ""), pick("zk0", ""), pick("zk0.1", "Conv"), pick("zk0", "Conv")
    for d in (c, cc):
        if min(d, key=d.get) != ("Earlier", "S") or max(d, key=d.get) != ("Later", "J"):
            fails.append("'the net-input range runs from 2025-S to 2027-J' fails")
        if not max(d.values()) < pct(R["zk0.1"]["arms"][("uk_central", "")]["tfp"], R["zk0.1"]["ref"], "GNI", HEAD):
            fails.append("'no reading reaches the main arm' fails")
        if not d["", "S"] < d["", "J"]:
            fails.append("'the 2026 dating runs from S to J' fails")
    if not (abs(c["", "S"]) < 0.005 and c["Earlier", "S"] < -0.05
            and all(x > 0.05 for k, x in c.items() if k not in (("", "S"), ("Earlier", "S")))):
        fails.append("'at 0.1 above the path on four readings, zero on 2026-S, below on 2025-S' fails")
    if {k for k, x in b.items() if x > 0} != {("Later", "J"), ("", "J")}:
        fails.append("'at the bound above the path only on the J-curve from 2026 or 2027' fails")
    if not (0 < cc["Earlier", "S"] < 0.05 and all(x > 0.05 for k, x in cc.items() if k != ("Earlier", "S"))):
        fails.append("'scaled, no reading below the path at 0.1, 2025-S close to it' fails")
    if {k for k, x in bc.items() if x < 0} != {("", "S"), ("Earlier", "S")}:
        fails.append("'scaled, at the bound only 2026-S and 2025-S are below the path' fails")


def emit(v: Values, R: dict) -> None:
    grid = sp.scenario_grid()
    base = normalise_arms(json.loads(BASELINE_FILE.read_text()))
    assume = base["assumptions"]
    # the surprise runs restart from this baseline: its committed series must match
    be = R["zk0.1"]["base_ext"]["series"]
    dev = max(abs(be["Y"][i] / base["baseline"]["Y"][i] - 1) for i in range(5))
    if dev > 1e-9:
        raise ResultsError(f"baseline_ext.json is not {BASELINE_FILE.name}'s baseline ({dev:.1e})")

    # ---- design and calibration -----------------------------------------
    v.put("StartYear", START, "{:.0f}")
    v.put("ShockYear", SHOCK, "{:.0f}")
    v.put("RampZeroYear", W["ramp_zero_year"], "{:.0f}")
    v.put("HeadYear", HEAD, "{:.0f}")
    v.put("DebtRuleYear", DEBT_RULE, "{:.0f}")
    v.put("LastFlowYear", LAST_FLOW, "{:.0f}")
    v.put("RampYears", scen.RAMP_YEARS, "{:.0f}")
    v.put("Epsilon", assume["epsilon"], "{:.0f}")
    v.put("GammaBase", G0, "{:.2f}")
    v.put("LabourShareBase", (1 - G0) * 100, "{:.0f}")
    v.put("GyAnnualPct", assume["g_y_annual"] * 100, "{:.1f}")
    v.put("AlphaG", base["baseline"]["alpha_G_used"], "{:.3f}")
    v.put("ObrDebtThirtyPct", assume["debt_calibration"]["target_2030_pct"], "{:.1f}")
    v.put("TGone", assume["tG1"], "{:.0f}")
    v.put("Delta", R["zk0.1"]["cont"]["delta"], "{:.3f}")
    v.put("TauPayrollPct", R["zk0.1"]["cont"]["tau_payroll"] * 100, "{:.0f}")
    for sc, sw in SCEN.items():
        g = grid[sc]
        v.put(f"{sw}FallPp", g["labour_share_fall_pp"], "{:.1f}")
        v.put(f"{sw}GammaTerminal", G0 + g["labour_share_fall_pp"] / 100, "{:.3f}")
        v.put(f"{sw}TfpPct", g["tfp_gain"] * 100, "{:.1f}")
        v.put(f"{sw}LabourShareTerminal", (1 - G0) * 100 - g["labour_share_fall_pp"], "{:.1f}")
    # the share effect on the wage, dln(1-gamma)
    v.put("UkCentralShareLogPct",
          abs(math.log((1 - G0 - grid["uk_central"]["labour_share_fall_pp"] / 100) / (1 - G0))) * 100,
          "{:.1f}")

    # ---- closure parameters ------------------------------------------------
    c0 = R["zk0.1"]["cont"]["closure"]
    v.put("ZetaKCentral", 0.1, "{:.1f}")
    v.put("ZetaKBound", 0.0, "{:.0f}")
    v.put("ZetaD", c0["zeta_D"], "{:.1f}")
    v.put("WorldRatePct", c0["world_int_rate_annual"] * 100, "{:.0f}")
    for cl, (cw, _) in CLOSURES.items():
        c = R[cl]["cont"]["closure"]
        if (c["zeta_D"], c["world_int_rate_annual"]) != (c0["zeta_D"], c0["world_int_rate_annual"]):
            raise ResultsError(f"{cl}: zeta_D or the world rate differ across closures")
        ref = R[cl]["ref"]
        y = HEAD
        Y = s_(ref, "Y", y)
        v.put(f"PaidAbroadBase{cw}", (1 - s_(ref, "GNI", y) / Y) * 100, "{:.2f}")
        v.put(f"NniGdpBase{cw}", s_(ref, "NNI", y) / Y * 100, "{:.1f}")
        cad = (s_(ref, "C", y) + s_(ref, "I", y) + s_(ref, "G", y) - s_(ref, "GNI", y)) / Y * 100
        v.put(f"CurrentAccountDeficitBase{cw}", cad, "{:.1f}")
        v.put(f"ForeignOwnedCapitalBase{cw}", s_(ref, "K_f", y) / s_(ref, "K", y) * 100, "{:.0f}")
        v.put(f"BaseDebtGdpHead{cw}", s_(ref, "D", y) / Y * 100, "{:.1f}")
        v.put(f"BaseDebtGdpShockRound{cw}", s_(ref, "D", SHOCK) / s_(ref, "Y", SHOCK) * 100, "{:.0f}")
        v.put(f"BaseDebtGdpRule{cw}", s_(ref, "D", DEBT_RULE) / s_(ref, "Y", DEBT_RULE) * 100, "{:.1f}")
        v.put(f"BaseInterestPct{cw}", s_(ref, "r", y) * 100, "{:.1f}")
        # who supplies the extra capital: UK central main arm, headline year
        rec = R[cl]["arms"][("uk_central", "")]["tfp"]
        dk = s_(rec, "K", y) - s_(ref, "K", y)
        v.put(f"UkCentralForeignShareExtraK{cw}",
              (s_(rec, "K_f", y) - s_(ref, "K_f", y)) / dk * 100, "{:.0f}")
        # extra national saving (GNI - C - G) over extra investment, shock to headline year
        nsave = lambda x, t: s_(x, "GNI", t) - s_(x, "C", t) - s_(x, "G", t)
        yrs = range(SHOCK, HEAD + 1)
        ds = sum(nsave(rec, t) - nsave(ref, t) for t in yrs)
        di = sum(s_(rec, "I", t) - s_(ref, "I", t) for t in yrs)
        v.put(f"UkCentralSavingShare{cw}", ds / di, "{:.2f}")
        # continuation gate
        g = sp.read_gate(OUTDIR, cl)["report"]
        v.put(f"GateMax{cw}", sci(g["max"]))
        v.put(f"GateY{cw}", sci(g["tight"]["Y"]))

    # ---- the headline-year grid ----------------------------------------------------
    emit_grid(v, R)

    # stress test against technology unchanged: output at fixed inputs, per cent
    for cl, (cw, _) in CLOSURES.items():
        for sc, sw in SCEN.items():
            r = R[cl]["arms"][(sc, "")]
            x = (r["stress"]["Z_terminal"] / r["zfixed"]["Z_terminal"] - 1) * 100
            v.signed(f"{sw}StressZVsFlat{cw}", x, fmt_signed="{:+.2f}", fmt_abs="{:.2f}")

    # ---- UK central main arm, central closure, by year ----------------------
    ref, rec = R["zk0.1"]["ref"], R["zk0.1"]["arms"][("uk_central", "")]["tfp"]
    for y in ROLE:
        if y > LAST_FLOW:
            continue
        m = measures(rec, ref, y)
        for k in ("Gdp", "Gni", "Nni", "Capital", "Labour", "Wage", "Consumption", "Investment"):
            v.signed(f"PathUkCentral{k}{ROLE[y]}", m[k])
        v.signed(f"PathUkCentralInterestBp{ROLE[y]}", m["InterestBp"], fmt_signed="{:+.0f}")
    for y in ROLE:
        v.signed(f"PathUkCentralDebtPp{ROLE[y]}", debt_pp(rec, ref, y))
    # first year the UK central main-arm wage and consumption are back above the path
    for cl, (cw, _) in CLOSURES.items():
        ref_, rec_ = R[cl]["ref"], R[cl]["arms"][("uk_central", "")]["tfp"]
        for k, var in (("Consumption", "C"), ("Wage", "w")):
            pos = [y for y in range(SHOCK, LAST_FLOW + 1) if pct(rec_, ref_, var, y) > 0]
            v.put(f"UkCentralMain{k}FirstPos{cw}", f"{min(pos)}" if pos else f"after {LAST_FLOW}")
        pos = [y for y in range(SHOCK, LAST_FLOW + 1) if tax_pp(rec_, ref_, y) > 0]
        v.put(f"UkCentralMainTaxFirstPos{cw}", f"{min(pos)}" if pos else "never")
        for sc in ("uk_low", "uk_high", "korinek"):
            r_k = R[cl]["arms"][(sc, "")]["tfp"]
            pos = [y for y in range(SHOCK, LAST_FLOW + 1) if tax_pp(r_k, ref_, y) > 0]
            v.put(f"{SCEN[sc]}MainTaxFirstPos{cw}", f"{min(pos)}" if pos else "never")
        pos = [y for y in range(SHOCK, DEBT_RULE + 1) if debt_pp(rec_, ref_, y) > 0]
        v.put(f"UkCentralMainDebtFirstPos{cw}", f"{min(pos)}")
        for sc, sw in SCEN.items():
            if sc == "uk_central":
                continue
            r_s = R[cl]["arms"][(sc, "")]["tfp"]
            pos = [y for y in range(SHOCK, DEBT_RULE + 1) if debt_pp(r_s, ref_, y) > 0]
            v.put(f"{sw}MainDebtFirstPos{cw}", f"{min(pos)}" if pos else "never")

    # the wage level: growth over the window on the path and in UK central's main arm
    grow = lambda r: (math.prod(1 + x / 100 for x in pay_growth(r)[1:ix(HEAD) + 1]) - 1) * 100
    for cl, (cw, _) in CLOSURES.items():
        v.put(f"WageLevelPath{cw}", grow(R[cl]["cont"]), "{:.1f}")
        gs = [grow(R[cl]["arms"][(sc, "")]["tfp"]) for sc in SCEN]
        v.put(f"UkCentralMainWageLevel{cw}", grow(R[cl]["arms"][("uk_central", "")]["tfp"]), "{:.1f}")
        v.put(f"MainWageLevelMin{cw}", min(gs), "{:.1f}")
        v.put(f"MainWageLevelMax{cw}", max(gs), "{:.1f}")

    # the upper case's wage gap turns positive late, main arm, central closure
    kor, ref_ = R["zk0.1"]["arms"][("korinek", "")]["tfp"], R["zk0.1"]["ref"]
    above = [y for y in range(SHOCK, LAST_FLOW + 1) if pct(kor, ref_, "w", y) > 0]
    if above != list(range(min(above, default=0), LAST_FLOW + 1)) or min(above, default=0) <= HEAD:
        raise ResultsError(f"'the upper case's wage is above the path from a late year on' fails: {above}")
    v.put("KorinekMainWageFirstPosCentral", min(above), "{:.0f}")
    v.signed("KorinekMainWageLateCentral", pct(kor, ref_, "w", LAST_FLOW))

    # ---- tax: Korinek main arm at the bound, by base -------------------------
    ref0, rk = R["zk0"]["ref"], R["zk0"]["arms"][("korinek", "")]["tfp"]
    tau = rk["tau_payroll"]
    pay = payroll_pp(rk, ref0, HEAD, tau)
    v.signed("KorinekMainBoundTaxPayroll", pay)
    v.signed("KorinekMainBoundTaxIncome", tax_pp(rk, ref0, HEAD, "iit_revenue") - pay)
    v.signed("KorinekMainBoundTaxBusiness", tax_pp(rk, ref0, HEAD, "business_tax_revenue"))
    v.signed("KorinekMainBoundTaxConsumption", tax_pp(rk, ref0, HEAD, "cons_tax_revenue"))
    # the rest of total tax (wealth and bequest taxes), so the stated parts sum to the total
    v.signed("KorinekMainBoundTaxOther", tax_pp(rk, ref0, HEAD) - sum(
        tax_pp(rk, ref0, HEAD, b) for b in ("iit_revenue", "business_tax_revenue", "cons_tax_revenue")))
    hk = lambda x: s_(x, "r_p", HEAD) * s_(x, "B", HEAD) / s_(x, "Y", HEAD)
    # the same split for UK central's main arm at both closures
    for cl, (cw, _) in CLOSURES.items():
        ref_, rc = R[cl]["ref"], R[cl]["arms"][("uk_central", "")]["tfp"]
        pay_ = payroll_pp(rc, ref_, HEAD, rc["tau_payroll"])
        parts = {"Payroll": pay_, "Income": tax_pp(rc, ref_, HEAD, "iit_revenue") - pay_,
                 "Business": tax_pp(rc, ref_, HEAD, "business_tax_revenue"),
                 "Consumption": tax_pp(rc, ref_, HEAD, "cons_tax_revenue"),
                 "Other": tax_pp(rc, ref_, HEAD, "bequest_tax_revenue")
                 + tax_pp(rc, ref_, HEAD, "wealth_tax_revenue")}
        if abs(sum(parts.values()) - tax_pp(rc, ref_, HEAD)) > 1e-3:
            raise ResultsError(f"UK central's tax parts do not sum to the total at {cl}")
        for k, x in parts.items():
            v.signed(f"UkCentralMainTax{k}{cw}", x)
    v.signed("KorinekMainBoundHhCapIncPp", (hk(rk) - hk(ref0)) * 100)

    # effective rates on the continuation, headline year (the sanity gate's own calculation)
    for cl, (cw, _) in CLOSURES.items():
        eff = json.loads((OUTDIR / cl / "uk_central_share_shift_tfp_ramp.sanity.json")
                         .read_text())["diagnostics"][f"effective_rates_{HEAD}"]["reference"]
        v.put(f"EffLabourPct{cw}", eff["labour"], "{:.2f}")
        v.put(f"EffCapitalPct{cw}", eff["capital_gross"], "{:.2f}")
        v.put(f"EffCapitalNetPct{cw}", eff["capital_net_of_depreciation"], "{:.1f}")
        v.put(f"EffWedgePp{cw}", eff["labour"] - eff["capital_gross"], "{:.1f}")
        v.put(f"EffIncomeFnPct{cw}", eff["labour_excl_payroll"], "{:.1f}")
        v.put(f"PayrollPctGdp{cw}", eff["payroll_pct_gdp"], "{:.1f}")
    v.put("ObrWedgeLo", OBR_WEDGE_PP[0], "{:.0f}")
    v.put("ObrWedgeHi", OBR_WEDGE_PP[1], "{:.0f}")
    v.put("ObrTaxPerPpLo", OBR_TAX_PER_PP[0], "{:.2f}")
    v.put("ObrTaxPerPpHi", OBR_TAX_PER_PP[1], "{:.2f}")
    v.put("ObrEffRateLabourPct", OBR_EFF_RATE_LABOUR, "{:.0f}")
    v.put("ObrEffRateProfitsPct", OBR_EFF_RATE_PROFITS, "{:.0f}")
    # PolicyEngine-UK employer and employee NICs, 2027-28 (analysis/nics, evidence only)
    n = {SHOCK: json.loads((NICS / f"nics_{SHOCK}.json").read_text())}
    v.put("NicsEmployerOnLabourCostPct",
          n[SHOCK]["avg_employer_rate_on_total_labour_cost"] * 100, "{:.0f}")
    v.put("NicsEmployerOnEarningsPct",
          n[SHOCK]["avg_employer_rate_on_employment_income"] * 100, "{:.1f}")
    v.put("NicsEmployeePct", n[SHOCK]["avg_employee_rate_on_employment_income"] * 100, "{:.1f}")

    # ---- against Korinek et al. and the IMF ---------------------------------
    A = scen.ANTHROPIC_SUBSTANTIAL
    v.put("KorinekTableGdpPct", A["gdp_above_no_ai_pct"], "{:.1f}")
    v.put("KorinekTableCapitalPct", A["capital_stock_pct"], "{:.1f}")
    v.put("KorinekTableUnemploymentPct", A["unemployment_pct"], "{:.1f}")
    v.put("KorinekTableTfpPct", A["measured_tfp_pct"], "{:.1f}")
    v.put("KorinekTableFallPp", A["labour_share_fall_pp"], "{:.1f}")
    for word, x in KORINEK_T5_WAGE_PCT.items():
        v.signed(f"KorinekTableFiveWage{word}", x, fmt_signed="{:+.1f}", fmt_abs="{:.1f}")
    v.put("ImfOutputYFourPct", IMF_OUTPUT_Y4_PCT, "{:.1f}")
    v.put("ImfOutputYFivePct", IMF_OUTPUT_Y5_PCT, "{:.1f}")
    v.put("ImfTfpYFourPct", IMF_TFP_Y4_PCT, "{:.2f}")
    v.put("ImfTfpYFivePct", IMF_TFP_Y5_PCT, "{:.2f}")
    v.put("ImfOutputYFivePctTwoDp", IMF_OUTPUT_Y5_PCT, "{:.2f}")
    v.put("ImfCostSavingPct", IMF_COST_SAVING_PCT, "{:.0f}")
    # UK central's labour-share fall: derived by the paper (TFP / cost saving), not an IMF figure
    grid = sp.scenario_grid()
    share = lambda tfp: tfp / (IMF_COST_SAVING_PCT / 100)
    tfp_in = grid["uk_central"]["tfp_gain"] * 100
    ramp4 = lambda g: sum(g * k / 5 for k in range(1, 5))   # linear to g by year five, level at year four
    v.put("ImfTfpYFourLoPct", IMF_TFP_Y4_READ[0], "{:.2f}")
    v.put("ImfTfpYFourHiPct", IMF_TFP_Y4_READ[1], "{:.2f}")
    v.put("ObrCentralBoostPp", OBR_CENTRAL_BOOST_PP, "{:.1f}")
    lvl = lambda c, n: OBR_B4_LEVEL[c][n - 1] if n > 0 else 0.0
    n4 = HEAD - RAMP_ZERO
    v.put("ObrLevelYFourJPct", lvl("J", n4), "{:.2f}")
    v.put("ObrLevelYFourSPct", lvl("S", n4), "{:.2f}")
    v.put("ObrYearOne", OBR_YEAR_ONE, "{:.0f}")
    cal = {c: lvl(c, HEAD - OBR_YEAR_ONE + 1) - lvl(c, SHOCK - OBR_YEAR_ONE) for c in ("J", "S")}
    v.put("ObrCalendarJPct", cal["J"], "{:.2f}")
    v.put("ObrCalendarSPct", cal["S"], "{:.2f}")
    # the same sum on other first years: a year later (with the shock) and a year earlier
    alt = {}
    for w, y1 in (("Later", OBR_YEAR_ONE + 1), ("Earlier", OBR_YEAR_ONE - 1)):
        v.put(f"ObrYearOne{w}", y1, "{:.0f}")
        for c in ("J", "S"):
            alt[w, c] = lvl(c, HEAD - y1 + 1) - lvl(c, SHOCK - y1)
            v.put(f"ObrCalendar{w}{c}Pct", alt[w, c], "{:.2f}")
    # the OBR's two curve shapes scaled in proportion to UK high's rate (arithmetic made here)
    high = {c: lvl(c, n4) * OBR_AI_BOOST_PP["uk_high"] / OBR_CURVE_BOOST_PP[c] for c in ("J", "S")}
    v.put("UkHighObrScaledJPct", high["J"], "{:.1f}")
    v.put("UkHighObrScaledSPct", high["S"], "{:.1f}")
    v.put("ImfShareReadLoPp", share(IMF_TFP_Y4_READ[0]), "{:.1f}")
    v.put("ImfShareReadHiPp", share(IMF_TFP_Y4_READ[1]), "{:.1f}")
    v.put("UkCentralShareInputConsistentPp", share(tfp_in), "{:.1f}")
    v.put("UkLowShareFromTfpPp", share(grid["uk_low"]["tfp_gain"] * 100), "{:.1f}")
    v.put("UkHighShareFromTfpPp", share(grid["uk_high"]["tfp_gain"] * 100), "{:.1f}")
    for sc, g in OBR_AI_BOOST_PP.items():
        v.put(f"{SCEN[sc]}ObrBoostPp", g, "{:.1f}")
    v.put("ImfLongRunSharePp", IMF_LONGRUN_SHARE_PP, "{:.0f}")
    v.put("ImfLongRunYears", IMF_LONGRUN_YEARS, "{:.0f}")
    v.put("ImfLinearShareYFourPp", IMF_LONGRUN_SHARE_PP / IMF_LONGRUN_YEARS * 4, "{:.2f}")
    (y0, w0), (y1, w1) = OBR_WAGE_SHARE_PATH
    obr4 = (w0 - w1) / (y1 - y0) * 4
    scaled = obr4 * (1 - G0) / (w0 / 100)
    v.put("ObrWageShareFourYearPp", obr4, "{:.2f}")
    v.put("ObrWageShareStartPct", w0, "{:.0f}")
    v.put("ObrWageShareEndPct", w1, "{:.0f}")
    v.put("ObrWageShareStartFy", f"{y0}--{(y0 + 1) % 100:02d}")
    v.put("ObrWageShareEndFy", f"{y1}--{(y1 + 1) % 100:02d}")
    v.put("ObrWageShareScaledPp", scaled, "{:.1f}")
    fails = []
    if not math.isclose(round(share(IMF_TFP_Y4_PCT), 1), grid["uk_central"]["labour_share_fall_pp"]):
        fails.append("UK central's share fall is not TFP reading / cost saving, to 1 dp")
    if not IMF_TFP_Y4_READ[0] <= IMF_TFP_Y4_PCT <= IMF_TFP_Y4_READ[1]:
        fails.append("IMF year-4 reading outside its range")
    if round(IMF_TFP_Y4_PCT, 1) != round(tfp_in, 1):
        fails.append("'UK central's input is the IMF reading, rounded' fails")
    if not lvl("J", n4) < lvl("S", n4) < tfp_in:
        fails.append("'the OBR's year-four range is below UK central's input' fails")
    if not (cal["J"] > grid["uk_low"]["tfp_gain"] * 100 and cal["J"] > 0.5 * tfp_in and cal["S"] > tfp_in
            and cal["S"] < 0.5 * grid["uk_high"]["tfp_gain"] * 100):
        fails.append("'over the calendar years the OBR path holds all of UK low's input, most or more than "
                     "all of UK central's and under half of UK high's' fails")
    if not (0.45 <= min(alt.values()) / tfp_in <= 0.55 and max(alt.values()) > tfp_in):
        fails.append("'the other first years give from about half to more than all of UK central's input' fails")
    if not max(high.values()) < grid["uk_high"]["tfp_gain"] * 100:
        fails.append("'UK high's ramp lies above both OBR curve shapes scaled to its rate' fails")
    for sc, g in OBR_AI_BOOST_PP.items():   # each scenario's TFP input is its OBR ramp
        if not math.isclose(ramp4(g), grid[sc]["tfp_gain"] * 100, abs_tol=1e-9):
            fails.append(f"{sc} TFP input is not the OBR linear ramp to {g}pp a year by year five")
    if not math.isclose(round(share(grid["uk_low"]["tfp_gain"] * 100), 1), grid["uk_low"]["labour_share_fall_pp"]):
        fails.append("UK low's share fall is not its TFP / cost saving")
    if not math.isclose(round(scaled, 1), grid["uk_high"]["labour_share_fall_pp"]):
        fails.append("UK high's share fall is not the scaled OBR path")
    if not share(grid["uk_high"]["tfp_gain"] * 100) > scaled:
        fails.append("'the IMF-based rule would give more than the OBR path' fails for UK high")
    if not obr4 > grid["uk_central"]["labour_share_fall_pp"]:
        fails.append("the OBR four-year path is not above UK central's share fall")
    if fails:
        raise ResultsError("calibration claims fail: " + "; ".join(fails))
    v.put("ObrFrsRateLabourPct", OBR_FRS_RATE_LABOUR, "{:.0f}")
    v.put("ObrFrsRateProfitsPct", OBR_FRS_RATE_PROFITS, "{:.0f}")
    if OBR_FRS_RATE_LABOUR - OBR_FRS_RATE_PROFITS != OBR_WEDGE_PP[0]:
        raise ResultsError("OBR FRS rates and the wedge disagree")
    # capital supplied at an unchanged return (gamma Y / K at the path's value),
    # UK central inputs, labour unchanged and at the arm's own labour
    ref, rec = R["zk0.1"]["ref"], R["zk0.1"]["arms"][("uk_central", "")]["tfp"]
    g1, Z = rec["gamma_terminal"], rec["Z_terminal"]
    K0, L0, Y0 = (s_(ref, k, HEAD) for k in ("K", "L", "Y"))
    if abs(K0 ** G0 * L0 ** (1 - G0) / Y0 - 1) > 1e-4:
        raise ResultsError("the path's headline-year output is not K^gamma L^(1-gamma)")
    c = G0 * Y0 / K0

    def elastic(L):
        K = (g1 * Z * L ** (1 - g1) / c) ** (1 / (1 - g1))
        return (Z * K ** g1 * L ** (1 - g1) / Y0 - 1) * 100, (K / K0 - 1) * 100
    gdp_e, k_e = elastic(L0)
    gdp_el, _ = elastic(s_(rec, "L", HEAD))
    v.put("ElasticBoundGdpPct", gdp_e, "{:.1f}")
    v.put("ElasticBoundKPct", k_e, "{:.1f}")
    v.put("ElasticBoundGdpOwnLPct", gdp_el, "{:.1f}")
    emit_net_input(v, R, fails)
    if fails:
        raise ResultsError("overlap claims fail: " + "; ".join(fails))
    # capital-supply elasticity, headline year / 2036 / steady state (sanity diagnostics)
    for cl, (cw, _) in CLOSURES.items():
        d = json.loads((OUTDIR / cl / "uk_central_share_shift_tfp_ramp.sanity.json").read_text())
        e = d["diagnostics"]["capital_supply_elasticity"]
        v.put(f"UkCentralElasticity{cw}", e[str(HEAD)]["elasticity"], "{:.2f}")
        v.put(f"UkCentralElasticitySs{cw}", e["SS"]["elasticity"], "{:.2f}")

    # ---- OBR baseline comparison (appendix) ----------------------------------
    cmp_ = obr_mod.compare(base)
    for year, g in zip(cmp_["years"], cmp_["growth"]):
        v.put(f"BaseGrowth{YW[year]}", g)
    v.put("BaseGrowthMean", cmp_["mean"])
    v.put("ObrGrowthMean", cmp_["obr_mean"], "{:.1f}")
    v.signed("BaseObrGrowthDiffPp", cmp_["difference"])
    v.put("BaseGrowthStartYear", cmp_["years"][0], "{:.0f}")
    v.put("BaseGrowthEndYear", cmp_["years"][-1], "{:.0f}")
    v.put("ObrProductivityPct", obr_mod.OBR_BASELINE["productivity_medium_term"], "{:.1f}")
    v.put("ModelProductivityPct", (np.exp(cmp_["g_y"]) - 1) * 100)
    if sorted(OBR_OCT_GDP_GROWTH) != list(cmp_["years"]):
        raise ResultsError(f"October EFO years {sorted(OBR_OCT_GDP_GROWTH)} != {cmp_['years']}")
    for year, g in OBR_OCT_GDP_GROWTH.items():
        v.put(f"ObrOctGrowth{YW[year]}", g, "{:.1f}")
    v.put("ObrOctGrowthMean", sum(OBR_OCT_GDP_GROWTH.values()) / len(OBR_OCT_GDP_GROWTH), "{:.1f}")
    lo, hi = min(OBR_OCT_TREND_PROD.values()), max(OBR_OCT_TREND_PROD.values())
    v.put("ObrOctProductivityRange", f"{lo:.1f}--{hi:.1f}" if lo != hi else f"{lo:.1f}")
    v.put("ObrOctProductivityTwentySeven", OBR_OCT_TREND_PROD_2027, "{:.1f}")
    v.put("ObrOctProductivityFirstYear", min(OBR_OCT_TREND_PROD), "{:.0f}")
    v.put("ObrOctProductivityLastYear", max(OBR_OCT_TREND_PROD), "{:.0f}")

    # ---- provenance and diagnostics ------------------------------------------
    p = R["zk0.1"]["cont"]["provenance"]
    v.put("OgcoreVersion", p["packages"]["ogcore"])
    v.put("PolicyengineUkVersion", p["packages"]["policyengine-uk"])
    v.put("OgukSha", p["oguk_git_sha"][:7])
    for cl, (cw, _) in CLOSURES.items():
        recs = [R[cl]["cont"]] + [r for x in R[cl]["arms"].values() for r in x.values() if r]
        done_ = cwf.records(cl)[0]   # plus the solves to the horizon (Section 6), where run
        full = [cwf.dnfull_label(a, sc) for sc, a in cwf.dnfull_solved(cl)]
        recs += [done_[k] for k in full + ([cwf.DNFULL_REF_LABEL] if full else [])]
        v.put(f"NSolves{cw}", len(recs), "{:.0f}")
        rc = max(r["diagnostics"]["rc_rel_Y_max_abs_interior"] for r in recs)
        eu = max(max(r["diagnostics"]["euler_savings_max"], r["diagnostics"]["euler_labour_max"])
                 for r in recs)
        v.put(f"RcMax{cw}", sci(rc))
        v.put(f"EulerMax{cw}", sci(eu))
        v.put(f"SolveMinMax{cw}", max(r["elapsed_min"] for r in recs), "{:.1f}")
    v.put("RFourTolPp", sp.R4_TOL_PP, "{:.2f}")
    # the gamma patch's verification run (docs/firm_gamma_tv.md)
    v.put("PatchSites", 14, "{:.0f}")
    v.put("PatchEpsilonSites", 20, "{:.0f}")



# --- against the earlier design (arrival in 2028, full size in 2031) ----------------

def emit_slower(v: Values, R: dict) -> None:
    """UK central on a path without the OBR's central AI boost (analysis/sensitivity/gy0.008):
    Slower{Main,Flat}{Gdp,Gni,Wage}Central, against that path's own no-shock record."""
    d = ROOT / "analysis" / "sensitivity" / "gy0.008"
    rec = lambda label: json.loads((d / f"{label}.json").read_text())
    ref, i = rec("continuation"), HEAD - START
    g_y, boost = ref["g_y_annual_used"], OBR_CENTRAL_BOOST_PP / 100
    if abs(R["zk0.1"]["cont"]["g_y_annual_used"] - g_y - boost) > 1e-9:
        raise ResultsError("the slower path is not the OBR's central boost below the main one")
    v.put("SlowerGyPct", g_y * 100, "{:.1f}")
    for word, label in (("Main", "uk_central_share_shift_tfp_ramp"),
                        ("Flat", "uk_central_share_shift_ramp_zfixed")):
        r = rec(label)
        if not (r["diagnostics"]["tpi_converged"] and r["g_y_annual_used"] == g_y):
            raise ResultsError(f"slower path: {label} did not converge or has another growth rate")
        for key, name in (("Y", "Gdp"), ("GNI", "Gni"), ("w", "Wage")):
            v.signed(f"Slower{word}{name}Central",
                     (r["series"][key][i] / ref["series"][key][i] - 1) * 100)
    gap = max(abs(float(v[f"Slower{a}GniCentralAbs"]) - float(v[f"UkCentral{a}GniCentralAbs"]))
              for a in ("Main", "Flat"))
    if gap > 0.015:
        raise ResultsError("'GNI is the same to about 0.01 points on the slower path' fails")


def emit_compare(v: Values) -> None:
    """Largest absolute difference between the 2027 and 2028 sets, each at its own headline
    year, over every accepted common-rule solve: 4 scenarios x 3 arms x 3 closures.  Read from
    the dashboard's exports of the two sets (percentage points)."""
    D = {y: json.loads((ROOT / "dashboard" / "src" / "data" / f"surprise{y}.json").read_text())
         for y in (SURPRISE, SURPRISE + 1)}

    def cells(d):
        i = d["years"].index(d["headline_year"])
        for sc, arms in d["results"].items():
            for a, cls in arms.items():
                for cl, c in cls.items():
                    yield (cl, sc, a), c, i
        for cl, x in d["sensitivity"].items():
            for sc, arms in x["results"].items():
                for a, c in arms.items():
                    yield (cl, sc, a), c, i
    new, old = ({k: (c, i) for k, c, i in cells(D[y])} for y in (SURPRISE, SURPRISE + 1))
    if set(new) != set(old) or len(new) != 36:
        raise ResultsError(f"the two sets' cells differ ({len(new)}, {len(old)})")
    for var, name in (("Y", "Gdp"), ("GNI", "Gni"), ("w", "Wage")):
        diff = {k: abs(new[k][0]["gaps"][var][new[k][1]] - old[k][0]["gaps"][var][old[k][1]])
                for k in new}
        for nm, keep in (("Max", lambda k: True), ("ReportedMax", lambda k: k[0] in CLOSURES)):
            v.put(f"Earlier{name}Diff{nm}", max(x for k, x in diff.items() if keep(k)), "{:.3f}")
        if var == "Y" and (max(diff, key=diff.get) != ("zk0.5", "korinek", "tfp")
                           or max((k for k in diff if k[0] in CLOSURES), key=diff.get)
                           != ("zk0.1", "korinek", "tfp")):
            raise ResultsError(f"the largest GDP difference is not where the text says: "
                               f"{max(diff, key=diff.get)}")
    v.put("EarlierShockYear", SURPRISE + 1, "{:.0f}")
    v.put("EarlierHeadYear", D[SURPRISE + 1]["headline_year"], "{:.0f}")
    v.put("NEarlierCells", len(new), "{:.0f}")


# --- zeta_K = 0.5 sensitivity (results.tex, "A more open capital account") --------

def emit_half(v: Values, R: dict, H: dict) -> None:
    """{Scen}{Arm}{Measure}Half: the zeta_K = 0.5 solves, common fiscal rule."""
    cl, cw, z = HALF
    v.put("ZetaKHalf", z, "{:.1f}")
    c0 = R["zk0.1"]["cont"]["closure"]
    c = H["cont"]["closure"]
    if (c["zeta_D"], c["world_int_rate_annual"]) != (c0["zeta_D"], c0["world_int_rate_annual"]):
        raise ResultsError(f"{cl}: zeta_D or the world rate differ from the central closure")
    ref = H["ref"]
    for (sc, _), recs in H["arms"].items():
        for a, aw in ARMS.items():
            rec, pre = recs[a], f"{SCEN[sc]}{aw}"
            m = measures(rec, ref, HEAD)
            for k in FLOW_VARS + ("DebtPp",):
                v.signed(f"{pre}{k}{cw}", m[k],
                         fmt_signed="{:+.0f}" if k == "InterestBp" else "{:+.2f}",
                         fmt_abs="{:.0f}" if k == "InterestBp" else "{:.2f}")
            v.signed(f"{pre}DebtPpRule{cw}", debt_pp(rec, ref, DEBT_RULE))
            v.signed(f"{pre}DebtPpLate{cw}", debt_pp(rec, ref, LAST_FLOW))
            for tag, y in (("Late", LAST_FLOW), ("Rule", DEBT_RULE)):
                v.signed(f"{pre}DebtRepriced{tag}{cw}", repriced_debt_pp(rec, ref, y))
            m28 = measures(rec, ref, SHOCK)
            for k in ("Labour", "Consumption", "Investment"):
                v.signed(f"{pre}{k}Shock{cw}", m28[k])
    # UK central main-arm investment over the ramp, central closure and zeta_K = 0.5
    for RR, w in ((R["zk0.1"], "Central"), (H, cw)):
        rec = RR["arms"][("uk_central", "")]["tfp"]
        for y in (SHOCK + 1, SHOCK + 2):
            v.signed(f"UkCentralMainInvestment{ROLE[y]}{w}", pct(rec, RR["ref"], "I", y))
    # the capital-supply elasticity at 0.5, main arm, and the gilt-rate gap at both closures
    es = {sc: json.loads((OUTDIR / cl / f"{sc}_share_shift_tfp_ramp.sanity.json").read_text())
          ["diagnostics"]["capital_supply_elasticity"][str(HEAD)]["elasticity"] for sc in SCEN}
    v.put(f"ElasticityMin{cw}", min(es.values()), "{:.1f}")
    v.put(f"ElasticityMax{cw}", max(es.values()), "{:.1f}")
    v.put(f"UkCentralElasticity{cw}", es["uk_central"], "{:.1f}")
    for RR, w in ((R["zk0.1"], "Central"), (H, cw)):
        rec = RR["arms"][("uk_central", "")]["tfp"]
        v.put(f"UkCentralMainGiltBp{w}", (s_(rec, "r_gov", HEAD) - s_(RR["ref"], "r_gov", HEAD)) * 1e4, "{:.0f}")
    recs = [H["cont"]] + [r for x in H["arms"].values() for r in x.values()]
    v.put(f"NSolves{cw}", len(recs), "{:.0f}")
    v.put(f"RcMax{cw}", sci(max(r["diagnostics"]["rc_rel_Y_max_abs_interior"] for r in recs)))
    v.put(f"EulerMax{cw}", sci(max(max(r["diagnostics"]["euler_savings_max"],
                                       r["diagnostics"]["euler_labour_max"]) for r in recs)))
    v.put(f"SolveMinMax{cw}", max(r["elapsed_min"] for r in recs), "{:.1f}")


def check_half(R: dict, H: dict, v: Values) -> None:
    """The sentences results.tex and discussion.tex state in words about zeta_K = 0.5."""
    fail = []
    ref = H["ref"]
    M = lambda sc, a, y=HEAD: measures(H["arms"][(sc, "")][a], ref, y)
    D36 = lambda sc, a: debt_pp(H["arms"][(sc, "")][a], ref, DEBT_RULE)
    for sc in ("uk_low", "uk_central"):        # "close to the path"
        if not 0 < M(sc, "tfp")["Wage"] < 0.1:
            fail.append(f"zk0.5: {sc} main-arm wage not within 0.1 above the path")
    for sc in ("uk_high", "korinek"):          # "above it"
        if not M(sc, "tfp")["Wage"] >= 0.1:
            fail.append(f"zk0.5: {sc} main-arm wage not above the path")
    cons = {sc: M(sc, "tfp")["Consumption"] for sc in SCEN}
    if not min(cons.values()) > 0:
        fail.append("zk0.5: main-arm consumption not above the path in every scenario")
    if min(cons, key=cons.get) != "uk_low" or max(cons, key=cons.get) != "korinek":
        fail.append("zk0.5: consumption range is not UK low to the upper case")
    for sc in SCEN:
        m28 = M(sc, "tfp", SHOCK)
        if not (m28["Labour"] < 0 and m28["Consumption"] > 0):
            fail.append(f"zk0.5: {sc} main arm, {SHOCK} hours do not fall or consumption does not rise")
        d35 = debt_pp(H["arms"][(sc, "")]["tfp"], ref, LAST_FLOW)
        if (d35 < 0) != (sc == "korinek") or not D36(sc, "tfp") > 0:
            fail.append(f"zk0.5: {sc} main-arm {LAST_FLOW} or {DEBT_RULE} debt sign differs from the text")
        rp = [repriced_debt_pp(H["arms"][(sc, "")]["tfp"], ref, y) for y in (LAST_FLOW, DEBT_RULE)]
        if sc == "uk_high":      # "level with the path in 2035", above it in 2036
            if not abs(rp[0]) < 0.05 < rp[1]:
                fail.append(f"zk0.5: UK high's repriced {LAST_FLOW} debt gap is not close to zero, "
                            f"or its {DEBT_RULE} gap not above the path ({rp})")
        elif (max(rp) < 0) != (sc == "korinek") or (min(rp) > 0) != (sc != "korinek"):
            fail.append(f"zk0.5: {sc} main-arm repriced debt sign differs from the text ({rp})")
        for a in ("zfixed", "stress"):
            if not (M(sc, a)["Wage"] < 0 and D36(sc, a) > 0
                    and debt_pp(H["arms"][(sc, "")][a], ref, LAST_FLOW) > 0):
                fail.append(f"zk0.5: {sc} {a}: wage not below or debt not above the path")
    # the investment sentence: rises over the ramp, then drops in the headline year, at both closures
    for RR, w in ((R["zk0.1"], "Central"), (H, "Half")):
        rec = RR["arms"][("uk_central", "")]["tfp"]
        inv = [pct(rec, RR["ref"], "I", y) for y in range(SHOCK, HEAD + 1)]
        if not (inv[0] < inv[1] < inv[2] and inv[3] < inv[0]):
            fail.append(f"{w}: UK central investment does not rise to {HEAD - 1} and drop in {HEAD}")
    hc = R["zk0.1"]["arms"][("uk_central", "")]["tfp"]
    if not pct(H["arms"][("uk_central", "")]["tfp"], ref, "I", SHOCK) > 2 * pct(hc, R["zk0.1"]["ref"], "I", HEAD - 1):
        fail.append("zk0.5: investment surge not more than twice the central closure's")
    if not float(v["ElasticityMinHalf"]) > 3 > float(v["ElasticityMaxCentral"]):
        fail.append("'an elasticity of 3 lies between zk0.5 and the central closure' fails")
    for sc in SCEN:
        rec = H["arms"][(sc, "")]["tfp"]
        gap = lambda k: s_(rec, k, HEAD) - s_(ref, k, HEAD)
        if not 0.995 <= gap("K_f") / gap("K") <= 1.015:
            fail.append(f"zk0.5: 'foreigners supply all of the extra capital' fails: {sc}")
    m = M("uk_central", "tfp")
    if not 0 < m["Gni"] < m["Gdp"]:
        fail.append("zk0.5: UK central GNI gap not between zero and the GDP gap")
    if fail:
        raise ResultsError("zeta_K = 0.5 claims fail:\n  " + "\n  ".join(fail))


# --- cohort incidence (paper/cohort_welfare.py) ---------------------------------

COH_RULE = {"dn": "Dn", "": "Common"}
ONS_WEALTH_TOP_TENTH, ONS_WEALTH_BOTTOM_HALF = 43.0, 9.0   # ONS (2022), 2018-20


def cohort_results() -> dict:
    """Everything the cohort section quotes, per closure (computed once)."""
    out = {}
    for cl in CLOSURES:
        par, _ = cwf.load(cl)
        b = cwf.birth_years(par)
        R, Rc = cwf.cev(cl), cwf.cev(cl, "hold", "consumption")
        out[cl] = {"par": par, "b": b, "R": R, "Rc": Rc, "parts": cwf.part_averages(cl),
                   "fill": cwf.fill_sensitivity(cl), "recon": cwf.reconcile(cl),
                   "recon_tr": cwf.reconcile_tr(cl), "ident": cwf.identity_checks(cl),
                   "wealth": cwf.wealth_concentration(cl), "profile": cwf.group_profile(cl),
                   "labels": cwf.labels(cl), "rob": cwf.robustness(cl),
                   "kor": korinek_results(cl)}
    return out


def korinek_results(cl: str) -> dict:
    """The upper case (Korinek): only its debt-neutral household paths are exported, so it
    gets the as-solved and no-bequest measures and the same reconciliation checks, not the
    common-rule comparison or the first-order charge-back."""
    k = "korinek"
    return {"labels": cwf.labels(cl, k), "R": cwf.cev(cl, scenario=k),
            "Rss": cwf.cev(cl, "ss", scenario=k), "NB": cwf.no_bequest_cev(cl, scenario=k),
            "NBss": cwf.no_bequest_cev(cl, "ss", scenario=k), "fill": cwf.fill_sensitivity(cl, k),
            "recon": cwf.reconcile(cl, k), "recon_tr": cwf.reconcile_tr(cl, k),
            "gshort": {key: cwf.g_shortfall(cl, key, k) for key in cwf.labels(cl, k)}}


# Text files the claim checks read: no pending marker may be left in any of them.
TEX = [ROOT / "paper" / "main.tex", *sorted((ROOT / "paper" / "sections").glob("*.tex"))]


def emit_dnfull(v: Values) -> None:
    """The debt-neutral-to-the-horizon solves against the matched no-shock reference, both
    fills as a range: Coh{Main,Flat}Dnfull{Central,Bound}* for UK central and
    Coh{UkLow,UkHigh}{Main,Flat}Dnfull{Central,Bound}*.  The text quotes UK central at
    zeta_K = 0.1, where both arms are required; the rest appear once their paths are in."""
    for cl, (cw, _) in CLOSURES.items():
        need = [(cwf.SCENARIO, a) for a in cwf.DNFULL_LABELS] if cl == "zk0.1" else []
        for sc, a in need + [x for x in cwf.dnfull_solved(cl) if x not in need]:
            _emit_dnfull(v, cl, a, f"Coh{'' if sc == cwf.SCENARIO else SCEN[sc]}{ARMS[a]}Dnfull{cw}", sc)


def _emit_dnfull(v: Values, cl: str, arm: str, pre: str, sc: str = cwf.SCENARIO) -> None:
    cols = (("joint_avg", "Avg", None), ("no_bequest_avg", "NoBeqAvg", None),
            ("joint_losing_pct", "LosingPct", SHARE),
            ("no_bequest_losing_pct", "NoBeqLosingPct", SHARE),
            ("oldest_losing_on_average", "OldestLosingAge", "{:.0f}"),
            ("all_lose_up_to_age", "AllLoseUpToAge", "{:.0f}"))
    if not cwf.dnfull_ready(cl, arm, sc):
        raise ResultsError(f"{cl} {sc} {arm}: the solve to the horizon or its matched reference is missing")
    m = cwf.dnfull_measures(cl, "matched", arm, sc)
    for k, kw, fmt in cols:
        xs = [m[f][k] for f in cwf.FILL_PATHS]
        if k in ("oldest_losing_on_average", "all_lose_up_to_age") and all(x is None for x in xs):
            for lh in ("Lo", "Hi", "Range"):
                v.put(f"{pre}{kw}{lh}", "none")      # no age loses on average
            continue
        if any(x is None for x in xs):               # an age in one fill only
            hi = f"{max(x for x in xs if x is not None):.0f}"
            for lh, x in (("Lo", "none"), ("Hi", hi), ("Range", f"none or {hi}")):
                v.put(f"{pre}{kw}{lh}", x)
            continue
        lo, hi = min(xs), max(xs)
        for x, lh in ((lo, "Lo"), (hi, "Hi")):
            if fmt is None:
                v.signed(f"{pre}{kw}{lh}", x)
            else:
                v.put(f"{pre}{kw}{lh}", x, fmt)
        a, b = v[f"{pre}{kw}Lo"], v[f"{pre}{kw}Hi"]
        v.put(f"{pre}{kw}Range", a if a == b else (f"{a} to {b}" if fmt is None else f"{a}--{b}"))


def emit_korinek(v: Values, CR: dict) -> None:
    """CohKor{Arm}Dn{Central,Bound}*: the upper case under debt-neutral transfers."""
    for cl, (cw, _) in CLOSURES.items():
        X, K = CR[cl], CR[cl]["kor"]
        par, b = X["par"], X["b"]
        alive = cwf.alive_weights(par) > 0
        for a, aword in ARMS.items():
            key, pre = ("dn", a), f"CohKor{aword}Dn{cw}"
            lam, nb = K["R"][key], K["NB"][key]
            av = cwf.averages(par, lam)
            for nm, pair, avg_ in (("Avg", (lam, K["Rss"][key]), True),
                                   ("LosingPct", (lam, K["Rss"][key]), False),
                                   ("NoBeqAvg", (nb, K["NBss"][key]), True),
                                   ("NoBeqLosingPct", (nb, K["NBss"][key]), False)):
                xs = sorted(cwf.averages(par, l)["alive_all"] if avg_ else cwf.losing_pct(par, l)
                            for l in pair)
                for x, lh in zip(xs, ("Lo", "Hi")):
                    v.signed(f"{pre}{nm}{lh}", x) if avg_ else v.put(f"{pre}{nm}{lh}", x, SHARE)
                lo, hi = v[f"{pre}{nm}Lo"], v[f"{pre}{nm}Hi"]
                v.put(f"{pre}{nm}", lo if lo == hi else (f"{lo} to {hi}" if avg_ else f"{lo}--{hi}"))
            v.signed(f"{pre}Bottom", av["alive_by_group"][0])
            v.signed(f"{pre}TopOne", av["alive_by_group"][6])
            v.signed(f"{pre}Min", float(lam[alive].min()))
            la = cwf.all_lose_up_to_age(par, lam)
            v.put(f"{pre}AllLoseUpToAge", la if la is not None else "none", "{:.0f}")
            v.put(f"{pre}GShortSsPctGdp", abs(K["gshort"][key]["ss_pct_gdp"]), "{:.2f}")
        g = [abs(K["gshort"][("dn", a)]["ss_pct_gdp"]) for a in ARMS]
        v.put(f"CohKorDn{cw}GShortSsPctGdpMin", min(g), "{:.1f}")
        v.put(f"CohKorDn{cw}GShortSsPctGdpMax", max(g), "{:.1f}")


def emit_cohorts(v: Values, CR: dict) -> None:
    for cl, (cw, _) in CLOSURES.items():
        X = CR[cl]
        par, b = X["par"], X["b"]
        aw, gw = cwf.alive_weights(par), cwf.group_weights(par)
        alive = aw > 0
        for var, rw in COH_RULE.items():
            for a, aword in ARMS.items():
                key = (var, a)
                lam = X["R"][key]
                av = cwf.averages(par, lam)
                pre = f"Coh{aword}{rw}{cw}"
                v.signed(f"{pre}Avg", av["alive_all"])
                v.signed(f"{pre}Bottom", av["alive_by_group"][0])
                v.signed(f"{pre}TopOne", av["alive_by_group"][6])
                v.signed(f"{pre}FutBottom", av["future_by_group"][0])
                v.signed(f"{pre}FutTopOne", av["future_by_group"][6])
                v.signed(f"{pre}FutAll", av["future_all"])
                v.put(f"{pre}LosingPct", cwf.losing_pct(par, lam), SHARE)
                for p, pw in (("consumption", "PartCons"), ("leisure", "PartLeis"),
                              ("bequests", "PartBeq")):
                    v.signed(f"{pre}{pw}", X["parts"][key][p]["all"])
                v.signed(f"{pre}ConsOnly", float(aw @ X["Rc"][key] @ gw))
                fc = cwf.first_c_above(cl, key)
                v.put(f"{pre}FirstCAbove", str(fc) if fc else "never")
                i_min = np.unravel_index(np.argmin(np.where(alive[:, None], lam, np.inf)), lam.shape)
                i_max = np.unravel_index(np.argmax(np.where(alive[:, None], lam, -np.inf)), lam.shape)
                v.signed(f"{pre}Min", float(lam[i_min]))
                v.put(f"{pre}MinAge", SHOCK - int(b[i_min[0]]), "{:.0f}")
                v.signed(f"{pre}Max", float(lam[i_max]))
                v.put(f"{pre}MaxAge", SHOCK - int(b[i_max[0]]), "{:.0f}")
                chart = b <= cwf.FIG_LAST_BIRTH
                i_all = np.unravel_index(np.argmin(np.where(chart[:, None], lam, np.inf)), lam.shape)
                v.signed(f"{pre}MinAll", float(lam[i_all]))
                v.put(f"{pre}MinAllBirth", int(b[i_all[0]]), "{:.0f}")
                allg = lam @ gw
                j = int(np.argmax(np.where(alive, allg, -np.inf)))
                v.put(f"{pre}PeakAge", SHOCK - int(b[j]), "{:.0f}")
                flips = b[lam[:, 0] <= lam[:, 6]]
                v.put(f"{pre}RankFlips", len(flips), "{:.0f}")
                v.put(f"{pre}NCohorts", len(b), "{:.0f}")
                if len(flips):
                    v.put(f"{pre}RankFlipFirst", int(flips.min()), "{:.0f}")
                    v.put(f"{pre}RankFlipLast", int(flips.max()), "{:.0f}")
                    gap = float(np.abs(lam[:, 0] - lam[:, 6])[lam[:, 0] <= lam[:, 6]].max())
                    v.put(f"{pre}RankFlipMaxGap", np.ceil(gap * 100) / 100, "{:.2f}")
                # what the average rests on (PR #24 referee): no-bequest measure, lifetime
                # income by source at unchanged behaviour, the post-2035 cost charged back
                rb = X["rob"][key]
                v.signed(f"{pre}NoBeqAvg", rb["no_bequest_avg"])
                v.put(f"{pre}NoBeqLosingPct", rb["no_bequest_losing_pct"], SHARE)
                for k, kw in (("capital", "Cap"), ("labour", "Lab"), ("transfers", "Tr"),
                              ("bequests", "Beq"), ("total", "Tot")):
                    v.signed(f"{pre}Src{kw}", rb["sources"][k])
                    v.signed(f"{pre}Src{kw}Bottom", rb["sources_by_group"][k][0])
                    v.signed(f"{pre}Src{kw}TopOne", rb["sources_by_group"][k][6])
                if "charged" in rb:
                    ch = rb["charged"]
                    for k, kw, fmt in (("joint_avg", "ChargedAvg", None),
                                       ("no_bequest_avg", "ChargedNoBeqAvg", None),
                                       ("joint_losing_pct", "ChargedLosingPct", SHARE),
                                       ("no_bequest_losing_pct", "ChargedNoBeqLosingPct", SHARE),
                                       ("oldest_losing_on_average", "ChargedOldestLosingAge", "{:.0f}")):
                        for i, lh in ((0, "Lo"), (1, "Hi")):
                            if fmt is None:
                                v.signed(f"{pre}{kw}{lh}", ch[k][i])
                            else:
                                v.put(f"{pre}{kw}{lh}", ch[k][i], fmt)
                        lo, hi = v[f"{pre}{kw}Lo"], v[f"{pre}{kw}Hi"]
                        v.put(f"{pre}{kw}Range", lo if lo == hi else
                              (f"{lo} to {hi}" if fmt is None else f"{lo}--{hi}"))
                    g = ch["g_shortfall"]
                    v.put(f"{pre}GShortSsPctGdp", abs(g["ss_pct_gdp"]), "{:.2f}")
                    v.put(f"{pre}GShortSsPctC", abs(g["ss_pct_c"]), "{:.1f}")
                # oldest age at which every group loses (alive cohorts)
                lose_all = [SHOCK - int(x) for x, row, ok in zip(b, lam, alive) if ok and (row < 0).all()]
                v.put(f"{pre}AllLoseUpToAge", max(lose_all) if lose_all else "none",
                      "{:.0f}")
                # youngest age from which every group at every older age gains (alive cohorts)
                ages_ok = sorted(((SHOCK - int(x)), bool((row > 0).all()))
                                 for x, row, ok in zip(b, lam, alive) if ok)
                gain_from = None
                for age_, ok_ in reversed(ages_ok):
                    if not ok_:
                        break
                    gain_from = age_
                v.put(f"{pre}AllGainFromAge", gain_from if gain_from is not None else "none",
                      "{:.0f}")
        for a, aword in ARMS.items():
            d = (cwf.averages(par, X["R"][("dn", a)])["alive_all"]
                 - cwf.averages(par, X["R"][("", a)])["alive_all"])
            v.signed(f"Coh{aword}DnLessCommon{cw}", d)
        # income by source from the shock year to 2035, age 45 in the shock year, main arm: per cent of consumption
        for var, rw in COH_RULE.items():
            ia = cwf.income_accounts(cl, (var, "tfp"))
            s45 = COH_INCOME_AGE - cwf.FIRST_AGE
            for k, kw in (("labour", "Lab"), ("capital", "Cap"), ("transfers", "Tr")):
                v.signed(f"CohMain{rw}{cw}Inc{kw}Bottom", float(ia[k][s45, 0]))
                v.signed(f"CohMain{rw}{cw}Inc{kw}TopOne", float(ia[k][s45, 6]))
        # checks and model features
        recon = {**X["recon"], **X["kor"]["recon"]}
        recon_tr = {**X["recon_tr"], **X["kor"]["recon_tr"]}
        v.put(f"CohReconMaxPp{cw}", sci(max(recon.values())))
        v.put(f"CohTrReconMaxRelDn{cw}", sci(max(x for k, x in recon_tr.items() if "_dn" in k)))
        v.put(f"CohTrReconMaxRelCommon{cw}", sci(max(x for k, x in X["recon_tr"].items() if "_dn" not in k)))
        v.put(f"CohIdentityMax{cw}", sci(max(X["ident"].values())))
        for pre_, fills in (("Coh", X["fill"].values()), ("CohKor", X["kor"]["fill"].values())):
            fm = max(max(np.array(f["max_by_birth"])[b <= cwf.FIG_LAST_BIRTH]) for f in fills)
            v.put(f"{pre_}FillMaxPp{cw}", fm, "{:.2f}")
            v.put(f"{pre_}FillFirstBirth{cw}", min(f["first_birth_over_0p01"] for f in fills), "{:.0f}")
        tx = cwf.tax_rates(cl)
        v.put(f"CohTaxIncPct{cw}", tx["income"] * 100, "{:.1f}")
        v.put(f"CohTaxConsPct{cw}", tx["consumption"] * 100, "{:.0f}")
        v.put(f"CohWealthTopTenth{cw}", X["wealth"]["top_tenth_pct"], "{:.0f}")
        v.put(f"CohWealthBottomHalf{cw}", X["wealth"]["bottom_half_pct"], "{:.0f}")
        P = X["profile"]
        v.put(f"CohLabourIncShareBottom{cw}", P["labour"][0], "{:.0f}")
        v.put(f"CohLabourIncShareTopOne{cw}", P["labour"][6], "{:.0f}")
        v.put(f"CohTransferIncShareBottom{cw}", P["transfers"][0], "{:.0f}")
        v.put(f"CohTransferIncShareTopOne{cw}", P["transfers"][6], "{:.1f}")
        v.put(f"CohCapIncShareBottom{cw}", P["capital"][0], "{:.0f}")
        v.put(f"CohCapIncShareTopOne{cw}", P["capital"][6], "{:.0f}")
        # per head, relative to the population mean: wealth vs earnings
        rel = lambda sh, j: sh[j] / (gw[j] * 100)
        v.put(f"CohWealthRelTopOne{cw}", rel(P["wealth_share"], 6), "{:.1f}")
        v.put(f"CohEarnRelTopOne{cw}", rel(P["earnings_share"], 6), "{:.1f}")
        v.put(f"CohWealthRelBottom{cw}", rel(P["wealth_share"], 0), "{:.2f}")
        v.put(f"CohEarnRelBottom{cw}", rel(P["earnings_share"], 0), "{:.2f}")
    v.put("CohOnsWealthTopTenth", ONS_WEALTH_TOP_TENTH, "{:.0f}")
    v.put("CohOnsWealthBottomHalf", ONS_WEALTH_BOTTOM_HALF, "{:.0f}")
    v.put("CohFigLastBirth", cwf.FIG_LAST_BIRTH, "{:.0f}")
    v.put("CohFillTinyPp", cwf.FILL_TINY_PP, "{:.2f}")
    v.put("CohFutFirstEntry", SHOCK + 1, "{:.0f}")
    v.put("CohFutLastEntry", SHOCK + cwf.FUT_COHORTS, "{:.0f}")
    v.put("CohLastExportYear", cwf.START_YEAR + cwf.T_USE - 1, "{:.0f}")
    v.put("CohIncomeAge", COH_INCOME_AGE, "{:.0f}")
    v.put("YearAfterShock", SHOCK + 1, "{:.0f}")
    v.put("YearTwoAfterShock", SHOCK + 2, "{:.0f}")
    v.put("YearsShockToHead", HEAD - SHOCK, "{:.0f}")
    v.put("ModelFirstAge", cwf.FIRST_AGE, "{:.0f}")
    v.put("ModelLastAge", cwf.FIRST_AGE + cwf.N_AGES - 1, "{:.0f}")
    v.put("CohLastAliveBirth", SHOCK - cwf.FIRST_AGE, "{:.0f}")
    v.put("CohFirstAliveBirth", SHOCK - cwf.FIRST_AGE - (cwf.N_AGES - 1), "{:.0f}")
    v.put("CohReconTolPp", sci(cwf.RECON_TOL_PP))

def render(v: Values, sources: list[str]) -> str:
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lines = ["% values_generated.tex — machine-generated by paper/make_values.py. DO NOT EDIT BY HAND.",
             f"% generated {stamp}", *[f"% source: {s}" for s in sources], ""]
    for name, value in v.items():
        lines.append(r"\newcommand{\gen%s}{%s}" % (name, value))
    return "\n".join(lines) + "\n"


# --- claims stated in words ---------------------------------------------------

def check_claims(R: dict, v: Values) -> None:
    """Sentences the paper states in words, not macros.  If a solve breaks one,
    stop and make someone rewrite the sentence rather than publish it false."""
    fail = []
    grid = sp.scenario_grid()
    solved = lambda cl: [sc for sc in SCEN if R[cl]["arms"][(sc, "")]["tfp"]]

    def M(cl, sc, a, y=HEAD, var=""):
        return measures(R[cl]["arms"][(sc, var)][a], R[cl]["ref"], y)

    for cl in CLOSURES:
        ref = R[cl]["ref"]
        for sc in solved(cl):
            arms = R[cl]["arms"][(sc, "")]
            m = {a: M(cl, sc, a) for a in ARMS}
            # the stress test holds headline-year GDP
            if not abs(m["stress"]["Gdp"]) <= sp.R4_TOL_PP:
                fail.append(f"stress-test GDP not held in {HEAD}: {sc} {cl}")
            # the main arm: GNI below GDP; wage falls; capital and the return rise
            if not m["tfp"]["Gni"] < m["tfp"]["Gdp"]:
                fail.append(f"'GNI gap below GDP gap' fails: {sc} {cl}")
            for a in ARMS:
                if not m[a]["Wage"] < 0:
                    fail.append(f"'the wage falls in every arm in {HEAD}' fails: {sc} {a} {cl}")
                if not (m[a]["Capital"] > 0 and m[a]["InterestBp"] > 0):
                    fail.append(f"'capital and the return rise' fails: {sc} {a} {cl}")
                if not m[a]["Labour"] < 0:
                    fail.append(f"'labour input is lower by {HEAD}' fails: {sc} {a} {cl}")
                m28 = M(cl, sc, a, SHOCK)
                if not (m28["Investment"] > 0 and m28["Labour"] > 0 and m28["Consumption"] < 0):
                    fail.append(f"'in {SHOCK} investment and hours rise, consumption falls' "
                                f"fails: {sc} {a} {cl}")
                # in the model debt/GDP is above the path in 2035 and 2036 in every arm; at the
                # OBR's repricing speed the gap is smaller (RepriceRatio{Min,Max}Pct) and is
                # below the path only in the main arm of UK high and the upper case
                lower = a == "tfp" and sc in ("uk_high", "korinek")
                for y in (LAST_FLOW, DEBT_RULE):
                    d, rp = debt_pp(arms[a], ref, y), repriced_debt_pp(arms[a], ref, y)
                    if not d > 0:
                        fail.append(f"'debt/GDP is higher by {y} in every arm' fails: {sc} {a} {cl}")
                    if not abs(repriced_debt_pp(arms[a], ref, y, full=True) - d) < 1e-9:
                        fail.append(f"the debt recursion does not reproduce the solve: {sc} {a} {cl} {y}")
                    if (rp < 0) != lower:
                        fail.append(f"'at the OBR's speed debt/GDP is below the path only in the main arm "
                                    f"of UK high and the upper case' fails: {sc} {a} {cl} {y} ({rp:+.2f})")
                    if (cl, sc, a, y) == ("zk0", "uk_low", "tfp", LAST_FLOW) and not abs(rp) < 0.05:
                        fail.append(f"'UK low's repriced gap at the bound is close to zero' fails ({rp:+.3f})")
                    if not lower and not 0 < rp / d < 1:
                        fail.append(f"'the rise is smaller but still a rise at the OBR's speed' "
                                    f"fails: {sc} {a} {cl} {y} ({rp / d:.2f})")
            # the wage level (the stationary wage re-trended at the run's own growth rate):
            # UK central, every arm: rises every year; main arm: rises every year at 0.1, and
            # over the window at 0, where UK high and the upper case are flat in the shock year
            pay = {a: pay_growth(arms[a])[1:ix(HEAD) + 1] for a in ARMS}
            if sc == "uk_central" and not all(x > 0 for a in ARMS for x in pay[a]):
                fail.append(f"'UK central's wage level rises every year in every arm' fails: {cl}")
            if cl == "zk0.1" and not min(pay["tfp"]) > 0:
                fail.append(f"'the main arm's wage level rises every year at 0.1' fails: {sc}")
            if not (sum(pay["tfp"]) > 0 and min(pay["tfp"][1:]) > 0):
                fail.append(f"'the main arm's wage level rises over the window' fails: {sc} {cl}")
            if cl == "zk0" and (abs(pay["tfp"][0]) < 0.05) != (sc in ("uk_high", "korinek")):
                fail.append(f"'at 0 the wage level is flat in {SHOCK} in UK high and the upper case' fails: {sc}")
            for a in ("zfixed", "stress"):
                lower = math.prod(1 + x / 100 for x in pay[a]) < 1
                if lower != (sc == "korinek" or (sc == "uk_high" and (a, cl) != ("zfixed", "zk0.1"))):
                    fail.append(f"'which no-gain arms have a lower wage level in {HEAD}' fails: {sc} {a} {cl}")
            if not m["tfp"]["Gni"] > max(m["zfixed"]["Gni"], m["stress"]["Gni"]):
                fail.append(f"'the two other arms bound the main arm's GNI from below' fails: {sc} {cl}")
            if not m["tfp"]["Gdp"] > m["zfixed"]["Gdp"]:
                fail.append(f"'the main arm's GDP exceeds technology-unchanged' fails: {sc} {cl}")
            # stress test needs output at fixed inputs to fall at 0.1, rise a little at 0
            z = arms["stress"]["Z_terminal"] / arms["zfixed"]["Z_terminal"] - 1
            if cl == "zk0.1" and not z < 0:
                fail.append(f"'stress test needs output at fixed inputs to fall at 0.1' fails: {sc}")
            if cl == "zk0" and not 0 < z < 0.001:
                fail.append(f"'stress test needs a small rise at the bound' fails: {sc} ({z:.5f})")
            if cl == "zk0" and not m["zfixed"]["Gdp"] < 0:
                fail.append(f"'technology-unchanged GDP is slightly below the path at 0' fails: {sc}")
            if cl == "zk0.1" and not m["zfixed"]["Gdp"] > 0:
                fail.append(f"'technology-unchanged GDP is above the path at 0.1' fails: {sc}")
            if cl == "zk0" and not max(abs(m["zfixed"][k] - m["stress"][k])
                                        for k in ("Gdp", "Gni", "Wage", "Consumption")) < 0.1:
                fail.append(f"'the two no-gain arms nearly coincide at the bound' fails: {sc}")
            # tax/GDP: falls in every arm and every year at 0.1
            if cl == "zk0.1":
                for a in ARMS:
                    if not all(tax_pp(arms[a], ref, y) < 0 for y in range(SHOCK, LAST_FLOW + 1)):
                        fail.append(f"'tax/GDP falls in every arm and year at 0.1' fails: {sc} {a}")
                tpp = m["stress"]["TaxGdpPp"] / grid[sc]["labour_share_fall_pp"]
                if not -OBR_TAX_PER_PP[0] < tpp < -0.6 * OBR_TAX_PER_PP[0]:
                    fail.append(f"'stress-test tax/GDP per pp is below the OBR's but over 60% "
                                f"of 0.19' fails: {sc} ({tpp:.3f})")
                if not m["tfp"]["DebtPp"] < 0:
                    fail.append(f"'main-arm debt/GDP is lower in {HEAD} at 0.1' fails: {sc}")
            # NNI below GNI in levels (main arm)
            dn = s_(arms["tfp"], "NNI", HEAD) - s_(ref, "NNI", HEAD)
            dg = s_(arms["tfp"], "GNI", HEAD) - s_(ref, "GNI", HEAD)
            if not dn < dg:
                fail.append(f"'NNI rises by less than GNI in levels' fails: {sc} {cl}")
            # consumption below the path while GNI is above it (main arm)
            if sc != "korinek" and not (m["tfp"]["Consumption"] < 0 < m["tfp"]["Gni"]):
                fail.append(f"'consumption falls while GNI rises in {HEAD}' fails: {sc} {cl}")
    # Korinek at 0.1: consumption is above the path by the headline year (the exception)
    if not M("zk0.1", "korinek", "tfp")["Consumption"] > 0:
        fail.append("'Korinek's main-arm consumption is above the path at 0.1 in the headline year' fails")
    if not M("zk0", "korinek", "tfp")["Consumption"] < 0:
        fail.append("'Korinek's main-arm consumption is below the path at 0 in the headline year' fails")
    # UK central main arm: consumption below the path in every year to 2035 at 0.1
    ref, rec = R["zk0.1"]["ref"], R["zk0.1"]["arms"][("uk_central", "")]["tfp"]
    if not all(pct(rec, ref, "C", y) < 0 < pct(rec, ref, "GNI", y) for y in range(SHOCK, LAST_FLOW + 1)):
        fail.append(f"'UK central consumption below, GNI above, {SHOCK}-{LAST_FLOW}' fails")
    if not all(pct(rec, ref, "w", y) < 0 for y in range(SHOCK, LAST_FLOW + 1)):
        fail.append(f"'UK central wage below the path to {LAST_FLOW}' fails")
    # tax/GDP at the bound: rises for Korinek main; UK central main ~0 in the headline year, positive later
    for sc in ("uk_high", "korinek"):
        if not M("zk0", sc, "tfp")["TaxGdpPp"] > 0:
            fail.append(f"'tax/GDP rises for UK high and Korinek at the bound' fails: {sc}")
    if not -0.02 < M("zk0", "uk_low", "tfp")["TaxGdpPp"] < 0:
        fail.append("'UK low main tax/GDP is about zero, slightly negative, at the bound' fails")
    u0 = M("zk0", "uk_central", "tfp")["TaxGdpPp"]
    if not -0.02 < u0 < 0:
        fail.append(f"'UK central main tax/GDP is about zero, slightly negative, at the bound' fails ({u0:.3f})")
    if not v["UkCentralMainTaxFirstPosBound"].isdigit():
        fail.append("'UK central main tax/GDP turns positive at the bound' fails")
    if any(v[f"{SCEN[sc]}MainTaxFirstPosCentral"] != "never" for sc in SCEN):
        fail.append("'no main arm's tax/GDP turns positive at 0.1' fails")
    # monotonic in shock size at 0.1, main arm
    order = ("uk_low", "uk_central", "uk_high", "korinek")
    for k in ("Gdp", "Gni", "Capital", "InterestBp"):
        xs = [M("zk0.1", sc, "tfp")[k] for sc in order]
        if not all(a < b for a, b in zip(xs, xs[1:])):
            fail.append(f"'main-arm {k} rises with the shock size' fails: {xs}")
    if not abs(M("zk0.1", "uk_central", "tfp")["Wage"] - M("zk0.1", "uk_high", "tfp")["Wage"]) < 0.05:
        fail.append("'UK central's wage falls as far as UK high's' fails")
    if not M("zk0.1", "korinek", "tfp")["Wage"] > M("zk0.1", "uk_central", "tfp")["Wage"]:
        fail.append("'Korinek's main-arm wage falls less than UK central's' fails")
    # GNI moves less with the closure than GDP; capital smaller and r larger at 0
    for sc in ("uk_central", "korinek"):
        a, b = M("zk0.1", sc, "tfp"), M("zk0", sc, "tfp")
        if not abs(a["Gni"] - b["Gni"]) < abs(a["Gdp"] - b["Gdp"]):
            fail.append(f"'GNI moves less with the closure than GDP' fails: {sc}")
        if not (b["Capital"] < a["Capital"] and b["InterestBp"] > a["InterestBp"]):
            fail.append(f"'less capital and a larger rise in r at the bound' fails: {sc}")
        if not (b["Gdp"] < a["Gdp"]):
            fail.append(f"'GDP gap smaller at the bound' fails: {sc}")
    # closure re-check (docs/closure_choice.md): baseline pays 1-2% of GDP abroad
    pa = float(v["PaidAbroadBaseCentral"])
    if not 1.0 <= pa <= 2.0:
        fail.append(f"'the central baseline pays 1-2% of GDP abroad' fails ({pa})")
    fs = float(v["UkCentralForeignShareExtraKCentral"])
    if not 65 <= fs <= 85:
        fail.append(f"'about three-quarters of the extra capital is foreign-owned' fails ({fs})")
    if not float(v["UkCentralForeignShareExtraKBound"]) == 0:
        fail.append("'no extra capital is foreign-owned at the bound' fails")
    # IMF: with capital supplied at an unchanged return, both GDP figures lie within the
    # IMF's year-4 to year-5 output range
    for e in (float(v["ElasticBoundGdpPct"]), float(v["ElasticBoundGdpOwnLPct"])):
        if not IMF_OUTPUT_Y4_PCT <= e <= IMF_OUTPUT_Y5_PCT:
            fail.append(f"'both lie within the IMF's year-4 to year-5 range' fails ({e})")
    g = M("zk0.1", "uk_central", "tfp")["Gdp"]
    if not 0.25 < g / IMF_OUTPUT_Y4_PCT < 0.45:
        fail.append(f"'about a third of the IMF's output effect' fails ({g / IMF_OUTPUT_Y4_PCT:.2f})")
    # Korinek: GDP and capital below their figures at both closures
    A = scen.ANTHROPIC_SUBSTANTIAL
    for cl in CLOSURES:
        m = M(cl, "korinek", "tfp")
        if not (m["Gdp"] < A["gdp_above_no_ai_pct"] and m["Capital"] < A["capital_stock_pct"]):
            fail.append(f"'GDP and capital rise by less than in Korinek et al.' fails at {cl}")
    # tax wedge and NICs as stated
    for cw in ("Central", "Bound"):
        w_ = float(v[f"EffWedgePp{cw}"])
        if not 12 <= w_ <= 16:
            fail.append(f"'the labour-capital wedge is about 14pp' fails at {cw} ({w_})")
        if not w_ < OBR_WEDGE_PP[0]:
            fail.append("'the wedge is below the OBR's' fails")
    nic = float(v["NicsEmployerOnLabourCostPct"])
    if not 10 <= nic <= 12:
        fail.append(f"'PolicyEngine-UK employer NICs are about 11%' fails ({nic})")
    # --- results section, stated in words ---------------------------------------
    for cl in CLOSURES:
        ref = R[cl]["ref"]
        for sc in solved(cl):
            arms = R[cl]["arms"][(sc, "")]
            mm, ms = M(cl, sc, "tfp"), M(cl, sc, "stress")
            if cl == "zk0.1" and not ms["Gni"] < 0:
                fail.append(f"'stress-test GNI is below the path at 0.1' fails: {sc}")
            if not ms["Wage"] < mm["Wage"]:
                fail.append(f"'the stress-test wage falls further than the main arm's' fails: {sc} {cl}")
            # G rises with GDP and takes part, not all, of the GNI gain (main arm)
            dG = s_(arms["tfp"], "G", HEAD) - s_(ref, "G", HEAD)
            dGNI = s_(arms["tfp"], "GNI", HEAD) - s_(ref, "GNI", HEAD)
            if not 0 < dG < dGNI:
                fail.append(f"'government consumption takes part of the GNI gain' fails: {sc} {cl}")
            # stress-test GDP drift after the headline year: below at 0.1, above at 0
            d35 = pct(arms["stress"], ref, "Y", LAST_FLOW)
            if (cl == "zk0.1" and not d35 < 0) or (cl == "zk0" and not d35 > 0):
                fail.append(f"'stress-test GDP drifts below (0.1) / above (0) after {HEAD}' fails: {sc} {cl}")
    # NNI moves less with the closure than GNI (UK central main arm)
    a, b = M("zk0.1", "uk_central", "tfp"), M("zk0", "uk_central", "tfp")
    if not abs(a["Nni"] - b["Nni"]) < abs(a["Gni"] - b["Gni"]):
        fail.append("'NNI moves less with the closure than GNI' fails")
    # wage: UK central has the lowest TFP-to-share ratio and the worst wage per unit of GDP
    ratio = {sc: grid[sc]["tfp_gain"] * 100 / grid[sc]["labour_share_fall_pp"] for sc in SCEN}
    if min(ratio, key=ratio.get) != "uk_central":
        fail.append("'UK central has the lowest productivity-to-share ratio' fails")
    wpg = {sc: M("zk0.1", sc, "tfp")["Wage"] / M("zk0.1", sc, "tfp")["Gdp"] for sc in SCEN}
    if min(wpg, key=wpg.get) != "uk_central":
        fail.append("'per unit of GDP, UK central is the least favourable for wages' fails")
    # stress-test tax per pp: UK low smallest, Korinek largest; within the stated range
    tpp = {sc: -M("zk0.1", sc, "stress")["TaxGdpPp"] / grid[sc]["labour_share_fall_pp"] for sc in SCEN}
    if not (min(tpp, key=tpp.get) == "uk_low" and max(tpp, key=tpp.get) == "korinek"):
        fail.append(f"'stress-test tax per pp ranges from UK low to Korinek' fails: {tpp}")
    # Korinek main arm at the bound: signs of the tax bases, and positive every year from first
    ref0, rk = R["zk0"]["ref"], R["zk0"]["arms"][("korinek", "")]["tfp"]
    for k, sgn in (("KorinekMainBoundTaxPayroll", -1), ("KorinekMainBoundTaxConsumption", -1),
                   ("KorinekMainBoundTaxIncome", 1), ("KorinekMainBoundTaxBusiness", 1),
                   ("KorinekMainBoundHhCapIncPp", 1)):
        if not v[k + "Dir"] == ("above" if sgn > 0 else "below"):
            fail.append(f"'{k} has the stated sign' fails")
    for sc in SCEN:
        key = f"{SCEN[sc]}MainTaxFirstPosBound"
        r_ = R["zk0"]["arms"][(sc, "")]["tfp"]
        y0 = int(v[key])
        if not all(tax_pp(r_, ref0, y) > 0 for y in range(y0, LAST_FLOW + 1)):
            fail.append(f"'tax/GDP positive in every year from {y0} at the bound' fails: {sc}")
    # debt, main arm at 0.1: negative in the headline year and positive by 2036 in every scenario
    for sc in SCEN:
        r_ = R["zk0.1"]["arms"][(sc, "")]["tfp"]
        if r_ is not None and not (debt_pp(r_, R["zk0.1"]["ref"], HEAD) < 0 < debt_pp(r_, R["zk0.1"]["ref"], LAST_FLOW)):
            fail.append(f"'main-arm debt gap negative in {HEAD}, positive by {LAST_FLOW}' fails: {sc}")
    # UK central first; the others later
    if not all(int(v[f"{SCEN[sc]}MainDebtFirstPosCentral"]) >= int(v["UkCentralMainDebtFirstPosCentral"])
               for sc in ("uk_high", "korinek")):
        fail.append("'debt turns positive later in UK high and the upper case' fails")
    if v["UkLowMainDebtFirstPosCentral"] != v["UkCentralMainDebtFirstPosCentral"]:
        fail.append("'debt turns positive in the same year in UK low and UK central' fails")
    # UK central by base: "lower, but by less than the payroll tax, and higher at the bound"
    if not (v["UkCentralMainTaxIncomeCentralDir"] == "below" and v["UkCentralMainTaxIncomeBoundDir"] == "above"
            and float(v["UkCentralMainTaxIncomeCentralAbs"]) < float(v["UkCentralMainTaxPayrollCentralAbs"])):
        fail.append("'UK central's income-tax function: lower by less than payroll, higher at the bound' fails")
    # the wedge on the net base has the other sign
    if not float(v["EffCapitalNetPctCentral"]) > float(v["EffLabourPctCentral"]):
        fail.append("'on the net base capital is taxed above labour' fails")
    # Korinek bound: the parts named in the text sum to the total
    parts = sum(float(v[k + "Abs"]) * (1 if v[k + "Dir"] == "above" else -1) for k in (
        "KorinekMainBoundTaxPayroll", "KorinekMainBoundTaxIncome", "KorinekMainBoundTaxBusiness",
        "KorinekMainBoundTaxConsumption", "KorinekMainBoundTaxOther"))
    if abs(parts - float(v["KorinekMainTaxGdpPpBoundAbs"])) > 0.011:
        fail.append(f"'the Korinek bound tax parts sum to the total' fails ({parts:.3f})")
    if not (v["KorinekMainBoundTaxOtherDir"] == "below"):
        fail.append("'wealth and bequest taxes take less' fails")
    # debt: UK central main arm at 0.1 turns positive and rises every year to 2036
    ref, rec = R["zk0.1"]["ref"], R["zk0.1"]["arms"][("uk_central", "")]["tfp"]
    y0 = int(v["UkCentralMainDebtFirstPosCentral"])
    dd = [debt_pp(rec, ref, y) for y in range(y0, DEBT_RULE + 1)]
    if not all(x2 > x1 for x1, x2 in zip(dd, dd[1:])):
        fail.append("'UK central main-arm debt gap rises every year after it turns positive' fails")
    # investment: high while the ramp runs, drops in the headline year (UK central main, 0.1)
    inv = {y: pct(rec, ref, "I", y) for y in range(SHOCK, HEAD + 1)}
    if not all(inv[y] > inv[HEAD] for y in range(SHOCK, HEAD)):
        fail.append("'investment drops in the headline year when the ramp ends' fails")
    # capital-supply elasticity in the headline year, main arm: below 1 (the lowest value in
    # Korinek et al.'s Table 5) in every scenario at both closures
    for cl, (cw, _) in CLOSURES.items():
        es = []
        for sc in SCEN:
            d = json.loads((OUTDIR / cl / f"{sc}_share_shift_tfp_ramp.sanity.json").read_text())
            es.append(d["diagnostics"]["capital_supply_elasticity"][str(HEAD)]["elasticity"])
        v.put(f"ElasticityMin{cw}", min(es), "{:.2f}")
        v.put(f"ElasticityMax{cw}", max(es), "{:.2f}")
        if not max(es) < 1:
            fail.append(f"'the capital-supply elasticity is below 1 in {HEAD}' fails at {cl}")
    # methodology: saving shares near the published coefficients
    if not 0.25 <= float(v["UkCentralSavingShareCentral"]) <= 0.45:
        fail.append("'the central saving share is close to the EU's 0.36' fails")
    if not 0.75 <= float(v["UkCentralSavingShareBound"]) <= 0.95:
        fail.append("'the bound saving share is close to 0.89' fails")
    # the realised technology gain at headline-year inputs falls a little short of each target (A11)
    shorts = []
    for sc in SCEN:
        r_ = R["zk0.1"]["arms"][(sc, "")]["tfp"]
        ref = R["zk0.1"]["ref"]
        K0, L0 = s_(ref, "K", HEAD), s_(ref, "L", HEAD)
        g1 = r_["gamma_terminal"]
        tech = r_["Z_terminal"] * K0 ** g1 * L0 ** (1 - g1) / (K0 ** G0 * L0 ** (1 - G0)) - 1
        short = 1 - tech / grid[sc]["tfp_gain"]
        shorts.append(short)
        if not 0 < short < 0.1:
            fail.append(f"'the gain at {HEAD} inputs is a little short of the target' fails: {sc} ({short:.3f})")
    v.put("RealisedShortMinPct", 100 * min(shorts), "{:.0f}")
    v.put("RealisedShortMaxPct", 100 * max(shorts), "{:.0f}")

    # the rise at the OBR's speed as a share of the solve's, over the cells where it stays a rise
    ratios = [repriced_debt_pp(r, R[cl]["ref"], y) / debt_pp(r, R[cl]["ref"], y)
              for y in (LAST_FLOW, DEBT_RULE) for cl in CLOSURES for sc in solved(cl)
              for a, r in R[cl]["arms"][(sc, "")].items()
              if not (a == "tfp" and sc in ("uk_high", "korinek"))]
    v.put("RepriceRatioMinPct", 100 * min(ratios), "{:.0f}")
    v.put("RepriceRatioMaxPct", 100 * max(ratios), "{:.0f}")
    phi = bdd.obr_passthrough(DEBT_RULE - SHOCK)
    v.put("ObrPassFirstPct", 100 * phi[0], "{:.0f}")
    v.put("ObrPassSixthPct", 100 * phi[5], "{:.0f}")

    # the 2036 guard: only debt/GDP may be quoted in the debt rule's first year
    bad = [k for k in v if re.search(r"Rule(Central|Bound|Half)?(Short|Abs|Dir|Verb)?$", k)
           and "Debt" not in k]
    if bad:
        fail.append(f"non-debt macros quote {DEBT_RULE}: {bad[:5]}")
    if fail:
        raise ResultsError("claims in the text no longer hold:\n  " + "\n  ".join(fail))



def check_cohort_claims(R: dict, CR: dict, v: Values) -> None:
    """Sentences of the incidence section stated in words."""
    fail = []
    for cl, (cw, _) in CLOSURES.items():
        X = CR[cl]
        par, b = X["par"], X["b"]
        aw, gw = cwf.alive_weights(par), cwf.group_weights(par)
        ref = R[cl]["ref"]
        avg = {k: cwf.averages(par, X["R"][k]) for k in X["labels"]}
        alive0 = aw > 0
        for a in ARMS:
            # debt-neutral transfers: above the path in the shock year, below it every year after to 2035
            rec_ = R[cl]["arms"][("uk_central", "dn")][a]
            if rec_ is not None and not (pct(rec_, ref, "TR", SHOCK) > 0 and all(
                    pct(rec_, ref, "TR", y) < 0 for y in range(SHOCK + 1, LAST_FLOW + 1))):
                fail.append(f"'debt-neutral transfers higher in {SHOCK}, lower {SHOCK + 1}-{LAST_FLOW}' fails: {a} {cl}")
            # debt-neutral: aggregate consumption below the path every year from the shock to 2035
            rec = R[cl]["arms"][("uk_central", "dn")][a]
            if rec is None or not all(pct(rec, ref, "C", y) < 0 for y in range(SHOCK, LAST_FLOW + 1)):
                fail.append(f"'debt-neutral C below the path every year {SHOCK}-{LAST_FLOW}' fails: {a} {cl}")
            for var in ("dn", ""):
                k = (var, a)
                # bottom group gains more than the top 1% on average, alive in the shock year
                if not avg[k]["alive_by_group"][0] > avg[k]["alive_by_group"][6]:
                    fail.append(f"'bottom 25% above top 1%' fails: {k} {cl}")
                # bequests are the largest part, then leisure (alive average)
                pp = X["parts"][k]
                if not pp["bequests"]["all"] > pp["leisure"]["all"] > 0:
                    fail.append(f"'bequest part largest, leisure positive' fails: {k} {cl}")
                if not pp["consumption"]["all"] < pp["bequests"]["all"]:
                    fail.append(f"'consumption part below bequest part' fails: {k} {cl}")
            # debt-neutral lowers the alive average in every arm
            if not avg[("dn", a)]["alive_all"] < avg[("", a)]["alive_all"]:
                fail.append(f"'debt-neutral below the common rule' fails: {a} {cl}")
        # main arm, debt-neutral: positive average, consumption part small and positive
        m = ("dn", "tfp")
        if not avg[m]["alive_all"] > 0:
            fail.append(f"'main-arm debt-neutral average gain' fails: {cl}")
        if not 0 < X["parts"][m]["consumption"]["all"] < 0.2:
            fail.append(f"'main-arm consumption part small and positive' fails: {cl}")
        # its few losers are young and high-earning: the top 1% only at 0.1, the top 20% at 0
        lost = (X["R"][m] < 0) & alive0[:, None]
        if not lost.any() or lost[:, :6 if cl == "zk0.1" else 4].any():
            fail.append(f"'the main arm's losers are in the top groups only' fails: {cl}")
        else:
            v.put(f"CohMainDn{cw}OldestLoserAge", SHOCK - int(b[lost.any(axis=1)].min()), "{:.0f}")
            if not int(v[f"CohMainDn{cw}OldestLoserAge"]) < 30:
                fail.append(f"'the main arm's losers are under 30' fails: {cl}")
        # consumption-only measure exceeds the joint one, main arm
        if not float(aw @ X["Rc"][m] @ gw) > avg[m]["alive_all"]:
            fail.append(f"'consumption-only exceeds joint' fails: {cl}")
        # main arm: gain rises with age up to the 60s, falls for the oldest
        allg = X["R"][m] @ gw
        alive = aw > 0
        peak = SHOCK - int(b[np.argmax(np.where(alive, allg, -np.inf))])
        if not 55 <= peak <= 75:
            fail.append(f"'the gain peaks for those in their 60s in {SHOCK}' fails: {cl} ({peak})")
        # the C gap turns positive in the main arm in the late 2030s
        fc = cwf.first_c_above(cl, m)
        if fc is None or not 2036 <= fc <= 2040:
            fail.append(f"'main-arm consumption above the path from the late 2030s' fails: {cl} ({fc})")
        # labour is a smaller share of income for the bottom group
        P = X["profile"]
        if not P["labour"][0] < P["labour"][6]:
            fail.append(f"'labour share of income lower for the bottom group' fails: {cl}")
        if not P["transfers"][0] > P["transfers"][6]:
            fail.append(f"'transfers a larger share for the bottom group' fails: {cl}")
        # wealth per head is spread more evenly than earnings
        rw = P["wealth_share"][6] / P["earnings_share"][6]
        if not rw < 1:
            fail.append(f"'top 1% hold a smaller share of wealth than of earnings' fails: {cl}")
        if not X["wealth"]["top_tenth_pct"] < ONS_WEALTH_TOP_TENTH:
            fail.append(f"'model wealth less concentrated at the top than ONS' fails: {cl}")
        # debt-neutral transfer change costs the bottom group more (age 45, main arm)
        ia = cwf.income_accounts(cl, m)
        s45 = COH_INCOME_AGE - cwf.FIRST_AGE
        if not ia["transfers"][s45, 0] < ia["transfers"][s45, 6] < 0:
            fail.append(f"'lower transfers cost the bottom group more' fails: {cl}")
        if not ia["labour"][s45, 0] > ia["labour"][s45, 6]:
            fail.append(f"'the wage fall costs the top 1% more' fails: {cl}")
        # fill sensitivity small over the charted cohorts
        if not float(v[f"CohFillMaxPp{cw}"]) < 0.1:
            fail.append(f"'the fill moves no charted cohort by 0.1pp' fails: {cl}")
    # what the average rests on (PR #24 referee): sources, the no-bequest measure, the charge-back
    for cl, (cw, _) in CLOSURES.items():
        X = CR[cl]
        for k in X["labels"]:
            # joint and consumption-only measures agree in sign in every cell
            J, Co = X["R"][k], X["Rc"][k]
            if np.isnan(Co).any() or not (np.sign(J) == np.sign(Co)).all():
                fail.append(f"'the two measures have the same sign in every cohort and group' fails: {k} {cl}")
            src = X["rob"][k]["sources"]
            if not (src["capital"] > 0 > src["labour"]):
                fail.append(f"'capital income up, labour income down in every arm' fails: {k} {cl}")
        dn = {a: X["rob"][("dn", a)] for a in ARMS}
        rng = lambda f: max(f(x) for x in dn.values()) - min(f(x) for x in dn.values())
        if not rng(lambda x: x["sources"]["labour"]) > rng(lambda x: x["sources"]["capital"]):
            fail.append(f"'the arms differ mainly in how far the wage falls' fails: {cl}")
        m = dn["tfp"]
        sg = m["sources_by_group"]
        if not (sg["labour"][6] < sg["labour"][0] < 0 and sg["capital"][0] > 0 and sg["capital"][6] > 0):
            fail.append(f"'labour income falls more for the top 1%, capital rises for both' fails: {cl}")
        if not m["no_bequest_avg"] > 0 or not min(m["charged"]["joint_avg"]) > 0:
            fail.append(f"'main arm positive without bequests and with the cost charged' fails: {cl}")
        if not (0 < m["no_bequest_avg"] < m["joint_avg"]):
            fail.append(f"'the no-bequest average is below the joint one' fails: {cl}")
        gm, gst = dn["tfp"]["charged"]["g_shortfall"], dn["stress"]["charged"]["g_shortfall"]
        if not (gm["ss_pct_gdp"] < 0 and gst["ss_pct_gdp"] < 0 and abs(gm["ss_pct_c"]) <= abs(gst["ss_pct_c"])):
            fail.append(f"'G below its GDP share in the steady state, main arm least' fails: {cl}")
        # 'adults aged up to about N lose on average once the cost is charged': every age 20..N
        par = X["par"]
        for f in cwf.FILL_PATHS:
            lam = cwf.chargeback(cl, ("dn", "tfp"), f)["joint"]
            old_ = cwf.oldest_losing_on_average(par, lam)
            aw_, gw_ = cwf.alive_weights(par), cwf.group_weights(par)
            ages_ = SHOCK - X["b"]
            mm = (aw_ > 0) & (ages_ <= (old_ or 0))
            if old_ is None or not ((lam[mm] @ gw_) < 0).all():
                fail.append(f"'once the cost is charged, every age up to {old_} loses on average' fails: {cl} {f}")
    X = CR["zk0.1"]
    m = X["rob"][("dn", "tfp")]
    # 'without both ... ': the text now quotes the solve to the horizon by macro; it only
    # needs the average to stay a gain smaller than the as-solved no-bequest average
    if cwf.dnfull_ready("zk0.1"):
        dm = cwf.dnfull_measures("zk0.1", "matched")
        if not all(0 < dm[f]["no_bequest_avg"] < m["no_bequest_avg"] for f in cwf.FILL_PATHS):
            fail.append("'without both features the average is smaller' fails")
    if not abs(m["sources"]["total"] - float(cwf.alive_weights(X["par"]) @ X["Rc"][("dn", "tfp")]
                                              @ cwf.group_weights(X["par"]))) < 0.3:
        fail.append("'the lifetime income total is close to the consumption-only measure' fails")
    # stress test, debt-neutral, central closure: a small loss on average, young lose in every group
    s = ("dn", "stress")
    if not -0.25 < cwf.averages(X["par"], X["R"][s])["alive_all"] < 0:
        fail.append("'the stress test averages a small loss at 0.1' fails")
    if X["rob"][s]["all_lose_up_to_age"] != int(v["CohStressDnCentralAllLoseUpToAge"]):
        fail.append("'every group aged N or younger loses in the stress test' is not contiguous from 20")
    if not v["CohStressDnCentralAllLoseUpToAge"].isdigit() or int(v["CohStressDnCentralAllLoseUpToAge"]) < 35:
        fail.append("'in the stress test every group aged 35 or under loses' fails")
    ages = SHOCK - X["b"]
    old = (ages >= 65) & (ages <= 99)
    if not (X["R"][s][old] > 0).all():
        fail.append("'in the stress test everyone 65 and over gains' fails")
    # the stress-test rank flips are one run of birth years (the text gives first, last and size)
    lam = X["R"][s]
    flip = lam[:, 0] <= lam[:, 6]
    fy = np.sort(X["b"][flip])
    if len(fy) and not (np.diff(fy) == 1).all():
        fail.append("'the ranking flips for cohorts born first--last' fails: not contiguous")
    # technology unchanged: losers are the younger and higher-earning
    f = X["R"][("dn", "zfixed")]
    aw = cwf.alive_weights(X["par"])
    lose_g = aw @ (f < 0)
    if not (lose_g[0] < lose_g[6] and all(a <= b_ for a, b_ in zip(lose_g, lose_g[1:]))):
        fail.append(f"'technology unchanged: losers concentrated in higher groups' fails: {lose_g}")
    if not ages[(f < 0).any(axis=1) & (aw > 0)].max() < 50:
        fail.append("'technology unchanged: only younger adults lose' fails")
    # at the bound the stress test still gives an average gain
    if not cwf.averages(CR["zk0"]["par"], CR["zk0"]["R"][s])["alive_all"] > 0:
        fail.append("'the stress test averages a gain at the bound' fails")
    # the solve to the horizon replaces the first-order charge for the main arm; against the
    # usual continuation, whose G leaves its GDP share from 2036, it would not be like for like
    if cwf.dnfull_comparable("zk0.1"):
        fail.append("'the usual path moves its own consolidation onto G from 2036' fails: the text "
                    "gives that as the reason for the matched reference")
    if any(m[f]["oldest_losing_on_average"] is None or m[f]["joint_losing_pct"] >= m[f]["no_bequest_losing_pct"]
           for m in [cwf.dnfull_measures("zk0.1", "matched", a) for a in cwf.DNFULL_LABELS]
           for f in cwf.FILL_PATHS):
        fail.append("'in the solve to the horizon more adults lose if bequests are not valued' fails")
    # technology unchanged to the horizon: an average gain with bequests valued and an average
    # loss without; more adults lose than in the main arm; the first-order shares are higher
    zf, mn = (cwf.dnfull_measures("zk0.1", "matched", a) for a in ("zfixed", "tfp"))
    ch = X["rob"][("dn", "zfixed")]["charged"]
    for f_ in cwf.FILL_PATHS:
        z_ = zf[f_]
        if not z_["no_bequest_avg"] < 0 < z_["joint_avg"]:
            fail.append("'technology unchanged to the horizon: gain with bequests valued, loss without' fails")
        if not all(z_[k] > mn[f_][k] for k in ("joint_losing_pct", "no_bequest_losing_pct")):
            fail.append("'more adults lose with technology unchanged than in the main arm' fails")
        if not all(min(ch[k]) > z_[k] for k in ("joint_losing_pct", "no_bequest_losing_pct")):
            fail.append("'the first-order shares were somewhat higher than the solve' fails")
    # 'in the stress test it changes the sign of the average' (central closure)
    Xs = CR["zk0.1"]
    a_c = cwf.averages(Xs["par"], Xs["R"][("", "stress")])["alive_all"]
    a_d = cwf.averages(Xs["par"], Xs["R"][("dn", "stress")])["alive_all"]
    if not (a_c > 0 > a_d):
        fail.append(f"'debt-neutral transfers change the sign of the stress-test average' fails ({a_c:+.2f}, {a_d:+.2f})")
    if not cwf.losing_pct(X["par"], X["R"][("dn", "tfp")]) < 1:
        fail.append("'fewer than 1 per cent of adults lose in the main arm at 0.1' fails")
    # 'capital income rises by about the same in both' (bottom 25% and top 1%, main arm, dn, central)
    if not abs(float(v["CohMainDnCentralSrcCapBottomAbs"]) - float(v["CohMainDnCentralSrcCapTopOneAbs"])) <= 0.05:
        fail.append("'capital income rises by about the same in the bottom and top groups' fails")
    # the upper case (Korinek), debt-neutral transfers
    for cl_, (cw_, _) in CLOSURES.items():
        Xc, K = CR[cl_], CR[cl_]["kor"]
        par_ = Xc["par"]
        alive_ = cwf.alive_weights(par_) > 0
        if not K["R"][("dn", "tfp")][alive_].min() > 0:
            fail.append(f"'Korinek main arm: every cohort and group alive in {SHOCK} gains' fails: {cl_}")
        for a in ARMS:
            g = cwf.averages(par_, K["R"][("dn", a)])["alive_by_group"]
            if not g[0] > g[6]:
                fail.append(f"'Korinek: bottom 25% gain more than the top 1% on average' fails: {cl_} {a}")
            if a != "tfp" and min(cwf.losing_pct(par_, l)
                                   for l in (K["R"][("dn", a)], K["Rss"][("dn", a)])) == 0:
                fail.append(f"'Korinek {a}: some adults lose' fails: {cl_}")
        if cl_ == "zk0.1":
            la = cwf.all_lose_up_to_age(par_, K["R"][("dn", "stress")])
            if la is None or str(la) != v["CohKorStressDnCentralAllLoseUpToAge"]:
                fail.append("'Korinek stress test: every group aged ... or younger loses' fails")
            for a in ARMS:
                uk = abs(cwf.g_shortfall(cl_, ("dn", a))["ss_pct_gdp"])
                ko = abs(K["gshort"][("dn", a)]["ss_pct_gdp"])
                if not ko > uk:
                    fail.append(f"'Korinek's uncharged cost is larger than UK central's' fails: {a}")
    left = [f.name for f in TEX if re.search(r"\\pend(ing)?\b", f.read_text())]
    if left:
        fail.append(f"every solve the text uses is in, but a pending marker is left in {left}")
    if fail:
        raise ResultsError("cohort claims in the text no longer hold:\n  " + "\n  ".join(fail))

def build() -> tuple[Values, list[str]]:
    R = load_all()
    v = Values()
    emit(v, R)
    check_claims(R, v)
    H = load_half()
    emit_half(v, R, H)
    emit_slower(v, R)
    emit_compare(v)
    check_half(R, H, v)
    CR = cohort_results()
    emit_cohorts(v, CR)
    emit_dnfull(v)
    emit_korinek(v, CR)
    check_cohort_claims(R, CR, v)
    sources = [f"baseline  {BASELINE_FILE.relative_to(ROOT)} (calibration, OBR comparison)"]
    for cl in CLOSURES:
        labs = sorted(r["label"] for x in R[cl]["arms"].values() for r in x.values() if r)
        sources.append(f"{cl}  {OUTREL}/{cl}/: continuation + " + ", ".join(labs))
    sources.append(f"{HALF[0]}  {OUTREL}/{HALF[0]}/: continuation + "
                   + ", ".join(sorted(r["label"] for x in H["arms"].values() for r in x.values())))
    sources.append("slower path  analysis/sensitivity/gy0.008/")
    sources.append("nics  analysis/nics/nics_2027.json")
    sources.append("cohorts  analysis/surprise2027/cohorts/<closure>/*.npz via paper/cohort_welfare.py")
    return v, sources


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--check", action="store_true",
                    help="write nothing; exit 1 if values_generated.tex is stale")
    args = ap.parse_args()
    v, sources = build()
    text = render(v, sources)
    if args.check:
        current = OUT.read_text() if OUT.exists() else ""
        strip = lambda s: "\n".join(l for l in s.splitlines() if not l.startswith("% generated"))
        if strip(current) != strip(text):
            print("values_generated.tex is stale; run python paper/make_values.py")
            return 1
        print(f"values_generated.tex is up to date ({len(v)} macros)")
        return 0
    OUT.write_text(text)
    print(f"wrote {OUT.relative_to(ROOT)} ({len(v)} macros)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
