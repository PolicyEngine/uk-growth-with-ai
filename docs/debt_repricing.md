# Debt/GDP with debt repriced at the OBR's speed

27 December 2026. Arithmetic on the committed solves for a surprise in 2027. No model run. This note replaces the November draft (pull request 43), which covered the 2028 set only.

## Result

In the model, debt/GDP ends above the no-shock path in 2036 in all 24 cells (four scenarios, three arms, ζK = 0.1 and 0; common fiscal rule). With the rise in the interest rate reaching debt at the OBR's speed, "debt/GDP is higher" holds in **twenty of the twenty-four cells**, in 2035 and in 2036. The four where it does not are the main arm of UK high and of Korinek et al., at both closures. Where it holds, the 2036 rise is 9–66% of the model's.

At the sensitivity closure (ζK = 0.5) it holds in **eleven of twelve cells** in both years. The exception is the main arm of Korinek et al.

## Why

OG-UK's government debt is one-period debt: the whole stock pays the current interest rate every year, so a rise in the rate reaches all debt at once. UK debt reprices over many years. In the main arm the 2036 rise depends on that interest effect: without it, debt/GDP ends below the path in all eight cells at ζK = 0.1 and 0. This note asks how much of the rise remains when the rate rise reaches the stock at the speed in the OBR's debt interest ready reckoner.

## Method

`analysis/surprise/debt_repricing.py` reports the model's debt recursion for each common-rule arm, against the no-shock restart at the same closure.

- **Held from the solves:** GDP, the primary balance, the market interest rate and the no-shock path. Lower debt interest feeds back to nothing else (first order).
- **Changed:** the rate paid on debt. Each year's change in the rate gap (arm less restart) reaches the debt stock in steps, following the schedule below.
- **One copy of the recursion.** The script uses `repriced_debt_pp` and the OBR constants from `analysis/surprise/build_dashboard_data.py`, the code that writes the dashboard's `debt_gdp_pp_obr_repricing_late`.

In model units, with *g* the growth factor, *r* the rate paid in the solve and *r̃* the slower rate:

    D̃[t+1] = D[t+1] + ((1 + r̃[t]) D̃[t] − (1 + r[t]) D[t]) / g[t+1]
    r̃[t]   = r_ref[t] + Σ φ[t − s + 1] (gap[s] − gap[s−1]),   s = shock year … t

φ[k] is the share of a lasting rate rise that has reached the debt stock in its k-th year. φ = 1 in every year returns the solve.

### Pass-through schedule, and where the OBR's figures end

The source is the OBR's October 2026 debt interest ready reckoner ([table 5.1](https://obr.uk/download/october-2026-economic-and-fiscal-outlook-detailed-forecast-tables-debt-interest-ready-reckoner/)). It gives the cost of a 1 percentage point rise that starts in 2026-27 and lasts through the forecast:

| £ billion | 2026-27 | 2027-28 | 2028-29 | 2029-30 | 2030-31 | 2031-32 |
|---|---|---|---|---|---|---|
| Gilt rates | 1.1 | 3.7 | 6.5 | 8.7 | 10.6 | 12.6 |
| Short rates | 6.5 | 7.2 | 6.6 | 6.2 | 5.5 | 5.2 |

- The two rows are added, because the model has one interest rate. The inflation row is left out, because the model's rate is real.
- They are divided by 1% of public sector net debt, the stock the model's 95% of GDP is matched to, averaged over each year's opening and closing stock. It comes from the same forecast's [aggregates tables](https://obr.uk/download/october-2026-economic-and-fiscal-outlook-detailed-forecast-tables-aggregates/) 6.13 and 6.17.
- **These OBR figures are carried from the November draft, which read them on 13 November 2026. They were not re-read for this note.**

Applied to a rise that starts in 2027:

| Year of the rise | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Calendar year | 2027 | 2028 | 2029 | 2030 | 2031 | 2032 | 2033 | 2034 | 2035 |
| Source | OBR | OBR | OBR | OBR | OBR | OBR | extended | extended | extended |
| Share passed through | 26.2% | 35.3% | 40.3% | 44.0% | 46.2% | 49.7% | 52.9% | 56.0% | 59.2% |
| Share, flat tail | 26.2% | 35.3% | 40.3% | 44.0% | 46.2% | 49.7% | 49.7% | 49.7% | 49.7% |

