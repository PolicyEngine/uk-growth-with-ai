"""Summarise the sensitivity sets beside the committed UK central results.  No solve.

    python analysis/sensitivity/summarise.py SETS_DIR [--out FILE]

SETS_DIR holds one directory per set (tfp0.2, tfp0.1, gy0.008, world0.03), each with
``output/<closure>/<label>.json`` and, for runs to the horizon, ``work/`` (the solver's
pickles) or ``cohorts/<closure>/<label>.npz``.  It is only read.

For every UK central arm in a set: the headline-year gaps against that set's own no-shock
path, the convergence and debt-neutral checks, and the foreign share of extra capital,
beside the committed record of the same label.  A ``_dnfull`` arm is measured against
``continuation_dnfull`` (``surprise.reference_for``), and its share of adults losing is
added.  Where only the productivity input differs from the committed set, the GNI gap
interpolated in ln Z between the committed arms is given twice: along the common-rule arms
(the paper's overlap table) and along the arms under the run's own fiscal rule, which is
the like-for-like comparison for a ``_dnfull`` run.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import math
import os
import pickle
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from uk_growth_with_ai import surprise as sp  # noqa: E402

YEAR = 2027
SCENARIO = "uk_central"
COMMITTED = ROOT / "analysis" / "surprise2027"
HEAD = sp.window(YEAR)["headline_year"]
K = sp.k_of(YEAR)
PATHS = ("c", "n", "b_s", "b_sp1", "bq", "tr")


# --- one record -------------------------------------------------------------------

def gaps(rec: dict, ref: dict, year: int = HEAD) -> dict:
    """Per-cent gaps, debt/GDP in points, and foreign capital's share of the extra capital."""
    i = year - sp.START
    s, b = rec["series"], ref["series"]
    out = {f"{n}_pct": (s[v][i] / b[v][i] - 1) * 100 for n, v in (("gdp", "Y"), ("gni", "GNI"), ("wage", "w"))}
    out["debt_gdp_pp"] = (s["D"][i] / s["Y"][i] - b["D"][i] / b["Y"][i]) * 100
    dk = s["K"][i] - b["K"][i]
    out["foreign_share_extra_capital_pct"] = (
        (s["K_f"][i] - b["K_f"][i]) / dk * 100 if abs(dk) > 1e-12 else None)
    return out


def checks(rec: dict, sanity: dict | None) -> dict:
    d, n, f = rec["diagnostics"], rec.get("dn_check"), rec.get("dn_check_full")
    brief = lambda x: None if x is None else {k: x[k] for k in ("ok", "max_abs_rel", "tol")}
    return {"tpi_converged": d["tpi_converged"], "tpi_final_distance": d["tpi_final_distance"],
            "tpi_tolerance": d["mindist_TPI"], "rc_rel_Y_max": d["rc_rel_Y_max_abs_interior"],
            "euler_max": max(d["euler_savings_max"], d["euler_labour_max"]),
            "dn_check": brief(n), "dn_check_full": brief(f),
            "sanity_ok": None if sanity is None else sanity["ok"]}


def setting(rec: dict) -> dict:
    return {"zeta_K": rec["closure"]["zeta_K"], "zeta_D": rec["closure"]["zeta_D"],
            "world_rate": rec["closure"]["world_int_rate_annual"],
            "g_y": rec["g_y_annual_used"], "gamma": rec["gamma_terminal"]}


# --- the interpolation --------------------------------------------------------------

def interpolate(rec: dict, committed: Path, closure: str) -> dict | None:
    """GNI gap at the run's Z on the line through the committed technology-unchanged and main
    arms; None unless Z is the only setting that differs from the committed main arm."""
    done = sp.load(committed / "output", closure)
    variant = sp.parse_label(rec["label"])["variant"]
    out = {}
    for name, v in (("common_rule", ""), ("same_rule", variant)):
        k = sp._keys(v, SCENARIO)
        if k["tfp"] not in done or k["zfixed"] not in done:
            out[name] = None
            continue
        main, flat = done[k["tfp"]], done[k["zfixed"]]
        same = all(math.isclose(x, setting(main)[n], abs_tol=1e-12) for n, x in setting(rec).items())
        if not same or math.isclose(rec["Z_terminal"], main["Z_terminal"], rel_tol=1e-9):
            return None
        ref = sp.reference_ext(committed / "output", closure, label=k["tfp"])
        g0, g1 = (gaps(r, ref)["gni_pct"] for r in (flat, main))
        w = math.log(rec["Z_terminal"] / flat["Z_terminal"]) / math.log(main["Z_terminal"] / flat["Z_terminal"])
        out[name] = {"gni_pct": g0 + w * (g1 - g0), "between_the_arms": 0 <= w <= 1}
        out["net_input_pct"] = (rec["Z_terminal"] / flat["Z_terminal"] - 1) * 100
    return out


