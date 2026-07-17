"""
Standalone donor-response prediction script.

Loads donor_response_model.pkl (xgboost.sklearn.XGBClassifier, objective
binary:logistic) and scores a batch of donors read from stdin as JSON.

Input (stdin):  JSON array of donor feature objects, e.g.
  [{"donor_id": 1, "reliability_score": 92, "distance_km": 2.1,
    "hour": 14, "past_responses": 9, "past_declines": 1,
    "blood_type_rarity": 0.85, "day_of_week": 3,
    "urgency_standard": 0, "urgency_urgent": 1}, ...]

Output (stdout): JSON array, one entry per input donor, in the same order:
  [{"donor_id": 1, "likelihood": 0.8994}, ...]

On any failure, prints {"error": "..."} to stdout and exits with code 1 —
the Node caller treats a non-zero exit (or unparseable output) as a signal
to fall back to reliability-score ranking.
"""

import json
import os
import pickle
import sys
import warnings

warnings.filterwarnings("ignore")

MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "donor_response_model.pkl")

# Exact order the model was trained on (model.feature_names_in_).
FEATURE_ORDER = [
    "reliability_score",
    "distance_km",
    "hour",
    "past_responses",
    "past_declines",
    "blood_type_rarity",
    "day_of_week",
    "urgency_standard",
    "urgency_urgent",
]


def main() -> None:
    raw = sys.stdin.read()
    donors = json.loads(raw)

    if not isinstance(donors, list):
        raise ValueError("expected a JSON array of donor feature objects")

    if len(donors) == 0:
        print(json.dumps([]))
        return

    import numpy as np

    with open(MODEL_PATH, "rb") as f:
        model = pickle.load(f)

    rows = np.array(
        [[float(d.get(feat, 0)) for feat in FEATURE_ORDER] for d in donors],
        dtype=float,
    )

    proba = model.predict_proba(rows)

    results = [
        {"donor_id": d["donor_id"], "likelihood": float(p[1])}
        for d, p in zip(donors, proba)
    ]
    print(json.dumps(results))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001 - deliberately broad: any failure -> fallback
        print(json.dumps({"error": str(exc)}))
        sys.exit(1)
