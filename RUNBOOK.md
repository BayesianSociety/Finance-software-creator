# Release Runbook – Finance Issuer Index Dashboard

This runbook explains how to prep the deterministic dataset, start the backend, and validate the APIs/UX expected by `REQUIREMENTS.md`, `TEST.md`, and `tests/TEST_PLAN.md`.

## 1. Prerequisites
- Node.js 18+ and npm installed locally.
- Repository checked out with the Data Scanner outputs present:
  - `plan/issuers_index.json` (contains `items` + optional `errors`).
  - `Unified_ver1/period_comparison.csv` plus each `Unified_ver1/data/<CIK>/<ACCESSION>/` directory holding `meta.json`, `holdings.csv`, and `infotable.xml`.
- No modifications to `.pipeline_plan.json` or `.pipeline_manifest.json`.

## 2. Data Integrity Pre-Check
1. Verify the plan file parses and contains records:
   ```bash
   jq '.items | length' plan/issuers_index.json
   ```
   Expect a non-zero length; failures block release.
2. Spot-check that every record referenced by `plan/issuers_index.json` exists (missing holdings/meta triggers backend startup failure):
   ```bash
   jq -r '.items[].infotable_relpath' plan/issuers_index.json | head
   ```
3. Confirm comparison CSV parses:
   ```bash
   csvstat Unified_ver1/period_comparison.csv | head
   ```
   (Any tool that ensures the file is readable is acceptable.)

## 3. Backend Startup
1. Install dependencies and boot the API:
   ```bash
   cd backend
   npm install
   PORT=4000 npm start
   ```
   Keep `PORT` at 4000 unless conflicts require a change; the frontend expects this host/port.
2. Startup success criteria:
   - Console logs show `Backend listening on port ...`.
   - `/health` returns `200 {"status":"ok"}`.
3. On failure (e.g., plan/CSV missing or invalid), the server logs an error and `/health` serves `500 {"error":"unhealthy"}`. Fix the data files before retrying.

## 4. Endpoint Validation (per `TEST.md` / `tests/TEST_PLAN.md`)
Use `curl` (default port 4000 shown).

1. **Health check**
   ```bash
   curl -s http://localhost:4000/health
   ```
   Expect `{"status":"ok"}`. Purposefully rename `plan/issuers_index.json` and restart to confirm the `500 {"error":"unhealthy"}` branch before restoring the file.

2. **GET /api/index**
   - Default listing:
     ```bash
     curl -s 'http://localhost:4000/api/index' | jq '.summary'
     ```
     Confirm totals match the known fixture counts (see README.md example).
   - Filter chaining:
     ```bash
     curl -s 'http://localhost:4000/api/index?cik=1697748&period=2025-03-31'
     ```
     Response must contain exactly one row and deterministic `comparison` deltas.
   - Search filtering + validation:
     ```bash
     curl -s 'http://localhost:4000/api/index?search=alpha'
     curl -is 'http://localhost:4000/api/index?cik=badvalue'
     ```
     Ensure substring filtering works and invalid CIKs return `400 {"error":"Missing cik"}`; valid-but-empty filters must return `404 {"error":"No records found"}`.

3. **GET /api/issuers**
   ```bash
   curl -s 'http://localhost:4000/api/issuers?cik=1697748&period=2025-03-31' | jq '.totals'
   ```
   Recompute totals locally:
   ```bash
   curl -s 'http://localhost:4000/api/issuers?cik=1697748&period=2025-03-31' | \
     jq '[.issuers[].value] | add'
   ```
   Totals must match; also hit the `400 {"error":"cik and period are required"}` and `404 {"error":"Combination not found"}` branches.

4. **GET /api/search**
   ```bash
   curl -s 'http://localhost:4000/api/search?q=alpha'
   curl -is 'http://localhost:4000/api/search'
   ```
   Expect sorted matches (issuer_name asc, period desc). Unmatched text should return `404 {"error":"No matches"}`.

5. **GET /api/comparison**
   ```bash
   curl -s 'http://localhost:4000/api/comparison'
   ```
   `period` and `previous_period` must align with `Unified_ver1/period_comparison.csv`, and `metrics` should be alphabetically sorted. Temporarily rename the CSV and restart the server to verify the `500 {"error":"Comparison data unavailable"}` path, then restore the file.

## 5. Frontend Smoke Test
1. With the backend running, open `frontend/index.html` in a browser (or serve via `npx http-server frontend`).
2. Confirm:
   - Index view loads and summary tiles match `/api/index`.
   - Selecting a row triggers `/api/issuers` and renders totals.
   - Search UI sends `/api/search?q=...` and shows “No matches” when the backend returns `404`.
   - Comparison panel requests `/api/comparison` once and highlights increases/decreases based on `notes`.

## 6. Troubleshooting & Recovery
- **Backend fails to start:** Ensure `plan/issuers_index.json` and `Unified_ver1/period_comparison.csv` exist and are readable; rerun the Data Scanner if contents are stale.
- **Missing issuer rows:** Confirm each referenced `Unified_ver1/data/<CIK>/<ACCESSION>/holdings.csv` exists; recreate the holdings via `Unified_ver1/unified_13f.py` if necessary.
- **Frontend hitting wrong origin:** Adjust frontend fetch base URL inside `frontend/main.js` if you must run the backend on a non-default port.
- **Determinism drift:** Re-run the validation commands above; responses must remain sorted and identical across repeated calls before approving a release.

Once all checks pass, archive the repo state (including `plan/issuers_index.json` and CSV fixtures) and tag the release.
