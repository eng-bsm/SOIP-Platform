/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 00: Configuration, Secret Management, Constants & Quotas
 *
 * SECURITY: Never hardcode API keys, Spreadsheet IDs, or credentials here.
 * All secrets are managed exclusively via PropertiesService.getScriptProperties().
 */

const SOIP_CONFIG = {
  APP_NAME_EN: 'SOIP | Smart Operations Intelligence Platform',
  APP_NAME_AR: 'منصة الذكاء التشغيلي والتحليل الاستباقي',
  VERSION: '1.0.0',
  DEFAULT_LANG: 'ar',
  TIMEZONE: 'Asia/Riyadh',

  // Execution & Quota Safety Guardrails (Google Apps Script limits)
  LIMITS: {
    MAX_FILE_SIZE_BYTES: 15 * 1024 * 1024, // 15 MB safe GAS ceiling
    MAX_ROWS_PER_UPLOAD: 25000,            // Recommend Cloud Run above this
    MAX_EXECUTION_MS: 280000,              // 4m40s safe margin before GAS 6m limit
    PAGE_SIZE_DEFAULT: 50,
    PAGE_SIZE_MAX: 200,
    MAX_GEMINI_PAYLOAD_CHARS: 14000,       // Minimized evidence payload only
    RETENTION_DAYS_DEFAULT: 365
  },

  // Processing State Machine (strict 8 states)
  STATES: {
    UPLOADED: 'Uploaded',
    VALIDATING: 'Validating',
    AWAITING_RELATED: 'Awaiting Related Sources',
    PROCESSING: 'Processing',
    ANALYZING: 'Analyzing',
    COMPLETED: 'Completed',
    FAILED: 'Failed',
    REQUIRES_REVIEW: 'Requires Review'
  },

  // RBAC Roles
  ROLES: {
    ADMIN: 'ADMIN',
    LEAD_ANALYST: 'LEAD_ANALYST',
    INVESTIGATOR: 'INVESTIGATOR',
    EXECUTIVE: 'EXECUTIVE',
    VIEWER: 'VIEWER'
  },

  // Case Lifecycle
  CASE_STATES: [
    'Detected',
    'Pending Verification',
    'Under Investigation',
    'Confirmed',
    'Dismissed',
    'Closed'
  ],

  // Analytical Default Thresholds (Admin-configurable via ScriptProperties)
  THRESHOLDS: {
    F001_MIN_FUEL_LITERS: 25,           // Fuel without movement minimum liters
    F001_MAX_DISTANCE_KM: 2,            // Effectively zero movement threshold
    F002_PEER_MULTIPLIER: 1.65,         // Excessive fuel vs peer median
    F002_ZSCORE_CUTOFF: 2.5,            // Modified Z-score cutoff
    T001_MIN_GPS_AVAILABILITY: 35,      // % below which GPS disconnection flags
    M001_REPEAT_COUNT: 3,               // Repeated similar failures in window
    M001_WINDOW_DAYS: 60,               // Rolling window for repeated maintenance
    STAT_MODIFIED_Z: 3.0,               // Robust MAD Z-score threshold
    STAT_IQR_MULTIPLIER: 1.5,           // Tukey IQR fence multiplier
    STAT_SHIFT_PCT: 45,                 // Period-over-period % shift alert
    SCHEMA_AUTO_ACCEPT_CONFIDENCE: 0.72 // Below this -> Requires Review
  },

  // Sheet Tab Names for Unified Operational Data Model
  SHEETS: {
    VEHICLE_MASTER: 'VehicleMaster',
    IDENTITY_REGISTRY: 'IdentityRegistry',
    FUEL_TRANSACTIONS: 'FuelTransactions',
    TRACKING_RECORDS: 'TrackingRecords',
    MAINTENANCE_RECORDS: 'MaintenanceRecords',
    ANALYTICAL_FINDINGS: 'AnalyticalFindings',
    SOURCE_REGISTRY: 'SourceRegistry',
    INVESTIGATION_CASES: 'InvestigationCases',
    INVESTIGATION_NOTES: 'InvestigationNotes',
    SOURCE_ADAPTERS: 'SourceAdapters',
    USER_ROLES: 'UserRoles',
    AUDIT_LOG: 'AuditLog'
  },

  ALLOWED_EXTENSIONS: ['csv', 'xlsx', 'xls'],
  GEMINI_DEFAULT_MODEL: 'gemini-2.5-flash'
};

