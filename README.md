# ArthGuard — Multilingual Information Integrity & Equity Audit

> **Your language should not determine what information, knowledge, or access to rights you receive.**

ArthGuard is an evidence-based multilingual auditing assistant built for the **BharatGen Embeddathon (IIT Bombay, 2026)**. It aligns related English and Tamil document excerpts using **BharatGen `param2-embedding`**, verifies comparable financial amounts, dates, numbers, and eligibility rules using deterministic Python verification, measures directional semantic coverage, and attaches conservative citizen rights-impact indicators for public notices.

---

## Real-World Indian Use Cases

1. **Bilingual Public & Welfare Notices (`government` mode):** Public schemes, scholarship circulars, admissions notices, and municipal directives published in English and Tamil can omit fee waivers, change scholarship amounts (e.g., `Rs. 50,000` vs `ரூ. 5,000`), shift deadlines, or contradict eligibility criteria even when overall prose remains semantically similar (`> 0.90` cosine similarity). ArthGuard aligns source and target clauses side by side, flags structured discrepancies and missing obligations, computes directional coverage, and surfaces advisory `BENEFIT`, `OPPORTUNITY`, `ELIGIBILITY`, and `OBLIGATION_SAFETY` indicators (never presented as legal determinations).
2. **Wikipedia & Knowledge Equity (`wikipedia` mode):** Independently authored English and Tamil encyclopedic articles are not translations of each other. ArthGuard frames unmatched clauses as **Knowledge coverage gaps** and **Additional knowledge** rather than translation errors, disables citizen rights-impact tags (`rights_impact = null`), and avoids declaring either language edition factually authoritative.
3. **General Bilingual Comparison (`general` mode):** Neutral directional alignment and factual difference checks without rights-impact framing.

---

## Architecture & Technology Stack

- **Frontend (`frontend/`):** React 19, Vite 6, TypeScript 5.7, Tailwind CSS 3, Recharts 2, Lucide React icons, Vitest + Testing Library. Runs zero AI models and holds zero API secrets in the browser.
- **Backend (`backend/`):** Python 3.12, FastAPI, HTTPX (`Param2Client` with batch size 16, LRU cache 512, bounded retry/backoff, and L2 normalization), PyMuPDF (`extract_pdf`), NumPy + SciPy (`cosine_matrix` + Hungarian `assign_matches` with explicit unmatched dummy costs and `[0.65, 0.80, 0.03]` default gates/margin), and Python stdlib deterministic verification (`backend/app/verification/`).
- **Capabilities in One Workspace:**
  - **ArthAudit:** Pasted text or selectable-text PDF upload (`/api/extract`), clause alignment, similarity heatmap matrix, discrepancy cards, and Confirm/Dismiss reviewer dispositions.
  - **ArthEquity:** Directional coverage (`Language Equity Index` = `100 × M/S`, target coverage = `100 × M/T`), section-level breakdown on `## Heading` markers, and uncertain/unmatched counts (strictly framed as an alignment estimate, not translation accuracy).
  - **ArthRights:** Advisory government-only potential impact categories backed by original clauses (`null` in Wikipedia and General modes).
  - **ArthLab:** Evaluation dashboard displaying measured held-out artifacts when available (`GET /api/evaluation` or `/evaluation/*.json`) and `"Evaluation pending"` when held-out benchmarks have not yet run.
  - **Evidence Report:** A4 print-ready dossier with document provenance, directional coverage, side-by-side clause evidence, reviewer dispositions, and system limitations.

---

## Setup & Execution Instructions

### 1. Backend (`backend/`)

From the repository root in Windows PowerShell:

```powershell
uv venv backend/.venv
uv pip install --python backend/.venv/Scripts/python.exe -r backend/requirements.txt
copy backend\.env.example backend\.env   # Fill BHARATGEN_API_KEY locally; never commit backend/.env
cd backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

*(Note on Windows systems where drive `C:` is low on disk space: redirect `$env:TEMP` and `$env:TMP` to a writable folder on `D:` so `python-multipart` >1 MB temporary PDF uploads do not hit disk limits.)*

Verify liveness and live audit:

```powershell
curl.exe -i http://127.0.0.1:8000/api/health
curl.exe -i http://127.0.0.1:8000/api/evaluation
```

API operational limits ([API Contract](docs/API_CONTRACT.md)): `5 MB` (`5,242,880` bytes) selectable-text PDFs on `POST /api/extract`; `20,000` characters and `30` clauses per document on `POST /api/audit`. Missing keys/verifiers return HTTP `503`; upstream failures/rate limits return sanitized HTTP `502`.

## Preview sentence segments

From the repository root, run the preview with the backend environment. It uses the same sentence splitter as Compare Articles and prints each segment ID, section heading, and text. It runs locally without an API key or server.

```powershell
.\backend\.venv\Scripts\python.exe -X utf8 -m backend.app.semantic.preview_segments
```

Paste a sample, then type `/run` on a line by itself and press Enter. Paste another sample to test again, or type `/quit` to exit. To preview two saved UTF-8 excerpts in one run, pass the source file followed by the target file.

```powershell
.\backend\.venv\Scripts\python.exe -X utf8 -m backend.app.semantic.preview_segments english.txt tamil.txt
```

### 2. Frontend (`frontend/`)

```powershell
cd frontend
npm ci
copy .env.example .env.local   # Uses VITE_API_BASE_URL=http://localhost:8000
npm test
npm run build
npm run dev
```

Open `http://localhost:5173`.

