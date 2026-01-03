# Finance Dashboard Requirements

## Goal and Scope
- Build a small, multi-view financial analysis dashboard that surfaces holdings from SEC 13F infotable.xml files plus precomputed comparison metrics.
- Users must explore issuer index entries (CIK + period + issuer_count), drill into issuer details, and review summary/comparison metrics without leaving the browser.
- All data is local; no external services or databases.

## Data Sources and Assumptions
- **plan/issuers_index.json** will be produced by the Data Scanner and contains flattened data extracted from every `Unified_ver1/data/**/infotable.xml` along with per-record issuer counts, issuer names, and any quality flags.
- **Unified_ver1/period_comparison.csv** holds the latest-period vs. previous-period comparison; the Data Scanner must merge these comparison rows into plan/issuers_index.json or provide references so the backend can expose them via `/api/comparison`.
- Assume files fit into memory; backend loads plan/issuers_index.json once at startup and keeps comparison data in-memory.
- Error counts reference parsing failures or missing metadata surfaced by the scanner.

## Core User Workflows
1. **Browse issuer index**: Navigate a paginated/sortable table listing each `(cik, period, issuer_count)` row plus comparison deltas.
2. **Filter by CIK**: Use dropdown/text input to limit table rows to a single CIK; filters must chain with period filters.
3. **Filter by period**: Select a filing period to inspect; default shows all periods sorted descending.
4. **Search issuer names**: Case-insensitive substring search showing matching issuers with their parent `(cik, period)` context; surface within the index view or a dedicated search page.
5. **View issuer details**: Selecting an index row loads the full issuer list (name, value, share/option metrics, errors) for that `(cik, period)` via the backend.
6. **Review summary metrics**: Show total records, unique CIK count, issuer total, number of rows with errors, and any comparison trend summaries.
7. **Inspect comparison outcomes**: Present net increases/decreases from `period_comparison.csv`, ideally side-by-side with issuer detail metrics.

## Frontend Requirements
- Plain HTML/CSS/JS (no frameworks); provide at least two views (e.g., Index view + Detail/Comparison panels) reachable via tabs or anchored navigation.
- Index view: table with sortable columns (CIK, period, issuer_count, comparison deltas) plus filter controls (CIK dropdown, period dropdown, free-text search box) and summary metric tiles.
- Detail view: card or table listing issuers for the selected `(cik, period)` along with aggregated totals and error flags; show link back to index.
- Comparison view: display rows from `/api/comparison` with metrics (e.g., issuer name, delta shares/value) and highlight increases/decreases.
- Must call backend endpoints asynchronously and handle empty states/loading; ensure filter selections update query params when fetching `/api/index`.
- Use responsive layout with readable typography and accessible color contrast.

## Backend Requirements
- Node.js + Express (or similar) server with CORS enabled and in-memory storage derived from plan/issuers_index.json and Unified_ver1/period_comparison.csv.
- Required endpoints (also in TEST.md):
  - `GET /health` → returns `{"status":"ok"}` for uptime monitoring.
  - `GET /api/index` → accepts optional `cik`, `period`, `search` query params; responds with `{items: [...], summary: {total_records, unique_ciks, total_issuers, error_rows}}` plus comparison snippets.
  - `GET /api/issuers` → requires `cik` and `period` query params; returns `{cik, period, issuers: [{name, value, shares, type, errors?}], totals: {value, positions}}`.
  - `GET /api/search` → requires `q`; returns `{query, matches: [{issuer_name, cik, period, value}]}` for case-insensitive substring matches across issuers.
  - `GET /api/comparison` → no params; responds with `{period, previous_period, metrics: [{issuer_name, delta_value, delta_shares, notes}]}` derived from period_comparison.csv.
- Input validation: return 400 with descriptive errors when required query params are missing/invalid; sanitize/normalize case for search.
- Responses must be deterministic; order sorted (e.g., by period desc, issuer_name asc) before returning JSON.

## Non-Functional Requirements
- Performance: load entire plan/issuers_index.json once at startup; subsequent requests must be O(n) filtered operations; respond within <200ms for typical dataset.
- Error handling: consistent JSON errors `{"error":"message"}` with proper HTTP codes (400 validation, 404 when `(cik, period)` not found, 500 for unexpected issues logged server-side).
- Determinism: avoid random ordering/time stamps; always sort arrays before sending responses; frontend should render deterministic sections to keep multi-agent workflow reproducible.
- Accessibility & clarity: use semantic HTML, labeled controls, and avoid unnecessary animations; ensure instructions for testers remain stable.
