# OG-UK against OBR: what is numerically comparable, and what does not match

> **Superseded (26 December 2026).** This note was first written for an early OG-UK run with
> `g_y_annual = 0.011`. That run is not in the repository, so the growth table and the OG-UK
> column of the components table below cannot be recomputed and are left as written. Do not
> quote them. For the committed 2026-start run (`uk_growth_with_ai/data/scenarios.json`,
> `g_y_annual = 0.010`), `python -m uk_growth_with_ai obr` gives:
>
> | | OG-UK | OBR, March 2026 EFO |
> |---|---|---|
> | GDP growth 2027, 2028, 2029, 2030 | 1.61%, 1.54%, 1.58%, 1.57% | |
> | GDP growth, 2027–30 mean | 1.57% | 1.6% |
> | Productivity growth, medium term | 1.01% | 1.0% |
> | Population growth 21–100, 2030 (OBR: labour supply) | 0.76% | 0.5% |
> | Balanced-growth rate, 2030 (OBR: potential output) | 1.77% | 1.5% |
> | Balanced-growth rate, 2026→27 (OBR: potential output, 2026) | 1.78% | 1.2% |
>
> The OBR column is the March 2026 forecast, the vintage the model baseline uses, not the
> OBR's October 2026 forecast.
>
> Current documents: [`README.md`](../README.md) (results and commands),
> [`rerun_r1_r4.md`](rerun_r1_r4.md) (the baseline and its growth and debt paths),
> [`closure_choice.md`](closure_choice.md) (capital closure),
> [`surprise_2027.md`](surprise_2027.md) (the headline 2027 set) and
> [`uk_calibration.md`](uk_calibration.md) (scenario inputs).

Answers a question from Max: *"on the OLG model — what OBR result is this intending
to replicate?"*

Short answer: **nothing, currently.** The `og-model-dashboard` "OBR comparison" tab is a
**structural** comparison against OBR Working Paper No. 22, *A new UK overlapping generations
model* (April 2025) — Production, Households, Bequests, Tax system, Government, Open economy,
Solution and calibration. It compares model architecture, not numbers. OG-UK takes calibration
inputs from the EFO but does not target any published OBR result.

This note sets out what a numerical comparison would look like, reports the one that can be
made today, and records two findings that came out of making it.

## What can be compared today

Run: OG-UK 1-sector baseline, `start_year=2026`, no reform, `epsilon=1.0`, `gamma=0.35`.
Real GDP growth re-trended at `g_y + g_n`.

| year | OG-UK | OBR (March 2026 EFO) |
|---|---|---|
| 2027 | 1.82% | |
| 2028 | 1.60% | |
| 2029 | 1.65% | |
| 2030 | 1.62% | |
| **2027-30 mean** | **1.67%** | **1.60%** |

Source for the OBR figure: March 2026 EFO para 1.10 — *"We expect GDP growth to pick up to
average 1.6 per cent a year from 2027 to 2030."*

**The headline matches to +0.07pp.** That is a genuine validation of the baseline and worth
stating.

## But the components do not match

| | OBR (March 2026 EFO) | OG-UK | gap |
|---|---|---|---|
| Productivity growth, medium term | **1.0%** (para 1.2) | 1.1% (`g_y_annual`) | +0.1pp |
| Labour supply growth by 2030 | **0.5%** (para 1.2) | 0.63% (`g_n`) | +0.13pp |
| **Potential output growth, 2030** | **1.5%** (paras 1.10, 2.10) | **1.73%** | **+0.23pp** |
| Potential output growth, 2026 | 1.2% (para 2.10) | 1.85% | +0.65pp |

OG-UK runs hot on **both** components. Realised GDP growth only lines up because the
transition dynamics pull it back down. That is a coincidence, not an agreement, and it should
not be presented as a validation without this table beside it.

## Finding 1: `g_y_annual` is mis-sourced

`oguk/api.py` documents the parameter as:

> `g_y_annual = 0.011` — OBR "Economic and Fiscal Outlook" (Nov 2025), Table 1.1:
> **potential output growth** ~1.1% per year.

But OG-Core defines `g_y_annual` as *"Annual growth rate of **labor augmenting technological
change**"* — productivity growth, not potential output growth. OBR separates the two
explicitly (March 2026 EFO, para 1.2):

> "we assume that **productivity growth** will pick up to **1 per cent** in the medium term,
> while **labour supply growth** declines ... to **½ a per cent** by 2030"

with potential output growth of 1.5% being the sum. Since OG-UK already carries labour-force
growth separately in `g_n`, setting `g_y` to potential output growth **double-counts labour
supply**.

**Fix:** `g_y_annual = 0.010`. That brings implied potential output growth from 1.73% to
1.63%, close to OBR's 1.5%.