---

## BharatGen `param2-embedding` Model Calls

`param2-embedding` is the **only AI model** invoked anywhere in ArthGuard:

- **Endpoint & Protocol:** `POST {BHARATGEN_BASE_URL}/embeddings` (default `https://api-3cf4b59f.bharatgen.com/v1`), JSON body `{"model": "param2-embedding", "input": [...]}`, `Authorization: Bearer $BHARATGEN_API_KEY` (server-side only).
- **Live Audit (`POST /api/audit` via [param2.py](backend/app/semantic/param2.py)):** Embeds segmented source + target clauses in batches of up to 16 after deduplication and in-memory LRU caching; validates `2048`-dimensional finite non-zero vectors, restores index order, L2-normalizes, and logs request counts, latency, and provider-reported usage without logging secrets or full text.
- **Offline Evaluation Scripts (`--live` opt-in only):**
  - [evaluation/alignment/run.py](evaluation/alignment/run.py) (`--live`) embeds `source_clauses + target_clauses` for alignment precision/recall/F1 and omission recall.
  - [evaluation/verification/baseline_evaluate.py](evaluation/verification/baseline_evaluate.py) resolved 240 unique texts across 15 requests (`4,966` tokens, `2048`-dim) for the Y2.2 paired-clause similarity baseline.
  - [evaluation/verification/hybrid_evaluate.py](evaluation/verification/hybrid_evaluate.py) (`--live`) calls `Param2Client` through `build_audit()` for end-to-end document-level evaluation.

---

## Languages & Tested Modes

- **Primary tested language directions:** English (`en`) ↔ Tamil (`ta`), including Unicode digits, Indian comma grouping (`₹50,000`, `ரூ. 50,000`, `Rs. 50000`, `INR 50,000`, Tamil month names such as `ஜனவரி`, and bilingual eligibility polarity cues).
- **Monolingual pairs tested in standalone/baseline benchmarks:** `en -> en` and `ta -> ta` within the 120-case verification benchmark.
- **Document modes verified live with `param2-embedding`:** `government` (`EN->TA`, `TA->EN`), `wikipedia` (`EN->TA`), and `general` (`TA->EN`), plus Demo Mode fixtures and explicit Live error alerts (`400`, `413`, `422`, `502`, `503`) with Demo fallback strictly disabled.

---

## Demo Mode vs. Live Mode

- **Demo Mode (`Synthetic demo · Precomputed results`):** Serves clearly labelled synthetic fixtures from `frontend/src/data/fixtures.ts` (`Government`, `Wikipedia`, `General`). Requires zero backend or API key, and blocks auditing custom pasted text in Demo Mode.
- **Live API Mode:** Sends requests exclusively to `VITE_API_BASE_URL`. On backend outage, missing/expired API key (`503`), upstream rate limits/errors (`502`), or invalid input (`400`/`413`/`422`), the UI displays the exact error banner and Retry action and **never silently switches back to Demo Mode**.

---

## Datasets, Provenance & Credits

All datasets currently in the repository are **handcrafted synthetic benchmarks** designed to mirror Indian public notices and encyclopedic contrasts without impersonating official government publications. Independent human bilingual review of Tamil examples remains explicitly marked pending:

1. **Paired-Clause Verification Dataset (`evaluation/verification/dataset.json`):** `120` synthetic clause pairs (`30` calibration, `90` held-out; disjoint `document_id` splits; `70` `en->ta`, `19` `ta->en`, `16` `en->en`, `15` `ta->ta`) plus `16` Y2.3 targeted regression cases (`evaluation/verification/regression_dataset.json`).
2. **Document-Level Bilingual Alignment Datasets (`datasets/alignment/`):** Separate authored `calibration.json` (`6` cases across 3 families: library membership, workshop registration, seed distribution) and `held_out.json` (`6` cases across 3 disjoint families: mobile eye clinic, recycling drive, solar rebate) with one-based `matches`, omissions, additions, and `fact_changes` (`amount`, `date`, `eligibility`). See [Alignment Dataset README](datasets/alignment/README.md).
3. **API Contract Fixture (`datasets/fixtures/v2_synthetic_audit.json`):** Synthetic EN↔TA scholarship contract fixture from `docs/API_CONTRACT.md`.

---

## Evaluation Methodology & Results (Measured vs. Pending)

**Important distinction:** Standalone paired-clause verification, paired-clause cosine similarity baselines, document-level alignment, and end-to-end document-level hybrid audits are distinct experiments on separate datasets and are never conflated.

