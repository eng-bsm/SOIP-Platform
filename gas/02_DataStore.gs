/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 02: Unified Operational Data Model Persistence Layer (Google Sheets + LockService)
 */

const SOIP_TABLE_SCHEMAS = {
  VehicleMaster: [
    'unified_vehicle_id', 'equipment_number', 'fleet_number', 'plate_number',
    'plate_number_ar', 'vehicle_type', 'model', 'department', 'location_name',
    'operational_status', 'assignment_mode', 'waie_enrolled', 'fuel_type',
    'fuel_capacity', 'source_id', 'updated_at'
  ],
  IdentityRegistry: [
    'mapping_id', 'unified_vehicle_id', 'identifier_type', 'identifier_value',
    'raw_value', 'source_system', 'confidence', 'effective_from', 'effective_to', 'status'
  ],
  FuelTransactions: [
    'transaction_id', 'dedupe_key', 'unified_vehicle_id', 'raw_vehicle_ref',
    'transaction_date', 'reporting_period', 'fuel_quantity', 'fuel_cost',
    'fuel_station', 'odometer_reading', 'fuel_card_id', 'source_id', 'raw_json'
  ],
  TrackingRecords: [
    'record_id', 'dedupe_key', 'unified_vehicle_id', 'raw_vehicle_ref',
    'tracker_label', 'timestamp', 'reporting_period', 'distance_km',
    'work_hours_km', 'after_hours_km', 'weekend_km', 'odometer_km',
    'movement_status', 'gps_availability', 'last_communication',
    'location_zone', 'source_id', 'raw_json'
  ],
  MaintenanceRecords: [
    'work_order', 'dedupe_key', 'unified_vehicle_id', 'raw_vehicle_ref',
    'maintenance_date', 'reporting_period', 'maintenance_type', 'failure_category',
    'failure_description', 'maintenance_status', 'cost', 'source_id', 'raw_json'
  ],
  AnalyticalFindings: [
    'finding_id', 'rule_code', 'layer', 'unified_vehicle_id', 'reporting_period',
    'detection_type', 'detection_date', 'title_ar', 'title_en', 'evidence_json',
    'severity', 'data_confidence', 'possible_explanations_json',
    'recommended_action_json', 'analysis_scope', 'verification_status'
  ],
  SourceRegistry: [
    'source_id', 'source_system', 'file_name', 'drive_file_id', 'upload_date',
    'uploaded_by', 'reporting_period', 'processing_status', 'analysis_mode',
    'schema_version', 'file_fingerprint', 'row_count', 'ingested_count',
    'duplicate_count', 'quality_score', 'schema_report_json', 'error_message'
  ],
  InvestigationCases: [
    'case_id', 'finding_id', 'detection_category', 'unified_vehicle_id',
    'reporting_period', 'evidence_json', 'severity', 'assigned_owner',
    'verification_status', 'corrective_action', 'created_at', 'updated_at', 'closure_date'
  ],
  InvestigationNotes: [
    'note_id', 'case_id', 'author', 'note_type', 'content', 'attachment_meta_json', 'created_at'
  ],
  SourceAdapters: [
    'adapter_id', 'source_system', 'display_name_ar', 'display_name_en',
    'target_table', 'signature_keywords_json', 'field_aliases_json',
    'required_fields_json', 'relationships_json', 'active', 'created_at'
  ],
  UserRoles: [
    'email', 'display_name', 'role', 'department', 'active', 'updated_at'
  ],
  AuditLog: [
    'event_id', 'timestamp', 'actor_email', 'actor_role',
    'action', 'target_entity', 'target_id', 'outcome', 'details_json'
  ]
};

let SOIP_CACHED_SS_ = null;

/**
 * Obtains or initializes the backing Google Spreadsheet (cached per execution for 10x GAS speed).
 */
function soipGetSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty('SOIP_SPREADSHEET_ID');
  if (SOIP_CACHED_SS_ && ssId && SOIP_CACHED_SS_.getId() === ssId) {
    return SOIP_CACHED_SS_;
  }
  let ss = null;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      ss = null;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create('SOIP_Operational_Data_Store');
    props.setProperty('SOIP_SPREADSHEET_ID', ss.getId());
  }

  SOIP_CACHED_SS_ = ss;
  return ss;
}

/**
 * Ensures a sheet exists with its exact canonical header row.
 * Automatically migrates existing rows by header name if a schema upgrade adds/reorders columns!
 */
