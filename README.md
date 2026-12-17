# ArthGuard

ArthGuard aligns English and Tamil document excerpts for review. It highlights semantic coverage gaps and surfaces comparable factual differences with original clause evidence.

## Run the backend

From the repository root in PowerShell, install the dependencies into an existing backend environment. Create it with `uv venv backend/.venv` if needed.

```powershell
uv pip install --python backend/.venv/Scripts/python.exe -r backend/requirements.txt
cd backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

In another terminal, check liveness with `curl.exe -i http://localhost:8000/api/health`. Use a permitted BharatGen key in `backend/.env` for live audit. Once the verification engine has been integrated, send a V2 request saved as UTF-8 JSON.

```powershell
curl.exe -i http://localhost:8000/api/audit -H "Content-Type: application/json" --data-binary "@audit-request.json"
```

A missing verifier or provider configuration returns HTTP 503. A failed provider request returns HTTP 502. Use a text-bearing PDF with `/api/extract` or paste both excerpts into an audit request. The API caps PDFs at 5,242,880 bytes and audits at 20,000 characters and 30 clauses per document. [V2 API contract](docs/API_CONTRACT.md)

## Model calls

The backend sends clause strings to BharatGen `POST {BHARATGEN_BASE_URL}/embeddings` using the model `param2-embedding`. The default base URL is `https://api-3cf4b59f.bharatgen.com/v1`. Each audit passes source clauses followed by target clauses to the client, which deduplicates identical strings, sends cache misses in batches of up to 16, validates 2048-dimensional vectors, and restores clause order. The alignment evaluator uses the same client. Provider-reported token counts and cost are available when supplied.

## Alignment evaluation

From the repository root, run the lexical baseline and opt into real Param 2 requests with `--live`. The input must contain approved, human-labelled held-out clauses.

```powershell
.\backend\.venv\Scripts\python.exe -m evaluation.alignment.run --dataset datasets/alignment/held_out.json --output evaluation/alignment/results.json --live
.\backend\.venv\Scripts\python.exe -m pytest -q evaluation/alignment/test_run.py
```

The dataset JSON has `dataset_id`, `held_out_description`, `calibration_description`, `calibration_group_ids`, and `cases`. Each case has a unique `case_id`, a `group_id` shared by all variants of the same original document or topic, `source_clauses`, `target_clauses`, and exhaustive one-to-one `matches`. Each match is a pair of one-based clause positions `[source, target]`. Unlisted source clauses are gold omissions, so keep unresolved examples outside this benchmark. Include provenance and label-review details with the dataset. Calibration groups must be disjoint from held-out groups.

Use `--lexical-thresholds CANDIDATE CONFIDENT MARGIN` and `--semantic-thresholds CANDIDATE CONFIDENT MARGIN` to record values chosen on calibration data. The runner compares Unicode token Jaccard overlap with Param 2 cosine similarity under the same assignment algorithm. It reports micro-averaged precision, recall, F1 and source omission recall. Uncertain predictions do not earn match or omission credit. Undefined metrics are null. The committed results file records measurement availability. [Alignment results](evaluation/alignment/results.json)

Lexical overlap has limited signal across distinct scripts. One-to-one alignment can undercount split or merged clauses. Factual agreement requires separate review of the findings and evidence.

The repository includes separate synthetic calibration and held-out splits with authored labels. Independent bilingual review is pending. [Alignment dataset](datasets/alignment/README.md)
