# SOIP API & RPC Contract Specification

## 1. Transport Architecture
- **Google Apps Script Mode**: Frontend invokes `google.script.run.withSuccessHandler(...).withFailureHandler(...).soipApiDispatch(requestEnvelope)`.
- **Local Development / Testing Mode**: `ApiBridge` invokes the exact same `soipApiDispatch(requestEnvelope)` running against the in-browser GAS runtime simulator.
- **Optional Cloud Run Mode**: `POST /api/v1/dispatch` with Google OIDC Bearer Token and identical JSON request/response envelope.

## 2. Standard Request & Response Envelope
```json
// Request
{
  "action": "analytics.getExecutiveSummary",
  "payload": { "period": "2026-10" },
  "meta": { "lang": "ar", "clientVersion": "1.0.0" }
}

// Response
{
  "ok": true,
  "action": "analytics.getExecutiveSummary",
  "timestamp": "2026-12-23T10:30:00.000Z",
  "data": { ... },
  "meta": { "analysisMode": "COMPLETE", "coveragePeriod": "2026-10", "sourcesPresent": ["SAP_FLEET","WAIE_FUEL","GPS_TRACKING"] },
  "error": null
}
```

## 3. Authorized Endpoint Catalog & RBAC Matrix

| Action | Description | Permitted Roles |
| :--- | :--- | :--- |
| `auth.getSession` | Returns current authenticated user, role, permissions, system health | All authenticated |
| `upload.inspectFile` | Validates file, computes SHA-256, runs Dynamic Schema Discovery without committing | `ADMIN`, `LEAD_ANALYST` |
| `upload.ingestFile` | Stores original in Drive, normalizes records, resolves identities, triggers analysis | `ADMIN`, `LEAD_ANALYST` |
| `upload.confirmMapping` | Confirms analyst-approved column mappings for `Requires Review` uploads | `ADMIN`, `LEAD_ANALYST` |
| `upload.retryJob` | Retries a `Failed` or `Requires Review` ingestion job | `ADMIN`, `LEAD_ANALYST` |
| `sources.list` | Paginated `SourceRegistry` with quality metrics and lineage | All authenticated |
| `analytics.getExecutiveSummary` | All 10 executive KPIs, trends, coverage notice, quality score | All authenticated |
| `analytics.getModuleData` | Paginated domain data (`fleet`, `fuel`, `tracking`, `maintenance`) | All authenticated |
| `analytics.runFullAnalysis` | Executes Layers A, B, C (and optional Layer D summary) for target period | `ADMIN`, `LEAD_ANALYST` |
| `analytics.getFindings` | Paginated findings filterable by layer, rule, severity, period, vehicle | All authenticated |
| `ai.askAnalyst` | Conversational query routed to specialist analyst persona + evidence tools | `ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR`, `EXECUTIVE` |
| `ai.interpretFinding` | Generates Gemini Layer D explanation for a specific validated finding | `ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR` |
| `cases.list` | Paginated investigation cases with lifecycle status and SLA metrics | All authenticated |
| `cases.createFromFinding` | Escalates a finding into a formal investigation case (`Detected`) | `ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR` |
| `cases.updateStatus` | Advances lifecycle (`Pending Verification` → `Under Investigation` → `Confirmed`/`Dismissed` → `Closed`) | `ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR` |
| `cases.addNote` | Appends investigation comment or attachment reference to audit trail | `ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR` |
| `reports.generate` | Generates structured analytical report (8 types) + downloadable export payload | `ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR`, `EXECUTIVE` |
| `identity.list` / `identity.resolveConflict` | Manages Vehicle Identity Mapping Registry and resolves `D001` conflicts | `ADMIN`, `LEAD_ANALYST` |
| `adapters.list` / `adapters.register` | Lists or registers configurable adapters for future data sources | `ADMIN` |
| `admin.getConfig` / `admin.updateConfig` | Manages thresholds, retention policy, Gemini model status (never returns raw key) | `ADMIN` |
| `admin.listUsers` / `admin.upsertUser` | Manages RBAC user assignments | `ADMIN` |
| `admin.getAuditLog` | Paginated immutable security & operational audit log | `ADMIN`, `LEAD_ANALYST` |

## 4. Error Codes
- `ERR_UNAUTHORIZED` (401): Missing or unverified user identity.
- `ERR_FORBIDDEN` (403): Authenticated user lacks required role for action.
- `ERR_VALIDATION` (400): Invalid file format, missing required field, or malformed payload.
- `ERR_DUPLICATE_FILE` (409): Exact SHA-256 fingerprint already ingested.
- `ERR_SECURITY_BLOCK` (422): Prompt injection or disallowed payload blocked.
- `ERR_GEMINI_UNAVAILABLE` (503): Gemini API key unconfigured or upstream API error (triggers transparent fallback).
- `ERR_QUOTA_LIMIT` (429): GAS execution/size threshold exceeded (returns Cloud Run guidance).
