"""analysis/sensitivity/summarise.py on fixture sets built from committed records."""

import importlib.util
import json
import math
import shutil
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
_s = importlib.util.spec_from_file_location("summarise", ROOT / "analysis/sensitivity/summarise.py")
sm = importlib.util.module_from_spec(_s)
_s.loader.exec_module(sm)

CL = "zk0.1"
SRC = sm.COMMITTED / "output" / CL
MAIN, FULL = "uk_central_share_shift_tfp_ramp", "uk_central_share_shift_tfp_ramp_dnfull"
FLAT_FULL = "uk_central_share_shift_ramp_zfixed_dnfull"
REFS = ("baseline_ext", "continuation", "GATE_continuation", "continuation_dnfull")


def make(sets, name, labels, edit=None, npz=()):
    out = sets / name / "output" / CL
    out.mkdir(parents=True)
    for x in REFS:
        shutil.copy(SRC / f"{x}.json", out)
    for x in labels:
        r = json.loads((SRC / f"{x}.json").read_text())
        if edit:
            edit(r)
        (out / f"{x}.json").write_text(json.dumps(r))
    for x in npz:
        d = sets / name / "cohorts" / CL
        d.mkdir(parents=True, exist_ok=True)
        shutil.copy(sm.COMMITTED / "cohorts" / CL / f"{x}.npz", d)
    return out


def one(sets, name):
    (row,) = sm.arm_rows(sets / name)
    return row


def test_a_copy_of_the_committed_run_gives_the_committed_figures(tmp_path):
    make(tmp_path, "copy", [FULL], npz=(FULL, "continuation_dnfull"))
    r = one(tmp_path, "copy")
    want = json.loads((SRC / f"{FULL}.sanity.json").read_text())["gaps_2030"]
    for k, w in (("gdp_pct", "Y"), ("gni_pct", "GNI"), ("wage_pct", "w"), ("debt_gdp_pp", "debt_gdp_pp")):
        assert r["gaps"][k] == pytest.approx(want[w], abs=1e-9)
    assert r["reference"] == "continuation_dnfull"
    assert r["checks"]["tpi_converged"] and r["checks"]["dn_check"]["ok"] and r["checks"]["dn_check_full"]["ok"]
    # the shares the paper quotes for this solve
    assert r["losing"]["with_bequests_pct"] == pytest.approx([16.38, 16.38], abs=0.05)
    assert r["losing"]["without_bequests_pct"] == pytest.approx([45.42, 45.42], abs=0.05)
    assert r["interpolated"] is None                    # the input is the committed one


def test_interpolation_at_half_the_input_is_the_mean_of_the_two_arms(tmp_path):
    flat = json.loads((SRC / f"{FLAT_FULL}.json").read_text())["Z_terminal"]
    main = json.loads((SRC / f"{FULL}.json").read_text())["Z_terminal"]

    def edit(r):
        r["Z_terminal"] = math.sqrt(flat * main)

    make(tmp_path, "tfp0.2", [FULL], edit)
    r = one(tmp_path, "tfp0.2")
    g = {x["label"]: x["gaps"]["gni_pct"] for x in sm.arm_rows(sm.COMMITTED) if x["closure"] == CL}
    i = r["interpolated"]
    assert i["same_rule"]["gni_pct"] == pytest.approx((g[FULL] + g[FLAT_FULL]) / 2)
    assert i["common_rule"]["gni_pct"] == pytest.approx(
        (g[MAIN] + g["uk_central_share_shift_ramp_zfixed"]) / 2)
    assert i["net_input_pct"] == pytest.approx(0.2, abs=1e-3)
    assert r["losing"]["available"] is False            # no household paths in this fixture


def test_no_interpolation_when_another_setting_differs(tmp_path):
    def edit(r):
        r["closure"]["world_int_rate_annual"] = 0.03
        r["Z_terminal"] *= 0.999

    make(tmp_path, "world0.03", [MAIN], edit)
    r = one(tmp_path, "world0.03")
    assert r["interpolated"] is None and r["setting"]["world_rate"] == 0.03 and "losing" not in r


def test_gaps_use_the_sets_own_reference(tmp_path):
    out = make(tmp_path, "gy0.008", [MAIN])
    c = json.loads((out / "continuation.json").read_text())
    c["series"]["Y"] = [y * 1.01 for y in c["series"]["Y"]]
    (out / "continuation.json").write_text(json.dumps(c))
    res = sm.summarise(tmp_path)
    (r,) = res["sets"]["gy0.008"]
    assert 1 + r["gaps"]["gdp_pct"] / 100 == pytest.approx(
        (1 + r["committed"]["gaps"]["gdp_pct"] / 100) / 1.01)


def test_unfinished_sets_are_reported_and_output_stays_outside(tmp_path, capsys):
    make(tmp_path / "s", "half", [MAIN])
    (tmp_path / "s" / "half" / "output" / CL / f"{MAIN}.json").write_text('{"label": ')
    make(tmp_path / "s", "nogate", [MAIN])
    (tmp_path / "s" / "nogate" / "output" / CL / "GATE_continuation.json").unlink()
    (tmp_path / "s" / "empty" / "output").mkdir(parents=True)
    sm.main([str(tmp_path / "s"), "--out", str(tmp_path / "o.json")])
    res = json.loads((tmp_path / "o.json").read_text())["sets"]
    assert "unreadable" in res["half"][0]["error"] and "gate" in res["nogate"][0]["error"]
    assert res["empty"] == [] and "ERROR" in capsys.readouterr().out
    with pytest.raises(SystemExit):
        sm.main([str(tmp_path / "s"), "--out", str(tmp_path / "s" / "o.json")])
