# Backend and Tester Contract

## Endpoints
- GET /health
  - Success: `200 OK` with `{ "status": "ok" }`.
  - Failure: `500` with `{ "error": "unhealthy" }` if startup checks fail.

- GET /api/index
  - Success: `200 OK` returning:
    ```json
    {
      "filters": {"cik": "1697748", "period": "2025-03-31", "search": ""},
      "items": [
        {"cik": "1697748", "period": "2025-03-31", "issuer_count": 42, "error_count": 0, "comparison": {"delta_value": 1500000, "delta_issuers": 3}}
      ],
      "summary": {"total_records": 8, "unique_ciks": 3, "total_issuers": 210, "error_rows": 1}
    }
    ```
  - Failure: `400` with `{ "error": "Missing cik" }` when `cik` param fails validation; `404` when filters yield no records.

- GET /api/issuers
  - Success: `200 OK` returning:
    ```json
    {
      "cik": "1697748",
      "period": "2025-03-31",
      "issuers": [
        {"name": "ACME FUND", "value": 1234567.89, "shares": 10000, "type": "SH", "errors": []}
      ],
      "totals": {"value": 9876543.21, "positions": 42}
    }
    ```
  - Failure: `400` with `{ "error": "cik and period are required" }` if missing params; `404` with `{ "error": "Combination not found" }` if no issuer list exists.

- GET /api/search
  - Success: `200 OK` returning:
    ```json
    {
      "query": "alpha",
      "matches": [
        {"issuer_name": "Alpha Capital", "cik": "1029160", "period": "2025-03-31", "value": 456789.01}
      ]
    }
    ```
  - Failure: `400` with `{ "error": "q parameter required" }` when search text missing; `404` with `{ "error": "No matches" }` when none found.

- GET /api/comparison
  - Success: `200 OK` returning:
    ```json
    {
      "period": "2025-03-31",
      "previous_period": "2024-12-31",
      "metrics": [
        {"issuer_name": "Alpha Capital", "delta_value": -120000.0, "delta_shares": -5000, "notes": "Decreased"}
      ]
    }
    ```
  - Failure: `500` with `{ "error": "Comparison data unavailable" }` if CSV cannot be parsed.

## Acceptance Criteria
- All endpoints return deterministic JSON with sorted arrays and consistent numeric precision.
- Filtering combinations in `/api/index` must match frontend expectations: when both `cik` and `period` are supplied the response contains exactly one row.
- `/api/issuers` totals match the sum of returned issuer entries; testers will recompute totals to verify accuracy.
- `/api/search` performs case-insensitive substring matching and de-duplicates issuers across periods.
- `/api/comparison` data aligns with Unified_ver1/period_comparison.csv and exposes both period labels from the file.
- Error responses match HTTP codes listed above and always include an `error` string.
