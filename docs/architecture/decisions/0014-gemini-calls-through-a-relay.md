# 0014. Gemini calls through a relay

## Context

On 3 December 2026 every Gemini call from the API started failing with `400
FAILED_PRECONDITION: User location is not supported for the API use`. The key, models and
billing were unchanged, and the same calls succeeded from elsewhere. Google judges the
caller's address, and it had started refusing Render's Singapore outbound ranges; other
Render Singapore users reported the same from the same day. Neither company had a fix.

## Decision

The API can send its Gemini calls to `GEMINI_BASE_URL` instead of Google. Production points
it at `relay/`, a Cloud Run function in Singapore that forwards the request to the Gemini API
from Google's own network. The relay accepts only requests carrying `GEMINI_RELAY_SECRET`,
forwards only Gemini API paths and API headers (never the caller's address), and streams
answers through unchanged. It holds no Google key: the API's key passes through.

## Consequences

- The API and the database stay together in Singapore; the relay adds about one hop inside
  the same region per call.
- An idle relay takes about a second to start on the first call after a quiet spell.
- Clearing `GEMINI_BASE_URL` returns to calling Google directly, with no code change.
- The relay was proven from outside before production changed: real embedding, answer and
  streaming calls through it succeeded, and calls without the secret were refused.

## Alternatives considered

- **Moving the API to a US region**: no code, but the database stays in Singapore, so the
  20 to 30 database round trips behind each answer would cross the Pacific: an estimated
  3 to 5 seconds more per answer.
- **Vertex AI**: the same models through Google Cloud, but the same error has been reported
  from Vertex, and it needs service-account credentials on Render.
- **A Cloudflare Worker as the relay**: the same location error is reported from
  Cloudflare's servers.
- **Waiting for Google or Render**: no date, with the assistant down meanwhile.
