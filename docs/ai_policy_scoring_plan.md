# Scoring policy under an AI baseline, and moving the shared parts out

Status, 28 December 2026: section 1 is solved. Sections 2 and 3 are plans. This answers the
last section of issue #20.

## 1. The first policy score

**Question.** If the UK adopts a policy that speeds up AI, what does it add to GDP,
national income, pay and the public finances, on top of the AI already expected?

**Comparison.** IMF Selected Issues Paper SIP/2026/072, Table 1 (p.29), gives two
policies on top of its AI baseline:

| Policy | What the IMF changes | TFP, year 5 | Output, year 5 |
|---|---|---:|---:|
| Regulatory reform | Removes half of an estimated regulatory limit on AI use | +0.22pp | +1.24pp |
| Skills investment | Halves the pay premium of AI specialists | +0.15pp | +0.83pp |

**Method.** Three runs in the 2027 set-up, at the central closure, with a five-year ramp so
that the IMF's year-5 inputs are reached in 2031:

1. the IMF's AI baseline (TFP +0.53%, labour share −1.96pp);
2. the same with regulatory reform (+0.75%, −2.78pp);
3. the same with skills investment (+0.68%, −2.52pp).

The policy's effect is run 2 or 3 minus run 1. The labour-share falls use the rule UK
central already uses: the TFP gain divided by the IMF's 27% cost saving per automated task
(`docs/uk_calibration.md`). The inputs are in `analysis/policy/imf_policy_targets.json`.

**Results.** Each policy's effect, as the difference from the AI baseline run, in percentage
points of the path without the scenario (`analysis/policy/results.json`):

| 2031 | Regulatory reform | Skills investment |
|---|---:|---:|
| GDP, this model | +0.55 | +0.37 |
| GDP, IMF year 5 | +1.24 | +0.83 |
| National income (GNI) | +0.35 | +0.24 |
| Net national income | +0.18 | +0.12 |
| Wage per effective hour | -0.58 | -0.40 |

- **GDP rises by a little under half of the IMF's gain.** The TFP input is the same. Capital
  supply is less elastic here (`docs/literature_comparison.md`).
- **The two policies rank as in the IMF paper**, and in nearly the same proportion.
- **The wage falls.** This follows from the input rule: a larger TFP gain comes with a larger
  fall in the labour share. The IMF does not publish a wage effect for either policy.
- **Debt.** The debt ratio hardly differs in 2031. By 2036 it is 1.06 and 0.72 points of GDP
  higher than in the AI baseline run, under the common fiscal rule.

The AI baseline run itself gives GDP +1.19% in 2031, against the IMF's +3.26% at year 5.

**Limits.** Neither policy's cost is included, because the IMF gives none. The model has no
regulation or skills in it: a policy enters only through productivity and the labour share.
Only the central closure was solved. The IMF measures against no AI; the path here already
contains the OBR's AI assumption.

**Where it lands.** The two year-5 policy claims in the scorecard rows take these results. The
year-10 claims stay `not_computed`: the inputs here stop growing in 2031, and the IMF's do not.

**To reproduce:** `UGAI_RAMP_YEARS=5` and
`UGAI_TARGETS_JSON=analysis/policy/imf_policy_targets.json`, then `surprise step --stage arms`
for each scenario in an output directory of its own that holds the main set's continuation and
gate. `python analysis/policy/summarise.py` rebuilds the results.

## 2. PolicyEngine Macro

Macro's own rule (PolicyEngine/macro#181) is that OG-UK gets new machinery only when a
scorecard comparison needs it. The policy score above is that comparison. It has now been
run, so Macro would need:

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
