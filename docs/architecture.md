# Architecture

## Validation pipeline

`src/domain.ts` is a side-effect-free import domain. Its CSV state machine handles delimiters, quoted values, escaped quotes, and CRLF. Header validation precedes row processing; each row is normalized, checked against field-catalog constraints, and collected as either an accepted `FieldImportRow` or a row-numbered issue. Duplicate field IDs are detected within a single file. No records are written, so a report can be reviewed before a separate import transaction.

## HTTP adapter

`src/server.ts` exposes health and `POST /imports/validate`. It accepts a JSON `csv` string, limits request size, maps malformed input to `400`, and returns a deterministic report for validly structured CSV. The adapter is built from Node's HTTP library without runtime dependencies.

## Boundaries and verification

The service validates file syntax and row semantics, not permissions, ownership, cross-system field identity, or persistence. Production ingestion should add authorization and a transactional downstream writer only after the report is approved. `npm run check`, ESLint, unit tests, and HTTP integration tests are part of CI; the static project overview is published from `docs/`.
