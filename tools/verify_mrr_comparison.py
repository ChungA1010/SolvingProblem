"""Reproduce the PHM team report without loading models or modifying the run."""
import csv
import io
import json
import math
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUN = Path("runs/phm_cmp_team_comparison_v1")
SIZES = {2: 314, 3: 313, 4: 332, 5: 327}
POLICIES = ("online", "delay5", "frozen")
MODELS = ("legacy_primary73_rf", "ewma", "new_state_residual_rf")


def read_rows(name):
    path = RUN / name
    if (ROOT / path).is_file():
        data = (ROOT / path).read_bytes()
    else:
        # Sparse working copies may omit runs/. Read only the two versioned CSVs.
        data = subprocess.check_output(["git", "show", f"HEAD:{path.as_posix()}"], cwd=ROOT)
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))


def selected(rows):
    for row in rows:
        if (row["subgroup"] == "sensor_all" and row["model"] in MODELS
                and row["policy"] in POLICIES):
            yield (row["policy"], row["model"]), row


def compare(metrics, summary):
    folds = {(policy, model): {} for policy in POLICIES for model in MODELS}
    for key, row in selected(metrics):
        fold, n, mae = int(row["fold"]), int(row["n"]), float(row["mae"])
        if fold in folds[key] or SIZES.get(fold) != n or not math.isfinite(mae) or mae < 0:
            raise ValueError(f"{key} invalid or duplicate fold {fold}, n={n}, MAE={mae}")
        folds[key][fold] = mae

    expected = {}
    for key, row in selected(summary):
        if key in expected or int(row["n"]) != sum(SIZES.values()):
            raise ValueError(f"{key} duplicate summary or wrong count")
        expected[key] = [float(row[field]) for field in ("macro_fold_mae", "pooled_mae")]

    result = {policy: {} for policy in POLICIES}
    for (policy, model), values in folds.items():
        key = (policy, model)
        if values.keys() != SIZES.keys() or key not in expected:
            raise ValueError(f"{key} missing summary or incomplete folds {sorted(values)}")
        macro = math.fsum(values.values()) / len(SIZES)
        pooled = math.fsum(values[f] * n for f, n in SIZES.items()) / sum(SIZES.values())
        scores = [f"{value:.4f}" for value in (macro, pooled)]
        if scores != [f"{value:.4f}" for value in expected[key]]:
            raise ValueError(f"{key} computed {scores}, summary {expected[key]}")
        result[policy][model] = scores
    return result


def table(scores):
    return "\n".join(f"| {p} | {m} | {macro} | {pooled} |"
                     for p, models in scores.items() for m, (macro, pooled) in models.items())


def verify():
    scores = compare(read_rows("metrics.csv"), read_rows("summary.csv"))
    report = (ROOT / "docs/mrr-metric-check.md").read_text(encoding="utf-8")
    page = (ROOT / "docs/reports/mrr-comparison.html").read_text(encoding="utf-8")
    block = re.search(r'<script type="application/json" id="scores">(.*?)</script>', page, re.S)
    if not block or json.loads(block[1]) != scores:
        raise ValueError("Interactive report scores differ from the CSVs")
    if table(scores) not in report:
        raise ValueError("Markdown report differs from the CSVs")
    return scores


if __name__ == "__main__":
    print(table(verify()))
    print("OK | sensor_all | folds 2–5 | n=1286 | 9 combinations | 18 MAEs to 4 decimals")
