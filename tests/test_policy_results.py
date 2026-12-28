"""analysis/policy: the committed results match the solves, and their signs are as described."""

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("policy_summarise", ROOT / "analysis/policy/summarise.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


def test_results_are_current():
    assert json.loads((ROOT / "analysis/policy/results.json").read_text()) == mod.build()


def test_policies_raise_income_and_lower_the_wage():
    for run in mod.build()["policy_effect_pp"].values():
        x = run["2031"]
        assert x["gdp"] > x["gni"] > x["nni"] > 0 > x["wage"]


def test_solved_inputs_are_the_targets():
    targets = json.loads((ROOT / "analysis/policy/imf_policy_targets.json").read_text())["scenarios"]
    for run, x in mod.build()["inputs"].items():
        assert abs(x["gamma_terminal"] - targets[run]["gamma_terminal"]) < 1e-6
