# uk-growth-with-ai

The macroeconomic effects of AI on the UK, 2026–2030, in
[OG-UK](https://github.com/PSLmodels/OG-UK), the UK calibration of the
[OG-Core](https://github.com/PSLmodels/OG-Core) overlapping-generations model. The
model results are committed, so the results files, their checks and most dashboard data
files rebuild without re-running the model. The exception is the dashboard's main data
file, `dashboard/src/data/surprise2027.json`: its builder also reads the solves' TPI
pickles, which are not committed (see [Reproduce](#reproduce)).

## Scenarios

The dashboard's results are the **2027 surprise set**: AI arrives unannounced at the start
of 2027 and ramps in to 2030 (`docs/surprise_2027.md`). It has four input sizes, each a
labour-share fall and a productivity gain at fixed inputs, derived from published estimates;
only Korinek et al.'s pair is printed in its source (`analysis/surprise/uk_targets.json`,
`docs/uk_calibration.md`):

| Scenario | Labour share | Productivity at fixed inputs |
|---|---|---|
| UK low | −0.7pp | +0.2% |
| UK central | −1.6pp | +0.4% |
| UK high | −2.9pp | +1.6% |
| Korinek et al. (upper) | −3.9pp | +3.1% |

The arms and their names are the same in every set. The dashboard calls them "Automation
+ productivity" (`share_shift_tfp`), "Stress test" (`share_shift`, GDP held at the path in
the headline year) and "Technology unchanged" (the fixed-input `_zfixed` arm). The rest
of this section describes the earlier **2026-start set**, which uses the Korinek-sized
inputs only and is not shown on the dashboard.

AI enters production `Y = Z K^γ (e^{g_y t} L)^{1−γ}` in two ways, both phased in
linearly from 2026 to 2030 and held thereafter:

| Scenario | Internal id | Automation (γ) | Productivity (Z) solved for | Calibration source |
|---|---|---|---|---|
| OBR central | `baseline` | γ = 0.35 (labour share 65%) | Z = 1 | OG-UK default |
| Automation only | `share_shift` | γ: 0.35 → 0.389 (labour share −3.9pp) | equilibrium GDP in 2030 equal to the baseline's (R4, #8) | Automation intensity from Korinek et al.; motivated by OBR March 2026 EFO Box 2.2 but **not** a reproduction of it — see below |
| Automation + productivity | `share_shift_tfp` | γ: 0.35 → 0.389 | +3.1% output at fixed K and L | Korinek et al. (2026), Table 3, "substantial" |

At `epsilon = 1` (Cobb-Douglas) the labour share is exactly `1 − γ`. All runs are
1-sector (`multi_sector=False`). Z is solved jointly with γ, because raising γ alone
changes output at fixed inputs (+6.06% at the baseline's K/L). In the 2026-start results
(`zeta_K = 0.1`) Z is 0.972112 for Automation + productivity. For Automation only, Z is
solved by secant over full solves so that 2030 GDP equals the baseline's: 0.931148,
against 0.942883 for a zero technology wedge at fixed inputs (recorded as
`Z_share_shift_fixed_input`). Each closure has its own Z values (`docs/rerun_r1_r4.md`).
In the headline 2027 set, UK central at `zeta_K = 0.1` has Z = 0.980065, 0.972037 and
0.976160 for the same three arms (`assumptions` in each `scenarios_surprise2027_*.json`).
Their level below 1 reflects the units of K/L and has no economic meaning.

Every scenario shares the baseline's initial assets and debt and its government
spending share; the baseline's share is set so that its debt/GDP in 2030 equals the
OBR's (R1, #32; 2030 is matched, not the path). The switch to debt targeting is moved to `tG1 = 10` (2036),
past the reported window; and `g_y_annual = 0.010`, the OBR's 1.0% medium-term
productivity growth. That path already contains the OBR's own AI assumption, which
builds non-linearly with adoption (Briefing paper No.9 paras B.12, B.14), and a scalar `g_y` cannot
strip a ramp out, so the baseline is **"OBR central"**, not a no-AI counterfactual:
the scenario inputs are published whole-AI effects and are not net of the OBR's
own. Each gap is the effect of inputs of that size, between two runs with the same
`g_y`. Against the OBR's forecast itself, the labour-share shift is all additional;
the productivity gain is not (the OBR path has about 0.19–0.33% by year 4 of
adoption, BP9 Chart B.4, that is all or nearly all of UK low's input, 48–83% of UK central's, 12–21% of UK high's and 6–11% of Korinek's), so that comparison lies between `share_shift_tfp` and the
fixed-input `share_shift` (`_zfixed`) arm (issue #27). A run
holding government spending and transfers at baseline levels instead
(`--baseline-spending`, the OBR's convention) has not been redone on the corrected
baseline; the earlier one is kept in `data/legacy/` and is not used. By default (`--g-n vendored`) a run stops
if OG-UK's live demographic fetch gives a different `g_n` for the reported window from
the one the committed run recorded. That run had no UN API token, so OG-Core read a
GitHub mirror of the UN data (`EAPD-DRB/Population-Data`) instead of the UN API; a run
with a valid token takes the API route, which has not been compared with the recorded
values.

Both arms are named for what they impose (issue #14): `share_shift` is the capital-share
shift with Z set so that 2030 GDP is unchanged (it had a zero technology wedge at the
baseline's fixed 2026 inputs before R4), and
`share_shift_tfp` adds +3.1% output at those inputs. Nothing in the model identifies AI
as the cause; the sizes are Korinek et al.'s. `share_shift` is compared with, not a
reproduction of, the OBR's Box 2.2. Since R4 it shares Box 2.2's defining result, the
**level of GDP unchanged**, but in 2030 only and through the choice of Z rather than
through unemployment, which OG-UK does not have; Box 2.2 also publishes no
labour-share number. The arms were called `obr` (later
`zero_tfp`) and `anthropic` before the rename; readers accept every legacy key at any
depth (`data_access.normalise_arms`), writers emit only the new ones.

**Capital closure.** The central results use `zeta_K = 0.1`, OG-UK's default (inherited
from OG-Core, not calibrated to the UK), with `zeta_D = 0.4` and a 2% world rate;
`zeta_K = 0` is published beside it as the closed-capital bound
(`docs/closure_choice.md`, #16, #27). National income (GNI) leads, because about three
quarters of the extra capital is foreign-owned at 0.1, so the GNI gap is below the GDP gap.

**Results, 2030, against the OBR's central forecast path** (the dashboard's default
set: `data/scenarios_surprise2027_*.json`, AI arriving unannounced in 2027 and ramping
to 2030; `docs/surprise_2027.md`, `docs/results_sanity_2027.md`). Main arm (automation
+ productivity), common fiscal rule, `zeta_K = 0.1` (bound `zeta_K = 0` in brackets):

| Scenario | GDP | GNI | NNI | Pay rate |
|---|---|---|---|---|
| UK low | +0.41% (+0.18%) | +0.27% (+0.16%) | +0.14% (+0.13%) | −0.54% (−0.72%) |
| UK central | +0.91% (+0.37%) | +0.57% (+0.30%) | +0.27% (+0.23%) | −1.27% (−1.71%) |
| UK high | +2.73% (+1.55%) | +2.02% (+1.43%) | +1.58% (+1.46%) | −1.28% (−2.21%) |
| Korinek et al. | +4.88% (+3.04%) | +3.79% (+2.88%) | +3.32% (+3.09%) | −0.61% (−2.04%) |

The labour share falls by exactly each scenario's input (0.7, 1.6, 2.9 and 3.9pp). The
pay rate is below the path in every main-arm case at both closures: the share fall
lowers it, and capital arrives too slowly to make up the difference. Only the `zeta_K =
0.5` sensitivity puts it on the path (UK low, UK central) or above it (UK high,
Korinek et al.), and that sensitivity's UK high and Korinek et al. files fail the
national-accounts check (`docs/results_sanity_2027.md`). Korinek et al. report GDP
+8.3% for the two inputs the upper case takes from them: the model gives about 60% of
that, because its capital rises about 6% by 2030 against their 13.8%. Debt/GDP gaps
keep moving after 2030; quote them with their 2035 values. The earlier 2026-start results
(`data/scenarios.json`, `data/scenarios_zk0.json`; tables in `docs/rerun_r1_r4.md`) are
not shown on the dashboard. Full results and caveats are in the dashboard.

## Install

```bash
pip install -e ".[test]"
```

`ogcore` and `oguk` are not dependencies: they are needed only for `run`, and
`solve.py` imports them lazily, so every other command works without them. The
committed results used OG-Core 0.17.0 and OG-UK 0.3.2 at
[vahid-ahmadi/OG-UK@d0e6ae5](https://github.com/vahid-ahmadi/OG-UK/commit/d0e6ae535da4ffbface55f0e64fb2074583a46a6),
with policyengine 5.0.4 and policyengine-uk 2.90.2. The whole solve environment is pinned in `requirements-solve.txt`
(`pip install -r requirements-solve.txt`, then apply the patch below). OG-UK's calibration reads
PolicyEngine's UK data from Hugging Face, and two libraries read the token under different
names. Set both, or sign in once with `hf auth login`: every solve command fills in
whichever is missing from the saved login.

```bash
export HUGGING_FACE_TOKEN=...            # PolicyEngine
export HF_TOKEN="$HUGGING_FACE_TOKEN"    # huggingface_hub
```

The solve commands also set `HF_HUB_DISABLE_SHARED_BLOBS=1`, because huggingface-hub 2.0
otherwise stores the dataset read-only, and `DASK_DISTRIBUTED__SCHEDULER__WORKER_TTL=None`.

### Time-varying γ patch

Stock OG-Core indexes γ by industry only, so automation can step but not ramp.
`patches/ogcore-0.17.0-firm-gamma-tv.diff` adds a time dimension to `ogcore/firm.py`
(design and verification in `docs/firm_gamma_tv.md`). It is applied to the installed
package in the environment that runs the model; OG-Core itself is not modified.

```bash
SITE=$(python -c "import ogcore, os; print(os.path.dirname(os.path.dirname(ogcore.__file__)))")
python -c "import ogcore; assert ogcore.__version__ == '0.17.0', ogcore.__version__"
patch -d "$SITE" -p1 --dry-run < patches/ogcore-0.17.0-firm-gamma-tv.diff
patch -d "$SITE" -p1 < patches/ogcore-0.17.0-firm-gamma-tv.diff
```

`run` refuses to start if `ogcore.firm` is unpatched.

## Reproduce

**Check the committed results (no solve, a few minutes):**

```bash
pip install -e ".[test]"
python -m uk_growth_with_ai check --results uk_growth_with_ai/data/scenarios_surprise2027_uk_central.json
python -m uk_growth_with_ai dashboard --check
python -m pytest
```

Every solve's record is committed, and `rerun next` / `surprise next` skip any solve whose
record exists, so running a driver on a fresh clone solves nothing: it only reassembles the
committed records. To re-solve from scratch, point the output folder at an empty
directory, as the 22 Nov 2026 reproduction did (UK central 2027, `zeta_K = 0.1`,
identical to the committed data on all 36 reported series).

**Re-solve the headline 2027 set.** The commands, the run order and the exports are in
`docs/surprise_2027.md` ("Pipeline commands (2027)"). Each solve takes about 7 minutes,
one per process, one at a time. The baselines it starts from are the accepted R1–R4
baselines in `analysis/rerun/output`.

**Rebuild the dashboard data.** `python -m uk_growth_with_ai dashboard` writes
`aiScenarios.json` and `ukAiPaths.json` from the committed 2026-start results.
`surprise2027.json` and `surprise2028.json` come from
`analysis/surprise/build_dashboard_data.py --year 2027|2028`, which needs `WORK` set to the
folder holding the solves' TPI pickles (for the 2037–2040 investment gaps).
`cohorts2027.json` comes from `paper/cohort_welfare.py` and `methodFacts2027.json` from
`dashboard/scripts/build_method_facts.py`; both run from committed files.

**Re-solve the 2026-start set** (`docs/rerun_r1_r4.md`). `analysis/rerun/driver.sh` loops
over `rerun next` / `rerun step` and commits each solve's record by path. It pushes and
updates the progress comment on #27 only with `NO_PUSH=0`; `OUT` sets the output folder.

```bash
export HUGGING_FACE_TOKEN=... HF_TOKEN=...      # the same token under both names
export PY=/path/to/og-uk/venv/bin/python WORK=~/ugai-rerun-work OUT=~/ugai-rerun-out
analysis/rerun/driver.sh baseline zk0.1 zk0       # R1 baseline passes, per closure
python -m uk_growth_with_ai rerun gate --closure zk0.1 --outdir "$OUT"          # read the gate report
python -m uk_growth_with_ai rerun gate --closure zk0.1 --outdir "$OUT" --approve --note "..."
python -m uk_growth_with_ai rerun gate --closure zk0 --outdir "$OUT" --approve --note "..."
analysis/rerun/driver.sh arms zk0.1 zk0           # both arms, R4 secant for share_shift
python -m uk_growth_with_ai rerun assemble --closure zk0.1 --outdir "$OUT" --out scenarios.json
python -m uk_growth_with_ai check --results scenarios.json
```

`assemble` without `--out` writes `uk_growth_with_ai/data/scenarios_<closure>.json`.
Keep the machine awake (`caffeinate -i` on macOS; the drivers and `run_locked.sh` use
macOS-only `caffeinate` and `date -j`); run times are wall-clock. The plain
`run` command below solves with OG-UK's stock settings (no closure, demographics or
debt calibration) and writes to `./results/`; do not copy its output over the committed
files.

## Commands

```bash
python -m uk_growth_with_ai run [--only share_shift|share_shift_tfp] [--shapes ramp|step|both] [--g-n vendored|live]
                                [--baseline-only] [--baseline-spending]
                                [--tG1 N] [--g-y-annual X] [--out PATH]
python -m uk_growth_with_ai check [--results PATH] [--baseline-only]
python -m uk_growth_with_ai report [--arm share_shift_tfp_ramp|share_shift_ramp]
python -m uk_growth_with_ai obr
python -m uk_growth_with_ai dashboard [--check]
python -m uk_growth_with_ai rerun   {next,step,gate,assemble,status} --closure zk0.1|zk0 ...
python -m uk_growth_with_ai surprise {prepare,check-specs,next,step,gate,assemble,status} \
                                     --closure zk0.1|zk0|zk0.5 --start 2027|2028 [--scenario ...]
```

`report`, `obr` and `dashboard` read `uk_growth_with_ai/data/scenarios.json` (the
2026-start set) unless `--results` is given. `surprise --outdir` defaults to the folder for
`--start`, and the command stops if that folder was prepared for another year.

* `run` solves the steady state and transition path for the baseline and the shocked
  scenarios and writes `./results/scenarios.json` (never the committed file unless
  `--out` points there). `--baseline-only` stops after the baseline and the Z solve.
  `--baseline-spending` holds government spending and transfers at baseline levels.
  `--tG1` and `--g-y-annual` default to 10 and 0.010. `--g-n` defaults to `vendored`:
  the first five periods of OG-UK's run-time UN fetch must match the committed run's
  recorded `g_n` (to 1e-9), or the run raises `GNDriftError` rather than silently
  moving with the fetch date. Nothing is overwritten: the solve always uses the live
  fetch, because the tail, `g_n_ss`, `omega` and `imm_rates` come from it and were
  never recorded. `--g-n live` skips the check. See
  `uk_growth_with_ai/data/g_n_committed_run.json` for what is and is not checked.
* `check` runs the validation checks in issue #9 on a results file: no fiscal-rule break
  in 2030, the fiscal invariant of the recorded closure (a common G/Y, or baseline G
  levels under `--baseline-spending`), balanced growth against the OBR's potential
  output, the Z targets, the labour share and solution quality for the baseline and
  every arm. It exits 1 if an expected arm (`arms.py`, or the run's recorded
  `arms_requested`) is missing, any arm failed, or the file is malformed (issue #17).
  A baseline-only file must say so: new runs record it, older files need `--baseline-only`.
  It also checks the national accounts and signs: the model's resource-constraint error
  in every reported year (0.1% of GDP; only files solved before the demographics fix for
  #15, such as those in `data/legacy`, may carry a 2026 residual up to 1.0%, reported as
  KNOWN), Y − C − I − G (not net exports: public investment and net external flows
  are not saved), and positivity and share bands. Tolerances are documented in
  `checks.py`. WARN and KNOWN lines are counted in the summary but do not fail the run.
* `report` prints the year-by-year gaps, GDP growth, the labour share and, for
  `share_shift_tfp_ramp`, the comparison with Korinek et al. Table 3.
* `obr` compares the OBR-central baseline with the OBR's March 2026 EFO: GDP growth
  2027–30 and its components (productivity, population growth, balanced-growth rate).
* `dashboard` writes `dashboard/src/data/aiScenarios.json` and `ukAiPaths.json` from
  the 2026-start results (the 2027 and 2028 sets' files are built as in
  [Reproduce](#reproduce)); `--check` writes nothing and exits 1 if the committed files are stale.
  The test suite runs the same check, so hand edits to those files fail `pytest`.

Model output is detrended; the readers re-trend it with the `g_y` and `g_n` each
results file records (`--oguk-dir` or the vendored `data/og_uk_params.json` are used
only for results files that predate those fields).

## Dashboard

```bash
cd dashboard && bun install && bun dev
```

A Next.js app with three tabs: Story (the study read in four parts), Explore (Economy,
Public finances, Who gains and who loses, Households) and Method and sources (Overview,
Macro model method, Household method, Inputs, Evidence, Data and code). The 2027 set is
the default; `NEXT_PUBLIC_DATA=2028` reads the 2028-start set. Its model data files are
generated, not edited by hand.

## Layout

```
uk_growth_with_ai/
  scenarios.py       scenario definitions and run settings (tG1, g_y_annual)
  arms.py            the shocked arms a complete results file must contain
  calibrate.py       γ for a labour-share fall, the γ-only gain, the Z solvers
  solve.py           the OG-UK runner (lazy ogcore/oguk import, SS, TPI, diagnostics)
  checks.py          validation checks on a results file
  report.py          result tables and the re-trending
  obr.py             the OBR baseline comparison and the published OBR figures
  dashboard_data.py  builds the dashboard's data files from the results
  data_access.py     data loading
  cli.py             run | rerun | surprise | check | report | obr | dashboard
  rerun.py           the corrective reruns R1-R4, one solve per process
  surprise.py        the unanticipated shock (2027 and 2028 sets), R4, assembly
  demography.py      the g_n guard; un_cache.py, the UN data cache
  data/              scenarios_surprise2027_*.json and scenarios_surprise2028_*.json
                     (20 each: four scenarios, closures, fiscal rules),
                     scenarios.json (2026 start, zeta_K = 0.1), scenarios_zk0.json (zeta_K = 0),
                     legacy/ (earlier runs, unused), og_uk_params.json,
                     obr_history.json (OBR/ONS chart series, with provenance),
                     anthropic_us_2030.json
patches/             ogcore-0.17.0-firm-gamma-tv.diff
tests/               pytest over the functions and the committed numbers
analysis/            the solve pipelines and their committed records: rerun/ (R1-R4),
                     surprise/ and surprise2027/ (the 2028 and 2027 sets, drivers,
                     sanity and dashboard builders), closure/ (the #30 solves, used as
                     first guesses)
paper/               cohort_welfare.py (the cohort data behind the dashboard)
docs/                the OBR comparison write-up, the patch design
dashboard/           the Next.js front end
```

## Tests

```bash
python -m pytest
```