function soipEnsureSheet_(tableName) {
  const headers = SOIP_TABLE_SCHEMAS[tableName];
  if (!headers) {
    throw soipSecurityError_('ERR_VALIDATION', 'Unknown data model table: ' + tableName);
  }
  const ss = soipGetSpreadsheet_();
  let sheet = ss.getSheetByName(tableName);
  if (!sheet) {
    sheet = ss.insertSheet(tableName);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    // Detect schema drift (e.g., upgraded SOIP_TABLE_SCHEMAS) and migrate columns safely by name
    const existingRow1 = sheet.getRange(1, 1, 1, Math.max(headers.length, 20)).getValues()[0];
    const currentHeaders = existingRow1.filter(function(h) { return h !== '' && h !== null && h !== undefined; });
    const exactMatch = currentHeaders.length === headers.length && headers.every(function(h, idx) {
      return currentHeaders[idx] === h;
    });
    if (!exactMatch && currentHeaders.length > 0) {
      const lastRow = sheet.getLastRow();
      const oldMatrix = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, currentHeaders.length).getValues() : [];
      const migrated = [headers];
      for (let r = 0; r < oldMatrix.length; r++) {
        const obj = {};
        for (let c = 0; c < currentHeaders.length; c++) {
          obj[currentHeaders[c]] = oldMatrix[r][c];
        }
        migrated.push(headers.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; }));
      }
      sheet.clearContents();
      sheet.getRange(1, 1, migrated.length, headers.length).setValues(migrated);
    }
  }
  return sheet;
}

/**
 * Reads all rows from a table as array of plain objects.
 */
function soipReadTable_(tableName) {
  const sheet = soipEnsureSheet_(tableName);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const headers = SOIP_TABLE_SCHEMAS[tableName];
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  const rows = [];
  for (let i = 0; i < values.length; i++) {
    const rowObj = {};
    let hasValue = false;
    for (let j = 0; j < headers.length; j++) {
      const cell = values[i][j];
      rowObj[headers[j]] = cell instanceof Date ? cell.toISOString() : cell;
      if (cell !== '' && cell !== null && cell !== undefined) hasValue = true;
    }
    if (hasValue) rows.push(rowObj);
  }
  return rows;
}

/**
 * Appends objects to a table inside a ScriptLock to guarantee write consistency.
 */
function soipAppendRows_(tableName, objects) {
  if (!objects || objects.length === 0) return 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = soipEnsureSheet_(tableName);
    const headers = SOIP_TABLE_SCHEMAS[tableName];
    const matrix = objects.map(function(obj) {
      return headers.map(function(h) {
        const val = obj[h];
        if (val === null || val === undefined) return '';
        return typeof val === 'string' ? soipSanitizeCellValue_(val) : val;
      });
    });
    const startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, matrix.length, headers.length).setValues(matrix);
    return matrix.length;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Updates a single row matching primary key field & value.
 */
function soipUpdateRowByKey_(tableName, keyField, keyValue, patchObj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = soipEnsureSheet_(tableName);
    const headers = SOIP_TABLE_SCHEMAS[tableName];
    const keyIdx = headers.indexOf(keyField);
    if (keyIdx === -1) throw soipSecurityError_('ERR_VALIDATION', 'Invalid key field: ' + keyField);

    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return false;
    const data = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();

    for (let i = 0; i < data.length; i++) {
      if (String(data[i][keyIdx]) === String(keyValue)) {
        const updatedRow = headers.map(function(h, idx) {
          if (patchObj.hasOwnProperty(h)) {
            const v = patchObj[h];
            return typeof v === 'string' ? soipSanitizeCellValue_(v) : (v === null || v === undefined ? '' : v);
          }
          return data[i][idx];
        });
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([updatedRow]);
        return true;
      }
    }
    return false;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Replaces all rows matching a predicate (used for refreshing period findings cleanly).
 */
function soipReplaceMatchingRows_(tableName, predicateFn, newRows) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const existing = soipReadTable_(tableName);
    const kept = existing.filter(function(r) { return !predicateFn(r); });
    const combined = kept.concat(newRows || []);
    const sheet = soipEnsureSheet_(tableName);
    const headers = SOIP_TABLE_SCHEMAS[tableName];

    sheet.clearContents();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    if (combined.length > 0) {
      const matrix = combined.map(function(obj) {
        return headers.map(function(h) {
          const v = obj[h];
          if (v === null || v === undefined) return '';
          return typeof v === 'string' ? soipSanitizeCellValue_(v) : v;
        });
      });
      sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
    }
    return combined.length;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Generic server-side pagination helper (prevents loading entire datasets into UI).
 */
function soipPaginate_(items, page, pageSize) {
  const p = Math.max(1, parseInt(page || 1, 10));
  const ps = Math.min(SOIP_CONFIG.LIMITS.PAGE_SIZE_MAX, Math.max(1, parseInt(pageSize || SOIP_CONFIG.LIMITS.PAGE_SIZE_DEFAULT, 10)));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / ps));
  const safePage = Math.min(p, totalPages);
  const start = (safePage - 1) * ps;
  return {
    items: items.slice(start, start + ps),
    pagination: {
      page: safePage,
      pageSize: ps,
      total: total,
      totalPages: totalPages
    }
  };
}

/**
 * Initializes all 12 sheets and seeds default built-in Source Adapters.
 */
function soipInitializeDataModel_() {
  Object.keys(SOIP_TABLE_SCHEMAS).forEach(function(tbl) {
    soipEnsureSheet_(tbl);
  });
  soipEnsureDefaultAdapters_();
}