**The OBR publishes six years.** They cover interest paid in 2027 to 2032, so 2033 is the last debt/GDP figure that uses only published shares. The 2035 figure uses two extended years (2033 and 2034) and the 2036 figure three (2033 to 2035). The extension adds the average yearly step of years three to six. The "flat tail" column instead holds the share at its sixth-year value. No sign in 2035 or 2036 depends on this choice.

## Results: surprise in 2027

Debt/GDP gap against the no-shock restart, percentage points. 2036 is year 10 after the shock and the first year of the model's debt rule; 2035 is year 9, the same distance from the shock as 2036 in the 2028 set. "Break-even share" is the constant share of the model's rate gap at which the 2036 gap is zero. "None (higher)" means debt/GDP ends higher even with no interest effect.

| ζK | Scenario | Arm | 2030 model | 2030 OBR speed | 2035 model | 2035 OBR speed | 2036 model | 2036 OBR speed | 2036 OBR speed, flat tail | 2036 break-even share |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.1 | UK low | Main | −0.07 | −0.24 | +0.84 | +0.22 | +1.02 | +0.32 | +0.31 | 17.2% |
| 0.1 | UK low | Technology unchanged | +0.17 | +0.01 | +1.17 | +0.60 | +1.38 | +0.74 | +0.73 | none (higher) |
| 0.1 | UK low | Stress test | +0.38 | +0.23 | +1.47 | +0.94 | +1.69 | +1.10 | +1.09 | none (higher) |
| 0.1 | UK central | Main | −0.12 | −0.51 | +1.99 | +0.58 | +2.41 | +0.84 | +0.80 | 13.3% |
| 0.1 | UK central | Technology unchanged | +0.36 | −0.00 | +2.66 | +1.36 | +3.14 | +1.67 | +1.64 | none (higher) |
| 0.1 | UK central | Stress test | +0.87 | +0.54 | +3.38 | +2.19 | +3.91 | +2.56 | +2.53 | none (higher) |
| 0.1 | UK high | Main | −1.34 | −2.11 | +2.06 | −0.68 | +2.73 | −0.35 | −0.41 | 50.0% |
| 0.1 | UK high | Technology unchanged | +0.57 | −0.08 | +4.77 | +2.41 | +5.65 | +2.98 | +2.93 | none (higher) |
| 0.1 | UK high | Stress test | +1.59 | +0.99 | +6.21 | +4.05 | +7.19 | +4.74 | +4.69 | none (higher) |
| 0.1 | Korinek et al. | Main | −3.00 | −4.07 | +1.12 | −2.75 | +1.91 | −2.43 | −2.52 | 75.4% |
| 0.1 | Korinek et al. | Technology unchanged | +0.69 | −0.19 | +6.36 | +3.19 | +7.55 | +3.96 | +3.89 | none (higher) |
| 0.1 | Korinek et al. | Stress test | +2.15 | +1.35 | +8.42 | +5.54 | +9.77 | +6.48 | +6.41 | none (higher) |
| 0 | UK low | Main | +0.12 | −0.11 | +0.83 | +0.04 | +0.97 | +0.09 | +0.07 | 38.1% |
| 0 | UK low | Technology unchanged | +0.34 | +0.14 | +1.17 | +0.44 | +1.34 | +0.52 | +0.51 | 7.1% |
| 0 | UK low | Stress test | +0.33 | +0.12 | +1.14 | +0.41 | +1.31 | +0.49 | +0.47 | 9.9% |
| 0 | UK central | Main | +0.33 | −0.18 | +1.97 | +0.17 | +2.30 | +0.28 | +0.24 | 35.5% |
| 0 | UK central | Technology unchanged | +0.78 | +0.30 | +2.66 | +0.99 | +3.05 | +1.17 | +1.13 | 8.1% |
| 0 | UK central | Stress test | +0.74 | +0.26 | +2.60 | +0.92 | +2.99 | +1.09 | +1.05 | 10.5% |
| 0 | UK high | Main | −0.38 | −1.39 | +2.01 | −1.55 | +2.48 | −1.51 | −1.59 | 65.1% |
| 0 | UK high | Technology unchanged | +1.39 | +0.53 | +4.79 | +1.72 | +5.50 | +2.04 | +1.97 | 9.5% |
| 0 | UK high | Stress test | +1.34 | +0.47 | +4.70 | +1.62 | +5.41 | +1.93 | +1.86 | 11.4% |
| 0 | Korinek et al. | Main | −1.56 | −2.99 | +1.02 | −4.06 | +1.49 | −4.19 | −4.30 | 85.4% |
| 0 | Korinek et al. | Technology unchanged | +1.85 | +0.68 | +6.40 | +2.24 | +7.36 | +2.66 | +2.56 | 10.5% |
| 0 | Korinek et al. | Stress test | +1.79 | +0.62 | +6.31 | +2.13 | +7.25 | +2.54 | +2.44 | 12.2% |

