"""Check that every figure the paper shares with the dashboard is the same number.

Reads the printed strings in paper/values_generated.tex and compares them with the
dashboard's data, dashboard/src/data/surprise2027.json and cohorts2027.json, at the
precision the paper prints.  The two are built by different scripts from the same solves,
so this is a check of one against the other; it imports neither.

surprise2027.json holds full precision, so the comparison there is exact.  cohorts2027.json
is rounded (to 3 or 4 decimals), so a printed 2-decimal figure can sit on a rounding tie;
it passes only if a value that rounds to the file's figure also rounds to the printed one,
and every such tie is listed.

The site re-trends the wage level at 1 + g_y and the paper at e^{g_y}; the site's growth rates are
converted to the paper's definition before the wage-level figures are compared.

Not checked here, because the site's data does not hold them: the 2035 repriced debt gap
(the site has 2036 only), the capital-supply elasticities, the tax-by-base split, income
sources by earnings group, the upper case's cohort results and the solution diagnostics.
Not checked although they could be derived from the site's data: figures read off single
cohorts (lowest value, peak age, ages at which every group gains, rank flips), differences
between fiscal rules, and the comparison with the 2028 set, which make_values.py computes
from the site's own two files.  make_values.py takes the rest from the solve records.

    python paper/check_site_values.py        # exit 1 on any mismatch
"""
from __future__ import annotations

import json
import math
import re
import sys
from decimal import ROUND_HALF_EVEN, ROUND_HALF_UP, Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dashboard" / "src" / "data"
SITE = json.loads((DATA / "surprise2027.json").read_text())
COH = json.loads((DATA / "cohorts2027.json").read_text())
PAPER = dict(re.findall(r"^\\newcommand\{\\gen(\w+)\}\{(.*)\}$",
                        (ROOT / "paper" / "values_generated.tex").read_text(), re.M))
TEXT = "\n".join(p.read_text() for p in [ROOT / "paper" / "main.tex",
                                         *sorted((ROOT / "paper" / "sections").glob("*.tex"))])
USED = set(re.findall(r"\\gen([A-Za-z]+)", TEXT))

SCEN = {"uk_low": "UkLow", "uk_central": "UkCentral", "uk_high": "UkHigh", "korinek": "Korinek"}
ARM = {"tfp": "Main", "tz": "Flat", "ss": "Stress"}
CLOS = {"zk0.1": "Central", "zk0": "Bound", "zk0.5": "Half"}
VARS = {"Gdp": "Y", "Gni": "GNI", "Nni": "NNI", "Wage": "w", "Consumption": "C", "Investment": "I",
        "Capital": "K", "Labour": "L", "TaxGdpPp": "tax_gdp_pp", "LabourSharePp": "labour_share_pp"}
YEAR = {y: i for i, y in enumerate(SITE["years"])}
SHOCK, HEAD, LATE, RULE = 2027, 2030, 2035, 2036

checked, bad, ties = set(), [], []


def number(s: str) -> Decimal:
    return Decimal(re.sub(r"[${}+]", "", s))


def compare(name: str, site: float, file_dp: int | None = None) -> None:
    """The macro's printed string against the site's value; file_dp: decimals the file keeps."""
    if name not in PAPER:
        bad.append(f"{name}: not in values_generated.tex")
        return
    checked.add(name)
    got = number(PAPER[name])
    unit = Decimal(1).scaleb(got.as_tuple().exponent)
    x = Decimal(repr(float(site)))
    if x.quantize(unit, ROUND_HALF_EVEN) == got:
        return
    if file_dp is not None:
        half = Decimal(5).scaleb(-file_dp - 1)
        if any((x + d).quantize(unit, r) == got for d in (-half, half)
               for r in (ROUND_HALF_UP, ROUND_HALF_EVEN)):
            ties.append(f"{name}: paper {got}, file {x}")
            return
    bad.append(f"{name}: paper {got}, site {x}")


def signed(name: str, site: float, file_dp: int | None = None) -> None:
    compare(name, site, file_dp)
    if name + "Abs" in PAPER:
        compare(name + "Abs", abs(site), file_dp)
    if name + "Short" in PAPER:
        compare(name + "Short", site, file_dp)
    if site != 0 and name + "Dir" in PAPER and PAPER[name + "Dir"] != ("above" if site > 0 else "below"):
        bad.append(f"{name}Dir: paper {PAPER[name + 'Dir']}, site {site}")


