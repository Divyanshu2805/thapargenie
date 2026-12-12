# Architecture

ThaparGenie is two deployable parts: a Django API (`Backend/backend`) and a React
single-page app (`Frontend`). They talk JSON over HTTPS, except answers, which stream as
server-sent events. Everything durable lives in one PostgreSQL database; uploaded originals
live in a private storage bucket.

## Where it runs

| Part | Host |
|---|---|
| Web app | Firebase Hosting, at [thapargenie.dev](https://thapargenie.dev) |
| API | Render web service, Singapore: gunicorn, 2 workers of 8 threads |
| Database and uploaded files | Supabase, Singapore |
| Sign-in | Firebase Authentication, in a project separate from development |
| Answers and embeddings | Google Gemini API, reached through a Cloud Run relay (an OpenAI adapter is included) |
| Scheduled jobs | GitHub Actions: daily purge and search-quality check, weekly encrypted backup and re-read of web pages |

How a change reaches production is in [deployment](../deployment/README.md).

## Backend apps

| App | Owns |
|---|---|
| `userauths` | The user model (bound to a Firebase UID), the student profile and invitations |
| `api` | Firebase token verification, identity mapping, `/me`, health checks, the audit event model, the error envelope |
| `common` | Shared building blocks with no models: mixins, throttles, server-sent events, the SSRF-safe fetcher, logging context, CSV export, retention and database lockdown commands |
| `knowledge` | Documents and passages, file storage, the ingestion pipeline and its background jobs |
| `rag` | The model clients, query analysis, hybrid search, reranking, source building, the answer pipeline, grounding and the evaluation harness |
| `chat` | Conversations as a message tree, the streaming chat API, quotas, the answer cache, memory, sharing, feedback, and the admin statistics |
| `access` | Admin endpoints for users, invitations and the audit log, and staff two-factor sign-in |
| `notices` | Announcements, optionally mirrored into the knowledge base |

`chat` builds on `rag`, and `rag` searches the passages `knowledge` owns. `knowledge` in
turn calls `rag/llm` to embed passages and read scanned PDFs, and reads the runtime
settings and AI budget that `chat` keeps. Three boundaries are strict:

- `rag/pipeline.py` saves nothing and knows nothing about HTTP. `chat/answering.py` is the
  only place that turns its events into stored messages.
- Only `rag/llm` imports a model vendor's SDK.
- Only `api/firebase.py` talks to the Firebase Admin SDK.

Each app keeps the same file layout: `models.py`, `services.py` for writes that must be
audited, `views.py` and `urls.py` for students, `admin_views.py` and `admin_urls.py` for
staff, `retention.py` for what `purge_data` deletes, and `tests/`.

## Web app

`Frontend/src` is split by feature (`features/chat`, `features/admin`, ...). Server state is
held by TanStack Query, with no global store. The admin dashboard is a separate chunk that
students never download.
