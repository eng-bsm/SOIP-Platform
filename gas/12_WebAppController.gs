/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 12: Google Apps Script Web App Entrypoint & Secure RPC Controller
 */

/**
 * Serves the SOIP Enterprise Web App via HtmlService (GAS production entrypoint).
 */
function doGet(e) {
  soipInitializeDataModel_();
  const template = HtmlService.createTemplateFromFile('Index');
  return template.evaluate()
    .setTitle('SOIP | منصة الذكاء التشغيلي والتحليل الاستباقي')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Helper used in GAS HTML templates to include CSS/JS partials.
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Unified server-side RPC dispatcher invoked by frontend via google.script.run.
 * Enforces Authentication, RBAC Authorization, Input Validation, and Structured Error Boundaries.
 */
function soipApiDispatch(requestEnvelope) {
  const req = requestEnvelope || {};
  const action = String(req.action || '').trim();
  const payload = req.payload || {};
  const meta = req.meta || {};

  try {
    soipInitializeDataModel_();

    // 1. Authenticate caller
    const user = soipAuthenticateUser_(meta);

    // 2. Authorize caller against RBAC matrix
    soipAuthorizeAction_(user, action);

    // 3. Route to approved server handler
    let data = null;

    switch (action) {
      case 'auth.getSession':
        data = {
          user: user,
          config: soipGetRuntimeConfig_(false),
          appVersion: SOIP_CONFIG.VERSION
        };
        break;

      case 'upload.inspectFile':
        data = soipInspectUploadedFile_(user, payload);
        break;

      case 'upload.ingestFile':
        data = soipIngestUploadedFile_(user, payload);
        break;

      case 'upload.confirmMapping':
        payload.confirmedByAnalyst = true;
        data = soipIngestUploadedFile_(user, payload);
        break;

      case 'upload.retryJob':
        data = soipRetrySourceJob_(user, payload);
        break;

      case 'sources.list':
        data = soipListSources_(payload);
        break;

      case 'analytics.getExecutiveSummary':
        data = soipBuildExecutiveSummary_(payload.period || null);
        break;

      case 'analytics.getModuleData':
        data = soipGetModuleData_(payload);
        break;

      case 'analytics.runFullAnalysis':
        data = soipRunAnalyticalEngine_(user, payload.period || null, payload);
        break;

      case 'analytics.getFindings':
        data = soipGetFindings_(payload);
        break;

      case 'ai.askAnalyst':
        data = soipAskAiAnalyst_(user, payload);
        break;

      case 'ai.interpretFinding':
        data = soipAskAiAnalyst_(user, {
          question: 'Interpret finding ' + (payload.finding_id || '') + ' with balanced explanations and verification plan.',
          role: 'OPERATIONAL_RISK',
          period: payload.period || null,
          lang: payload.lang || 'ar'
        });
        break;

      case 'cases.list':
        data = soipListCases_(payload);
        break;

      case 'cases.createFromFinding':
        data = soipCreateCaseFromFinding_(user, payload);
        break;

      case 'cases.updateStatus':
        data = soipUpdateCaseStatus_(user, payload);
        break;

      case 'cases.addNote':
        data = soipAddCaseNote_(user, payload);
        break;

      case 'reports.generate':
        data = soipGenerateReport_(user, payload);
        break;

      case 'identity.list':
        data = soipPaginate_(soipReadTable_(SOIP_CONFIG.SHEETS.IDENTITY_REGISTRY), payload.page, payload.pageSize);
        break;

      case 'identity.resolveConflict':
        data = soipResolveIdentityConflict_(user, payload);
        break;

      case 'adapters.list':
        data = soipGetActiveAdapters_();
        break;

      case 'adapters.register':
        data = soipRegisterSourceAdapter_(user, payload);
        break;

      case 'admin.getConfig':
        data = soipGetRuntimeConfig_(false);
        break;

      case 'admin.updateConfig':
        data = soipUpdateRuntimeConfig_(payload);
        soipWriteAuditLog_(user, 'CONFIG_UPDATED', 'ScriptProperties', 'SOIP_CONFIG', 'SUCCESS', payload);
        break;

      case 'admin.listUsers':
        data = soipReadTable_(SOIP_CONFIG.SHEETS.USER_ROLES);
        break;

      case 'admin.upsertUser':
        data = soipUpsertUserRole_(user, payload);
        break;

      case 'admin.getAuditLog':
        data = soipGetAuditLog_(payload);
        break;

      case 'admin.purgeExpiredData':
        data = soipPurgeExpiredData_(user, payload);
        break;

      case 'admin.resetSyntheticWorkspace':
        data = soipResetSyntheticWorkspace_(user);
        break;

      default:
        throw soipSecurityError_('ERR_VALIDATION', 'Unhandled RPC action: ' + action);
    }

    return {
      ok: true,
      action: action,
      timestamp: new Date().toISOString(),
      data: data,
      error: null
    };
  } catch (err) {
    return {
      ok: false,
      action: action,
      timestamp: new Date().toISOString(),
      data: null,
      error: {
        code: err.soipCode || 'ERR_INTERNAL',
        message: err.message || 'Unexpected server processing error.'
      }
    };
  }
}

// =========================================================================
// CONTROLLER QUERY HELPERS
// =========================================================================

function soipListSources_(payload) {
  const rows = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY)
    .sort(function(a, b) { return String(b.upload_date).localeCompare(String(a.upload_date)); });
  return soipPaginate_(rows, payload.page || 1, payload.pageSize || 50);
}