# --- the share losing ---------------------------------------------------------------

def _welfare():
    """paper/cohort_welfare.py for the 2027 design (its dates are fixed at import)."""
    old = os.environ.get("UGAI_SURPRISE_YEAR")
    os.environ["UGAI_SURPRISE_YEAR"] = str(YEAR)
    try:
        spec = importlib.util.spec_from_file_location("_cohort_welfare_2027",
                                                      ROOT / "paper" / "cohort_welfare.py")
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        return m
    finally:
        if old is None:
            del os.environ["UGAI_SURPRISE_YEAR"]
        else:
            os.environ["UGAI_SURPRISE_YEAR"] = old


def household_paths(root: Path, closure: str, label: str, base_label: str) -> dict | None:
    """The run's household paths on the calendar from 2026: the exported .npz, or the same
    splice as export_cohorts.py from the solver's own pickles; None if neither is there."""
    f = root / "cohorts" / closure / f"{label}.npz"
    if f.is_file():
        return {k: np.asarray(v, dtype=float) for k, v in np.load(f).items()}
    run = root / "work" / f"surprise{YEAR}" / closure / label
    files = [root / "work" / closure / base_label / "TPI" / "TPI_vars.pkl",
             run / "TPI" / "TPI_vars.pkl", run / "SS" / "SS_vars.pkl"]
    if not all(x.is_file() for x in files):
        return None
    base, tpi, ss = (pickle.loads(x.read_bytes()) for x in files)
    T = np.asarray(base["c"]).shape[0]
    out = {k: np.concatenate([np.asarray(base[k])[:K], np.asarray(tpi[k])[:T - K]]
                             ).astype(np.float32).astype(float) for k in PATHS}
    out.update({f"ss_{k}": np.asarray(ss[k], dtype=float) for k in ("c", "n", "b_s")})
    return out


def losing(root: Path, closure: str, rec: dict, committed: Path) -> dict:
    """Share of adults alive in the shock year who lose, with and without bequests, against
    the matched no-shock path; [low, high] over the two fills of the years after the export."""
    base = rec["spec"]["base_label"]
    run, ref = (household_paths(root, closure, x, base) for x in (rec["label"], sp.CONT_DNFULL))
    if run is None or ref is None:
        return {"available": False, "why": "household paths of the run or its no-shock path are missing"}
    cw = _welfare()
    par = {k: np.asarray(v, dtype=float)
           for k, v in np.load(committed / "cohorts" / closure / "params.npz").items()}
    par["g_y"] = np.asarray(rec["g_y_annual_used"], dtype=float)
    for k in PATHS:
        if not np.allclose(run[k][:K], ref[k][:K], rtol=1e-6, atol=1e-9):
            raise ValueError(f"{rec['label']}: {k} differs from the no-shock path before {YEAR}")
    sig, horizon = float(par["sigma"]), par["chi_n"].shape[0]
    aw, gw = cw.alive_weights(par), cw.group_weights(par)
    res = {n: [] for n in ("with_bequests_pct", "without_bequests_pct", "mean_with", "mean_without")}
    for fill in cw.FILL_PATHS:
        R, A = (cw.lifetime(par, cw.flows(par, cw.extend(x, fill, horizon), horizon)) for x in (ref, run))
        CR, NR, QR = R[:, 0], R[:, 1], R[:, 2]
        J = cw.to_lambda(sig, (A.sum(axis=1) - NR) / (CR + QR))
        B = cw.to_lambda(sig, (A[:, 0] + A[:, 1] - NR) / CR)
        if np.isnan(J[aw > 0]).any() or np.isnan(B[aw > 0]).any():
            raise ValueError(f"{rec['label']}: no scaling reaches the scenario's utility")
        for n, x in (("with_bequests_pct", cw.losing_pct(par, J)),
                     ("without_bequests_pct", cw.losing_pct(par, B)),
                     ("mean_with", float(aw @ J @ gw)), ("mean_without", float(aw @ B @ gw))):
            res[n].append(x)
    return {"available": True, **{n: [min(x), max(x)] for n, x in res.items()}}


# --- the sets -----------------------------------------------------------------------

