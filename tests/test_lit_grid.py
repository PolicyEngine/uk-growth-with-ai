"""analysis/surprise/lit_grid.py and docs/literature_comparison.md.

1. ``--year 2028`` (and no flag) prints exactly what the script on
   docs/literature-2028 (229e59be) prints on the same records.
2. A synthetic 2027 set (the 2028 records moved one year earlier) gives the
   2028 tables with the years relabelled, so every date follows the shock year.
3. The doc's tables are the script's ``--year 2027 --doc`` output, and the main
   figures in its text are recomputed here from the same records.

No OG solve is run; everything reads committed JSON.
"""

import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
SCRIPT = REPO / "analysis/surprise/lit_grid.py"
DOC = REPO / "docs/literature_comparison.md"
OUT_2028 = REPO / "analysis/surprise/output"
OLD_REF = "229e59be:analysis/surprise/lit_grid.py"
# sha256 of OLD_REF's markdown output on this checkout's 2028 records, so that the
# identity is also checked where the old branch is not in the clone
OLD_SHA256 = "244737005e78bd021fc991d52f1d0761f6f1afcb76c6cae0d72d15e6de19c58d"

spec = importlib.util.spec_from_file_location("lit_grid", SCRIPT)
lg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lg)


def _run(script, *args):
    return subprocess.run([sys.executable, str(script), *args], capture_output=True, cwd=REPO)


def _tree(tmp, name, text):
    d = tmp / "analysis" / "surprise"
    d.mkdir(parents=True)
    (d / name).write_text(text)
    (d / "uk_targets.json").symlink_to(REPO / "analysis/surprise/uk_targets.json")
    return d


@pytest.fixture
def at_year():
    yield lg.configure
    lg.configure()


@pytest.fixture(scope="module")
def doc():
    return DOC.read_text()


@pytest.fixture(scope="module")
def grid():
    lg.configure(2027)
    g = lg.grid()
    refs = {c: json.loads((lg.OUT / c / "continuation.json").read_text()) for c in lg.CLOSURES}
    recs = {k: lg.load(*k) for k in g}
    lg.configure()
    return g, recs, refs


# ------------------------------------------------------------------ 1. 2028 identity
@pytest.mark.parametrize("flags", [["--year", "2028"], ["--year=2028"], []])
def test_2028_output_is_the_old_scripts(flags):
    r = _run(SCRIPT, *flags)
    assert r.returncode == 0, r.stderr.decode()[-2000:]
    assert hashlib.sha256(r.stdout).hexdigest() == OLD_SHA256


@pytest.mark.parametrize("mode", [[], ["--json"]])
def test_2028_output_is_byte_identical_to_the_old_script(tmp_path, mode):
    got = subprocess.run(["git", "-C", str(REPO), "show", OLD_REF], capture_output=True)
    if got.returncode != 0:
        pytest.skip(f"git cannot show {OLD_REF}")
    d = _tree(tmp_path, "old.py", got.stdout.decode())
    (d / "output").symlink_to(OUT_2028, target_is_directory=True)
    old, new = _run(d / "old.py", *mode), _run(SCRIPT, "--year", "2028", *mode)
    assert old.returncode == new.returncode == 0 and old.stdout
    assert new.stdout == old.stdout


# ------------------------------------------------------------------ 2. dates
def test_dates_follow_the_shock_year(at_year):
    at_year(2027)
    assert (lg.SY, lg.HEAD, lg.RULE) == (2027, 2030, 2035)
    assert lg.OUT == REPO / "analysis/surprise2027/output"
    assert lg.ROWS[-1] == "debt/GDP in 2030"
    at_year()
    assert (lg.SY, lg.HEAD, lg.RULE) == (2028, 2031, 2036) and lg.OUT == OUT_2028
    for bad in (2026, 2033):
        with pytest.raises(ValueError):
            at_year(bad)


def test_synthetic_2027_is_the_2028_output_relabelled(tmp_path):
    d = _tree(tmp_path, "lit_grid.py", SCRIPT.read_text())
    for f in OUT_2028.glob("*/*.json"):
        j = json.loads(f.read_text())
        if ".sanity" in f.name or not isinstance(j.get("series"), dict):
            continue
        j["series"] = {k: v[1:] + [v[-1]] for k, v in j["series"].items()}
        to = tmp_path / "analysis/surprise2027/output" / f.parent.name
        to.mkdir(parents=True, exist_ok=True)
        (to / f.name).write_text(json.dumps(j))
    new = _run(d / "lit_grid.py", "--year", "2027")
    assert new.returncode == 0, new.stderr.decode()[-2000:]
    ref = _run(SCRIPT).stdout.decode()
    for a, b in (("2028-35", "2027-34"), ("2031", "2030"), ("2036", "2035")):
        assert a in ref
        ref = ref.replace(a, b)
    assert "2028" not in ref and new.stdout.decode() == ref


def test_a_year_with_no_records_stops_with_a_message(tmp_path):
    r = _run(_tree(tmp_path, "lit_grid.py", SCRIPT.read_text()) / "lit_grid.py", "--year", "2027")
    assert r.returncode != 0 and not r.stdout and b"no continuation.json" in r.stderr


