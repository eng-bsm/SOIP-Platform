# SOIP | Smart Operations Intelligence Platform
## منصة الذكاء التشغيلي والتحليل الاستباقي

Enterprise-grade autonomous operational intelligence system engineered to ingest independent operational reports (**SAP**, **WAIE Fuel**, **GPS Tracking**, **Maintenance**, and extensible future enterprise systems), automatically inspect schemas, resolve cross-system vehicle identities, run a **4-Layer Analytical Intelligence Engine** (Deterministic Rules + Validated Statistics + Cross-Source Synthesis + Gemini AI Reasoning), manage formal investigations, and generate evidence-backed reports in an **Arabic-first RTL / English LTR** executive interface.

---

### Key Capabilities
- **12 Working Enterprise Modules**: Executive Command Center, Data Intelligence & Upload Center, Fleet Intelligence, Fuel Intelligence, Tracking Intelligence, Maintenance Intelligence, Anomaly Detection Center, AI Analyst Workspace, Investigations & Case Management, Reports & Insights, Knowledge Center, and System Administration.
- **Zero Fabricated Metrics**: Cold start strictly displays `بانتظار البيانات | Awaiting Data`. Partial uploads clearly indicate coverage period and limitations until compatible sources align.
- **Independent Upload & Dynamic Schema Discovery**: Upload `.xlsx`, `.xls` (XML), or `.csv` files in any order; automatically detects header rows, data types, reporting periods, duplicates (SHA-256 + row-level), and prompt-injection threats. Uncertain schemas pause cleanly in `Requires Review` for analyst confirmation.
- **4-Layer Multi-Layer Intelligence Engine**:
  - **Layer A (Deterministic Rules)**: `F001`, `F002`, `T001`, `S001`, `M001`, `D001` with neutral, non-accusatory explanations.
  - **Layer B (Statistical Detection)**: Robust Modified Z-Score (MAD), Tukey IQR fences, OLS Fuel-vs-Distance Regression Residuals, and Historical Period-over-Period Baseline Shifts.
  - **Layer C (Cross-Source Intelligence)**: Multi-system converging risk (`CROSS-MULTI`) across SAP, WAIE Fuel, GPS Tracking, and Maintenance.
  - **Layer D (Gemini AI Orchestrator)**: 6 specialized analytical personas with strict 7-section evidence-grounded responses, server-side secret management, prompt-injection firewall, and transparent deterministic fallback when API keys are unconfigured.
- **Investigation Lifecycle & Audit Governance**: `Detected → Pending Verification → Under Investigation → Confirmed / Dismissed → Closed`, full audit log, and RBAC (`ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR`, `EXECUTIVE`, `VIEWER`).

---

### Repository Structure
```text
SOIP-Platform/
├── gas/                  # Production Google Apps Script V8 backend (12 modules + appsscript.json)
├── frontend/             # Modular HTML5/CSS3/JS Arabic-first RTL enterprise web app
├── build-gas/            # Generated ready-to-deploy GAS Web App bundle (17 files)
├── cloud-run/            # Optional Google Cloud Run overflow backend (>25k rows / >15MB)
├── synthetic-data/       # Clearly labeled 100% synthetic test CSV datasets & edge cases
├── scripts/              # GAS bundler (build-gas-bundle.ps1) & local HTTP server
├── tests/                # Automated end-to-end test suite (11 suites) & headless runner
└── docs/                 # Architecture, Data Model, API, Security, Deployment, User, Admin, Test docs
```

---

### Quick Start (Local Instant Preview — Zero Dependencies)
1. **Direct Browser Open**: Double-click `frontend/index.html` in Microsoft Edge or Google Chrome (or run `powershell -ExecutionPolicy Bypass -File scripts/run-local-server.ps1` and open `http://localhost:8090/frontend/index.html`).
2. Observe the clean **`بانتظار البيانات | Awaiting Data`** state on the Executive Command Center.
3. Navigate to **مركز ذكاء البيانات والرفع (Data Intelligence Center)** and either:
   - Drag and drop the synthetic CSV files from `synthetic-data/`, OR
   - Click the clearly labeled **Synthetic Test Datasets** buttons to watch incremental partial → complete analysis trigger automatically.

### Automated Verification
Run all 11 end-to-end tests against the actual GAS backend modules:
```powershell
powershell -ExecutionPolicy Bypass -File tests/run-tests.ps1
```

### Production Deployment
See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) and [docs/SECURITY_CHECKLIST.md](docs/SECURITY_CHECKLIST.md) for Google Apps Script Web App, Google Drive restricted vault, ScriptProperties (`GEMINI_API_KEY`), GitHub, and optional Cloud Run deployment.
