# Deployment

How production is set up and how a change reaches it. No secret belongs in this repository.

| Part | Host | Deploys when |
|---|---|---|
| Web app | Firebase Hosting, at `thapargenie.dev` | CI passes on `main` |
| API | Render web service, Singapore | CI passes on `main` and `Backend/` changed |
| Gemini relay | Google Cloud Run, Singapore | By hand, from `relay/` |
| Database and files | Supabase, Singapore | Migrations run in the API's build |
| Sign-in | Firebase Authentication, a production project | Configured by hand |
| Scheduled jobs | GitHub Actions, from `main` | On their schedule |

## Releasing

A change goes from a branch to `main` by pull request. `main` accepts only pull requests
with the `secrets`, `backend`, `frontend` and `e2e` checks green. Once CI passes there,
Render deploys the API and `deploy-frontend.yml` publishes the web app built from the
exact commit CI tested.

**Rollback:** Render → Events → Rollback, and Firebase Hosting → Release history →
Rollback. Migrations stay backwards compatible, so a rollback never needs a schema
downgrade.

## API (Render)

| Setting | Value |
|---|---|
| Root directory | `Backend` |
| Build command | `pip install --require-hashes -r requirements.txt && cd backend && python manage.py migrate && python manage.py createcachetable && python manage.py secure_database && python manage.py collectstatic --noinput` |
| Start command | `cd backend && gunicorn backend.wsgi` |
| Health check | `/health/live/` |
| Secret file | `firebase-admin.json`, with `GOOGLE_APPLICATION_CREDENTIALS` pointing at it |

The environment is every value under *Production only* in
[configuration](../local-development/configuration.md#production-only). Production
settings refuse to start when one is missing or unsafe. Two values need care:

- `GUNICORN_CMD_ARGS=--bind=0.0.0.0:10000`. Render's default adds `--preload`, which would
  share connections and thread pools opened at import across every worker.
- `TRUSTED_PROXY_COUNT=3`: the proxies that add to `X-Forwarded-For` before gunicorn. Too
  low and per-address rate limits count a shared proxy; too high and callers can forge
  their address. Each access-log line ends with `xff=N`, which is the right value.

`secure_database` runs on every deploy: row level security on every table, and Supabase's
`anon` and `authenticated` roles revoked, so the database is closed to its REST API.

## Gemini relay (Cloud Run)

Since 3 December 2026 Google has refused Gemini calls from Render's Singapore outbound
addresses ("User location is not supported for the API use"). The API sends them through
[`relay/`](../../relay/index.js), a Cloud Run function in `asia-southeast1`: Node.js, entry
point `relay`, public, at most 3 instances, with `RELAY_SECRET` set. It forwards only Gemini
API paths, never the caller's address, and holds no Google key. On Render,
`GEMINI_BASE_URL` is its URL and `GEMINI_RELAY_SECRET` the same secret; clearing
`GEMINI_BASE_URL` calls Google directly again.

## Web app (Firebase Hosting)

`deploy-frontend.yml` builds with the `VITE_*` variables of the GitHub `production`
environment, using a service account that can only publish hosting. The build adds a
content security policy generated from the API and Firebase domains.

The domain is an `A` and a `TXT` record in Cloudflare DNS, unproxied, with the values
Hosting → Custom domains gives. The same origin is in `CORS_ALLOWED_ORIGINS` and
`CSRF_TRUSTED_ORIGINS` on the API and in Firebase's authorized domains.

## Scheduled jobs

`maintenance.yml` runs against production from GitHub Actions, using the `production`
environment's secrets:

| Job | When (IST) | Does |
|---|---|---|
| `eval` | Daily, 02:00 | Scores search on the production knowledge base and fails when it drops below a set level |
| `purge` | Daily, 03:00 | Expires documents and applies the retention rules |
| `demo` | Daily, 03:30 | Resets the public demo account |
| `backup` | Mondays | An `age`-encrypted database dump, kept 35 days |
| `refresh` | Sundays | Re-reads web pages added by URL and re-processes changed ones |

The demo account is created once, from a machine with production credentials:
`python manage.py seed_demo`. It makes the Firebase and local accounts and asks the sample
questions through the live pipeline. The daily job then only resets the database side.

## Capacity

Production runs a free instance with 2 workers of 8 threads. What that carries, and what
each larger plan adds, is in [load testing](../load-testing.md).
