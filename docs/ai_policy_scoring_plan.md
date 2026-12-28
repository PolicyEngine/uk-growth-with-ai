# Scoring policy under an AI baseline, and moving the shared parts out

Status, 28 December 2026: a plan. Nothing here has been solved. It answers the last
section of issue #20.

## 1. The first policy score

**Question.** If the UK adopts a policy that speeds up AI, what does it add to GDP,
national income, pay and the public finances, on top of the AI already expected?

**Comparison.** IMF Selected Issues Paper SIP/2026/072, Table 1 (p.29), gives two
policies on top of its AI baseline:

| Policy | What the IMF changes | TFP, year 5 | Output, year 5 |
|---|---|---:|---:|
| Regulatory reform | Removes half of an estimated regulatory limit on AI use | +0.22pp | +1.24pp |
| Skills investment | Halves the pay premium of AI specialists | +0.15pp | +0.83pp |

**Method.** Three runs in the 2027 set-up, at the central closure:

1. the IMF's AI baseline (TFP +0.53%, labour share −1.96pp);
2. the same with regulatory reform (+0.75%, −2.78pp);
3. the same with skills investment (+0.68%, −2.52pp).

The policy's effect is run 2 or 3 minus run 1. The labour-share falls use the rule UK
central already uses: the TFP gain divided by the IMF's 27% cost saving per automated task
(`docs/uk_calibration.md`). The inputs are in `analysis/policy/imf_policy_targets.json`.

**What to expect.** Scaling UK central's solved arms in a straight line gives about +0.5%
of GDP and +0.3% of GNI in 2030 for regulatory reform, and about two thirds of that for
skills. The IMF's GDP effects are larger because capital responds more in its model. These
are rough figures to check the runs against, not results.

**To settle before solving.** The model's ramp ends in year 4, and the IMF prints its policy
gains only for years 5 and 10. Using year-5 inputs in year 4 brings the IMF's path forward by a
year, which `docs/uk_calibration.md` avoids for UK central. The better design is a five-year
ramp for all three runs, read in 2031.

**Limits.** The cost of either
policy is not included, because the IMF gives none. The model has no regulation or skills
in it: the policy enters only through its effect on productivity and the labour share.

**Where it lands.** The four IMF policy claims are in the draft scorecard rows as
`not_computed`. The two year-5 rows would take these results. The year-10 rows need an
input path that keeps growing after 2030.

## 2. PolicyEngine Macro

Macro's own rule (PolicyEngine/macro#181) is that OG-UK gets new machinery only when a
scorecard comparison needs it. The policy score above is that comparison. Once it is run,
Macro would need:

- **A technology-path scenario**: a named, sourced list of years with the capital share and
  productivity in each, checked for shape, range and matching lengths.
- **A dated `EconomicAssumptions`**: today it holds one earnings factor applied flat from a
  start year. A path needs one factor a year, with the flat case unchanged.
- **A `ScoreResult`** of type `scenario`, reading solved results rather than solving on the
  server: one solve takes 10 minutes or more and about 30 GB of memory.

## 3. OG-Core

A capital share that varies over time is a patch in `patches/`. The version for OG-Core
0.25 would make `gamma` a time-by-industry parameter, as `Z` already is. This study stays
on its patched 0.17.0, so that its results do not change.
