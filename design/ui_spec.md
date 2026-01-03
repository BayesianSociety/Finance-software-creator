# Financial Analysis Dashboard UI/UX Spec

## Overview
Single-page HTML/CSS/JS dashboard that surfaces issuer index data built from `plan/issuers_index.json`. Layout emphasizes an always-visible issuer index table, contextual detail areas, and a right-side issuer panel that mirrors the currently selected (CIK, period) tuple. All data loads via `/api/index`, `/api/issuers`, `/api/comparison`, and `/api/search`; `/health` gates initial availability.

## Page Layout
- **Header (fixed at top)**: contains product title, run context ("13F Issuer Index"), and inline nav tabs (Index, Details, Comparison). Include quick stats row (total records, unique CIKs, issuer total, error rows) populated from `/api/index.summary` once filters settle.
- **Main Content (two-column)**: left column (~70%) holds view containers stacked vertically; right column (~30%, min-width 320px) hosts the issuer panel. The main area scrolls independently beneath the fixed header.
- **Right Issuer Panel**: titled "Issuer Index Panel" and fed directly from the selected row's `issuer_count`, issuer list preview (top 5 names), and comparison deltas retrieved from `/api/issuers` + `/api/comparison`. Panel includes metadata chips (CIK, period, error badge) and expandable sections for holdings vs. comparison insights.

## Information Architecture & Interactions
- **Index Table View** (default tab)
  - Table columns: `CIK`, `Period`, `Issuer Count`, `Delta Issuers`, `Delta Value`, `Errors?`. Data sourced from `/api/index.items` derived from `plan/issuers_index.json` with merged comparison snippets.
  - **Filtering controls** above table: CIK dropdown (populated from summary unique CIKs), Period dropdown (desc sorted, default All), text input for issuer substring search, and quick toggle buttons for sorting (Period desc/asc, Issuer Count desc/asc).
  - Filters cascade; table re-fetches `/api/index` with `cik`, `period`, `search` params, updating summary tiles and the right panel selection. Selected row highlights via focus outline.
- **Detail View Pattern**
  - Row selection drives `/api/issuers?cik=X&period=Y`. The response populates both a collapsible detail card under the table row (showing aggregated totals, error flags, top issuers) and the right issuer panel (full holdings list with pagination if >25 issuers).
  - Provide keyboard-accessible toggle (`Enter`/`Space`) to open the detail card; card includes tabs for "Holdings" and "Quality Flags" referencing backend fields (e.g., `errors` array per issuer).
- **Comparison View**
  - Third section lists metrics from `/api/comparison` sorted by largest `delta_value`. Each row shows issuer name, `delta_value`, `delta_shares`, and `notes`. Positive deltas tinted green, negatives red with accessible contrast. Selecting a comparison row triggers `/api/search?q=<issuer>` and syncs the right panel to the first matching index row.
- **Search Viewlet**
  - The search input on the filter bar debounces and calls `/api/search?q=substring`, rendering a dropdown overlay of matches; picking one focuses the corresponding table row, updates filters, and refreshes `/api/issuers`.

## Right-Side Issuer Panel
- Always visible column labeled with the active `(CIK, Period)`.
- Sections:
  1. **Context summary**: CIK badge, period badge, issuer_count, total value, and comparison deltas (net change vs previous period) referencing `plan/issuers_index.json` fields and `/api/comparison` metrics.
  2. **Issuer preview list**: top issuers with `name`, `value`, `shares`, `type`; include inline error icon when `errors` present.
  3. **Actions**: buttons to "Open in detail view" (scrolls to table) and "Copy API link" (deep-link to `/api/issuers` URL for the selection).
- Panel updates on row selection or on load (default to first row). When no data or API failure, panel shows error state described below.

## Filtering, Sorting, and Controls
- Filter strip sits between header and table; controls have explicit `<label>` tags. Dropdowns use native `<select>` for keyboard support. Search input includes placeholder "Search issuer name" and clear button.
- Sorting: clickable column headers toggle sort direction with icon; also reflect sort in URL query parameters for shareable state.
- Provide reset button to clear filters; resetting triggers `/api/index` with no params and reverts right panel to first dataset row.

## Loading, Empty, and Error States
- **Loading**: overlay skeleton rows within table and shimmer blocks inside right panel while awaiting fetch; show spinner inside summary tiles. Use `aria-busy="true"` on affected regions.
- **Empty results**: when `/api/index.items` returns empty array (e.g., overly strict filters), table area shows illustration placeholder plus message "No issuer rows match these filters." Provide CTA to clear filters. Right panel switches to informational state referencing last successful selection or states "No issuer selected".
- **Missing issuer index**: If `/api/index` responds with 500 or `{"error":"plan/issuers_index.json missing"}`, show full-width banner beneath header explaining that the index file is unavailable, disable filters, and render retry button. Right panel displays critical alert referencing `plan/issuers_index.json` and instructs to rerun Data Scanner.
- **API validation errors (400)**: show inline alert near the triggering control (e.g., missing `cik` in `/api/issuers` request) and keep previous data visible. Alerts mirror backend schema `{"error":"message"}`.

## Accessibility & Usability
- Keyboard navigation: header nav tabs focusable, filter inputs reachable via logical tab order, table rows selectable via `Enter`/`Space`. Provide skip link to jump from header to table.
- Focus outlines: high-contrast 2px indicator; maintain focus when content refreshes (do not remove elements abruptly).
- Screen readers: use `<table>` semantics, `<th scope="col">`, `aria-sort` for sortable headers, and `aria-live="polite"` regions for summary tiles and error banners.
- Typography: base font 16px system stack (`"Inter", "Segoe UI", sans-serif` fallback). Limit widths to 1200px max for readability with 24px vertical rhythm.
- Color/contrast: background #0f172a (header) with white text; body background #f8fafc; cards white with #e2e8f0 borders. Success (#0f9d58) and danger (#d93025) colors meet WCAG AA on white backgrounds.

## Visual Style & Responsiveness
- Spacing scale: 8px multiples; summary tiles use 16px padding, table rows 12px vertical. Right panel uses subtle separators (#e2e8f0) between sections.
- Icons: simple SVG chevrons for collapsible panels and sorting arrows; no external icon libraries required.
- Responsive behavior: on widths <1024px, right panel collapses into a slide-in drawer accessible via "Issuer Panel" button; filters wrap into two rows while preserving labels. Comparison view converts to cards stacked vertically with bold titles and delta badges.

## Data & Determinism Notes
- All views rely on deterministic sorting: index table default to `period` desc then `cik` asc; issuer lists sorted by issuer name asc; comparison metrics sorted by absolute `delta_value` desc with deterministic tie-breakers (issuer_name asc).
- When multiple API calls update simultaneously, lock the UI to last user action (e.g., selecting row cancels pending search results) to avoid non-deterministic flicker.
