# Debt/GDP with debt repriced at the OBR's speed

27 December 2026. Arithmetic on the committed solves for a surprise in 2027. No model run. This note replaces the November draft (pull request 43), which covered the 2028 set only.

## Result

In the model, debt/GDP ends above the no-shock path in 2036 in all 24 cells (four scenarios, three arms, ζK = 0.1 and 0; common fiscal rule). With the rise in the interest rate reaching debt at the OBR's speed, "debt/GDP is higher" holds in **twenty of the twenty-four cells**, in 2035 and in 2036. The four where it does not are the main arm of UK high and of Korinek et al., at both closures. Where it holds, the 2036 rise is 8–66% of the model's.

At the sensitivity closure (ζK = 0.5) it holds in **eleven of twelve cells** in 2036 and **ten of twelve cells** in 2035. The main arm of Korinek et al. ends lower in both years. The main arm of UK high is level with the path in 2035 (−0.003pp).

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
- They are divided by 1% of public sector net debt, the stock the model's 95% of GDP is matched to, averaged over each year's opening and closing stock. It is the £ billion row of Table A.9 (p. 188) of the [October 2026 Economic and fiscal outlook](https://assets.publishing.service.gov.uk/media/6ae4a7a9ec36e258a1998484/economic-and-fiscal-outlook-october-2026-web-accessible.pdf): 2,918, 3,082, 3,239, 3,384, 3,487, 3,583 and 3,695 for the end of 2025-26 to 2031-32.
- **Net debt was read in the Outlook on 27 December 2026. The two ready reckoner rows were not re-read:** they are carried from the November draft, which read them on 13 November 2026.
- **Correction, 27 December 2026.** Earlier versions rebuilt net debt in £ billion from central government gross debt and the two shares of GDP. The shares have different denominators: the net debt share uses GDP centred on end-March (£3,135 billion for 2025-26, Table A.3, p. 182), and the gross debt figures imply a smaller GDP (£3,044 billion). Which GDP that is was not established: it is not the financial-year figure in Table A.3 (£3,070 billion), and the gross debt tables were not re-read. Net debt came out 1.5–2.9% too low and the pass-through 0.7–0.9 points too high. The published row replaces it. No 2036 sign changes, and one 2035 sign does: UK high's main arm at ζK = 0.5, from +0.01pp to −0.00pp.

Applied to a rise that starts in 2027:

| Year of the rise | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Calendar year | 2027 | 2028 | 2029 | 2030 | 2031 | 2032 | 2033 | 2034 | 2035 |
| Source | OBR | OBR | OBR | OBR | OBR | OBR | extended | extended | extended |
| Share passed through | 25.5% | 34.4% | 39.4% | 43.2% | 45.5% | 49.0% | 52.1% | 55.3% | 58.5% |
| Share, flat tail | 25.5% | 34.4% | 39.4% | 43.2% | 45.5% | 49.0% | 49.0% | 49.0% | 49.0% |

**The OBR publishes six years.** They cover interest paid in 2027 to 2032, so 2033 is the last debt/GDP figure that uses only published shares. The 2035 figure uses two extended years (2033 and 2034) and the 2036 figure three (2033 to 2035). The extension adds the average yearly step of years three to six. The "flat tail" column instead holds the share at its sixth-year value. No sign in 2035 or 2036 depends on this choice.

## Results: surprise in 2027

Debt/GDP gap against the no-shock restart, percentage points. 2036 is year 10 after the shock and the first year of the model's debt rule; 2035 is year 9, the same distance from the shock as 2036 in the 2028 set. "Break-even share" is the constant share of the model's rate gap at which the 2036 gap is zero. "None (higher)" means debt/GDP ends higher even with no interest effect.

| ζK | Scenario | Arm | 2030 model | 2030 OBR speed | 2035 model | 2035 OBR speed | 2036 model | 2036 OBR speed | 2036 OBR speed, flat tail | 2036 break-even share |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.1 | UK low | Main | −0.07 | −0.25 | +0.84 | +0.21 | +1.02 | +0.31 | +0.30 | 17.2% |
| 0.1 | UK low | Technology unchanged | +0.17 | +0.01 | +1.17 | +0.60 | +1.38 | +0.73 | +0.72 | none (higher) |
| 0.1 | UK low | Stress test | +0.38 | +0.23 | +1.47 | +0.93 | +1.69 | +1.09 | +1.08 | none (higher) |
| 0.1 | UK central | Main | −0.12 | −0.52 | +1.99 | +0.56 | +2.41 | +0.81 | +0.78 | 13.3% |
| 0.1 | UK central | Technology unchanged | +0.36 | −0.01 | +2.66 | +1.34 | +3.14 | +1.65 | +1.62 | none (higher) |
| 0.1 | UK central | Stress test | +0.87 | +0.53 | +3.38 | +2.17 | +3.91 | +2.54 | +2.51 | none (higher) |
| 0.1 | UK high | Main | −1.34 | −2.12 | +2.06 | −0.72 | +2.73 | −0.39 | −0.45 | 50.0% |
| 0.1 | UK high | Technology unchanged | +0.57 | −0.09 | +4.77 | +2.38 | +5.65 | +2.94 | +2.89 | none (higher) |
| 0.1 | UK high | Stress test | +1.59 | +0.99 | +6.21 | +4.02 | +7.19 | +4.71 | +4.66 | none (higher) |
| 0.1 | Korinek et al. | Main | −3.00 | −4.09 | +1.12 | −2.80 | +1.91 | −2.49 | −2.58 | 75.4% |
| 0.1 | Korinek et al. | Technology unchanged | +0.69 | −0.20 | +6.36 | +3.15 | +7.55 | +3.91 | +3.84 | none (higher) |
| 0.1 | Korinek et al. | Stress test | +2.15 | +1.34 | +8.42 | +5.50 | +9.77 | +6.44 | +6.37 | none (higher) |
| 0 | UK low | Main | +0.12 | −0.11 | +0.83 | +0.03 | +0.97 | +0.07 | +0.05 | 38.1% |
| 0 | UK low | Technology unchanged | +0.34 | +0.13 | +1.17 | +0.43 | +1.34 | +0.51 | +0.49 | 7.1% |
| 0 | UK low | Stress test | +0.33 | +0.11 | +1.14 | +0.40 | +1.31 | +0.48 | +0.46 | 9.9% |
| 0 | UK central | Main | +0.33 | −0.19 | +1.97 | +0.15 | +2.30 | +0.26 | +0.21 | 35.5% |
| 0 | UK central | Technology unchanged | +0.78 | +0.30 | +2.66 | +0.96 | +3.05 | +1.14 | +1.10 | 8.1% |
| 0 | UK central | Stress test | +0.74 | +0.26 | +2.60 | +0.90 | +2.99 | +1.07 | +1.03 | 10.5% |
| 0 | UK high | Main | −0.38 | −1.40 | +2.01 | −1.59 | +2.48 | −1.56 | −1.64 | 65.1% |
| 0 | UK high | Technology unchanged | +1.39 | +0.52 | +4.79 | +1.68 | +5.50 | +1.99 | +1.92 | 9.5% |
| 0 | UK high | Stress test | +1.34 | +0.46 | +4.70 | +1.58 | +5.41 | +1.88 | +1.81 | 11.4% |
| 0 | Korinek et al. | Main | −1.56 | −3.00 | +1.02 | −4.13 | +1.49 | −4.27 | −4.38 | 85.4% |
| 0 | Korinek et al. | Technology unchanged | +1.85 | +0.67 | +6.40 | +2.19 | +7.36 | +2.60 | +2.50 | 10.5% |
| 0 | Korinek et al. | Stress test | +1.79 | +0.61 | +6.31 | +2.07 | +7.25 | +2.47 | +2.38 | 12.2% |

How many cells keep debt/GDP higher:

| Closures | Year | Cells | Higher in the model | Higher at the OBR's speed | Rise as a share of the model's |
|---|---|---:|---:|---:|---:|
| ζK = 0.1 and 0 | 2035 | 24 | 24 | 20 | 3–65% |
| ζK = 0.1 and 0 | 2036 | 24 | 24 | 20 | 8–66% |
| ζK = 0.5 | 2035 | 12 | 11 | 10 | 68–95% |
| ζK = 0.5 | 2036 | 12 | 12 | 11 | 51–95% |

- **2036, main arm.** UK low and UK central stay above the path, at 8–34% of the model's rise. UK high and Korinek et al. end below it at both closures.
- **2036, technology unchanged and stress test.** Debt/GDP stays higher in all sixteen cells, at 34–66% of the model's rise.
- **2035.** The same twenty cells stay higher. The smallest is UK low's main arm at ζK = 0 (+0.03pp, against +0.83pp in the model).
- **2030, the headline year.** The sign changes from higher to lower in five cells: technology unchanged at ζK = 0.1 for UK central (−0.01pp), UK high and Korinek et al., and the main arm at ζK = 0 for UK low and UK central.

### Sensitivity closure, ζK = 0.5

| ζK | Scenario | Arm | 2030 model | 2030 OBR speed | 2035 model | 2035 OBR speed | 2036 model | 2036 OBR speed | 2036 OBR speed, flat tail | 2036 break-even share |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.5 | UK low | Main | −0.66 | −0.70 | +0.55 | +0.37 | +0.78 | +0.59 | +0.58 | none (higher) |
| 0.5 | UK low | Technology unchanged | −0.37 | −0.41 | +0.88 | +0.73 | +1.13 | +0.96 | +0.95 | none (higher) |
| 0.5 | UK low | Stress test | +0.46 | +0.44 | +1.85 | +1.74 | +2.14 | +2.01 | +2.01 | none (higher) |
| 0.5 | UK central | Main | −1.48 | −1.58 | +1.28 | +0.91 | +1.83 | +1.40 | +1.39 | none (higher) |
| 0.5 | UK central | Technology unchanged | −0.90 | −0.99 | +1.96 | +1.61 | +2.53 | +2.14 | +2.13 | none (higher) |
| 0.5 | UK central | Stress test | +1.07 | +1.01 | +4.24 | +4.00 | +4.91 | +4.63 | +4.62 | none (higher) |
| 0.5 | UK high | Main | −4.11 | −4.30 | +0.70 | −0.00 | +1.63 | +0.84 | +0.82 | none (higher) |
| 0.5 | UK high | Technology unchanged | −1.80 | −1.96 | +3.39 | +2.79 | +4.43 | +3.75 | +3.74 | none (higher) |
| 0.5 | UK high | Stress test | +1.94 | +1.84 | +7.69 | +7.28 | +8.91 | +8.43 | +8.42 | none (higher) |
| 0.5 | Korinek et al. | Main | −7.01 | −7.28 | −0.76 | −1.72 | +0.42 | −0.65 | −0.67 | 77.6% |
| 0.5 | Korinek et al. | Technology unchanged | −2.59 | −2.80 | +4.39 | +3.62 | +5.79 | +4.92 | +4.90 | none (higher) |
| 0.5 | Korinek et al. | Stress test | +2.60 | +2.47 | +10.34 | +9.82 | +11.98 | +11.37 | +11.36 | none (higher) |

In 2035 the main arm of Korinek et al. is below the path in the model too, so eleven cells are higher before repricing and ten after. The one that changes is UK high's main arm, at −0.003pp in 2035, too close to zero for its sign to be quoted.

## Checks

- **Dashboard.** All 36 repriced 2036 values in `dashboard/src/data/surprise2027.json` (24 cells and the 12 at ζK = 0.5) are reproduced with a largest difference of 0; the test allows 1e-12pp. The same holds for the 36 in `surprise2028.json`.
- **Full pass-through** returns the solve's own gap in every cell and year reported, to 1e-9pp.
- **Separate derivation.** `tests/test_debt_repricing.py` derives the result again in another form, tracking only the difference *E* between slower and model debt: E[t+1] = ((1 + r̃[t]) E[t] + (r̃[t] − r[t]) D[t]) / g[t+1]. It agrees to 1e-9pp. For UK central's main arm at ζK = 0.1:

| Interest paid in | Market rate gap, bp | Gap reaching debt, bp | Debt/GDP a year later, less the model's, pp |
|---|---:|---:|---:|
| 2027 | 11.7 | 3.0 | −0.08 |
| 2028 | 20.5 | 6.3 | −0.21 |
| 2029 | 29.1 | 9.8 | −0.40 |
| 2030 | 37.7 | 13.7 | −0.63 |
| 2031 | 36.7 | 15.2 | −0.84 |
| 2032 | 35.9 | 16.3 | −1.05 |
| 2033 | 35.2 | 17.2 | −1.24 |
| 2034 | 34.6 | 18.0 | −1.42 |
| 2035 | 34.2 | 19.0 | −1.60 |

  To three decimals, the last row takes the model's +2.414pp in 2036 to +0.814pp.
- **Budget residual.** Rebuilding debt from the arm's own primary deficit, instead of from the solve's debt path, gives +0.81pp for that cell and −2.51pp in place of −2.49pp for Korinek et al. The difference is the solves' budget-identity residual, which the form used here removes.

### The 2028 set

`--year 2028` reads the solve records behind the November draft, which are unchanged. With the corrected net debt its figures move by at most 0.07pp. The main arm at ζK = 0.1:

| Scenario | 2028 set, 2036 | 2028 set, 2036 break-even share | 2027 set, 2035 | 2027 set, 2036 |
|---|---:|---:|---:|---:|
| UK low | +0.21 | 21.7% | +0.21 | +0.31 |
| UK central | +0.56 | 17.7% | +0.56 | +0.81 |
| UK high | −0.73 | 56.6% | −0.72 | −0.39 |
| Korinek et al. | −2.82 | 83.4% | −2.80 | −2.49 |

At the same distance from the shock (2035 here, 2036 there) the two sets differ by at most 0.021pp in these four cells. In the 2028 set, twenty of twenty-four cells stay higher in 2036 and nineteen in 2035, where UK low's main arm at ζK = 0 is −0.01pp.

## Limits

- First order. Lower debt interest would also change household saving, the interest rate and tax receipts. None of that is fed back.
- The ready reckoner is for a rise in nominal rates on today's debt stock. The model's rate is real, and its debt stock in 2027–36 is not the OBR's.
- The reckoner is central government debt interest net of the Asset Purchase Facility, and the OBR's own effective interest rate divides that by central government gross debt (Outlook, footnote 29, p. 127). Dividing by gross debt instead of net debt gives 24.8% in year one and 46.9% in year six, and moves the 2036 gaps by up to 0.16pp. No sign or count in 2035 or 2036 changes. The gross debt figures are those the earlier code held from the OBR's table 6.17, which was not re-read.
- Pass-through beyond year six is extended, not published.
- The debt rule starts in 2036. Debt at the start of that year is already set, so the rule changes debt from 2037, but it can move 2036 GDP, the denominator. The 2035 column is free of the rule's first year.
- Only the common fiscal rule is repriced, not the fixed-spending and debt-neutral variants.

## Suggested reader caveat

> The model reprices all government debt at the new interest rate at once. At the speed implied by the OBR's ready reckoner, debt/GDP in 2036 is still higher in twenty of twenty-four cells, by 8–66% of the model's rise. In the main arm of the UK high and Korinek et al. scenarios it ends lower than the no-shock path.

## Reproduce

    python analysis/surprise/debt_repricing.py --year 2027
    python analysis/surprise/debt_repricing.py --year 2028
    python -m pytest tests/test_debt_repricing.py
