/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 11: Intelligent Report Generation Engine (8 Enterprise Report Types)
 *
 * Generates strictly evidence-backed analytical reports containing:
 * - Reporting period, data sources, analysis timestamp, key findings,
 *   supporting evidence, recommended actions, and data limitations.
 * Outputs downloadable CSV/Excel-compatible SpreadsheetML & print-ready PDF HTML,
 * and archives copies in the restricted Google Drive vault.
 */

const SOIP_REPORT_CATALOG = {
  EXECUTIVE: { ar: 'التقرير التنفيذي الشامل', en: 'Executive Intelligence Summary' },
  FLEET: { ar: 'تقرير ذكاء الأسطول والجاهزية', en: 'Fleet Intelligence & Utilization Report' },
  FUEL: { ar: 'تقرير كفاءة واستهلاك الوقود', en: 'Fuel Efficiency & Consumption Report' },
  TRACKING: { ar: 'تقرير موثوقية التتبع والحركة', en: 'Tracking & GPS Reliability Report' },
  MAINTENANCE: { ar: 'تقرير تحليل الصيانة والأعطال', en: 'Maintenance & Reliability Analysis Report' },
  ANOMALY: { ar: 'تقرير كشف الشذوذ والتحقيقات', en: 'Anomaly Detection & Investigation Report' },
  DATA_QUALITY: { ar: 'تقرير جودة البيانات ومصادرها', en: 'Data Quality & Source Lineage Report' },
  HISTORICAL: { ar: 'تقرير المقارنة التاريخية والاتجاهات', en: 'Historical Comparison & Trends Report' }
};