### Measured Pre-Fix Standalone Verification & Paired-Clause Baselines (`120`-case synthetic paired benchmark, `90` held-out total / `82` non-ambiguous / `8` ambiguous)

- **Y2.1 Pre-fix Standalone Deterministic Rules (`evaluation/verification/standalone_results.json`):** Held-out non-ambiguous (`n = 82`) discrepancy `TP = 50, FP = 0, FN = 10` → **Precision `1.000`, Recall `0.8333`, F1 `0.9091`**, equivalent-pair confirmed FP rate `0.000`, ambiguous review recall `1.000` (`8/8`). *(Y2.3 targeted regression check on 16 fresh cases in `evaluation/verification/regression_results.json`: `TP = 5, FP = 0, FN = 0` → `P/R/F1 = 1.000`, ambiguous review recall `1.000`.)*
- **Y2.2 Paired-Clause Similarity Baselines (`evaluation/verification/baseline_results.json`, Param 2 calibration-tuned threshold `0.927122`, `240` texts / `15` requests / `4,966` tokens):**
  - `Always-Predict-Discrepancy` (`n = 82`): Precision `0.7317`, Recall `1.0000`, F1 `0.8451`, Eq. FP Rate `1.0000`
  - `Lexical Token Jaccard` (`thr = 0.846254`): Precision `0.7317`, Recall `1.0000`, F1 `0.8451`, Eq. FP Rate `1.0000`
  - `Lexical Character 3-gram` (`thr = 0.907792`): Precision `0.7250`, Recall `0.9667`, F1 `0.8286`, Eq. FP Rate `1.0000`
  - `Param 2 Embedding-Only Cutoff` (`thr = 0.927122`): Precision `0.8361`, Recall `0.8500`, F1 `0.8430`, Balanced Accuracy `0.6977`, Eq. FP Rate `0.4545`
  - **Key Scientific Conclusion:** Semantic cosine similarity alone cannot separate numerical/date/eligibility contradictions from equivalent translations (e.g., `INR 50,000` vs `INR 5,000` exhibits high cosine proximity while 10× different in value), directly motivating ArthGuard's hybrid alignment + deterministic verification architecture.

### Pending Held-Out Document Benchmarks

- **Document-Level Alignment (`evaluation/alignment/results.json`):** Currently `awaiting_held_out_labels` / pending `--live` execution on `datasets/alignment/held_out.json`.
- **End-to-End Document Hybrid Benchmark (`evaluation/verification/results.json` / `hybrid_evaluate.py`):** Currently `pending` live execution once alignment evaluation and segmentation refinements are finalized:

```powershell
.\backend\.venv\Scripts\python.exe -m evaluation.alignment.run --dataset datasets/alignment/held_out.json --output evaluation/alignment/results.json --live
.\backend\.venv\Scripts\python.exe -m evaluation.verification.hybrid_evaluate --dataset datasets/alignment/held_out.json --live --output evaluation/verification/hybrid_held_out_results.json --outputs-file evaluation/verification/hybrid_held_out_outputs.json
```

---

## Known Limitations & Dependency Security Notes

- **MVP Alignment Scope:** Strictly one-to-one alignment; split/merged clauses receive uncertain/unmatched review warnings rather than forced pairing.
- **Segmentation Edge Cases:** `segment_document` currently splits on spaced English initials (`U. V.`) and Tamil dot abbreviations (`கி.மு.`, `கி.பி.`).
- **Rule Coverage:** Deterministic rules prioritize precision over heuristic guessing; unrepresented eligibility paraphrases (e.g., subtle scope expansion without negation markers) and ambiguous contexts flag `REVIEW_REQUIRED` or require human inspection.
- **Event API Access:** BharatGen API credentials are event-scoped; once keys expire or rate-limit, live `/api/audit` requests return explicit HTTP `503`/`502` responses while Demo Mode remains operational.
- **Frontend Dependency Audit:** `npm audit --omit=dev` reports **0 production vulnerabilities**. `npm audit` reports **3 `devDependency` advisories** inside the local Vitest test toolchain (`vitest@3.2.7`, `tinypool@1.1.1`, `@vitest/mocker@3.2.7`) requiring a breaking major upgrade to `vitest@5.1.2`; none of these packages ship in the `vite build` production bundle (`dist/`).

---

## Deployment Readiness (Configuration Included, Not Yet Deployed)

- **Vercel (`frontend/vercel.json`):** Vite static SPA configuration (`npm run build` → `dist/`). Set `VITE_API_BASE_URL` to the deployed FastAPI origin. Never set `BHARATGEN_API_KEY` on Vercel.
- **Render (`render.yaml`):** Repository-root Python web service (`uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT`) retaining access to `evaluation/` artifacts. Configure `BHARATGEN_API_KEY` (secret) and `ARTHGUARD_FRONTEND_ORIGIN` (comma-separated exact `https://` origin(s) of the deployed frontend).
