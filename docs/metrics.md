# Project Metrics

What was measured, where, and how to check it again.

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
pytest --cov                                   # backend tests and coverage
cd Frontend && npm test                        # frontend tests
cd loadtest && ./matrix.sh && python report.py # capacity
```