How many cells keep debt/GDP higher:

| Closures | Year | Cells | Higher in the model | Higher at the OBR's speed | Rise as a share of the model's |
|---|---|---:|---:|---:|---:|
| ζK = 0.1 and 0 | 2035 | 24 | 24 | 20 | 5–66% |
| ζK = 0.1 and 0 | 2036 | 24 | 24 | 20 | 9–66% |
| ζK = 0.5 | 2035 | 12 | 11 | 11 | 1–95% |
| ζK = 0.5 | 2036 | 12 | 12 | 11 | 52–95% |

- **2036, main arm.** UK low and UK central stay above the path, at 9–35% of the model's rise. UK high and Korinek et al. end below it at both closures.
- **2036, technology unchanged and stress test.** Debt/GDP stays higher in all sixteen cells, at 35–66% of the model's rise.
- **2035.** The same twenty cells stay higher. The smallest is UK low's main arm at ζK = 0 (+0.04pp, against +0.83pp in the model).
- **2030, the headline year.** The sign changes from higher to lower in five cells: technology unchanged at ζK = 0.1 for UK central (zero to rounding), UK high and Korinek et al., and the main arm at ζK = 0 for UK low and UK central.

### Sensitivity closure, ζK = 0.5

| ζK | Scenario | Arm | 2030 model | 2030 OBR speed | 2035 model | 2035 OBR speed | 2036 model | 2036 OBR speed | 2036 OBR speed, flat tail | 2036 break-even share |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.5 | UK low | Main | −0.66 | −0.70 | +0.55 | +0.37 | +0.78 | +0.59 | +0.59 | none (higher) |
| 0.5 | UK low | Technology unchanged | −0.37 | −0.41 | +0.88 | +0.73 | +1.13 | +0.96 | +0.95 | none (higher) |
| 0.5 | UK low | Stress test | +0.46 | +0.44 | +1.85 | +1.74 | +2.14 | +2.02 | +2.01 | none (higher) |
| 0.5 | UK central | Main | −1.48 | −1.58 | +1.28 | +0.91 | +1.83 | +1.41 | +1.40 | none (higher) |
| 0.5 | UK central | Technology unchanged | −0.90 | −0.99 | +1.96 | +1.62 | +2.53 | +2.14 | +2.14 | none (higher) |
| 0.5 | UK central | Stress test | +1.07 | +1.01 | +4.24 | +4.00 | +4.91 | +4.63 | +4.63 | none (higher) |
| 0.5 | UK high | Main | −4.11 | −4.29 | +0.70 | +0.01 | +1.63 | +0.85 | +0.83 | none (higher) |
| 0.5 | UK high | Technology unchanged | −1.80 | −1.95 | +3.39 | +2.80 | +4.43 | +3.76 | +3.75 | none (higher) |
| 0.5 | UK high | Stress test | +1.94 | +1.84 | +7.69 | +7.29 | +8.91 | +8.44 | +8.43 | none (higher) |
| 0.5 | Korinek et al. | Main | −7.01 | −7.27 | −0.76 | −1.71 | +0.42 | −0.64 | −0.66 | 77.6% |
| 0.5 | Korinek et al. | Technology unchanged | −2.59 | −2.80 | +4.39 | +3.63 | +5.79 | +4.93 | +4.91 | none (higher) |
| 0.5 | Korinek et al. | Stress test | +2.60 | +2.47 | +10.34 | +9.82 | +11.98 | +11.38 | +11.37 | none (higher) |

