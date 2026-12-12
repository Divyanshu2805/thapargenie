<p align="center">
  <a href="https://thapargenie.dev"><img src="docs/assets/banner.jpg" alt="ThaparGenie" width="900" /></a>
</p>

<p align="center">
  <b>Every answer about Thapar, straight from the source.</b><br/>
  A campus assistant that answers from official TIET documents and links every fact to its source.
</p>

<p align="center">
  <a href="https://github.com/Divyanshu2805/thapargenie/actions/workflows/ci.yml"><img src="https://github.com/Divyanshu2805/thapargenie/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Python-3.13-0a0b0d?logo=python" alt="Python 3.13" />
  <img src="https://img.shields.io/badge/Django-5.2-0a0b0d?logo=django" alt="Django 5.2" />
  <img src="https://img.shields.io/badge/PostgreSQL-pgvector-0a0b0d?logo=postgresql" alt="PostgreSQL with pgvector" />
  <img src="https://img.shields.io/badge/React-19-0a0b0d?logo=react" alt="React 19" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0a0b0d" alt="MIT License" /></a>
</p>

---

Students at Thapar Institute of Engineering and Technology (TIET) look for fees, hostel rules, cutoffs, calendars and syllabi across dozens of pages and PDFs. **ThaparGenie** answers the question directly, from the official documents, with a numbered link to every source it used, and says so plainly when the documents don't cover it.

Every figure in an answer is checked against the sources it cites before the answer is stored. Admins run the knowledge base from a separate dashboard.

## Try it