/**
 * Reads runtime configuration safely from ScriptProperties.
 * Never returns raw secret keys to callers outside server-side Gemini orchestrator.
 */
function soipGetRuntimeConfig_(includeSecrets) {
  const props = PropertiesService.getScriptProperties();
  const storedThresholds = props.getProperty('SOIP_THRESHOLDS_JSON');
  let thresholds = Object.assign({}, SOIP_CONFIG.THRESHOLDS);
  if (storedThresholds) {
    try {
      thresholds = Object.assign(thresholds, JSON.parse(storedThresholds));
    } catch (e) {
      // Keep safe defaults
    }
  }

  const geminiKey = props.getProperty('GEMINI_API_KEY') || '';
  const cfg = {
    spreadsheetId: props.getProperty('SOIP_SPREADSHEET_ID') || '',
    driveVaultFolderId: props.getProperty('SOIP_DRIVE_FOLDER_ID') || '',
    geminiModel: props.getProperty('GEMINI_MODEL') || SOIP_CONFIG.GEMINI_DEFAULT_MODEL,
    geminiConfigured: Boolean(geminiKey && geminiKey.trim().length > 10),
    geminiApprovedForData: props.getProperty('GEMINI_APPROVED_FOR_DATA') === 'true',
    cloudRunEndpoint: props.getProperty('SOIP_CLOUD_RUN_URL') || '',
    retentionDays: Number(props.getProperty('SOIP_RETENTION_DAYS') || SOIP_CONFIG.LIMITS.RETENTION_DAYS_DEFAULT),
    environmentMode: props.getProperty('SOIP_ENV_MODE') || 'SYNTHETIC_DEV',
    allowedDomains: (props.getProperty('SOIP_ALLOWED_DOMAINS') || '').split(',').map(function(s) { return s.trim().toLowerCase(); }).filter(Boolean),
    thresholds: thresholds
  };

  if (includeSecrets === true) {
    cfg.geminiApiKey = geminiKey;
  }
  return cfg;
}

/**
 * Updates non-secret administrative configuration in ScriptProperties.
 */
function soipUpdateRuntimeConfig_(updates) {
  const props = PropertiesService.getScriptProperties();
  const allowedKeys = {
    geminiModel: 'GEMINI_MODEL',
    geminiApprovedForData: 'GEMINI_APPROVED_FOR_DATA',
    cloudRunEndpoint: 'SOIP_CLOUD_RUN_URL',
    retentionDays: 'SOIP_RETENTION_DAYS',
    environmentMode: 'SOIP_ENV_MODE',
    allowedDomains: 'SOIP_ALLOWED_DOMAINS'
  };

  Object.keys(allowedKeys).forEach(function(k) {
    if (updates[k] !== undefined) {
      const val = Array.isArray(updates[k]) ? updates[k].join(',') : String(updates[k]);
      props.setProperty(allowedKeys[k], val);
    }
  });

  if (updates.thresholds && typeof updates.thresholds === 'object') {
    const merged = Object.assign({}, soipGetRuntimeConfig_(false).thresholds, updates.thresholds);
    props.setProperty('SOIP_THRESHOLDS_JSON', JSON.stringify(merged));
  }

  return soipGetRuntimeConfig_(false);
}

/**
 * Utility: Generates unique prefixed IDs.
 */
function soipGenId_(prefix) {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return prefix + '-' + y + m + d + '-' + rand;
}

/**
 * Utility: Computes SHA-256 hex digest using GAS Utilities.
 */
function soipSha256_(inputString) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(inputString || ''),
    Utilities.Charset.UTF_8
  );
  return bytes.map(function(b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}