def cell(pre: str, c: dict, cw: str) -> None:
    g = c["gaps"]
    for name, var in VARS.items():
        if name == "LabourSharePp" and cw == "Half":
            continue                       # an input; the paper does not print it for 0.5
        signed(f"{pre}{name}{cw}", g[var][YEAR[HEAD]])
        for tag, y in (("Late", LATE), ("Shock", SHOCK)):
            if f"{pre}{name}{tag}{cw}" in PAPER:
                signed(f"{pre}{name}{tag}{cw}", g[var][YEAR[y]])
    signed(f"{pre}InterestBp{cw}", g["r_bp"][YEAR[HEAD]])
    for tag, y in (("", HEAD), ("Late", LATE), ("Rule", RULE)):
        signed(f"{pre}DebtPp{tag}{cw}", g["debt_gdp_pp"][YEAR[y]])
    signed(f"{pre}DebtRepricedRule{cw}", c["debt_gdp_pp_obr_repricing_late"])


def results() -> None:
    assert (SITE["surprise_year"], SITE["headline_year"], SITE["late_year"]) == (SHOCK, HEAD, RULE)
    for s in SITE["scenarios"]:
        compare(f"{SCEN[s['id']]}FallPp", s["labour_share_fall_pp"])
        compare(f"{SCEN[s['id']]}TfpPct", s["tfp_gain_pct"])
        compare(f"{SCEN[s['id']]}GammaTerminal", s["gamma_terminal"])
    for sc, sn in SCEN.items():
        for a, an in ARM.items():
            for cl in ("zk0.1", "zk0"):
                cell(sn + an, SITE["results"][sc][a][cl], CLOS[cl])
            cell(sn + an, SITE["sensitivity"]["zk0.5"]["results"][sc][a], "Half")
    for rule, suffix in (("debt_neutral", "Dn"), ("fixed_spending", "Fs")):
        for sc, arms in SITE["rules"][rule]["results"].items():
            for a, cls in arms.items():
                for cl, c in cls.items():
                    pre = f"{SCEN[sc]}{ARM[a]}{suffix}"
                    for name in ("Gdp", "Gni", "Consumption"):
                        signed(f"{pre}{name}{CLOS[cl]}", c["gaps"][VARS[name]][YEAR[HEAD]])
                    for tag, y in (("Late", LATE), ("Rule", RULE)):
                        signed(f"{pre}DebtPp{tag}{CLOS[cl]}", c["gaps"]["debt_gdp_pp"][YEAR[y]])
    # UK central's main arm by year
    c = SITE["results"]["uk_central"]["tfp"]["zk0.1"]["gaps"]
    for role, y in (("RampZero", 2026), ("Shock", 2027), ("ShockPlusOne", 2028),
                    ("ShockPlusTwo", 2029), ("Head", 2030), ("Late", 2035)):
        for name, var in (*((k, v) for k, v in VARS.items() if k[-2:] != "Pp" and k != "Nni"),
                          ("InterestBp", "r_bp"), ("DebtPp", "debt_gdp_pp")):
            compare(f"PathUkCentral{name}{role}", c[var][YEAR[y]])
    compare("PathUkCentralDebtPpRule", c["debt_gdp_pp"][YEAR[RULE]])
    half = SITE["sensitivity"]["zk0.5"]["results"]["uk_central"]["tfp"]["gaps"]
    for g, cw in ((c, "Central"), (half, "Half")):
        signed(f"UkCentralMainInvestmentShockPlusOne{cw}", g["I"][YEAR[2028]])
        signed(f"UkCentralMainInvestmentShockPlusTwo{cw}", g["I"][YEAR[2029]])
    wage = SITE["results"]["korinek"]["tfp"]["zk0.1"]["gaps"]["w"]
    compare("KorinekMainWageFirstPosCentral",
            next(y for y in range(SHOCK, LATE + 1) if wage[YEAR[y]] > 0))
    for cl in ("zk0.1", "zk0"):
        compare(f"UkCentralForeignShareExtraK{CLOS[cl]}",
                SITE["results"]["uk_central"]["tfp"][cl]["foreign_share_dK_2030"])
        ref = SITE["closures"][cl]
        rate = ref["reference_effective_tax_rates"]
        compare(f"EffWedgePp{CLOS[cl]}", rate["labour"] - rate["capital_gross"])
        for sc, sn in SCEN.items():
            g = SITE["results"][sc]["tfp"][cl]["gaps"]
            for name, var in (("Tax", "tax_gdp_pp"), ("Debt", "debt_gdp_pp")):
                up = [y for y in range(SHOCK, LATE + 1) if g[var][YEAR[y]] > 0]
                key = f"{sn}Main{name}FirstPos{CLOS[cl]}"
                checked.add(key)
                if PAPER.get(key) != (str(up[0]) if up else "never"):
                    bad.append(f"{key}: paper {PAPER.get(key)}, site {up[:1]}")
        for sc, sn in SCEN.items():
            drop = -SITE["results"][sc]["ss"][cl]["gaps"]["tax_gdp_pp"][YEAR[HEAD]]
            fall = -SITE["results"][sc]["ss"][cl]["gaps"]["labour_share_pp"][YEAR[HEAD]]
            if f"{sn}StressTaxPerPp{CLOS[cl]}" in PAPER:
                compare(f"{sn}StressTaxPerPp{CLOS[cl]}Abs", abs(drop / fall))
        # the site re-trends the wage at 1 + g_y, the paper at e^{g_y} (its equation 1)
        g_y = float(PAPER["GyAnnualPct"]) / 100
        retrend = math.exp(g_y) / (1 + g_y)
        growth = []
        for sc in SCEN:
            level = 1.0
            for x in SITE["results"][sc]["tfp"][cl]["pay_growth_pct"][1:YEAR[HEAD] + 1]:
                level *= (1 + x / 100) * retrend
            growth.append(100 * (level - 1))
        compare(f"UkCentralMainWageLevel{CLOS[cl]}", growth[1])
        compare(f"MainWageLevelMin{CLOS[cl]}", min(growth))
        compare(f"MainWageLevelMax{CLOS[cl]}", max(growth))
        compare(f"EffLabourPct{CLOS[cl]}", ref["reference_effective_tax_rates"]["labour"])
        compare(f"EffCapitalPct{CLOS[cl]}", ref["reference_effective_tax_rates"]["capital_gross"])
        compare(f"BaseDebtGdpHead{CLOS[cl]}", ref["reference_levels"]["debt_gdp"][YEAR[HEAD]])
        compare(f"BaseDebtGdpRule{CLOS[cl]}", ref["reference_levels"]["debt_gdp"][YEAR[RULE]])