function soipGetFindings_(payload) {
  let rows = soipReadTable_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS);
  if (payload.period && payload.period !== 'ALL') {
    rows = rows.filter(function(r) { return r.reporting_period === payload.period; });
  }
  if (payload.layer && payload.layer !== 'ALL') {
    rows = rows.filter(function(r) { return r.layer === payload.layer; });
  }
  if (payload.severity && payload.severity !== 'ALL') {
    rows = rows.filter(function(r) { return r.severity === payload.severity; });
  }
  if (payload.rule_code && payload.rule_code !== 'ALL') {
    rows = rows.filter(function(r) { return r.rule_code === payload.rule_code; });
  }
  rows.sort(function(a, b) {
    const sw = soipSeverityWeight_(b.severity) - soipSeverityWeight_(a.severity);
    return sw !== 0 ? sw : Number(b.data_confidence) - Number(a.data_confidence);
  });

  const parsed = rows.map(function(r) {
    return Object.assign({}, r, {
      evidence: JSON.parse(r.evidence_json || '{}'),
      possible_explanations: JSON.parse(r.possible_explanations_json || '[]'),
      recommended_action: JSON.parse(r.recommended_action_json || '[]')
    });
  });

  return soipPaginate_(parsed, payload.page || 1, payload.pageSize || 50);
}

