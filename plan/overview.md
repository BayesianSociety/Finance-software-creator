# Finance Dashboard Overview

## System Overview
- Multi-view dashboard lets analysts browse issuer index rows (CIK, period, issuer_count), drill into issuer holdings, and review period-over-period comparisons sourced from local SEC 13F infotable.xml files.
- Data Scanner consolidates raw XML plus `Unified_ver1/period_comparison.csv` into deterministic `plan/issuers_index.json` that powers every backend response.
- Backend exposes CORS-enabled Node.js endpoints (`/health`, `/api/index`, `/api/issuers`, `/api/search`, `/api/comparison`) that provide filtered lists, detail payloads, and comparison metrics for the frontend.
- Frontend (HTML/CSS/JS) renders index, detail, and comparison views with filters, search, summary cards, and error-handling aligned to backend responses.

## Role and File Dependencies
- Project Manager → produces `REQUIREMENTS.md`, `TEST.md`, `AGENT_TASKS.md` (current file set) to define scope and contracts that guide all other roles.
- Data Scanner → consumes `Unified_ver1/data/**/infotable.xml` + `Unified_ver1/period_comparison.csv`, outputs `plan/issuers_index.json` required by Backend Developer.
- Backend Developer → reads `plan/issuers_index.json` + `TEST.md`, implements `backend/server.js` that feeds Frontend Developer and Tester.
- Designer → references `REQUIREMENTS.md` to craft `design/ui_spec.md`, which the Frontend Developer follows for layout/interaction decisions.
- Frontend Developer → depends on `design/ui_spec.md`, `REQUIREMENTS.md`, and live/backend contract to implement `frontend/index.html`, `frontend/styles.css`, `frontend/app.js`.
- Tester → consumes `TEST.md` plus `backend/server.js` outputs to write `tests/TEST_PLAN.md`, ensuring `/health` and data endpoints behave as specified.