def losing(name: str, pct: float) -> None:
    """Shares losing are printed whole; '$<$1' means above zero and rounding to zero."""
    if PAPER.get(name) == "$<$1":
        checked.add(name)
        if not 0 < pct < 0.5:
            bad.append(f"{name}: paper <1, site {pct}")
    else:
        compare(name, pct, 3)


def ends(name: str, pair: list) -> None:
    """A [low, high] pair, and the range as the paper prints it."""
    for x, end in zip(pair, ("Lo", "Hi")):
        compare(name + end, x, 4)
    lo, hi = PAPER.get(name + "Lo"), PAPER.get(name + "Hi")
    checked.add(name + "Range")
    if PAPER.get(name + "Range") not in ({lo} if lo == hi else {f"{lo} to {hi}", f"{lo}--{hi}"}):
        bad.append(f"{name}Range: {PAPER.get(name + 'Range')} is not {lo}, {hi}")


def cohorts() -> None:
    assert COH["shock_year"] == SHOCK
    for cl in ("zk0.1", "zk0"):
        for rule, rn in (("dn", "Dn"), ("common", "Common")):
            for a, an in (("tfp", "Main"), ("zfixed", "Flat"), ("stress", "Stress")):
                pre, x = f"Coh{an}{rn}{CLOS[cl]}", COH["closures"][cl]["rules"][rule][a]
                signed(f"{pre}Avg", x["alive_avg"], 3)
                losing(f"{pre}LosingPct", x["alive_losing_pct"])
                signed(f"{pre}Bottom", x["alive_by_group"][0], 3)
                signed(f"{pre}TopOne", x["alive_by_group"][6], 3)
                signed(f"{pre}NoBeqAvg", x["no_bequest_alive_avg"], 4)
                if f"{pre}NoBeqLosingPct" in PAPER:
                    losing(f"{pre}NoBeqLosingPct", x["no_bequest_losing_pct"])
                signed(f"{pre}ConsOnly", x["consumption_only_alive_avg"], 3)
                if "FutBottom" in "".join(k for k in PAPER if k.startswith(pre)):
                    signed(f"{pre}FutBottom", x["future_by_group"][0], 3)
                    signed(f"{pre}FutTopOne", x["future_by_group"][6], 3)
                for part, tag in (("consumption", "Cons"), ("leisure", "Leis"), ("bequests", "Beq")):
                    signed(f"{pre}Part{tag}", x["parts_alive"][part], 3)
                for src, tag in (("capital", "Cap"), ("labour", "Lab"), ("transfers", "Tr"),
                                 ("bequests", "Beq"), ("total", "Tot")):
                    signed(f"{pre}Src{tag}", x["sources_alive"][src], 4)
                if rule == "dn":
                    for key, tag in (("joint_avg", "Avg"), ("joint_losing_pct", "LosingPct"),
                                     ("no_bequest_avg", "NoBeqAvg"),
                                     ("no_bequest_losing_pct", "NoBeqLosingPct"),
                                     ("oldest_losing_on_average", "OldestLosingAge")):
                        ends(f"{pre}Charged{tag}", x["charged"][key])
                if f"{pre}IncTrBottom" in PAPER:
                    tr = x["income_2027_35_age45"]["transfers"]
                    signed(f"{pre}IncTrBottom", tr[0], 3)
                    signed(f"{pre}IncTrTopOne", tr[6], 3)
                if x["first_year_c_above"] and f"{pre}FirstCAbove" in PAPER:
                    compare(f"{pre}FirstCAbove", x["first_year_c_above"])
                if x["all_lose_up_to_age"] and f"{pre}AllLoseUpToAge" in PAPER:
                    compare(f"{pre}AllLoseUpToAge", x["all_lose_up_to_age"])
        prof, gw = COH["closures"][cl]["profile_2027"], COH["closures"][cl]["group_weights"]
        for j, tag in ((0, "Bottom"), (6, "TopOne")):
            compare(f"CohLabourIncShare{tag}{CLOS[cl]}", prof["labour"][j], 3)
            compare(f"CohTransferIncShare{tag}{CLOS[cl]}", prof["transfers"][j], 3)
            compare(f"CohWealthRel{tag}{CLOS[cl]}", prof["wealth_share"][j] / gw[j] / 100)
            compare(f"CohEarnRel{tag}{CLOS[cl]}", prof["earnings_share"][j] / gw[j] / 100)
        w = COH["closures"][cl]["wealth_concentration"]
        compare(f"CohWealthTopTenth{CLOS[cl]}", w["top_tenth_pct"], 3)
        compare(f"CohWealthBottomHalf{CLOS[cl]}", w["bottom_half_pct"], 3)
    d = COH["dnfull"]
    if d["ready"] is not True:
        bad.append("cohorts2027.json: dnfull is not ready, but the paper quotes it")
        return
    pre = "CohMainDnfullCentral"
    for key, name in (("joint_avg", "Avg"), ("joint_losing_pct", "LosingPct"),
                      ("no_bequest_avg", "NoBeqAvg"), ("no_bequest_losing_pct", "NoBeqLosingPct")):
        ends(f"{pre}{name}", d["range"][key])
    ages = [f["oldest_losing_on_average"] for f in d["by_fill"].values()]
    compare(f"{pre}OldestLosingAgeLo", min(ages))
    compare(f"{pre}OldestLosingAgeHi", max(ages))


def overlap() -> None:
    """The OBR overlap: the readings the site holds, on its two clocks."""
    js = (ROOT / "dashboard" / "src" / "lib" / "obrOverlap.js").read_text()
    lev = {k: json.loads(v) for k, v in re.findall(r"^\s*([JS]): (\[[^\]]*\])", js, re.M)}
    one = int(re.search(r"OBR_YEAR_ONE = (\d+)", js)[1])
    compare("ObrYearOne", one)
    for k in "JS":
        compare(f"ObrLevelYFour{k}Pct", lev[k][3])
        start = lev[k][SHOCK - one - 1] if SHOCK > one else 0.0
        compare(f"ObrCalendar{k}Pct", round(lev[k][HEAD - one] - start, 4))


if __name__ == "__main__":
    results()
    cohorts()
    overlap()
    print(f"{len(checked)} printed figures compared with the site's data; "
          f"{len(checked & USED)} of them are used in the text")
    print(f"{len(ties)} on a rounding tie in the site's rounded cohort file" + (":" if ties else ""))
    print("".join(f"  {t}\n" for t in ties), end="")
    if bad:
        sys.exit("MISMATCH:\n  " + "\n  ".join(bad))
    print("no mismatch")
