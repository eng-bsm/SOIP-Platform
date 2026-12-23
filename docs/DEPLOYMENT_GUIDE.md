# SOIP Deployment & Configuration Guide

## 1. Deployment Architecture Overview
- **Source Control**: GitHub private repository (never commit `.env`, `.clasp.json`, API keys, or real company spreadsheets).
- **Web App & Backend Runtime**: Google Apps Script Web App (`build-gas/`).
- **File Vault**: Private Google Drive folder (`SOIP_Restricted_Vault`), automatically set to `PRIVATE / NONE`.
- **Operational Data Store**: Private Google Spreadsheet (`SOIP_Operational_Data_Store`) with 12 normalized tabs.
- **AI Reasoning**: Gemini API invoked strictly server-side from `09_GeminiOrchestrator.gs` using `PropertiesService.getScriptProperties()`.
- **Overflow Scaling (Optional)**: Google Cloud Run (`cloud-run/`) for reports > 25,000 rows or > 15 MB.

---

## 2. Step-by-Step Google Apps Script Deployment

### Step 1: Build the GAS Deployment Bundle
Run the packaging script from the repository root:
```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-gas-bundle.ps1
```
This produces `build-gas/` containing 17 ready-to-deploy files:
- `appsscript.json`
- `00_Config.gs` through `12_WebAppController.gs`
- `Index.html`, `Styles.html`, `Scripts.html`

### Step 2: Upload to Google Apps Script
**Option A — Using `clasp` (Recommended for CI/CD & GitHub)**:
1. Copy `.clasp.json.template` to `.clasp.json` and insert your Apps Script `scriptId`.
2. Authenticate: `clasp login`
3. Push bundle: `clasp push --force`

**Option B — Manual Google Apps Script Editor**:
1. Open [script.google.com](https://script.google.com) under your corporate Google Workspace account and create a new project named `SOIP_Enterprise_Platform`.
2. Enable **"Show appsscript.json manifest file in editor"** in Project Settings and paste `build-gas/appsscript.json`.
3. Create script files matching `00_Config.gs` through `12_WebAppController.gs` and paste their contents.
4. Create HTML files `Index.html`, `Styles.html`, and `Scripts.html` and paste from `build-gas/`.

### Step 3: Configure Server-Side Secrets (`ScriptProperties`)
In Google Apps Script → **Project Settings → Script Properties**, add:

| Property Key | Required? | Example Value / Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | For live AI | Your server-side Gemini API key (NEVER expose in HTML/JS/GitHub) |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` (default) |
| `GEMINI_APPROVED_FOR_DATA` | Required for live AI | Set to `true` **only after** organizational data-processing approval |
| `SOIP_ALLOWED_DOMAINS` | Recommended | `yourcompany.com` (comma-separated allowed organizational domains) |
| `SOIP_ENV_MODE` | Required | `SYNTHETIC_DEV` initially; switch to `PRODUCTION` after security sign-off |
| `SOIP_RETENTION_DAYS` | Optional | `365` |
| `SOIP_CLOUD_RUN_URL` | Optional | `https://soip-analytics-xxxx.run.app` (for >25k-row overflow) |

*(Note: `SOIP_SPREADSHEET_ID` and `SOIP_DRIVE_FOLDER_ID` are auto-provisioned privately on first run, or you can pre-assign existing restricted IDs.)*

### Step 4: Deploy as a Restricted Web App
1. Click **Deploy → New deployment → Web app**.
2. Set:
   - **Execute as**: `Me` (the authorized service/deploying account owning the private Drive vault & Sheets store)
   - **Who has access**: **`Anyone within <Your Organization Domain>`** — **NEVER select "Anyone" (public) in production!**
3. Authorize OAuth scopes (`spreadsheets`, `drive.file`, `script.external_request`, `userinfo.email`).
4. Open the Web App URL; the deploying administrator is automatically bootstrapped as `ADMIN` in `UserRoles`.

---

## 3. GitHub Repository Setup
1. Initialize a **private** GitHub repository.
2. Verify `.gitignore` excludes `.clasp.json`, `.env`, `secrets.json`, `build-gas/`, and `data-real/`.
3. Push source code (`gas/`, `frontend/`, `cloud-run/`, `synthetic-data/`, `scripts/`, `tests/`, `docs/`, `README.md`).

---

## 4. Current External Prerequisites / Blockers for Live Production
The following organizational items must be supplied by the platform owner before switching from `SYNTHETIC_DEV` to live production data:
1. Google Workspace corporate account & Apps Script deployment approval.
2. Valid server-side `GEMINI_API_KEY` stored in `ScriptProperties`.
3. Written organizational governance approval to set `GEMINI_APPROVED_FOR_DATA=true`.
4. Provisioning of authorized staff emails in `System Administration → RBAC Users`.