In 2035 the main arm of Korinek et al. is below the path in the model too, so eleven cells are higher before and after repricing. UK high's main arm in 2035 is +0.01pp, close to zero.

## Checks

- **Dashboard.** All 36 repriced 2036 values in `dashboard/src/data/surprise2027.json` (24 cells and the 12 at ζK = 0.5) are reproduced with a largest difference of 0; the test allows 1e-12pp. The same holds for the 36 in `surprise2028.json`.
- **Full pass-through** returns the solve's own gap in every cell and year reported, to 1e-9pp.
- **Separate derivation.** `tests/test_debt_repricing.py` derives the result again in another form, tracking only the difference *E* between slower and model debt: E[t+1] = ((1 + r̃[t]) E[t] + (r̃[t] − r[t]) D[t]) / g[t+1]. It agrees to 1e-9pp. For UK central's main arm at ζK = 0.1:

| Interest paid in | Market rate gap, bp | Gap reaching debt, bp | Debt/GDP a year later, less the model's, pp |
|---|---:|---:|---:|
| 2027 | 11.7 | 3.1 | −0.08 |
| 2028 | 20.5 | 6.4 | −0.21 |
| 2029 | 29.1 | 10.1 | −0.39 |
| 2030 | 37.7 | 14.0 | −0.62 |
| 2031 | 36.7 | 15.5 | −0.83 |
| 2032 | 35.9 | 16.6 | −1.03 |
| 2033 | 35.2 | 17.4 | −1.22 |
| 2034 | 34.6 | 18.3 | −1.40 |
| 2035 | 34.2 | 19.3 | −1.58 |

  To three decimals, the last row takes the model's +2.414pp in 2036 to +0.835pp.
- **Budget residual.** Rebuilding debt from the arm's own primary deficit, instead of from the solve's debt path, gives +0.83pp for that cell and −2.45pp in place of −2.43pp for Korinek et al. The difference is the solves' budget-identity residual, which the form used here removes.

### The 2028 set

`--year 2028` gives the November draft's figures for all 24 cells; the solve records are unchanged. The main arm at ζK = 0.1:

| Scenario | 2028 set, 2036 | 2028 set, 2036 break-even share | 2027 set, 2035 | 2027 set, 2036 |
|---|---:|---:|---:|---:|
| UK low | +0.21 | 21.7% | +0.22 | +0.32 |
| UK central | +0.58 | 17.7% | +0.58 | +0.84 |
| UK high | −0.69 | 56.6% | −0.68 | −0.35 |
| Korinek et al. | −2.77 | 83.4% | −2.75 | −2.43 |

At the same distance from the shock (2035 here, 2036 there) the two sets differ by at most 0.021pp in these four cells. In the 2028 set, twenty of twenty-four cells stay higher in 2036 and nineteen in 2035, where UK low's main arm at ζK = 0 is −0.00pp.

## Limits

- First order. Lower debt interest would also change household saving, the interest rate and tax receipts. None of that is fed back.
- The ready reckoner is for a rise in nominal rates on today's debt stock. The model's rate is real, and its debt stock in 2027–36 is not the OBR's.
- Pass-through beyond year six is extended, not published.
- The debt rule starts in 2036. Debt at the start of that year is already set, so the rule changes debt from 2037, but it can move 2036 GDP, the denominator. The 2035 column is free of the rule's first year.
- Only the common fiscal rule is repriced, not the fixed-spending and debt-neutral variants.

## Suggested reader caveat

> The model reprices all government debt at the new interest rate at once. At the speed implied by the OBR's ready reckoner, debt/GDP in 2036 is still higher in twenty of twenty-four cells, by 9–66% of the model's rise. In the main arm of the UK high and Korinek et al. scenarios it ends lower than the no-shock path.

## Reproduce

    python analysis/surprise/debt_repricing.py --year 2027
    python analysis/surprise/debt_repricing.py --year 2028
    python -m pytest tests/test_debt_repricing.py
