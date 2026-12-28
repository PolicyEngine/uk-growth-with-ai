"""Effects of the IMF's two UK AI policies on top of its AI baseline.  No solve.

    python analysis/policy/summarise.py [--check]

Reads analysis/policy/output (UK, zeta_K = 0.1, AI from 2027, five-year ramp) and the main
set's no-shock path, and writes analysis/policy/results.json.  A policy's effect is the
difference between its gap and the AI baseline's gap, in percentage points of the no-shock
path, which is how IMF SIP/2026/072 Table 1 states its gains.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT / "analysis" / "policy"
REFERENCE = ROOT / "analysis/surprise2027/output/zk0.1/continuation.json"
RUNS = ("imf_ai_baseline", "imf_regulatory_reform", "imf_skills_investment")
SERIES = {"gdp": "Y", "gni": "GNI", "nni": "NNI", "wage": "w", "capital": "K"}
YEARS = (2031, 2036)      # IMF years 5 and 10
START = 2026


def gaps(series, ref, year):
    i = year - START
    out = {n: (series[k][i] / ref[k][i] - 1) * 100 for n, k in SERIES.items()}
    out["debt_gdp_pp"] = (series["D"][i] / series["Y"][i] - ref["D"][i] / ref["Y"][i]) * 100
    return out


def build():
    ref = json.loads(REFERENCE.read_text())["series"]
    level, inputs = {}, {}
    for run in RUNS:
        r = json.loads((HERE / "output" / f"{run}_share_shift_tfp_ramp.json").read_text())
        if not r["diagnostics"]["tpi_converged"]:
            raise RuntimeError(f"{run} did not converge")
        level[run] = {str(y): gaps(r["series"], ref, y) for y in YEARS}
        inputs[run] = {"gamma_terminal": r["gamma_terminal"], "Z_terminal": r["Z_terminal"]}
    base = level[RUNS[0]]
    effect = {run: {y: {k: v - base[y][k] for k, v in row.items()} for y, row in level[run].items()}
              for run in RUNS[1:]}
    rounded = lambda x: ({k: rounded(v) for k, v in x.items()} if isinstance(x, dict) else round(x, 4))
    return {"reference": str(REFERENCE.relative_to(ROOT)), "inputs": rounded(inputs),
            "gap_vs_no_shock_pct": rounded(level), "policy_effect_pp": rounded(effect)}


def main():
    f, text = HERE / "results.json", json.dumps(build(), indent=1) + "\n"
    if "--check" in sys.argv[1:]:
        ok = f.exists() and f.read_text() == text
        print("up to date" if ok else "results.json is stale")
        return 0 if ok else 1
    f.write_text(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