def arm_rows(root: Path, committed: Path = COMMITTED) -> list:
    rows = []
    for d in sorted(x for x in (root / "output").glob("zk*") if x.is_dir()):
        cl = d.name
        try:
            done = sp.load(root / "output", cl)
        except json.JSONDecodeError as e:
            rows.append({"closure": cl, "error": f"a record is unreadable, perhaps being written: {e}"})
            continue
        for lab in sorted(done):
            p = sp.parse_label(lab)
            if p["scenario"] != SCENARIO:
                continue
            row, rec = {"closure": cl, "label": lab}, done[lab]
            try:
                ref = sp.reference_ext(root / "output", cl, label=lab)
                san = d / f"{lab}.sanity.json"
                row.update(setting=setting(rec), Z_terminal=rec["Z_terminal"], reference=ref["reference"],
                           gaps=gaps(rec, ref),
                           checks=checks(rec, json.loads(san.read_text()) if san.is_file() else None))
                if p["variant"] == "dnfull":
                    row["losing"] = losing(root, cl, rec, committed)
                if p["kind"] == "tfp":
                    row["interpolated"] = interpolate(rec, committed, cl)
            except (RuntimeError, ValueError, KeyError, OSError, EOFError, pickle.UnpicklingError) as e:
                row["error"] = f"{type(e).__name__}: {e}"
            rows.append(row)
    return rows


def summarise(sets: Path, committed: Path = COMMITTED) -> dict:
    base = {(r["closure"], r["label"]): r for r in arm_rows(committed, committed) if "label" in r}
    out = {"headline_year": HEAD, "scenario": SCENARIO, "sets": {}}
    for root in sorted(x for x in sets.iterdir() if (x / "output").is_dir()):
        rows = arm_rows(root, committed)
        for r in rows:
            c = base.get((r["closure"], r.get("label")))
            r["committed"] = c and {k: c[k] for k in ("gaps", "losing") if k in c}
        out["sets"][root.name] = rows
    return out


def show(res: dict) -> None:
    num = lambda x, f="{:+.2f}": "n/a" if x is None else f.format(x)
    rng = lambda x: "-".join(dict.fromkeys(f"{v:.1f}" for v in x))

    def line(name, r):
        g, l = r["gaps"], r.get("losing")
        t = "  ".join(f"{n} {num(g[k])}" for n, k in (("GDP", "gdp_pct"), ("GNI", "gni_pct"),
                                                         ("wage", "wage_pct"), ("debt pp", "debt_gdp_pp")))
        t += f"  foreign share {num(g['foreign_share_extra_capital_pct'], '{:.0f}%')}"
        if l:
            t += (f"  losing {rng(l['with_bequests_pct'])}% ({rng(l['without_bequests_pct'])}% without bequests)"
                  if l["available"] else f"  losing: {l['why']}")
        print(f"  {name:<10}{t}")

    if not res["sets"]:
        print("no set has an output directory yet")
    for name, rows in res["sets"].items():
        print(f"\n{name}" + ("" if rows else ": no UK central arm yet"))
        for r in rows:
            print(f" {r['closure']} {r.get('label', '')}")
            if "error" in r:
                print("  ERROR", r["error"])
                continue
            line("this set", r)
            if r["committed"] and "gaps" in r["committed"]:
                line("committed", r["committed"])
            c = r["checks"]
            ok = lambda x: "n/a" if x is None else "ok" if (x["ok"] if isinstance(x, dict) else x) else "FAIL"
            print(f"  checks    converged {c['tpi_converged']} ({c['tpi_final_distance']:.1e} against "
                  f"{c['tpi_tolerance']:.0e})  debt-neutral {ok(c['dn_check'])}, to the horizon "
                  f"{ok(c['dn_check_full'])}  sanity {ok(c['sanity_ok'])}")
            i = r.get("interpolated")
            if i:
                say = lambda x: "n/a" if x is None else (
                    f"{x['gni_pct']:+.3f}" + ("" if x["between_the_arms"] else " (outside the arms)"))
                print(f"  interpolated GNI at input {i['net_input_pct']:+.2f}%: common rule (paper table) "
                      f"{say(i['common_rule'])}, same rule {say(i['same_rule'])}; solved {r['gaps']['gni_pct']:+.3f}")


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("sets", type=Path, help="directory holding one directory per set (read only)")
    ap.add_argument("--out", type=Path, default=Path(__file__).with_name("summary.json"))
    a = ap.parse_args(argv)
    if a.out.resolve().is_relative_to(a.sets.resolve()):
        ap.error("--out must be outside the sets directory")
    res = summarise(a.sets)
    show(res)
    a.out.write_text(json.dumps(res, indent=1) + "\n")
    print("\nwrote", a.out)


if __name__ == "__main__":
    main()
