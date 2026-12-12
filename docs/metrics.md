# Project Metrics

What was measured, where, and how to check it again.

The search and speed figures were measured on 13 December 2026 against the production
database (1,341 documents, 12,666 passages) with the production models. The code ran on a
laptop in India, so absolute times include the distance to the Singapore database; each
comparison ran both sides the same way, back to back.

## Search

The 16 evaluation questions that have a known source document (`rag/eval/golden.json`),
scored with one retriever at a time (`eval_rag --retriever`). recall@5 is the share whose
source is among the first five passages; MRR is the mean of 1 / rank of the first correct
passage.

| Retriever | recall@5 | recall@10 | MRR |
|---|---|---|---|
| Full-text only | 0.75 | 0.94 | 0.59 |
| Vector only (HNSW) | 0.94 | 1.00 | 0.90 |
| **Hybrid**, fused by reciprocal rank | **1.00** | **1.00** | **0.95** |

Vector and hybrid were each scored twice with the same recall; hybrid's MRR was 0.95 and
1.00. Vector search ranked a Hinglish question's source 7th, and full-text search left four
sources outside the top five; fused, every source is in the top five.

## Speed

`bench_answers` times each stage of the pipeline on 10 evaluation questions, after one
untimed warm-up question.

| Change | Measure | Before | After |
|---|---|---|---|
| Low reasoning level for the answer (`ANSWER_THINKING`) | First word, p50 / p90 | 6.5 s / 11.2 s (model default) | **3.7 s / 4.0 s** |
| Keyword search run while the question is embedded (`RETRIEVE_PARALLEL`) | Retrieval stage, p50 | 1.10 s (two runs) | **0.55–0.73 s** (four runs) |
| Semantic cache (`chat/cache.py`), repeated question | First word, p50 | 3.8 s (full answer) | **0.7 s** (5 cache hits) |

## Capacity

The real API was load-tested in containers limited to Render's plan sizes, against the
crawled TIET site (1,341 documents, 12,666 passages), with a stand-in model that takes as
long as the real one. 36 runs, 102,194 requests; every run's raw numbers are in
[the CSV](assets/load-test-2026-10-09.csv).

- **Threads were the limit, not CPU.** A streamed answer holds a worker thread for about
  10 seconds. On the same half CPU, 2 workers of 8 threads gave 74 answers a minute; 2 of
  32 gave 294, with the CPU at 27% of a core.
- **Then CPU.** Half a CPU tops out at about 320 answers a minute however many threads it
  is given.
- **Mixed use.** 400 simulated students opening the app, asking and reading, on half a CPU:
  229 answers a minute and no failed requests.

The full method and results are in [load testing](load-testing.md).

## Tests

| Suite | |
|---|---|
| Backend | 597 tests (pytest); 92% statement coverage of `rag`, `chat`, `knowledge` and `notices`, and CI fails below 80% |
| Frontend | 246 tests (Vitest) |
| Browser | 5 Playwright journeys against the whole stack under the Auth emulator |

Every pull request runs a secret scan, the three suites, migration and OpenAPI checks, a
dependency audit and a build, and `main` accepts nothing that fails.

## Checking again

```bash
python Backend/backend/manage.py eval_rag --retriever vector   # also keyword, hybrid
python Backend/backend/manage.py bench_answers --limit 10      # stage timings
pytest --cov                                   # backend tests and coverage
cd Frontend && npm test                        # frontend tests
cd loadtest && ./matrix.sh && python report.py # capacity
```
