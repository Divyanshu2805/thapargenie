# ThaparGenie Documentation

## Design

- [Architecture](architecture/README.md): the parts, the backend apps and where they run.
- [Asking a question](architecture/flows/asking-a-question.md): from a request to a stored,
  cited answer.
- [Ingestion](architecture/flows/ingestion.md): from an upload to searchable passages.
- [Sign-in and access](architecture/flows/authentication.md): tokens, approval, staff and
  two-factor.
- [Security model](architecture/security-model.md): the boundaries and where each is
  enforced.
- [Decisions](architecture/decisions/README.md): why the system is shaped the way it is.
- [Data model](schema/README.md): tables, indexes and retention.
- [API](api/README.md): every endpoint, the event stream, errors and rate limits.

## Results

- [Project metrics](metrics.md): search quality, speed, capacity and tests.
- [Load testing](load-testing.md): what one instance carries, and why.

## Running it

- [Local development](local-development/README.md): setup, configuration and tests.
- [Deployment](deployment/README.md): production, releases, the Gemini relay and scheduled
  jobs.
