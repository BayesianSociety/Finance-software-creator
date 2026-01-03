# Test Plan

## Objective
Validate the finance dashboard backend against TEST.md to ensure every endpoint, query validation branch, and frontend dependency behaves deterministically.

## Test Environment
- Start the backend with production-like data (`plan/issuers_index.json`, `Unified_ver1/period_comparison.csv`).
- Use curl or the frontend to trigger GET requests; no authentication expected.
- Clear caches before runs so filters and search results derive purely from API logic.

## Endpoint Coverage
### GET /health
- **Happy path**: `curl -i http://localhost:3000/health` should return `200` with exactly `{"status":"ok"}`; confirm response is deterministic JSON.
- **Failure simulation**: Corrupt startup state (e.g., temporarily rename `plan/issuers_index.json`) and restart server; verify `/health` returns `500` with `{ "error": "unhealthy" }` and logs explain the root cause.

### GET /api/index
- **Default listing**: Call without filters and expect `200` plus `filters` echoing defaults, sorted `items`, and `summary` totals respecting TEST.md numbers for the fixture set.
- **Filter chaining**: Supply `?cik=1697748&period=2025-03-31` and confirm exactly one row with deterministic `comparison` deltas and issuer/error counts.
- **Search filtering**: Include `search=alpha` and ensure substring matching scopes rows while still applying CIK/period filters.
- **Validation**: Send `?cik=` (empty) to trigger `400 {"error":"Missing cik"}`; confirm `404` when filters yield zero results but inputs were valid.

### GET /api/issuers
- **Valid combo**: Request `/api/issuers?cik=1697748&period=2025-03-31`; verify `200` response with ordered `issuers`, `totals` summing issuer values/shares deterministically, and optional `errors` arrays.
- **Totals audit**: Independently sum returned positions and compare to `totals.positions`; mismatch must fail the test.
- **Invalid query**: Omit `period` to reproduce `400 {"error":"cik and period are required"}`; use nonexistent combos to assert `404 {"error":"Combination not found"}`.

### GET /api/search
- **Case-insensitive match**: `/api/search?q=alpha` should yield `200` with `matches` sorted (issuer_name asc, then period desc) and no duplicates per `(issuer_name,cik,period)`.
- **Validation**: Call without `q` to ensure `400 {"error":"q parameter required"}`.
- **No results**: Use gibberish query to observe deterministic `404 {"error":"No matches"}`.

### GET /api/comparison
- **Healthy data**: Expect `200` with `{period, previous_period, metrics:[...]}` mirroring `Unified_ver1/period_comparison.csv`; assert `metrics` sorted deterministically and value deltas match CSV floats.
- **CSV failure mode**: Temporarily break the CSV (e.g., rename file) and restart server to confirm fallback `500 {"error":"Comparison data unavailable"}`.

## Determinism & Sorting Checks
- Re-run `/api/index`, `/api/issuers`, and `/api/search` multiple times to confirm identical ordering, numeric precision, and summary totals.
- Confirm `/api/comparison` always surfaces the same `period` labels and sorted metrics even if frontend filters change.
- Verify error responses always include the `error` key and matching HTTP status codes.

## Frontend Integration
- Load the frontend index view and inspect network tab:
  - Filters UI must call `GET /api/index` with `cik`, `period`, and `search` query params reflecting selections.
  - Selecting a row should issue `GET /api/issuers` for that `(cik,period)` and render totals.
  - The search box or dedicated search view must debounce into `GET /api/search?q=...` and display `404` message when API reports no matches.
  - Comparison panel should fetch `GET /api/comparison` on load and render metrics with increase/decrease styling.

## Manual checks
- GET /health → expect `200` with `{"status":"ok"}`; simulate startup failure to see `500` + `{"error":"unhealthy"}` payload.
- GET /api/index → expect `200` with `{filters,items[],summary}`; verify filter chaining returns exactly one row; send `?cik=` to assert `400 {"error":"Missing cik"}` and valid-but-empty filters return `404`.
- GET /api/issuers → expect `200` body containing `{cik,period,issuers[],totals}`; validate totals recompute correctly; missing params must yield `400 {"error":"cik and period are required"}` and invalid combos hit `404`.
- GET /api/search → expect `200` result with `{query,matches[]}` sorted case-insensitively; calling without `q` must return `400 {"error":"q parameter required"}` and unmatched text returns `404 {"error":"No matches"}`.
- GET /api/comparison → expect `200` with `{period,previous_period,metrics[]}` reflecting CSV deltas; break CSV access to reproduce `500 {"error":"Comparison data unavailable"}`.
- Validation payload note → No endpoints accept request bodies; validation relies on query params, so cover both valid and invalid combinations above to satisfy payload validation expectations.
- Frontend invocation → Confirm the frontend screens successfully invoke each endpoint (index table filters, issuer drill-down, search, comparison widget) and gracefully handle the documented error cases when APIs return `4xx/5xx`.