Every re-trended figure produced so far inherits this, including the AI scenario results in
#12 and the OG-UK dashboards.

### Updated (Nov 2026)

1. **The value stays 0.010; the baseline is labelled "OBR central".** The 1.0%
   productivity path already contains the OBR's own AI assumption, which ramps in with
   adoption along a non-linear path (Briefing paper No.9: a central ~0.2pp at the
   forecast horizon, para B.14; its J-curve reaches 0.1pp a year by year five, para B.12). `g_y` is a scalar and cannot carry that profile, so netting a flat
   0.2pp off (0.008, briefly tried in #22) would remove more AI than the OBR assumes over
   2026–30. The baseline is therefore described as "OBR central". The scenario inputs
   are published whole-AI effects and are not net of the OBR's own. Each gap is the
   effect of inputs of that size, between two runs with the same `g_y`. Against the
   OBR's forecast itself, the labour-share shift is all additional; the productivity
   gain is not (the OBR path has about 0.19–0.33% by year 4 of adoption, BP9 Chart
   B.4, that is all or nearly all of UK low's input, 48–83% of UK central's, 12–21% of UK high's and 6–11% of Korinek's), so that comparison lies between `share_shift_tfp` and the fixed-input
   `share_shift` (`_zfixed`) arm (issue #27, revised 18 Nov 2026). The
   committed results record `g_y_annual_used = 0.010`.
2. **The "1.73% to 1.63%" arithmetic above is stale.** It was computed on the vendored
   OG-UK default `g_n` (0.748% falling to 0.625%). The committed run's own demographics
   are *flat* at about 0.77%, so the run's implied potential output growth is 1.77%, not
   1.63% — 0.27pp above the OBR's 1.5%, and `checks.py`'s tolerance of 0.3pp is what
   passes it (`.audit/07-calibration-sensitivity.md` §3). The declining path this document
   describes is not the path the published numbers used.

## Finding 2: the OBR has published its own AI scenarios

The March 2026 EFO contains four scenarios, two of which are structural. The one directly
relevant here:

> "**technological displacement** substitute for labour, increasing capital deepening and
> raising productivity for workers who remain employed. We assume that this higher trend
> productivity fully offsets lower employment to leave the level of GDP unchanged but that
> this increase in average labour productivity is not reflected in higher real earnings. This
> implies a **lower labour share and a higher corporate profit share** relative to our central
> forecast. As labour income faces a higher effective tax rate, this **reduces the
> tax-richness of economic activity**."

with equilibrium unemployment rising to **5.5%** in both structural scenarios, and method in
OBR *Briefing Paper No. 9: Forecasting productivity* (Nov 2025), Annex B.

This is the official UK benchmark for exactly the question this project is asking — same
mechanism (capital deepening, falling labour share) and the same fiscal consequence. It is a
better anchor for UK AI work than Anthropic's US scenarios, and unlike Anthropic it is
directly replicable:

- GDP level **unchanged** versus central forecast
- labour share **down**, profit share **up**
- structural unemployment **5.5%**
- revenue **falls** despite unchanged GDP, because labour income is taxed more heavily

The last point is the interesting one and is squarely a PolicyEngine question: OBR asserts
reduced "tax-richness" but does not decompose it across households.

## What a full numerical comparison would need

1. **Baseline validation against the EFO path**, not one growth rate. OBR publishes borrowing
   (5.2% of GDP in 2024-25 falling to 4.3%), debt and receipts year by year; OG-UK produces all
   three. Data: <https://obr.uk/data/> (historical forecast database) and Annex A of the EFO.
2. **Replicate the technological-displacement scenario** and check whether OG-UK reproduces
   "GDP unchanged, labour share down, revenue down".
3. **OBR WP No. 22 simulations**, if that paper publishes reform results that can be re-run.

(1) should come first: it is cheap, and it is what makes any scenario result credible.

## Sources

- OBR, *Economic and fiscal outlook, March 2026* —
  [PDF](https://assets.publishing.service.gov.uk/media/69a6d7b62e1f4fbda4252208/economic-and-fiscal-outlook-march-2026-web-accessible.pdf)
  (paras 1.2, 1.10, 2.10, and the scenarios box)
- OBR, *Briefing Paper No. 9: Forecasting productivity* (Nov 2025), Annex B — AI productivity scenarios
- OBR, *Working Paper No. 22: A new UK overlapping generations model* (April 2025)
- OBR data downloads — <https://obr.uk/data/>. Note `obr.uk` rejects automated requests;
  the CRAN package [`obr`](https://rdrr.io/cran/obr/man/get_efo_economy.html) wraps the data
  API if a scripted pull is wanted.
