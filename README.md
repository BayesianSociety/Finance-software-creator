# Semi-Deterministic Multi-Agent Financial Analysis Pipeline

This repository contains a **semi-deterministic, policy-enforced multi-agent pipeline** that automatically generates a complete financial analysis application from a single high-level task description.

The pipeline orchestrates multiple specialized agents (Project Manager, Designer, Data Scanner, Frontend Developer, Backend Developer, Tester, and Docs/Release roles) to produce a validated frontend, backend, tests, and documentation—while enforcing strict determinism and file system rules.

---

## What This Application Does

When executed, the pipeline:

### 1. Scans local SEC 13F data
- Recursively processes  
  `Unified_ver1/data/<CIK>/<PERIOD>/infotable.xml`
- Extracts all `<nameOfIssuer>` values
- Produces a deterministic index at  
  `plan/issuers_index.json`

### 2. Generates a financial analysis dashboard
- Static, framework-free HTML frontend
- Displays issuer data grouped by CIK and reporting period
- Supports filtering, searching, sorting, and inspection of issuer lists
- Includes a dedicated right-side issuer panel powered by extracted 13F data

### 3. Builds a minimal analytical backend
- Node.js server with in-memory storage
- Mandatory `GET /health` endpoint
- Additional analytical endpoints defined explicitly in `TEST.md`
- Backend implementation is contract-driven by the test specification

### 4. Produces full project documentation and tests
- `REQUIREMENTS.md` describing system behavior and constraints
- `TEST.md` acting as the formal API and acceptance-test contract
- `tests/TEST_PLAN.md` validating all declared endpoints
- `README.md` and `RUNBOOK.md` for usage and operations

---

## Key Design Principles

### Deterministic execution
Every step is validated using file hashes, strict allowlists, and content checks.

### Contract-driven development
The Project Manager defines behavior in `REQUIREMENTS.md` and endpoints in `TEST.md`; all other agents and validators must conform to those contracts.

### No external dependencies
- No frontend frameworks
- No databases
- No external APIs at runtime

### Reproducible and auditable
- Workspace snapshots are recorded in `.pipeline_manifest.json`
- Any unauthorized file modification fails the run

---

## Repository Structure (Generated)

```text
.
├── backend/
│   ├── package.json
│   └── server.js
├── design/
│   └── design_spec.md
├── frontend/
│   └── index.html
├── plan/
│   ├── overview.md
│   └── issuers_index.json
├── tests/
│   └── TEST_PLAN.md
├── REQUIREMENTS.md
├── TEST.md
├── AGENT_TASKS.md
├── README.md
└── RUNBOOK.md
```


## How to Use

### 1. Place SEC 13F filings

Unified_ver1/data/<CIK>/<PERIOD>/infotable.xml

### 2. Authenticate the Codex CLI:

codex login

### 3. Run the pipeline:
python3 multi_agent_workflow_deterministic_ver3_finance.py

### 4. Open frontend/index.html to view the financial dashboard.