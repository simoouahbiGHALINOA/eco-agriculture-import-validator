# ECO Agriculture Import Validator

Validates CSV field-catalog imports before they enter an agricultural information system. It returns normalized accepted rows and actionable row/column-level rejection details; it does not persist or partially apply imports.

## Run and verify

Requires Node.js 22 or newer.

```sh
npm ci
npm run check
npm run lint
npm test
npm start
```

By default the API listens on `127.0.0.1:4174`; override with `PORT`.

## CSV contract

Required headers (order may vary): `fieldId`, `crop`, `plantedOn`, `areaHectares`, `latitude`, `longitude`.

- `fieldId` and `crop` must be non-empty; duplicate IDs in the same file are rejected.
- `plantedOn` must be a real calendar date written as `YYYY-MM-DD`.
- `areaHectares` must be greater than zero and at most 1,000,000.
- Coordinates are validated against WGS84 latitude/longitude ranges.
- CSV quoting, escaped quotes, commas in quoted fields, and CRLF line endings are supported.

## HTTP interface

- `GET /health`
- `POST /imports/validate` with JSON body `{ "csv": "fieldId,crop,...\\nf-1,Maize,..." }`.

The response contains `totalRows`, normalized `accepted` records, and `rejected` issues with physical CSV row numbers. Invalid row data yields a successful validation report; malformed CSV/schema or malformed HTTP JSON yields `400`. Requests are capped at 2 MiB.

See [architecture](docs/architecture.md) and the [project page](https://simoouahbighalinoa.github.io/eco-agriculture-import-validator/).
