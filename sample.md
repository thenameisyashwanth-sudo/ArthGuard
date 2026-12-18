I am planning to have these as metrics: 

**Semantic Alignment:**
- Lexical Baseline F1 – 0%
- Param 2 Embedding F1 – 100%

**Hybrid Verification:**
- Precision – 100%
- Recall – 66.67%
- F1 Score – 80%
- Omission Detection Recall – 50%

**Discrepancy Detection (F1):**
- Token Jaccard – 84.51%
- Character n-gram – 82.86%
- Param 2 alone – 84.30%
- Deterministic Verification – 90.91%

**Benchmark & Testing:**
- 120 paired-clause cases (82 non-ambiguous held-out pairs used for comparison)
- 16 additional regression cases
- 6 synthetic document cases with 16 gold alignment pairs (used for alignment and hybrid evaluation)
- 143/143 automated tests passed
- 2 languages tested – English and Tamil

Highlight 100% semantic alignment F1, 80% hybrid F1 and 143/143 tests passed as the main metrics.