function soipGetModuleData_(payload) {
  const moduleName = payload.module || 'fleet';
  const period = payload.period || null;
  const page = payload.page || 1;
  const pageSize = payload.pageSize || 50;

  if (moduleName === 'fleet') {
    const vehicles = soipReadTable_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER);
    const fuel = soipReadTable_(SOIP_CONFIG.SHEETS.FUEL_TRANSACTIONS).filter(function(r) { return !period || r.reporting_period === period; });
    const tracking = soipReadTable_(SOIP_CONFIG.SHEETS.TRACKING_RECORDS).filter(function(r) { return !period || r.reporting_period === period; });
    const maint = soipReadTable_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS).filter(function(r) { return !period || r.reporting_period === period; });
    const findings = soipReadTable_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS).filter(function(r) { return !period || r.reporting_period === period; });

    const fMap = soipAggregateFuelByVehicle_(fuel);
    const tMap = soipAggregateTrackingByVehicle_(tracking);
    const mMap = soipAggregateMaintByVehicle_(maint);
    const aCount = {};
    findings.forEach(function(f) { aCount[f.unified_vehicle_id] = (aCount[f.unified_vehicle_id] || 0) + 1; });

    const enriched = vehicles.map(function(v) {
      const f = fMap[v.unified_vehicle_id];
      const t = tMap[v.unified_vehicle_id];
      const m = mMap[v.unified_vehicle_id];
      const liters = f ? Number(f.totalLiters.toFixed(1)) : 0;
      const dist = t ? Number(t.totalDistance.toFixed(1)) : 0;
      return Object.assign({}, v, {
        fuel_liters: liters,
        fuel_cost: f ? Number(f.totalCost.toFixed(2)) : 0,
        distance_km: dist,
        efficiency_l100: dist > 10 && liters > 0 ? Number(((liters / dist) * 100).toFixed(1)) : null,
        gps_availability: t ? Number(t.avgGpsAvailability.toFixed(1)) : null,
        maintenance_count: m ? m.records.length : 0,
        anomalies_count: aCount[v.unified_vehicle_id] || 0
      });
    });

    // Department aggregation
    const deptStats = {};
    enriched.forEach(function(v) {
      const d = v.department || 'Unassigned';
      if (!deptStats[d]) deptStats[d] = { department: d, count: 0, active: 0, fuelLiters: 0, distanceKm: 0 };
      deptStats[d].count++;
      if (v.operational_status === 'ACTIVE') deptStats[d].active++;
      deptStats[d].fuelLiters += v.fuel_liters;
      deptStats[d].distanceKm += v.distance_km;
    });

    return {
      awaitingData: vehicles.length === 0,
      departmentBreakdown: Object.keys(deptStats).map(function(k) { return deptStats[k]; }),
      table: soipPaginate_(enriched, page, pageSize)
    };
  }

  if (moduleName === 'fuel') {
    const rows = soipReadTable_(SOIP_CONFIG.SHEETS.FUEL_TRANSACTIONS)
      .filter(function(r) { return !period || r.reporting_period === period; })
      .sort(function(a, b) { return String(b.transaction_date).localeCompare(String(a.transaction_date)); });
    const stationStats = {};
    rows.forEach(function(r) {
      const st = r.fuel_station || 'Unknown';
      if (!stationStats[st]) stationStats[st] = { station: st, liters: 0, cost: 0, count: 0 };
      stationStats[st].liters += Number(r.fuel_quantity) || 0;
      stationStats[st].cost += Number(r.fuel_cost) || 0;
      stationStats[st].count++;
    });
    return {
      awaitingData: rows.length === 0,
      stationBreakdown: Object.keys(stationStats).map(function(k) { return stationStats[k]; }).sort(function(a, b) { return b.liters - a.liters; }),
      table: soipPaginate_(rows, page, pageSize)
    };
  }

  if (moduleName === 'tracking') {
    const rows = soipReadTable_(SOIP_CONFIG.SHEETS.TRACKING_RECORDS)
      .filter(function(r) { return !period || r.reporting_period === period; });
    const avgAvail = rows.length > 0
      ? Number((rows.reduce(function(s, r) { return s + (Number(r.gps_availability) || 0); }, 0) / rows.length).toFixed(1))
      : null;
    const disconnectedCount = rows.filter(function(r) { return (Number(r.gps_availability) || 0) < 35; }).length;
    return {
      awaitingData: rows.length === 0,
      avgGpsAvailability: avgAvail,
      disconnectedCount: disconnectedCount,
      table: soipPaginate_(rows, page, pageSize)
    };
  }

  if (moduleName === 'maintenance') {
    const rows = soipReadTable_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS)
      .filter(function(r) { return !period || r.reporting_period === period; })
      .sort(function(a, b) { return String(b.maintenance_date).localeCompare(String(a.maintenance_date)); });
    const byCat = {};
    rows.forEach(function(r) {
      const c = r.failure_category || 'GENERAL';
      if (!byCat[c]) byCat[c] = { category: c, count: 0, cost: 0 };
      byCat[c].count++;
      byCat[c].cost += Number(r.cost) || 0;
    });
    return {
      awaitingData: rows.length === 0,
      categoryBreakdown: Object.keys(byCat).map(function(k) { return byCat[k]; }).sort(function(a, b) { return b.count - a.count; }),
      table: soipPaginate_(rows, page, pageSize)
    };
  }

  throw soipSecurityError_('ERR_VALIDATION', 'Unknown module: ' + moduleName);
}

