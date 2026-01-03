# Agent Task Breakdown

## Designer
- Deliver `design/ui_spec.md` outlining multi-view dashboard (index, detail, comparison) with filter controls, navigation, and summary metrics placement.
- Specify states for empty data, loading indicators, and error banners matching backend error schema.
- Dependency: uses `REQUIREMENTS.md` for scope and references `/api/*` contract to ensure UI supports all data; coordinates with Frontend Developer to confirm feasibility.

## Data Scanner
- Traverse every `Unified_ver1/data/*/*/infotable.xml`, extracting issuer metadata (cik, period, issuer names, share/value metrics, error flags) and aggregate counts.
- Merge comparison insights from `Unified_ver1/period_comparison.csv`, tagging each `(cik, period)` row with latest-period deltas or storing comparison records separately within `plan/issuers_index.json`.
- Output deterministic `plan/issuers_index.json` with schemas expected by backend (index list, issuer details, summary metrics, comparison block) and document structure for other agents.
- Dependencies: none upstream; downstream consumers are Backend and Frontend (via backend). Must finish before Backend Developer starts wiring data.

## Frontend Developer
- Build `frontend/index.html`, `frontend/styles.css`, `frontend/app.js` implementing index, detail, and comparison views with filters, search, and selection flows.
- Consume endpoints from `TEST.md` (`GET /health`, `/api/index`, `/api/issuers`, `/api/search`, `/api/comparison`) and surface loading/error states that mirror backend responses.
- Dependency: waits for Designer's UI spec plus the Backend contract (and `plan/issuers_index.json` indirectly) to know data shape; coordinates with Backend for query parameter names.

## Backend Developer
- Implement `backend/server.js` Node.js server with CORS, static config, and full set of endpoints defined in `TEST.md` backed by in-memory structures from `plan/issuers_index.json` and `Unified_ver1/period_comparison.csv`.
- Handle validation, sorting, summary metric computation, and deterministic responses, exposing filters (`cik`, `period`, `search`) compatible with frontend controls.
- Dependency: requires Data Scanner output file before coding; must follow Project Manager requirements and keep endpoint behavior synced with Tester expectations.

## Tester
- Author `tests/TEST_PLAN.md` verifying each endpoint listed in `TEST.md`, including happy/error paths, filter combos, and determinism checks.
- Validate frontend assumptions (filter chaining, search results, comparison metrics) by exercising backend endpoints directly; confirm `/health` gating before other calls.
- Dependency: needs completed Backend endpoints and `TEST.md`; may reference frontend artifacts to confirm expected UI behavior but tests run against backend contract.
