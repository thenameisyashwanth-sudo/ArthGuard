# English–Tamil alignment dataset

This dataset combines fictional English–Tamil public notices with selected passages from `ArthGuard-test-for-metrics.docx`. The labels follow the bilingual passages and controlled edits in each case. Independent bilingual review is pending.

| Split | Document families | Cases |
|---|---|---:|
| [Calibration](calibration.json) | Library membership, workshop registration, seed distribution | 6 |
| [Held-out](held_out.json) | Mobile eye clinic, recycling drive, solar rebate, learning from nature, trees, birds, character, architecture, coexistence | 16 |

Each case contains the two documents as ordered clause arrays. To paste a document into the audit UI, join the clauses with blank lines. All variants of an English source document share a `group_id` and stay in the same split.

- `matches` lists one-based pairs in `[source, target]` order.
- `missing_source_clauses` and `extra_target_clauses` list the one-based positions of unpaired clauses on each side. The runner derives source omissions from `matches`.
- `fact_changes` records the aligned positions and changed values for amounts, dates, and eligibility. Those pairs remain matches for alignment scoring. This runner scores alignment and source omissions. The fact labels and target extras are available for separate checks.
- `scenario_tags` identifies the conditions covered by each variant. Both splits include faithful translations, reordering, omissions, additions, and all three fact-change types.
- `docx_paragraphs` gives one-based paragraph positions in the reference document, including its title paragraph in the numbering. The ten document-based cases include six excerpt pairs and four controlled variants covering reorderings, omissions, and additions. `paraphrased_target_clauses` records a deliberately reworded target clause. Some adjacent translated sentences share a single alignment unit where the other language expresses the same material in one sentence.

## Credits for `ArthGuard-test-for-metrics.docx`

The 30 bilingual items in this document are credited to **Shabari Book House**.

| Document items | Book |
|---|---|
| 1–24 | *Prathmic* |
| 25–30 | *Praveen Uttarardh* |

## Running the benchmark

Run from the repository root. Select thresholds on calibration, then use those same values for the held-out run. The commands below use lexical scoring by default. Add `--live` to explicitly request Param 2 scoring with a permitted key. Record the final thresholds using `--lexical-thresholds CANDIDATE CONFIDENT MARGIN` and `--semantic-thresholds CANDIDATE CONFIDENT MARGIN`.

```powershell
.\backend\.venv\Scripts\python.exe -m evaluation.alignment.run --dataset datasets/alignment/calibration.json --output evaluation/alignment/calibration_results.json
.\backend\.venv\Scripts\python.exe -m evaluation.alignment.run --dataset datasets/alignment/held_out.json --output evaluation/alignment/results-v2.json
```