function soipRetrySourceJob_(user, payload) {
  if (!payload || !payload.source_id) {
    throw soipSecurityError_('ERR_VALIDATION', 'source_id is required to retry job.');
  }
  const sources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);
  const src = sources.find(function(s) { return s.source_id === payload.source_id; });
  if (!src) throw soipSecurityError_('ERR_VALIDATION', 'Source record not found: ' + payload.source_id);

  // Re-run analytical engine for the source's reporting period
  const result = soipRunAnalyticalEngine_(user, src.reporting_period, { retrySourceId: src.source_id });
  soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY, 'source_id', src.source_id, {
    processing_status: result.analysisScope === 'COMPLETE' ? SOIP_CONFIG.STATES.COMPLETED : SOIP_CONFIG.STATES.AWAITING_RELATED,
    analysis_mode: result.analysisScope,
    error_message: ''
  });
  soipWriteAuditLog_(user, 'JOB_RETRIED', 'SourceRegistry', src.source_id, 'SUCCESS', result);
  return { retried: true, source_id: src.source_id, analysisResult: result };
}

function soipUpsertUserRole_(user, payload) {
  if (!payload || !payload.email || !payload.role) {
    throw soipSecurityError_('ERR_VALIDATION', 'email and role are required.');
  }
  const email = String(payload.email).trim().toLowerCase();
  const existing = soipReadTable_(SOIP_CONFIG.SHEETS.USER_ROLES);
  const found = existing.find(function(u) { return String(u.email).toLowerCase() === email; });
  const now = new Date().toISOString();

  if (found) {
    soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.USER_ROLES, 'email', found.email, {
      display_name: payload.display_name || found.display_name,
      role: payload.role,
      department: payload.department || found.department,
      active: payload.active !== undefined ? String(payload.active) : found.active,
      updated_at: now
    });
  } else {
    soipAppendRows_(SOIP_CONFIG.SHEETS.USER_ROLES, [{
      email: email,
      display_name: payload.display_name || email.split('@')[0],
      role: payload.role,
      department: payload.department || 'Operations',
      active: 'true',
      updated_at: now
    }]);
  }
  soipWriteAuditLog_(user, 'USER_ROLE_UPSERTED', 'UserRoles', email, 'SUCCESS', { role: payload.role });
  return soipReadTable_(SOIP_CONFIG.SHEETS.USER_ROLES);
}

function soipGetAuditLog_(payload) {
  const rows = soipReadTable_(SOIP_CONFIG.SHEETS.AUDIT_LOG)
    .sort(function(a, b) { return String(b.timestamp).localeCompare(String(a.timestamp)); });
  return soipPaginate_(rows, payload.page || 1, payload.pageSize || 50);
}

function soipPurgeExpiredData_(user, payload) {
  const cfg = soipGetRuntimeConfig_(false);
  const days = Number((payload && payload.retentionDays) || cfg.retentionDays || 365);
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().substring(0, 10);

  let purged = 0;
  ['FUEL_TRANSACTIONS', 'TRACKING_RECORDS', 'MAINTENANCE_RECORDS'].forEach(function(key) {
    const tbl = SOIP_CONFIG.SHEETS[key];
    const dateField = key === 'FUEL_TRANSACTIONS' ? 'transaction_date' : (key === 'TRACKING_RECORDS' ? 'timestamp' : 'maintenance_date');
    const before = soipReadTable_(tbl).length;
    soipReplaceMatchingRows_(tbl, function(r) { return r[dateField] && String(r[dateField]) < cutoff; }, []);
    const after = soipReadTable_(tbl).length;
    purged += (before - after);
  });

  soipWriteAuditLog_(user, 'DATA_RETENTION_PURGE', 'System', cutoff, 'SUCCESS', { purgedRows: purged, retentionDays: days });
  return { cutoffDate: cutoff, purgedRows: purged };
}

function soipResetSyntheticWorkspace_(user) {
  const cfg = soipGetRuntimeConfig_(false);
  if (cfg.environmentMode === 'PRODUCTION') {
    throw soipSecurityError_('ERR_FORBIDDEN', 'Workspace reset is disabled in PRODUCTION mode.');
  }
  const tablesToClear = [
    'VehicleMaster', 'IdentityRegistry', 'FuelTransactions', 'TrackingRecords',
    'MaintenanceRecords', 'AnalyticalFindings', 'SourceRegistry',
    'InvestigationCases', 'InvestigationNotes'
  ];
  tablesToClear.forEach(function(t) {
    soipReplaceMatchingRows_(t, function() { return true; }, []);
  });
  soipWriteAuditLog_(user, 'SYNTHETIC_WORKSPACE_RESET', 'System', 'ALL', 'SUCCESS', {});
  return { reset: true };
}
