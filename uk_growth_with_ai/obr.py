"""OG-UK baseline against the OBR's published March 2026 EFO baseline.

OBR figures, March 2026 Economic and fiscal outlook:
  para 1.2   productivity growth 1.0% medium term; labour supply 0.5% by 2030
  para 1.9   GDP growth averages 1.6% a year from 2027 to 2030
  para 2.10  potential output growth 1.2% in 2026 rising to 1.5% in 2030
https://assets.publishing.service.gov.uk/media/69a6d7b62e1f4fbda4252208/economic-and-fiscal-outlook-march-2026-web-accessible.pdf
"""

from __future__ import annotations

import numpy as np

from .data_access import load_results, load_trend_params
from .report import growth_path

OBR_BASELINE = {
    "gdp_growth_2027_30": 1.60,
    "productivity_medium_term": 1.0,
    "labour_supply_2030": 0.5,
    "potential_output_2030": 1.5,
    "potential_output_2026": 1.2,
}

YEARS = [2027, 2028, 2029, 2030]


def balanced_growth(g_y: float, g_n, t: int) -> float:
    """Balanced-growth rate from period t to t+1, in percent: e^g_y (1 + g_n[t]) - 1.

    ``g_n[t]`` is population growth from t to t+1 (t = 0 is 2026), so growth
    "in 2030" is ``t = 3``. This is the model's balanced-growth rate, not
    potential output; the OBR's potential output is only the nearest published
    comparator. ``compare`` and ``check`` share this one formula (issue #17).
    """
    return float((np.exp(g_y) * (1 + np.asarray(g_n)[t]) - 1) * 100)


def baseline_growth(results=None, oguk_dir=None) -> np.ndarray:
    """Real GDP growth 2027-2030 on the OG-UK baseline path, in percent."""
    res = results if results is not None else load_results()
    g_n, g_y = load_trend_params(oguk_dir, res)
    return growth_path(res["baseline"]["Y"], g_y, g_n)


def compare(results=None, oguk_dir=None) -> dict:
    """Growth path, the OBR gap, and the component decomposition.

    ``g_n[t]`` is population growth from t to t+1 (t = 0 is 2026), so growth
    "in 2030" is ``g_n[3]`` and the model's first year of growth is 2026->27.
    """
    res = results if results is not None else load_results()
    g_n, g_y = load_trend_params(oguk_dir, res)
    growth = baseline_growth(res, oguk_dir)
    prod = (np.exp(g_y) - 1) * 100
    potential = lambda t: balanced_growth(g_y, g_n, t)
    components = [
        ("productivity growth, medium term", OBR_BASELINE["productivity_medium_term"], prod),
        # g_n is growth of the model population aged 21-100, not labour supply;
        # g_y + g_n is the balanced-growth rate, not potential output. OBR
        # labour supply is lower than population growth because ageing weighs
        # on participation and hours (EFO para 1.10); in the model that shows
        # up as falling labour input per person, which is why realised growth
        # sits below the balanced-growth rate.
        ("population growth 21-100, 2030 (OBR: labour supply)",
         OBR_BASELINE["labour_supply_2030"], g_n[3] * 100),
        ("balanced-growth rate, 2030 (OBR: potential output)",
         OBR_BASELINE["potential_output_2030"], potential(3)),
        ("balanced-growth rate, 2026->27 (OBR: potential 2026)",
         OBR_BASELINE["potential_output_2026"], potential(0)),
    ]
    return {
        "years": YEARS,
        "growth": growth,
        "mean": float(growth.mean()),
        "obr_mean": OBR_BASELINE["gdp_growth_2027_30"],
        "difference": float(growth.mean() - OBR_BASELINE["gdp_growth_2027_30"]),
        "components": components,
        "g_n": g_n,
        "g_y": g_y,
    }


def _pp(gap: float) -> str:
    """A gap to 1 dp, the OBR's published precision; zero prints as 0.0, unsigned."""
    g = round(float(gap), 1)
    return f"{g:+.1f}pp" if g else "0.0pp"


def print_comparison(results=None, oguk_dir=None) -> dict:
    c = compare(results, oguk_dir)
    growth, g_n, g_y = c["growth"], c["g_n"], c["g_y"]

    print("OG-UK BASELINE vs OBR (March 2026 EFO) — real GDP growth\n")
    print(f"{'year':>6}{'OG-UK':>9}")
    for y, x in zip(c["years"], growth):
        print(f"{y:>6}{x:>8.2f}%")
    print(f"\n  OG-UK 2027-30 mean : {c['mean']:.2f}%")
    print(f"  OBR  2027-30 mean  : {c['obr_mean']:.1f}%    (EFO para 1.9)")
    print(f"  difference         : {_pp(c['difference'])}   (1 dp, as the OBR publishes)")

    print("\nCOMPONENTS — where the agreement breaks down\n")
    print(f"{'':<54}{'OBR':>8}{'OG-UK':>9}{'gap':>10}")
    for label, obr, oguk in c["components"]:
        print(f"{label:<54}{obr:>7.1f}%{oguk:>8.2f}%{_pp(oguk - obr):>10}")

    if abs(g_y - 0.011) < 1e-12:
        print(
            "\nNOTE: g_y_annual = 0.011 is mis-sourced (issue #5): it is OBR potential\n"
            "output growth, but OG-Core defines g_y_annual as labour-augmenting\n"
            "productivity growth, and labour supply is already in g_n."
        )
    else:
        print(f"\ng_y_annual = {g_y}: OBR medium-term productivity growth (issue #5).")
        print("NOTE: the baseline is 'OBR central', not a no-AI counterfactual: the\n"
              "  OBR's productivity path already ramps in its own AI assumption\n"
              "  (Briefing paper No.9 paras B.12, B.14), so scenario gaps are AI effects in\n"
              "  addition to the OBR's.")
    return c
