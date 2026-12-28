# UK central on a slower path

`gy0.008/` holds UK central at the central closure (ζK = 0.1), re-solved on 28 December 2026 with
productivity growth of 0.8% a year in place of 1.0%. The difference is the size the OBR's
central AI boost reaches at the five-year horizon. The baseline was recalibrated first
(`baseline_p1.json`) and passed its gate.

| 2030, against the same path without the scenario | Slower path | Main path |
|---|---:|---:|
| GNI, main arm | +0.57% | +0.57% |
| GDP, main arm | +0.89% | +0.91% |
| Wage, main arm | -1.30% | -1.27% |
| GNI, technology unchanged | +0.15% | +0.15% |
| GDP, technology unchanged | +0.45% | +0.47% |

The effect hardly depends on the path's growth rate. This does not remove the overlap with the
OBR's assumption: what UK central adds to the OBR's own path is in the paper's overlap table.

The solver settings (`UGAI_G_Y_ANNUAL`) and the summary script are only on the branch
`analysis/sensitivity-2027`, so these records cannot be reproduced from `main` yet.
