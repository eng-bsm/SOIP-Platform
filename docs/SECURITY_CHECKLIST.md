# SOIP Production Security & Governance Checklist

Verify every control below before ingesting live organizational operational records:

## 1. Access Control & Identity
- [ ] Web App access is restricted strictly to `DOMAIN` (never `ANYONE_ANONYMOUS` or public).
- [ ] `SOIP_ALLOWED_DOMAINS` is configured in `ScriptProperties` with corporate domain(s).
- [ ] Every active user is explicitly provisioned in `UserRoles` with least-privilege RBAC (`ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR`, `EXECUTIVE`, `VIEWER`).
- [ ] `SOIP_ENV_MODE` is switched from `SYNTHETIC_DEV` to `PRODUCTION` (disables workspace reset).

## 2. Secrets & AI Governance
- [ ] `GEMINI_API_KEY` is stored **exclusively** in server-side `PropertiesService.getScriptProperties()` (or Google Secret Manager for Cloud Run).
- [ ] Zero API keys exist in `frontend/`, `gas/`, `Index.html`, `Scripts.html`, or GitHub commit history.
- [ ] Organizational InfoSec / Data Governance approval is documented before enabling `GEMINI_APPROVED_FOR_DATA=true`.
- [ ] Confirm Gemini requests transmit minimized evidence summaries only (< 14 KB), never raw spreadsheets.

## 3. Data & File Vault Protection
- [ ] `SOIP_Restricted_Vault` Google Drive folder is verified `PRIVATE` with link sharing disabled.
- [ ] `SOIP_Operational_Data_Store` Spreadsheet is restricted solely to the deploying service account / authorized admins.
- [ ] File upload validation enforces extension allowlist (`.xlsx`, `.xls`, `.csv`), 15 MB ceiling, and 25,000-row ceiling.
- [ ] Formula injection neutralization (`=`, `+`, `-`, `@`) and prompt-injection scanning are active on all uploaded cells and AI chat queries.

## 4. Analytical Integrity & Auditability
- [ ] `AuditLog` sheet is monitored periodically for `ACCESS_DENIED`, `AI_PROMPT_INJECTION_BLOCKED`, and `CONFIG_UPDATED` events.
- [ ] Investigators follow the formal lifecycle (`Detected → Pending Verification → Under Investigation → Confirmed / Dismissed → Closed`) and never treat raw statistical alerts as confirmed violations without field evidence.
- [ ] Retention purge policy (`SOIP_RETENTION_DAYS`) matches corporate records retention rules.
