# ArthGuard V2 — Verification Evaluation (ArthLab)

This directory contains the reproducible offline evaluation runner for comparing:
1. **Embedding-only baseline** (using measured BharatGen Param 2 cosine similarities and a calibration-tuned threshold)
2. **Hybrid verification** (`backend/app/verification/rules.py` deterministic rules over aligned pairs)

## Policy on Benchmark Data and Metrics

- **No fabricated metrics:** Until Hariprasad's labelled held-out dataset and measured Param 2 cosine similarities are supplied, `results.json` remains explicitly marked `pending` with `methods: []`.
- **Leakage prevention:** `calibration` and `held_out` splits must be separated by `document_id` (including all deterministic mutations of a document).
- **Ambiguous cases:** Cases marked `is_ambiguous: true` (expecting `REVIEW_REQUIRED`) are counted and reported separately from binary discrepancy P/R/F1.
- **Unit tests vs benchmarks:** Synthetic unit tests in `backend/tests/test_verification.py` verify rule logic and edge cases; they are never reported as held-out benchmark scores.

## Input Dataset Format

Provide a JSON list (or `.jsonl`) matching `sample_schema.json`. Each record supports:
- `case_id` (string)
- `document_id` (string, used to enforce calibration/held-out split separation)
- `split`: `"calibration"` or `"held_out"`
- `category`: `"amount" | "date" | "number" | "eligibility" | "equivalent" | "ambiguous"`
- `source_text`, `target_text` (strings)
- `source_language`, `target_language` (`"en"` or `"ta"`)
- `expected_finding_type`: `"AMOUNT_MISMATCH" | "DATE_MISMATCH" | "NUMBER_MISMATCH" | "ELIGIBILITY_MISMATCH" | "REVIEW_REQUIRED" | null`
- `is_ambiguous` (boolean, default `false`)
- `embedding_similarity` (float in `[-1, 1]` or `null` if not yet measured)

## Running the Evaluator

From the repository root:

```powershell
# Generate pending status artifact when held-out dataset is not yet available
.\.venv\Scripts\python.exe evaluation/verification/evaluate.py --output evaluation/verification/results.json

# Run full comparison once Hariprasad's labelled dataset (with measured embedding scores) is supplied
.\.venv\Scripts\python.exe evaluation/verification/evaluate.py --input path/to/labelled_cases.json --output evaluation/verification/results.json
```

To display measured results in the ArthLab UI (`frontend/`), copy `evaluation/verification/results.json` to `frontend/public/evaluation/verification.json` only after running on an actual held-out dataset.
