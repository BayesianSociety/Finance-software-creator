# Finance Issuer Index Dashboard

This repository hosts the deterministic financial analysis application produced by the multi-agent pipeline. The result is a local-first issuer index explorer that lets analysts browse extracted SEC 13F holdings, drill into issuer detail, and compare filing periods without relying on external services.

## What the Application Does
- **Issuer index exploration:** The frontend renders a sortable/filterable table of `(cik, period, issuer_count, comparison)` rows sourced from `plan/issuers_index.json`.
- **Issuer drill-down:** Selecting a row fetches the issuer list for that `(cik, period)` so analysts can audit each holding’s name, value, share count, and class.
- **Comparison analysis:** `/api/comparison` exposes period-over-period deltas sourced from `Unified_ver1/period_comparison.csv`; the frontend highlights increases/decreases.
- **Search across issuers:** Backend substring search drives the frontend search panel so you can find issuers across all filings while preserving their parent context.

## Issuer Index Production
1. The Data Scanner traverses every `Unified_ver1/data/<CIK>/<ACCESSION>/` directory, reads `infotable.xml`, and writes normalized CSVs (see `Unified_ver1/unified_13f.py` and companion scripts).
2. Holdings, metadata (`meta.json`), and comparison rows are merged into a deterministic structure and saved as `plan/issuers_index.json`. Each entry contains the CIK, report period, issuer totals, info-table relative path, and quality flags.
3. The backend (see `backend/server.js`) loads `plan/issuers_index.json` plus `Unified_ver1/period_comparison.csv` once at startup, caches issuers in memory, and serves all API responses from that dataset.

If you ingest new filings, rerun the Data Scanner so `plan/issuers_index.json` and the derived comparison summaries stay in sync before starting the backend.

## Running the Pipeline Outputs
### Backend API
1. Ensure Node.js 18+ is available.
2. From `backend/`, install dependencies and start the server:
   ```bash
   cd backend
   npm install
   PORT=4000 npm start   # defaults to 4000 when PORT is omitted
   ```
3. The server reads `plan/issuers_index.json` and `Unified_ver1/period_comparison.csv` from the repository root. Startup fails (and `/health` returns `500`) if either file is missing or malformed.

### Frontend Dashboard
1. Keep the backend running so API calls succeed.
2. Open `frontend/index.html` in a browser (or serve the `frontend/` directory with any static server such as `npx http-server frontend`).
3. All interactions—filters, drill-downs, search, and comparison blocks—make fetch calls to `http://localhost:4000` by default, so run both pieces on the same host for deterministic behavior.

## Backend Endpoints (from `TEST.md`)
- `GET /health` → `{ "status": "ok" }` when startup succeeded; returns `{ "error": "unhealthy" }` with `500` on load failures.
- `GET /api/index` → Returns `{filters, items[], summary}`; accepts optional `cik`, `period`, and `search` query params, validates formats, and sorts responses deterministically.
- `GET /api/issuers` → Requires `cik` and `period`; responds with `{cik, period, issuers[], totals}` for the selected filing or `404` if the combination is unknown.
- `GET /api/search` → Requires `q`; performs case-insensitive substring matching across issuers and returns `{query, matches[]}` sorted by issuer name, then period.
- `GET /api/comparison` → Surfaces `{period, previous_period, metrics[]}` built from `Unified_ver1/period_comparison.csv`; returns `500 {"error":"Comparison data unavailable"}` when CSV parsing fails.

See `backend/server.js` for validation behavior (e.g., `/api/index` rejects malformed CIK or period values with `400 {"error":"Missing cik"}` / `{"error":"Invalid period"}`).

## Running Tests
- **Manual verification:** Follow `tests/TEST_PLAN.md` for the authoritative, deterministic checklist. It walks through each endpoint, validation branch, sorting requirement, and frontend integration scenario using curl or browser tooling.
- **Optional script hook:** If/when testers check in `tests/test.sh`, execute `bash tests/test.sh` from the repo root to automate the same flow. (The script is optional; prioritize the manual steps in `tests/TEST_PLAN.md`.)

## Troubleshooting
- **`Unified_ver1/data` missing or incomplete:** Without local 13F fixtures the Data Scanner cannot populate `plan/issuers_index.json`. Recreate the directory layout (`Unified_ver1/data/<CIK>/<ACCESSION>/...`) and rerun the scanner before retrying the backend.
- **Empty or stale `plan/issuers_index.json`:** The frontend will disable controls and show “Issuer data is unavailable,” while `/api/index` will return `404`. Regenerate the plan file, confirm it contains `items`, and restart the backend to reload it.
- **Comparison data unavailable:** If `Unified_ver1/period_comparison.csv` is missing or unreadable, `/api/comparison` returns `500` and comparison badges disappear. Restore the CSV and restart the backend to rebuild comparison summaries.
- **Port conflicts:** Change `PORT` before running `npm start` if `4000` is occupied; update the frontend’s fetch base URL if you choose a different port.
