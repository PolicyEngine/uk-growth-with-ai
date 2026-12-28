"""Sensitivity settings: unset, the committed values; set, only what they name."""

import json

import pytest

from uk_growth_with_ai import rerun, surprise as sp
from uk_growth_with_ai.scenarios import G_Y_ANNUAL


def test_unset_is_the_committed_setting():
    assert rerun.sensitivity_settings({}) == {"g_y_annual": G_Y_ANNUAL}


def test_each_variable_changes_only_its_own_setting():
    assert rerun.sensitivity_settings({"UGAI_G_Y_ANNUAL": "0.008"}) == {"g_y_annual": 0.008}
    assert rerun.sensitivity_settings({"UGAI_WORLD_RATE": "0.03"}) == {
        "g_y_annual": G_Y_ANNUAL, "world_int_rate": 0.03}


def test_another_targets_file_is_read_only_when_named(tmp_path, monkeypatch):
    raw = json.loads(sp.UK_TARGETS.read_text())
    raw["scenarios"]["uk_central"]["tfp_gain_pct"] = 0.2
    f = tmp_path / "t.json"
    f.write_text(json.dumps(raw))
    monkeypatch.delenv("UGAI_TARGETS_JSON", raising=False)
    assert sp.scenario_grid()["uk_central"]["tfp_gain"] == 0.004
    monkeypatch.setenv("UGAI_TARGETS_JSON", str(f))
    assert sp.scenario_grid()["uk_central"]["tfp_gain"] == 0.002


def test_ramp_years_default_and_override():
    assert sp._ramp_years({}) == 4
    assert sp._ramp_years({"UGAI_RAMP_YEARS": "5"}) == 5
    with pytest.raises(ValueError):
        sp._ramp_years({"UGAI_RAMP_YEARS": "0"})


def test_policy_targets_follow_the_cost_saving_rule():
    from pathlib import Path
    f = Path(sp.__file__).resolve().parents[1] / "analysis/policy/imf_policy_targets.json"
    grid = sp.scenario_grid(f)
    assert set(sp.POLICY_IDS) <= set(grid)
    for sid in sp.POLICY_IDS:
        x = grid[sid]
        assert abs(x["labour_share_fall_pp"] - x["tfp_gain"] * 100 / 0.27) < 0.006
        assert sp.parse_label(f"{sid}_share_shift_tfp_ramp")["scenario"] == sid
    assert not set(sp.POLICY_IDS) & set(sp.scenario_grid(sp.UK_TARGETS))