function soipGenerateReport_(user, payload) {
  const reportType = (payload && payload.reportType) || 'EXECUTIVE';
  const lang = (payload && payload.lang) || 'ar';
  const period = (payload && payload.period) || null;
  const meta = SOIP_REPORT_CATALOG[reportType] || SOIP_REPORT_CATALOG.EXECUTIVE;

  const summary = soipBuildExecutiveSummary_(period);
  const findings = soipReadTable_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS).filter(function(f) {
    return !summary.coveragePeriod || f.reporting_period === summary.coveragePeriod;
  });
  const sources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);
  const vehicles = soipReadTable_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER);
  const maint = soipReadTable_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS).filter(function(m) {
    return !summary.coveragePeriod || m.reporting_period === summary.coveragePeriod;
  });
  const cases = soipReadTable_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES);

  const reportId = soipGenId_('RPT');
  const generatedAt = new Date().toISOString();
  const isAr = lang === 'ar';

  // Filter findings by report specialization
  let scopedFindings = findings;
  if (reportType === 'FUEL') {
    scopedFindings = findings.filter(function(f) { return /F00|STAT-MAD|STAT-CORR|STAT-SHIFT/.test(f.rule_code); });
  } else if (reportType === 'TRACKING') {
    scopedFindings = findings.filter(function(f) { return /T001|F001/.test(f.rule_code); });
  } else if (reportType === 'MAINTENANCE') {
    scopedFindings = findings.filter(function(f) { return /M001|CROSS/.test(f.rule_code); });
  } else if (reportType === 'DATA_QUALITY') {
    scopedFindings = findings.filter(function(f) { return /D001|S001/.test(f.rule_code); });
  }

  // Build tabular dataset for Excel/CSV download
  let tableHeaders = [];
  let tableRows = [];

  if (reportType === 'FLEET') {
    tableHeaders = ['Unified ID', 'Equipment No', 'Fleet No', 'Plate No', 'Type', 'Department', 'Status'];
    tableRows = vehicles.map(function(v) {
      return [v.unified_vehicle_id, v.equipment_number, v.fleet_number, v.plate_number, v.vehicle_type, v.department, v.operational_status];
    });
  } else if (reportType === 'MAINTENANCE') {
    tableHeaders = ['Work Order', 'Vehicle ID', 'Date', 'Type', 'Category', 'Description', 'Status', 'Cost'];
    tableRows = maint.map(function(m) {
      return [m.work_order, m.unified_vehicle_id, m.maintenance_date, m.maintenance_type, m.failure_category, m.failure_description, m.maintenance_status, m.cost];
    });
  } else if (reportType === 'DATA_QUALITY') {
    tableHeaders = ['Source ID', 'System', 'File Name', 'Period', 'Status', 'Mode', 'Rows', 'Ingested', 'Duplicates', 'Quality Score'];
    tableRows = sources.map(function(s) {
      return [s.source_id, s.source_system, s.file_name, s.reporting_period, s.processing_status, s.analysis_mode, s.row_count, s.ingested_count, s.duplicate_count, s.quality_score];
    });
  } else if (reportType === 'HISTORICAL') {
    tableHeaders = ['Period', 'Fuel (L)', 'Distance (km)', 'Efficiency (L/100km)', 'Active Moving Vehicles', 'Maintenance Orders', 'Anomalies'];
    tableRows = summary.trends.map(function(t) {
      return [t.period, t.fuelLiters, t.distanceKm, t.efficiencyL100 === null ? 'N/A' : t.efficiencyL100, t.activeMovingVehicles, t.maintenanceCount, t.anomaliesCount];
    });
  } else {
    tableHeaders = ['Finding ID', 'Rule', 'Layer', 'Vehicle ID', 'Period', 'Severity', 'Confidence %', 'Title (AR)', 'Title (EN)', 'Verification'];
    tableRows = scopedFindings.map(function(f) {
      return [f.finding_id, f.rule_code, f.layer, f.unified_vehicle_id, f.reporting_period, f.severity, f.data_confidence, f.title_ar, f.title_en, f.verification_status];
    });
  }

  // Build CSV export with UTF-8 BOM for Arabic Excel compatibility
  const csvLines = [tableHeaders.map(soipCsvEscape_).join(',')].concat(
    tableRows.map(function(r) { return r.map(soipCsvEscape_).join(','); })
  );
  const csvContent = '\uFEFF' + csvLines.join('\r\n');

  // Collect recommended actions & limitations
  const actions = [];
  const actSeen = {};
  scopedFindings.slice(0, 8).forEach(function(f) {
    const arr = JSON.parse(f.recommended_action_json || '[]');
    arr.forEach(function(a) {
      const txt = isAr ? a.ar : a.en;
      if (txt && !actSeen[txt]) {
        actSeen[txt] = true;
        actions.push(txt);
      }
    });
  });

  const dataSourcesList = sources
    .filter(function(s) { return s.processing_status !== SOIP_CONFIG.STATES.FAILED; })
    .map(function(s) { return s.source_system + ' (' + s.file_name + ', ' + s.reporting_period + ')'; });

  const reportPayload = {
    reportId: reportId,
    reportType: reportType,
    titleAr: meta.ar,
    titleEn: meta.en,
    generatedAt: generatedAt,
    generatedBy: user.email,
    reportingPeriod: summary.coveragePeriod || 'AWAITING_DATA',
    analysisMode: summary.analysisMode,
    dataSources: dataSourcesList,
    kpis: summary.kpis,
    keyFindings: scopedFindings.slice(0, 20).map(function(f) {
      return {
        finding_id: f.finding_id,
        rule_code: f.rule_code,
        layer: f.layer,
        vehicle_id: f.unified_vehicle_id,
        severity: f.severity,
        confidence: f.data_confidence,
        title_ar: f.title_ar,
        title_en: f.title_en,
        evidence: JSON.parse(f.evidence_json || '{}')
      };
    }),
    casesSummary: {
      total: cases.length,
      open: cases.filter(function(c) { return c.verification_status !== 'Closed' && c.verification_status !== 'Dismissed'; }).length,
      confirmed: cases.filter(function(c) { return c.verification_status === 'Confirmed'; }).length
    },
    recommendedActions: actions,
    dataLimitations: summary.limitations.map(function(l) { return isAr ? l.ar : l.en; }),
    tableHeaders: tableHeaders,
    tableRows: tableRows,
    csvExport: csvContent
  };

  // Archive generated report metadata in Drive vault
  const archived = soipArchiveGeneratedReport_(
    reportId,
    reportType + '_' + (summary.coveragePeriod || 'ALL') + '.csv',
    csvContent,
    'text/csv'
  );
  reportPayload.driveFileId = archived.driveFileId;

  soipWriteAuditLog_(user, 'REPORT_GENERATED', 'Reports', reportId, 'SUCCESS', {
    reportType: reportType,
    period: reportPayload.reportingPeriod,
    rowsExported: tableRows.length
  });

  return reportPayload;
}

function soipCsvEscape_(val) {
  const s = soipSanitizeCellValue_(val);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}