| | |
|---|---|
| **App** | [thapargenie.dev](https://thapargenie.dev) |
| **Demo login** | `demo@thapargenie.dev` / `Demo@1234` |

The demo account is shared and resets every day. The API sleeps when idle, so the first request after a quiet spell takes up to a minute.

<p align="center">
  <img src="docs/assets/screenshots/answer.webp" alt="A chat: a question about the hostel fee, the answer with a numbered citation, the session the sources cover and the source document" width="900" />
</p>

## What it does

- **Cited answers.** Questions in English or Hinglish, with follow-ups understood from the chat. Answers stream with a citation on every fact, and each one opens the official page or file.
- **Checked figures.** Every amount, year and date is matched against the source it cites, and the answer is flagged when one isn't found. Answers say which academic session their sources cover.
- **No guessing.** When the documents don't cover a question, it says so and points to where to look. "List all" questions read the whole page, so nothing is left out.
- **Conversations.** History across devices, branches when an answer is regenerated or a question edited, export, and a public link to share one answer.
- **Admin dashboard.** Upload documents or add pages by URL, review feedback and unanswered questions, watch usage and AI spend against a daily budget, and trace how any question was analysed, searched and answered. Staff sign in with two-factor.

| | |
|---|---|
| <img src="docs/assets/screenshots/home.webp" alt="The chat home screen with starter questions and the conversation history" /> | <img src="docs/assets/screenshots/admin-overview.webp" alt="The admin overview: questions per day, answer outcomes, AI calls against the daily budget and the knowledge base" /> |
| Starter questions and history | Admin overview |
| <img src="docs/assets/screenshots/admin-documents.webp" alt="The admin documents page listing documents with category, status and passage count" /> | <img src="docs/assets/screenshots/admin-playground.webp" alt="The admin playground showing an answer, whether it was grounded and the time each step took" /> |
| Documents | Playground |

## Results

| | |
|---|---|
| Hybrid search | Fusing vector and full-text search by rank lifts recall@5 from **0.94** (vector only) and 0.75 (full-text only) to **1.00** on the production knowledge base of 1,341 documents, and MRR from 0.90 to 0.95 |
| Faster answers | A low reasoning level cuts time to the first word by **43%** (6.5 → 3.7 s at the median, 11.2 → 4.0 s at p90). Running the keyword search while the question is embedded cuts retrieval from 1.1 s to 0.55–0.73 s |
| Semantic cache | A repeated question gets its first word **82% sooner** (3.8 → 0.7 s), with the same cited answer |
| Capacity | Load testing showed worker threads, not CPU, were the limit: **4× the answers per minute** on the same half CPU (74 → 294) by giving each worker more threads. 400 simulated students with no failed requests |
| Tests | 597 backend and 246 frontend tests, 5 browser journeys against the whole stack; 92% statement coverage of the core apps, with an 80% floor in CI |

How each figure was measured is in [project metrics](docs/metrics.md) and [load testing](docs/load-testing.md).

## How it works

```mermaid
flowchart LR
    B["Browser<br/>(React app)"] -- "sign in" --> FA["Firebase Auth"]
    B -- "ID token, JSON and SSE" --> API["Django API"]
    API -- "verify token" --> FA
    API --> DB[("PostgreSQL<br/>pgvector + full-text")]
    API --> S[("Supabase Storage")]
    API --> R["Cloud Run relay"] --> G["Gemini"]
    GA["GitHub Actions<br/>scheduled jobs"] --> DB
```

Each question goes like this:

```mermaid
sequenceDiagram
    participant U as Browser
    participant C as chat
    participant R as rag
    participant L as Gemini
    participant D as PostgreSQL
    U->>C: Ask a question
    C->>D: Check limits, save the question
    C->>R: Run the pipeline
    R->>L: Classify and rewrite as a standalone question
    R->>D: Vector and full-text search, fused by rank
    R->>R: Build numbered sources within a token budget
    R->>L: Answer from these sources only
    L-->>U: Answer streamed with citations
    R->>R: Match every figure to its cited source
    C->>D: Store the answer, citations and a trace
```

Key decisions, each with its reasoning and the alternatives turned down:

- **[Hybrid search inside PostgreSQL](docs/architecture/decisions/0002-hybrid-search-inside-postgres.md).** Vector and full-text search in the same database, fused by rank, so there is no separate vector store, queue or cache server.
- **[Conversations as a message tree](docs/architecture/decisions/0007-messages-as-a-tree.md)** and **[citations stored as snapshots](docs/architecture/decisions/0008-citation-snapshots.md)**, so branches and old answers stay exact after documents change.
- **[A provider interface for the model](docs/architecture/decisions/0010-model-provider-interface.md).** Tests run on a fake provider and load tests on a deterministic stand-in that production refuses.
- **[Gemini calls through a relay](docs/architecture/decisions/0014-gemini-calls-through-a-relay.md).** When Google began refusing the API host's region, calls were routed through Cloud Run instead of moving the API away from its database.
- **[Security model](docs/architecture/security-model.md).** A verified Firebase token on every request, a test that fails if any route answers an anonymous caller, and a model that never learns who is asking.

## Stack

| | |
|---|---|
| API | Python 3.13, Django 5.2, Django REST Framework, gunicorn |
| Data | PostgreSQL 17 with pgvector (`halfvec(768)`, HNSW) and full-text search |
| Models | Google Gemini for analysis, answers and embeddings, with an OpenAI adapter behind the same interface |
| Web app | React 19, Vite, Tailwind CSS, Radix UI, TanStack Query |
| Hosting | Render, Supabase, Firebase Authentication and Hosting, Google Cloud Run |
| Testing | pytest, Vitest, Playwright, Locust, GitHub Actions |

## Running locally

You need Python 3.13, Node 24, Docker, a Firebase project and a Gemini API key.

```bash
git clone https://github.com/Divyanshu2805/thapargenie.git
cd thapargenie
docker compose up -d db                       # PostgreSQL with pgvector

python -m venv Backend/.venv
source Backend/.venv/bin/activate             # Windows: Backend\.venv\Scripts\activate
pip install -r Backend/requirements-dev.txt
cp Backend/backend/.env.example Backend/backend/.env
cd Backend/backend
python manage.py migrate
python manage.py createcachetable
python manage.py runserver

# in another terminal
cd Frontend
cp .env.example .env.local                    # Firebase web config and the API URL
npm ci
npm run dev
```

The app is on http://localhost:5173 and the API on http://127.0.0.1:8000. Approving your account, becoming an admin, adding documents and running without a Gemini key are in [local development](docs/local-development/README.md).

## Docs

| | |
|---|---|
| [Architecture](docs/architecture/README.md) | The parts, request flows, security model and decisions |
| [API](docs/api/README.md) | Every endpoint, the event stream, errors and rate limits |
| [Data model](docs/schema/README.md) | Tables, indexes and retention |
| [Metrics](docs/metrics.md) · [Load testing](docs/load-testing.md) | What was measured, and how |
| [Local development](docs/local-development/README.md) · [Deployment](docs/deployment/README.md) | Running it locally and in production |

## License

[MIT](LICENSE) · [Privacy Policy](https://thapargenie.dev/privacy)
