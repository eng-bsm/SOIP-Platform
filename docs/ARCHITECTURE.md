# SOIP | Smart Operations Intelligence Platform
## Phase 1: Enterprise System Architecture (`منصة الذكاء التشغيلي والتحليل الاستباقي`)

### 1. Executive Architectural Overview
SOIP is designed as an **autonomous, evidence-grounded operational intelligence platform** built to ingest independent operational reports (SAP, WAIE Fuel, GPS Tracking, Maintenance, and future enterprise sources), normalize heterogeneous schemas, resolve vehicle identities across disparate keys, execute a four-layer analytical engine, manage formal investigations, and deliver executive intelligence in an Arabic-first RTL experience.

### 2. Core Architectural Principles
1. **Zero Fabricated Metrics**: Every KPI, chart, and finding is computed from validated records in the Unified Operational Data Model. Missing data displays `بانتظار البيانات | Awaiting Data`; partial periods display explicit coverage boundaries.
2. **Independent & Incremental Ingestion**: Sources upload independently in any order. Each upload is validated, fingerprinted (SHA-256), preserved raw in restricted Google Drive storage, and analyzed partially or cross-source as soon as compatible periods align.
3. **Separation of Computation and AI Reasoning**: Deterministic rules (Layer A), statistical models (Layer B), and cross-source joins (Layer C) run deterministically in server-side code. Gemini AI (Layer D) strictly interprets validated findings and structured analytical aggregates—never performing unverified math or receiving unrestricted workbook dumps.
4. **Defense-in-Depth Security**: All secrets stay in server-side `PropertiesService` (or Google Secret Manager on Cloud Run). Uploaded spreadsheets are treated as untrusted input with prompt-injection neutralization, cell-formula sanitization, RBAC checks on every RPC, and immutable audit logging.
5. **Dual-Mode Execution & Clear Scaling Path**:
   - **Primary Production Target**: Google Apps Script Web App (`HtmlService` + V8 `.gs` backend + Google Sheets analytical store + restricted Google Drive file vault + Gemini API via `UrlFetchApp`).
   - **Scalable Overflow Backend**: Optional Google Cloud Run container (`cloud-run/`) for reports exceeding GAS limits (>50,000 rows, >25MB files, or >6-minute execution windows).

### 3. System Context Diagram
```mermaid
flowchart TB
    User["Authorized Users (Arabic RTL / English LTR Web UI)"]
    subgraph GAS["Google Apps Script Web App (Domain-Restricted)"]
        UI["Modular SPA Frontend (HTML5/CSS3/JS + SVG Charts + XLSX/CSV Parser)"]
        CTRL["12_WebAppController.gs (RPC Router & Error Boundary)"]
        AUTH["01_SecurityAuth.gs (RBAC + Prompt Injection Firewall + Audit Log)"]
        INGEST["05_SchemaEngine + 06_IdentityResolver + 07_IngestionPipeline"]
        ANALYTICS["08_AnalyticsEngine (Layers A, B, C)"]
        GEMINI["09_GeminiOrchestrator (Layer D: 6 Specialist Analyst Roles)"]
        CASES["10_InvestigationService + 11_ReportGenerator"]
    end
    subgraph STORAGE["Google Workspace Persistence"]
        DRIVE["Restricted Google Drive Vault (Raw Uploads + Exported Reports)"]
        SHEETS["Google Sheets Unified Data Model (12 Normalized Tables)"]
        PROPS["ScriptProperties (Encrypted Secret Store: GEMINI_API_KEY, Config)"]
    end
    subgraph EXTERNAL["Authorized AI / Overflow Services"]
        LLM["Gemini API (Minimized Evidence Payloads Only)"]
        CR["Optional Google Cloud Run Analytics Service (Large Workloads)"]
    end

    User --> UI
    UI -->|"google.script.run (Auth Session)"| CTRL
    CTRL --> AUTH
    AUTH --> INGEST
    AUTH --> ANALYTICS
    AUTH --> GEMINI
    AUTH --> CASES
    INGEST --> DRIVE
    INGEST --> SHEETS
    ANALYTICS --> SHEETS
    CASES --> SHEETS
    CASES --> DRIVE
    GEMINI --> PROPS
    GEMINI -->|"HTTPS POST (Structured Evidence Only)"| LLM
    INGEST -.->|"Optional Overflow >25k rows"| CR
```

### 4. Event-Driven Processing Pipeline
When a file is uploaded:
1. `Uploaded`: Client parses metadata & streams validated payload (CSV/XLSX parsed cleanly) with filename, MIME, and raw bytes/text.
2. `Validating`: Server checks RBAC permission, file size/extension, formula injection, prompt injection patterns, and SHA-256 duplicate fingerprint.
3. `Store & Register`: Raw file archived in restricted Google Drive folder; metadata registered in `SourceRegistry`.
4. `Schema Discovery`: Detects worksheet, header row (skipping banner rows), column types, dates, numeric measures, vehicle keys, and data quality issues. Uncertain mappings pause in `Requires Review` for analyst confirmation.
5. `Normalization & Identity Resolution`: Preserves raw columns, maps to canonical schema, resolves identifiers (`Equipment`, `Fleet`, `Plate`, `VehicleID`, `GPSDevice`, `FuelCard`) via `IdentityRegistry` with confidence scoring and conflict detection (`D001`).
6. `Period & Source Compatibility Check`: Checks whether compatible reporting periods exist across SAP, WAIE, GPS, and Maintenance. Sets status `Awaiting Related Sources` (while still executing single-source partial analysis!) or `Processing` → `Analyzing` for full cross-source intelligence.
7. `Multi-Layer Intelligence Execution`:
   - Layer A: Deterministic operational rules (`F001`, `F002`, `T001`, `S001`, `M001`, `D001`).
   - Layer B: Robust statistics (Modified Z-score/MAD, Tukey IQR, Peer-group Z-score, Period-over-Period shift, Fuel-Distance linear regression residuals, Maintenance rate spikes).
   - Layer C: Cross-source correlation matrix (`Fuel+Tracking`, `Fuel+SAP`, `Tracking+Maintenance`, `SAP+Maintenance`, `Fuel+Tracking+Maintenance`).
   - Layer D: Gemini interpretation of high-priority findings (when API key is configured & approved).
8. `Completed`: Findings persisted with record lineage, dashboards updated dynamically, audit log written, and high-severity cases flagged for review.

### 5. Google Apps Script Quota Management & Cloud Run Migration Thresholds
| Constraint | GAS Limit | SOIP Mitigation | Cloud Run Trigger |
| :--- | :--- | :--- | :--- |
| Script Execution Time | 6 min / execution | Chunked batch processing + `PropertiesService` job checkpointing + time-driven continuation trigger | Jobs > 50,000 rows or > 4 min estimated |
| Spreadsheet Cell Limit | 10M cells / workbook | Rolling archive by fiscal year + compact normalized tables + paginated server queries | > 1M cumulative transaction rows |
| UrlFetch / Payload Size | 50MB request | Client-side XLSX parsing into chunked JSON batches + Drive resumable archival | Raw files > 20MB |
| Concurrent Writes | Shared sheet lock | `LockService.getScriptLock()` with exponential backoff (30s timeout) | High concurrency (> 15 simultaneous uploads) |
| Gemini API Quotas | RPM / TPM limits | Structured evidence summaries only (< 8KB payload), `CacheService` 15-min memoization, graceful fallback | Batch ML / embeddings workloads |
