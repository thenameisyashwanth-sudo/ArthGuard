"""Reproducible offline evaluation runner for ArthGuard V2 deterministic verification.

Compares an embedding-only discrepancy baseline (when actual Param 2 cosine scores
are supplied) against hybrid deterministic verification (`verify_pair`) on the same
labelled held-out pairs. Never fabricates embedding scores or benchmark metrics.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

_REPO_ROOT = Path(__file__).resolve().parents[2]
_BACKEND_DIR = _REPO_ROOT / "backend"
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.verification.rules import verify_pair  # noqa: E402

DISCREPANCY_TYPES = {
    "AMOUNT_MISMATCH",
    "DATE_MISMATCH",
    "NUMBER_MISMATCH",
    "ELIGIBILITY_MISMATCH",
}


def _safe_div(num: float, den: float) -> float | None:
    if den <= 0:
        return None
    return round(num / den, 4)


def _compute_prf(tp: int, fp: int, fn: int) -> dict[str, Any]:
    precision = _safe_div(tp, tp + fp)
    recall = _safe_div(tp, tp + fn)
    if precision is None or recall is None or (precision + recall) == 0:
        f1 = 0.0 if (tp + fp + fn) > 0 else None
    else:
        f1 = round(2 * precision * recall / (precision + recall), 4)
    return {
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "precision": precision,
        "recall": recall,
        "f1": f1,
    }


def load_cases(path: Path) -> list[dict[str, Any]]:
    raw = path.read_text(encoding="utf-8").strip()
    if not raw:
        return []
    if path.suffix.lower() == ".jsonl":
        return [json.loads(line) for line in raw.splitlines() if line.strip()]
    data = json.loads(raw)
    if not isinstance(data, list):
        raise ValueError("Evaluation dataset must be a JSON array or JSONL file.")
    return data


def tune_embedding_threshold(calibration_cases: list[dict[str, Any]]) -> float | None:
    """Tune a cutoff on calibration pairs with measured embedding_similarity scores.

    Predicts discrepancy when similarity < threshold. Maximizes binary discrepancy F1.
    """
    usable = [
        c
        for c in calibration_cases
        if not c.get("is_ambiguous", False)
        and isinstance(c.get("embedding_similarity"), (int, float))
    ]
    if not usable:
        return None

    scores = sorted({float(c["embedding_similarity"]) for c in usable})
    candidates = [round(s + 1e-4, 4) for s in scores] + [0.80, 0.85, 0.90, 0.92, 0.95]

    best_threshold = candidates[0]
    best_f1 = -1.0

    for threshold in sorted(set(candidates)):
        tp = fp = fn = 0
        for case in usable:
            expected_mismatch = case.get("expected_finding_type") in DISCREPANCY_TYPES
            pred_mismatch = float(case["embedding_similarity"]) < threshold
            if pred_mismatch and expected_mismatch:
                tp += 1
            elif pred_mismatch and not expected_mismatch:
                fp += 1
            elif not pred_mismatch and expected_mismatch:
                fn += 1
        metrics = _compute_prf(tp, fp, fn)
        f1 = metrics["f1"] or 0.0
        if f1 > best_f1:
            best_f1 = f1
            best_threshold = threshold

    return best_threshold


def evaluate_cases(
    cases: list[dict[str, Any]],
    *,
    dataset_id: str,
    calibration_threshold: float | None = None,
) -> dict[str, Any]:
    """Evaluate hybrid verification and (if scores exist) embedding-only baseline."""
    cal_cases = [c for c in cases if c.get("split") == "calibration"]
    held_out = [c for c in cases if c.get("split", "held_out") == "held_out"]

    cal_docs = {c.get("document_id") for c in cal_cases if c.get("document_id")}
    held_docs = {c.get("document_id") for c in held_out if c.get("document_id")}
    overlap_docs = sorted(str(d) for d in (cal_docs & held_docs))

    ambiguous_held = [c for c in held_out if c.get("is_ambiguous", False)]
    evaluable_held = [c for c in held_out if not c.get("is_ambiguous", False)]

    if not held_out:
        return build_pending_result(
            dataset_id=dataset_id,
            reason="No held_out cases found in dataset.",
        )

    # Evaluate Hybrid (verify_pair)
    hyb_tp = hyb_fp = hyb_fn = 0
    unchanged_total = 0
    unchanged_false_flags = 0
    per_type: dict[str, dict[str, int]] = {
        ftype: {"tp": 0, "fp": 0, "fn": 0} for ftype in sorted(DISCREPANCY_TYPES)
    }

    t0 = time.perf_counter()
    for case in evaluable_held:
        findings = verify_pair(
            case["source_text"],
            case["target_text"],
            case.get("source_language", "en"),
            case.get("target_language", "ta"),
        )
        predicted_types = {
            f["type"] for f in findings if f["type"] in DISCREPANCY_TYPES
        }
        expected_type = case.get("expected_finding_type")
        expected_is_mismatch = expected_type in DISCREPANCY_TYPES

        if not expected_is_mismatch:
            unchanged_total += 1
            if predicted_types:
                unchanged_false_flags += 1

        if expected_is_mismatch and predicted_types:
            hyb_tp += 1
        elif not expected_is_mismatch and predicted_types:
            hyb_fp += 1
        elif expected_is_mismatch and not predicted_types:
            hyb_fn += 1

        for ftype in DISCREPANCY_TYPES:
            if expected_type == ftype and ftype in predicted_types:
                per_type[ftype]["tp"] += 1
            elif expected_type != ftype and ftype in predicted_types:
                per_type[ftype]["fp"] += 1
            elif expected_type == ftype and ftype not in predicted_types:
                per_type[ftype]["fn"] += 1

    ambiguous_review_hits = 0
    for case in ambiguous_held:
        findings = verify_pair(
            case["source_text"],
            case["target_text"],
            case.get("source_language", "en"),
            case.get("target_language", "ta"),
        )
        if any(f["type"] == "REVIEW_REQUIRED" for f in findings):
            ambiguous_review_hits += 1

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    hyb_prf = _compute_prf(hyb_tp, hyb_fp, hyb_fn)
    hybrid_entry: dict[str, Any] = {
        "method": "hybrid",
        "label": "Hybrid (Param 2 Alignment + Deterministic Rules)",
        "precision": hyb_prf["precision"],
        "recall": hyb_prf["recall"],
        "f1": hyb_prf["f1"],
        "false_flag_rate": _safe_div(unchanged_false_flags, unchanged_total),
        "tp": hyb_tp,
        "fp": hyb_fp,
        "fn": hyb_fn,
        "latency_ms": elapsed_ms,
        "notes": (
            f"Evaluated on {len(evaluable_held)} non-ambiguous held-out cases; "
            f"{ambiguous_review_hits}/{len(ambiguous_held)} ambiguous cases flagged REVIEW_REQUIRED."
        ),
    }

    methods: list[dict[str, Any]] = []

    # Embedding-only baseline on the SAME held-out cases (only if measured scores exist)
    held_with_scores = [
        c
        for c in evaluable_held
        if isinstance(c.get("embedding_similarity"), (int, float))
    ]
    if len(held_with_scores) == len(evaluable_held) and evaluable_held:
        threshold = (
            calibration_threshold
            if calibration_threshold is not None
            else tune_embedding_threshold(cal_cases)
        )
        if threshold is None:
            threshold = 0.90  # fallback only if no calibration split was supplied
            threshold_note = "Default cutoff 0.90 used (no calibration scores provided)."
        else:
            threshold_note = f"Calibration-tuned cosine cutoff = {threshold:.4f}."

        emb_tp = emb_fp = emb_fn = 0
        emb_unchanged_fp = 0
        for case in evaluable_held:
            expected_mismatch = case.get("expected_finding_type") in DISCREPANCY_TYPES
            pred_mismatch = float(case["embedding_similarity"]) < threshold
            if pred_mismatch and expected_mismatch:
                emb_tp += 1
            elif pred_mismatch and not expected_mismatch:
                emb_fp += 1
                if not expected_mismatch:
                    emb_unchanged_fp += 1
            elif not pred_mismatch and expected_mismatch:
                emb_fn += 1

        emb_prf = _compute_prf(emb_tp, emb_fp, emb_fn)
        methods.append(
            {
                "method": "embedding_only",
                "label": "Param 2 Embedding-Only Cutoff",
                "precision": emb_prf["precision"],
                "recall": emb_prf["recall"],
                "f1": emb_prf["f1"],
                "false_flag_rate": _safe_div(emb_unchanged_fp, unchanged_total),
                "tp": emb_tp,
                "fp": emb_fp,
                "fn": emb_fn,
                "latency_ms": None,
                "notes": threshold_note,
            }
        )
    else:
        methods.append(
            {
                "method": "embedding_only",
                "label": "Param 2 Embedding-Only Cutoff",
                "precision": None,
                "recall": None,
                "f1": None,
                "false_flag_rate": None,
                "tp": None,
                "fp": None,
                "fn": None,
                "latency_ms": None,
                "notes": "Pending: actual measured embedding_similarity values not yet supplied for all held-out cases.",
            }
        )

    methods.append(hybrid_entry)

    per_type_summary = {
        ftype: _compute_prf(counts["tp"], counts["fp"], counts["fn"])
        for ftype, counts in per_type.items()
    }
    per_type_counts = {
        ftype: sum(
            1 for c in evaluable_held if c.get("expected_finding_type") == ftype
        )
        for ftype in sorted(DISCREPANCY_TYPES)
    }

    limitations = [
        "Binary discrepancy metrics exclude ambiguous cases; ambiguous REVIEW_REQUIRED recall is reported separately.",
        "Deterministic verification covers explicit amounts, dates, units, percentages, and reviewed eligibility phrases; unrepresented paraphrases require human review.",
    ]
    if overlap_docs:
        limitations.append(
            f"WARNING: Calibration and held-out splits share document_id(s): {', '.join(overlap_docs)}."
        )
    if len(held_with_scores) != len(evaluable_held):
        limitations.append(
            "Embedding-only baseline metrics are null until measured Param 2 similarity scores are provided on the same held-out cases."
        )

    return {
        "status": "measured",
        "task": "verification",
        "dataset_id": dataset_id,
        "sample_counts": {
            "total_cases": len(cases),
            "calibration_cases": len(cal_cases),
            "held_out_cases": len(evaluable_held),
            "ambiguous_cases": len(ambiguous_held),
        },
        "calibration_description": (
            f"{len(cal_cases)} calibration cases across {len(cal_docs)} document(s)."
            if cal_cases
            else "No separate calibration split supplied."
        ),
        "held_out_description": (
            f"{len(evaluable_held)} non-ambiguous + {len(ambiguous_held)} ambiguous "
            f"held-out cases across {len(held_docs)} document(s)."
        ),
        "methods": methods,
        "per_type_counts": per_type_counts,
        "per_type_metrics": per_type_summary,
        "ambiguous_review_recall": _safe_div(ambiguous_review_hits, len(ambiguous_held)),
        "limitations": limitations,
        "measured_at": datetime.now(timezone.utc).isoformat(),
    }


def build_pending_result(
    *, dataset_id: str = "pending-held-out-dataset", reason: str
) -> dict[str, Any]:
    """Return an explicit pending evaluation artifact with zero invented scores."""
    return {
        "status": "pending",
        "task": "verification",
        "dataset_id": dataset_id,
        "sample_counts": {
            "total_cases": 0,
            "calibration_cases": 0,
            "held_out_cases": 0,
            "ambiguous_cases": 0,
        },
        "calibration_description": "Pending Hariprasad's labelled bilingual dataset and measured Param 2 cosine scores.",
        "held_out_description": reason,
        "methods": [],
        "per_type_counts": {},
        "per_type_metrics": {},
        "ambiguous_review_recall": None,
        "limitations": [
            "Evaluation pending: no labelled held-out dataset or measured Param 2 scores have been supplied yet.",
            "Synthetic unit tests in backend/tests/test_verification.py are excluded from held-out benchmark scores.",
        ],
        "measured_at": datetime.now(timezone.utc).isoformat(),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="ArthGuard V2 Verification Evaluation Runner (ArthLab)"
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=None,
        help="Path to labelled JSON/JSONL dataset. If omitted, writes pending status JSON.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).with_name("results.json"),
        help="Path to write evaluation JSON output.",
    )
    parser.add_argument(
        "--dataset-id",
        type=str,
        default="arthguard-v2-verification-heldout",
        help="Dataset identifier recorded in results.json.",
    )
    parser.add_argument(
        "--calibration-threshold",
        type=float,
        default=None,
        help="Optional explicit cosine cutoff for the embedding-only baseline.",
    )
    args = parser.parse_args(argv)

    if args.input is None or not args.input.exists():
        reason = (
            "No --input dataset supplied; awaiting labelled bilingual held-out pairs."
            if args.input is None
            else f"Input file not found: {args.input}"
        )
        result = build_pending_result(dataset_id=args.dataset_id, reason=reason)
    else:
        cases = load_cases(args.input)
        result = evaluate_cases(
            cases,
            dataset_id=args.dataset_id,
            calibration_threshold=args.calibration_threshold,
        )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(result, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote verification evaluation ({result['status']}) to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