# ------------------------------------------------------------------ 3. the doc
def _blocks(text):
    found = re.findall(r"<!-- lit_grid: (\w+) -->\n(.*?)\n<!-- /lit_grid -->", text, re.S)
    assert len(found) == len(dict(found)), "a table is printed twice"
    return dict(found)


def test_doc_tables_are_the_2027_output(doc):
    r = _run(SCRIPT, "--year", "2027", "--doc")
    assert r.returncode == 0, r.stderr.decode()[-2000:]
    want, have = _blocks(r.stdout.decode()), _blocks(doc)
    assert len(want) == 11 and set(have) == set(want)
    for name in want:
        assert have[name] == want[name], name


def test_every_cell_is_solved_with_an_accepted_stress_test(grid):
    g, _, _ = grid
    assert len(g) == 36 and all(g.values())
    for (c, s, a), m in g.items():
        if a == "r4":            # the last iteration on disk holds headline GDP within 0.01pp
            assert abs(m["Y"]) <= 0.01, (c, s)


def _span(xs, d):
    return f"{lg.signed(min(xs), d, '')} to {lg.signed(max(xs), d, '')}"


def test_figures_in_the_text(doc, grid):
    g, recs, refs = grid
    S, A = list(lg.SCEN), list(lg.ARMS)
    col = lambda c, k, a="tfp": [g[(c, s, a)][k] for s in S]
    pc = lambda x, d=2: lg.signed(x, d)
    pp = lambda x, d=2: lg.signed(x, d, "pp")
    both = [k for k in g if k[0] != "zk0.5"]
    u = lambda c, k, a="tfp", s="uk_central": g[(c, s, a)][k]
    el = lambda cs, arms=A: [g[(c, s, a)]["cap_elasticity"] for c in cs for s in S for a in arms]
    rng = lambda xs, d: f"{min(xs):.{d}f}–{max(xs):.{d}f}"
    tax = lambda ks: [g[k]["tax_per_pp"] / -0.21 * 100 for k in ks]

    def gap(k, y):
        s, b, n = recs[k]["series"], refs[k[0]]["series"], y - lg.START
        return 100 * (s["D"][n] / s["Y"][n] - b["D"][n] / b["Y"][n])

    def path(c, s, v, y):
        n = y - lg.START
        return lg.pct(recs[(c, s, "tfp")]["series"][v][n], refs[c]["series"][v][n])

    late = {k: gap(k, 2035) for k in g}
    lg.configure(2027)
    try:
        slow = {k: lg.repriced(k[1], k[2], k[0]) for k in g}
        rep = {k: lg.repricing(recs[k], refs[k[0]]) for k in g}
    finally:
        lg.configure()
    ratio = [100 * slow[k] / gap(k, 2036) for k in both if slow[k] > 0]
    assert len(ratio) == 20 and {k for k in both if slow[k] < 0} == {
        (c, s, "tfp") for c in ("zk0.1", "zk0") for s in ("uk_high", "korinek")}
    k5, ref5 = ("zk0.5", "korinek", "tfp"), refs["zk0.5"]["series"]
    main_late = {c: [late[(c, s, "tfp")] for s in S] for c in ("zk0.1", "zk0")}
    q = lg.imf_implied_elasticity
    want = [
        f"UK central at ζK = 0.1 gives GDP {pc(u('zk0.1', 'Y'))}",
        f"UK central is {100 * u('zk0.1', 'Y') / 2.52:.0f}% of the IMF's UK output figure",
        f"The Korinek arm is {100 * u('zk0.1', 'Y', s='korinek') / 8.3:.0f}% of Korinek et al.'s",
        f"capital-supply elasticity of {rng(el(['zk0.1']), 2)} at ζK = 0.1 and {rng(el(['zk0']), 2)} at ζK = 0",
        "is 2.1 (UK low), 2.3 (UK central), 1.7 (UK high) and 1.6 (Korinek)",
        f"{min(col('zk0.1', 'marginal_gdp_per_tfp')):.2f} to {max(col('zk0.1', 'marginal_gdp_per_tfp')):.2f} at ζK = 0.1 in the four scenarios",
        f"GDP is {pc(path('zk0.1', 'uk_central', 'Y', 2031))} at ζK = 0.1, against the IMF's +3.26% at year 5",
        f"implies an elasticity of {q(1.56)['elasticity']:.1f}** if its share fall is the 1.56pp we infer, and {q(2.35)['elasticity']:.1f} if",
        f"sensitivity adds {min(el(['zk0.5'])):.1f} to {max(el(['zk0.5'])):.1f}",
        "GDP per hour is {} (UK low), {} (UK central) and {} (UK high)".format(*map(pc, col("zk0.1", "Y_per_L"))),
        "wage is {} (UK low), {} (UK central), {} (UK high) and {} (Korinek) at ζK = 0.1".format(*[lg.signed(x, 2, "") for x in col("zk0.1", "w_per_pp")]),
        "({}, {}, {} and {}). At ζK = 0.5".format(*[lg.signed(x, 2, "") for x in col("zk0", "w_per_pp")]),
        "({}, {}, {} and {}).\n- **Two causes".format(*[lg.signed(x, 2, "") for x in col("zk0.5", "w_per_pp")]),
        "(audit A2): {}, {}, {}, {} from low to Korinek".format(*map(pc, col("zk0.1", "w"))),
        f"just under the floor ({u('zk0.5', 'r_bp_per_pp', s='uk_low'):.2f} and {u('zk0.5', 'r_bp_per_pp', s='uk_high'):.2f}bp)",
        f"UK central is {pc(u('zk0.1', 'r_bp'), 0)[:-1]}bp at ζK = 0.1 and {pc(u('zk0', 'r_bp'), 0)[:-1]}bp at ζK = 0",
        f"the fall per point of share is {min(tax(k for k in g if k[0] == 'zk0.1')):.0f}–{max(tax(k for k in g if k[0] == 'zk0.1')):.0f}% of the OBR's midpoint",
        f"has tax/GDP {pp(u('zk0', 'tax_gdp_pp', s='korinek'))} with the labour share 3.9pp lower, and the UK high main arm {pp(u('zk0', 'tax_gdp_pp', s='uk_high'))}",
        f"at ζK = 0 are {pp(u('zk0', 'tax_gdp_pp', s='uk_low'), 3)} and {pp(u('zk0', 'tax_gdp_pp'), 3)}",
        f"UK low ({pp(u('zk0', 'debt_gdp_pp_2030', s='uk_low'))}) and UK central ({pp(u('zk0', 'debt_gdp_pp_2030'))}) at ζK = 0 are above",
        f"has debt/GDP {pp(gap(('zk0.1', 'uk_low', 'r4'), 2030))} at year 4 and {pp(gap(('zk0.1', 'uk_low', 'r4'), 2031))} at year 5",
        "main arm is at {} (UK low), {} (UK central), {} (UK high) and {} (Korinek)".format(*map(pp, main_late["zk0.1"])),
        f"repricing is {pp(rep[('zk0.1', 'uk_central', 'tfp')])} of a {pp(late[('zk0.1', 'uk_central', 'tfp')])} gap",
        f"in 20 of 24 cells, by {min(ratio):.0f}–{max(ratio):.0f}% of the model's rise",
        f"above the no-shock path ({pp(gap(k5, 2036))}). At year 9 it is still below ({pp(gap(k5, 2035))})",
        f"({pc(min(col('zk0.1', 'C')[:3], key=abs))} to {pc(max(col('zk0.1', 'C')[:3], key=abs))}) while GDP rises",
        f"investment is {path('zk0.1', 'uk_central', 'I', 2027):.1f}% above the no-shock path in 2027",
        f"pays {100 * (1 - ref5['GNI'][4] / ref5['Y'][4]):.1f}% of GDP abroad in 2030",
        f"foreign owners hold {100 * ref5['K_f'][4] / ref5['K'][4]:.0f}% of the capital stock",
        "elasticity is {:.1f} (UK low), {:.1f} (UK central), {:.1f} (UK high) and {:.1f} (Korinek)".format(*col("zk0.5", "cap_elasticity")),
        f"jumps {pc(path('zk0.5', 'uk_central', 'I', 2027), 0)} for UK central and {pc(path('zk0.5', 'korinek', 'I', 2027), 0)} for the Korinek arm in 2027",
        f"GNI rises {pc(u('zk0.5', 'GNI'))} against GDP {pc(u('zk0.5', 'Y'))} for UK central and {pc(u('zk0.5', 'GNI', s='korinek'))} against {pc(u('zk0.5', 'Y', s='korinek'))}",
    ]
    missing = [w for w in want if w not in doc]
    assert not missing, "\n".join(missing)
    # UK central at ζK 0.5 sits on the GDP ceiling: level with the unrounded 3.26 / 0.53
    assert abs(u("zk0.5", "gdp_per_tfp") - 3.26 / 0.53) < 0.005
    # the main arm's rise at ζK 0.1 and 0 is smaller than the interest effect alone, in every scenario
    assert all(rep[(c, s, "tfp")] > late[(c, s, "tfp")] > 0 for c in ("zk0.1", "zk0") for s in S)


def test_the_288_verdicts_are_the_2028_sets(at_year):
    out = {}
    for year in (2028, 2027):
        at_year(year)
        out[year] = {k: lg.verdicts(m, k[2]) for k, m in lg.grid().items()}
    assert sum(map(len, out[2027].values())) == 288
    assert out[2027] == out[2028]


def test_the_paths_the_doc_names_exist_and_nothing_local_is_in_it(doc):
    paths = set(re.findall(r"`((?:docs|analysis|tests|dashboard)/[^`\s{]*)`", doc))
    assert len(paths) > 8
    assert not [p for p in paths if not (REPO / p).exists()]
    assert "/Users/" not in doc and "were not re-read for this version" in doc
