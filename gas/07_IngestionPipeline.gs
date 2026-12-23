/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 07: Event-Driven Data Upload & Ingestion Pipeline
 *
 * Handles independent report uploads, SHA-256 duplicate prevention,
 * 8-state processing lifecycle, schema validation, row-level dedupe,
 * partial vs complete cross-source analysis detection, and retry workflows.
 */

/**
 * Step 1: Non-destructive pre-upload inspection (validates file & discovers schema).
 */
function soipInspectUploadedFile_(user, payload) {
  const validation = soipValidateUploadedFile_(payload);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      status: SOIP_CONFIG.STATES.FAILED
    };
  }

  const fingerprint = soipSha256_(JSON.stringify(payload.rows).substring(0, 500000) + '|' + payload.rows.length);
  const existingSources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);
  const dupSource = existingSources.find(function(s) {
    return s.file_fingerprint === fingerprint && s.processing_status !== SOIP_CONFIG.STATES.FAILED;
  });

  const schemaReport = soipDiscoverSchema_(
    payload.rows,
    validation.cleanFileName,
    payload.preferredSourceSystem || 'AUTO',
    payload.columnOverrides || null
  );

  return {
    valid: true,
    cleanFileName: validation.cleanFileName,
    fileFingerprint: fingerprint,
    isDuplicateFile: Boolean(dupSource),
    duplicateSourceId: dupSource ? dupSource.source_id : null,
    schemaReport: schemaReport
  };
}

/**
 * Step 2: Full Event-Driven Ingestion & Automated Analysis Workflow.
 */
function soipIngestUploadedFile_(user, payload) {
  const startTime = Date.now();
  const stateHistory = [];
  function trackState(s) {
    stateHistory.push({ state: s, at: new Date().toISOString() });
  }

  trackState(SOIP_CONFIG.STATES.UPLOADED);

  // 1. Validate File
  trackState(SOIP_CONFIG.STATES.VALIDATING);
  const validation = soipValidateUploadedFile_(payload);
  if (!validation.valid) {
    const failId = soipGenId_('SRC');
    soipRegisterSourceRecord_({
      source_id: failId,
      source_system: payload.preferredSourceSystem || 'UNKNOWN',
      file_name: payload.fileName || 'unknown',
      drive_file_id: '',
      upload_date: new Date().toISOString(),
      uploaded_by: user.email,
      reporting_period: 'UNKNOWN',
      processing_status: SOIP_CONFIG.STATES.FAILED,
      analysis_mode: 'PENDING',
      schema_version: 'NONE',
      file_fingerprint: '',
      row_count: 0,
      ingested_count: 0,
      duplicate_count: 0,
      quality_score: 0,
      schema_report_json: JSON.stringify({ errors: validation.errors }),
      error_message: validation.errors.join(' | ')
    });
    soipWriteAuditLog_(user, 'UPLOAD_FAILED', 'SourceRegistry', failId, 'FAILED', { errors: validation.errors });
    throw soipSecurityError_('ERR_VALIDATION', validation.errors.join(' '));
  }

  // 2. Duplicate File Fingerprint Check
  const fingerprint = soipSha256_(JSON.stringify(payload.rows).substring(0, 500000) + '|' + payload.rows.length);
  const existingSources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);
  const dupSource = existingSources.find(function(s) {
    return s.file_fingerprint === fingerprint && s.processing_status !== SOIP_CONFIG.STATES.FAILED;
  });
  if (dupSource && !payload.allowDuplicateOverride) {
    soipWriteAuditLog_(user, 'UPLOAD_DUPLICATE_BLOCKED', 'SourceRegistry', dupSource.source_id, 'BLOCKED', {
      fileName: validation.cleanFileName
    });
    throw soipSecurityError_(
      'ERR_DUPLICATE_FILE',
      'Identical file was already ingested (Source ID: ' + dupSource.source_id + ', uploaded ' + dupSource.upload_date + ').'
    );
  }

  // 3. Preserve Original File in Restricted Google Drive Vault
  const sourceId = soipGenId_('SRC');
  const archived = soipArchiveOriginalFile_(
    sourceId,
    validation.cleanFileName,
    payload.rawContent || JSON.stringify(payload.rows),
    payload.mimeType || 'text/csv'
  );

  // 4. Schema Discovery & Quality Inspection
  const schema = soipDiscoverSchema_(
    payload.rows,
    validation.cleanFileName,
    payload.preferredSourceSystem || 'AUTO',
    payload.columnOverrides || null
  );

  // If schema is uncertain / missing required columns and not manually confirmed -> Requires Review
  if (schema.requiresReview && !payload.confirmedByAnalyst) {
    trackState(SOIP_CONFIG.STATES.REQUIRES_REVIEW);
    const reviewRecord = {
      source_id: sourceId,
      source_system: schema.sourceSystem,
      file_name: validation.cleanFileName,
      drive_file_id: archived.driveFileId,
      upload_date: new Date().toISOString(),
      uploaded_by: user.email,
      reporting_period: payload.overridePeriod || schema.reportingPeriod,
      processing_status: SOIP_CONFIG.STATES.REQUIRES_REVIEW,
      analysis_mode: 'PENDING',
      schema_version: schema.schemaVersion,
      file_fingerprint: fingerprint,
      row_count: schema.totalDataRows,
      ingested_count: 0,
      duplicate_count: 0,
      quality_score: schema.qualityScore,
      schema_report_json: JSON.stringify(schema),
      error_message: schema.missingRequiredFields.length > 0
        ? 'Missing required columns: ' + schema.missingRequiredFields.join(', ')
        : 'Low schema mapping confidence or unknown reporting period. Analyst confirmation required.'
    };
    soipRegisterSourceRecord_(reviewRecord);
    soipWriteAuditLog_(user, 'UPLOAD_REQUIRES_REVIEW', 'SourceRegistry', sourceId, 'REQUIRES_REVIEW', {
      missing: schema.missingRequiredFields,
      confidence: schema.averageMappingConfidence
    });
    return {
      sourceRecord: reviewRecord,
      schemaReport: schema,
      stateHistory: stateHistory,
      analysisResult: null
    };
  }

  // 5. Normalize & Deduplicate Rows + Resolve Vehicle Identities
  trackState(SOIP_CONFIG.STATES.PROCESSING);
  const reportingPeriod = payload.overridePeriod || schema.reportingPeriod || 'UNKNOWN';
  const ingestionStats = soipNormalizeAndPersistRows_(
    sourceId,
    schema,
    payload.rows,
    reportingPeriod
  );

  // 6. Check Compatible Sources for the Reporting Period (Partial vs Complete)
  // If SAP_FLEET master is uploaded after operational periods already exist, analyze the latest operational period!
  let effectiveAnalysisPeriod = reportingPeriod;
  if (reportingPeriod === 'MASTER') {
    const validOpsPeriods = existingSources
      .map(function(s) { return s.reporting_period; })
      .filter(function(p) { return /^20\d{2}-(0[1-9]|1[0-2])$/.test(String(p || '')); })
      .sort();
    if (validOpsPeriods.length > 0) {
      effectiveAnalysisPeriod = validOpsPeriods[validOpsPeriods.length - 1];
    }
  }

  const periodSources = soipGetSourcesForPeriod_(effectiveAnalysisPeriod, schema.sourceSystem);
  const hasCoreTriple =
    periodSources.indexOf('SAP_FLEET') !== -1 &&
    periodSources.indexOf('WAIE_FUEL') !== -1 &&
    periodSources.indexOf('GPS_TRACKING') !== -1;

  const analysisMode = hasCoreTriple ? 'COMPLETE' : 'PARTIAL';

  // Register Source Metadata before running analysis
  const sourceRecord = {
    source_id: sourceId,
    source_system: schema.sourceSystem,
    file_name: validation.cleanFileName,
    drive_file_id: archived.driveFileId,
    upload_date: new Date().toISOString(),
    uploaded_by: user.email,
    reporting_period: reportingPeriod,
    processing_status: hasCoreTriple ? SOIP_CONFIG.STATES.ANALYZING : SOIP_CONFIG.STATES.AWAITING_RELATED,
    analysis_mode: analysisMode,
    schema_version: schema.schemaVersion,
    file_fingerprint: fingerprint,
    row_count: schema.totalDataRows,
    ingested_count: ingestionStats.ingestedCount,
    duplicate_count: ingestionStats.duplicateCount,
    quality_score: schema.qualityScore,
    schema_report_json: JSON.stringify(schema),
    error_message: ''
  };
  soipRegisterSourceRecord_(sourceRecord);

  // 7. Automatically Run Partial or Complete Multi-Layer Analysis!
  trackState(SOIP_CONFIG.STATES.ANALYZING);
  const analysisResult = soipRunAnalyticalEngine_(user, effectiveAnalysisPeriod, {
    triggerSourceId: sourceId,
    identityConflicts: ingestionStats.identityConflicts
  });

  // 8. Finalize State: Completed (if full core triple or standalone analysis completed) or Awaiting Related Sources
  const finalStatus = hasCoreTriple ? SOIP_CONFIG.STATES.COMPLETED : SOIP_CONFIG.STATES.AWAITING_RELATED;
  trackState(finalStatus);
  sourceRecord.processing_status = finalStatus;
  sourceRecord.analysis_mode = analysisMode;
  soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY, 'source_id', sourceId, {
    processing_status: finalStatus,
    analysis_mode: analysisMode
  });

  // If this upload just completed the core triple, upgrade earlier Awaiting Related Sources records for this period (and SAP master) to Completed!
  if (hasCoreTriple) {
    existingSources.forEach(function(s) {
      if (
        (s.reporting_period === effectiveAnalysisPeriod || s.source_system === 'SAP_FLEET') &&
        s.processing_status === SOIP_CONFIG.STATES.AWAITING_RELATED
      ) {
        soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY, 'source_id', s.source_id, {
          processing_status: SOIP_CONFIG.STATES.COMPLETED,
          analysis_mode: 'COMPLETE'
        });
      }
    });
  }

  soipWriteAuditLog_(user, 'UPLOAD_INGESTED', 'SourceRegistry', sourceId, 'SUCCESS', {
    sourceSystem: schema.sourceSystem,
    period: reportingPeriod,
    ingestedCount: ingestionStats.ingestedCount,
    duplicateCount: ingestionStats.duplicateCount,
    analysisMode: analysisMode,
    findingsGenerated: analysisResult.findingsCount,
    elapsedMs: Date.now() - startTime
  });

  return {
    sourceRecord: sourceRecord,
    schemaReport: schema,
    ingestionStats: ingestionStats,
    stateHistory: stateHistory,
    analysisResult: analysisResult
  };
}

/**
 * Registers a row in SourceRegistry.
 */
function soipRegisterSourceRecord_(rec) {
  soipAppendRows_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY, [rec]);
}

/**
 * Returns distinct source systems already ingested for a given reporting period.
 */
function soipGetSourcesForPeriod_(period, includeCurrentSystem) {
  const sources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);
  const set = {};
  if (includeCurrentSystem) set[includeCurrentSystem] = true;
  sources.forEach(function(s) {
    if (
      s.processing_status !== SOIP_CONFIG.STATES.FAILED &&
      s.processing_status !== SOIP_CONFIG.STATES.REQUIRES_REVIEW &&
      (s.reporting_period === period || s.source_system === 'SAP_FLEET')
    ) {
      set[s.source_system] = true;
    }
  });
  return Object.keys(set);
}

/**
 * Normalizes rows according to discovered schema, resolves vehicle identities,
 * deduplicates against historical records, and persists to the canonical table.
 */
function soipNormalizeAndPersistRows_(sourceId, schema, rawMatrix, reportingPeriod) {
  const fieldColMap = {};
  schema.mappings.forEach(function(m) {
    fieldColMap[m.canonicalField] = m.colIndex;
  });

  function getVal(row, field) {
    const idx = fieldColMap[field];
    if (idx === undefined) return '';
    return row[idx] === null || row[idx] === undefined ? '' : row[idx];
  }

  function buildRawObj(row) {
    const o = {};
    // Keep raw_json compact: preserve mapped columns (plus up to 12 headers) so 1,800+ row imports stay fast & light
    const maxCols = Math.min(schema.rawHeaders.length, 16);
    for (let idx = 0; idx < maxCols; idx++) {
      const h = schema.rawHeaders[idx];
      const v = row[idx];
      if (v === null || v === undefined || v === '') continue;
      const scan = soipScanPromptInjection_(v);
      o[h] = soipSanitizeCellValue_(scan.sanitized);
    }
    return o;
  }

  function cleanStr(v) {
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (!s || s === '#N/A' || s === 'N/A') return '';
    return s;
  }

  const idIndex = soipBuildIdentityIndex_();
  let ingestedCount = 0;
  let duplicateCount = 0;
  let skippedEmptyCount = 0;
  const rowsToInsert = [];

  // Load existing dedupe keys for target table to prevent double-counting overlapping reports
  const existingKeys = {};
  if (schema.sourceSystem === 'WAIE_FUEL') {
    soipReadTable_(SOIP_CONFIG.SHEETS.FUEL_TRANSACTIONS).forEach(function(r) { existingKeys[r.dedupe_key] = true; });
  } else if (schema.sourceSystem === 'GPS_TRACKING') {
    soipReadTable_(SOIP_CONFIG.SHEETS.TRACKING_RECORDS).forEach(function(r) { existingKeys[r.dedupe_key] = true; });
  } else if (schema.sourceSystem === 'SAP_MAINTENANCE') {
    soipReadTable_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS).forEach(function(r) { existingKeys[r.dedupe_key] = true; });
  }

  for (let r = schema.headerRowIndex + 1; r < rawMatrix.length; r++) {
    const row = rawMatrix[r];
    if (!row || !row.some(function(c) { return c !== null && c !== undefined && String(c).trim() !== ''; })) continue;

    const plateAr = cleanStr(getVal(row, 'plate_number_ar'));
    const identifiers = {
      EQUIPMENT_NO: cleanStr(getVal(row, 'equipment_number')),
      FLEET_NO: cleanStr(getVal(row, 'fleet_number')),
      PLATE_NO: cleanStr(getVal(row, 'plate_number')),
      GPS_DEVICE_ID: cleanStr(getVal(row, 'gps_device_id')),
      FUEL_CARD_ID: cleanStr(getVal(row, 'fuel_card_id'))
    };
    // Only use Arabic plate as fallback identity key when neither Fleet No, Equipment No, nor EN Plate is present
    if (!identifiers.FLEET_NO && !identifiers.EQUIPMENT_NO && !identifiers.PLATE_NO && plateAr) {
      identifiers.PLATE_NO = plateAr;
    }

    const rawVehicleRef = String(
      identifiers.FLEET_NO || identifiers.PLATE_NO || identifiers.EQUIPMENT_NO || identifiers.GPS_DEVICE_ID || identifiers.FUEL_CARD_ID || plateAr || ''
    ).trim();

    if (schema.sourceSystem === 'SAP_FLEET') {
      const rawStatus = cleanStr(getVal(row, 'operational_status'));
      const normStatus = soipNormalizeOperationalStatus_(rawStatus);
      const waieEnrolled = rawStatus.toUpperCase().indexOf('WAIE') !== -1 ? 'true' : (rawStatus ? 'false' : '');
      const mfg = cleanStr(getVal(row, 'manufacturer'));
      const mdl = cleanStr(getVal(row, 'model'));
      const yr = cleanStr(getVal(row, 'make_year'));
      const combinedModel = [mfg, mdl, yr].filter(Boolean).join(' ');
      const rawAssign = cleanStr(getVal(row, 'assignment_mode'));
      const normAssign = soipNormalizeAssignmentMode_(rawAssign);
      const fuelCap = soipParseNumber_(getVal(row, 'fuel_capacity'));

      soipResolveVehicleIdentity_(idIndex, identifiers, 'SAP_FLEET', sourceId, {
        equipment_number: identifiers.EQUIPMENT_NO,
        fleet_number: identifiers.FLEET_NO,
        plate_number: identifiers.PLATE_NO,
        plate_number_ar: plateAr,
        vehicle_type: cleanStr(getVal(row, 'vehicle_type')) || 'Unspecified',
        model: combinedModel,
        department: cleanStr(getVal(row, 'department')) || 'Unassigned',
        location_name: cleanStr(getVal(row, 'location_name')),
        operational_status: normStatus,
        assignment_mode: normAssign,
        waie_enrolled: waieEnrolled,
        fuel_type: cleanStr(getVal(row, 'fuel_type')),
        fuel_capacity: fuelCap === null ? '' : fuelCap
      });
      ingestedCount++;
      continue;
    }

    // Fallback metadata from GPS/WAIE so vehicles discovered before SAP still show readable Arabic plates & region
    const fallbackMeta = {};
    if (plateAr) fallbackMeta.plate_number_ar = plateAr;
    if (schema.sourceSystem === 'GPS_TRACKING') {
      const z = cleanStr(getVal(row, 'location_zone'));
      if (z) fallbackMeta.location_name = z;
    }

    const resolved = soipResolveVehicleIdentity_(
      idIndex,
      identifiers,
      schema.sourceSystem,
      sourceId,
      Object.keys(fallbackMeta).length > 0 ? fallbackMeta : null
    );
    const rawJson = JSON.stringify(buildRawObj(row)).substring(0, 400);

    if (schema.sourceSystem === 'WAIE_FUEL') {
      const rawQty = getVal(row, 'fuel_quantity');
      const qtyParsed = soipParseNumber_(rawQty);
      // Skip rows with #N/A / blank fuel quantity (common in WAIE summary exports for non-enrolled vehicles)
      if (qtyParsed === null) {
        skippedEmptyCount++;
        continue;
      }
      const dt = soipParseDate_(getVal(row, 'transaction_date'));
      const dtIso = dt ? dt.toISOString().substring(0, 10) : (reportingPeriod !== 'UNKNOWN' ? reportingPeriod + '-15' : '');
      const rowPeriod = dt ? dtIso.substring(0, 7) : reportingPeriod;
      const qty = qtyParsed;
      const cost = soipParseNumber_(getVal(row, 'fuel_cost')) || 0;
      const station = cleanStr(getVal(row, 'fuel_station')) || 'WAIE Period Summary';
      const odo = soipParseNumber_(getVal(row, 'odometer_reading'));
      const txnId = cleanStr(getVal(row, 'transaction_id')) || soipGenId_('FTX');
      const dedupeKey = soipSha256_([resolved.unifiedVehicleId, dtIso, qty.toFixed(2), cost.toFixed(2), station.toLowerCase()].join('|')).substring(0, 24);

      if (existingKeys[dedupeKey]) {
        duplicateCount++;
        continue;
      }
      existingKeys[dedupeKey] = true;
      rowsToInsert.push({
        transaction_id: txnId,
        dedupe_key: dedupeKey,
        unified_vehicle_id: resolved.unifiedVehicleId,
        raw_vehicle_ref: rawVehicleRef,
        transaction_date: dtIso,
        reporting_period: rowPeriod,
        fuel_quantity: qty,
        fuel_cost: cost,
        fuel_station: station,
        odometer_reading: odo === null ? '' : odo,
        fuel_card_id: String(identifiers.FUEL_CARD_ID || '').trim(),
        source_id: sourceId,
        raw_json: rawJson
      });
      ingestedCount++;
    } else if (schema.sourceSystem === 'GPS_TRACKING') {
      const rawDist = getVal(row, 'distance_km');
      const distParsed = soipParseNumber_(rawDist);
      const isMissingTelemetry = (distParsed === null);
      const dist = isMissingTelemetry ? 0 : distParsed;
      const dt = soipParseDate_(getVal(row, 'timestamp'));
      const dtIso = dt ? dt.toISOString().substring(0, 10) : (reportingPeriod !== 'UNKNOWN' ? reportingPeriod + '-01' : '');
      const rowPeriod = dt ? dtIso.substring(0, 7) : reportingPeriod;
      const availParsed = soipParseNumber_(getVal(row, 'gps_availability'));
      const rawStatusStr = cleanStr(getVal(row, 'movement_status'));
      const statusNorm = soipNormalizeMovementStatus_(rawStatusStr, dist, isMissingTelemetry);
      let computedAvail = 100;
      if (availParsed !== null) {
        computedAvail = Math.max(0, Math.min(100, availParsed));
      } else if (isMissingTelemetry) {
        computedAvail = 0;
      } else if (statusNorm === 'NO_SIGNAL') {
        computedAvail = dist > 0 ? 15 : 0;
      } else {
        computedAvail = 100;
      }

      const workKm = soipParseNumber_(getVal(row, 'work_hours_km'));
      const afterKm = soipParseNumber_(getVal(row, 'after_hours_km'));
      const weekendKm = soipParseNumber_(getVal(row, 'weekend_km'));
      const odoKm = soipParseNumber_(getVal(row, 'odometer_km'));
      const trackerLabel = cleanStr(getVal(row, 'tracker_label'));
      const lastComm = cleanStr(getVal(row, 'last_communication')) || dtIso;
      const zone = cleanStr(getVal(row, 'location_zone')) || 'Authorized Fleet Zone';
      const dedupeKey = soipSha256_([resolved.unifiedVehicleId, dtIso, dist.toFixed(2), statusNorm, trackerLabel].join('|')).substring(0, 24);

      if (existingKeys[dedupeKey]) {
        duplicateCount++;
        continue;
      }
      existingKeys[dedupeKey] = true;
      rowsToInsert.push({
        record_id: soipGenId_('GPS'),
        dedupe_key: dedupeKey,
        unified_vehicle_id: resolved.unifiedVehicleId,
        raw_vehicle_ref: rawVehicleRef,
        tracker_label: trackerLabel,
        timestamp: dtIso,
        reporting_period: rowPeriod,
        distance_km: dist,
        work_hours_km: workKm === null ? '' : workKm,
        after_hours_km: afterKm === null ? '' : afterKm,
        weekend_km: weekendKm === null ? '' : weekendKm,
        odometer_km: odoKm === null ? '' : odoKm,
        movement_status: statusNorm,
        gps_availability: computedAvail,
        last_communication: lastComm,
        location_zone: zone,
        source_id: sourceId,
        raw_json: rawJson
      });
      ingestedCount++;
    } else if (schema.sourceSystem === 'SAP_MAINTENANCE') {
      const dt = soipParseDate_(getVal(row, 'maintenance_date'));
      const dtIso = dt ? dt.toISOString().substring(0, 10) : (reportingPeriod + '-01');
      const rowPeriod = dt ? dtIso.substring(0, 7) : reportingPeriod;
      const wo = String(getVal(row, 'work_order') || soipGenId_('WO')).trim();
      const desc = soipScanPromptInjection_(getVal(row, 'failure_description')).sanitized;
      const cat = soipClassifyFailureCategory_(getVal(row, 'failure_category'), desc);
      const mType = String(getVal(row, 'maintenance_type') || 'CORRECTIVE').toUpperCase().trim();
      const mStatus = String(getVal(row, 'maintenance_status') || 'COMPLETED').toUpperCase().trim();
      const cost = soipParseNumber_(getVal(row, 'cost'));
      const dedupeKey = soipSha256_([wo, resolved.unifiedVehicleId, dtIso, desc.toLowerCase()].join('|')).substring(0, 24);

      if (existingKeys[dedupeKey]) {
        duplicateCount++;
        continue;
      }
      existingKeys[dedupeKey] = true;
      rowsToInsert.push({
        work_order: wo,
        dedupe_key: dedupeKey,
        unified_vehicle_id: resolved.unifiedVehicleId,
        raw_vehicle_ref: rawVehicleRef,
        maintenance_date: dtIso,
        reporting_period: rowPeriod,
        maintenance_type: mType,
        failure_category: cat,
        failure_description: desc,
        maintenance_status: mStatus,
        cost: cost === null ? '' : cost,
        source_id: sourceId,
        raw_json: rawJson
      });
      ingestedCount++;
    }
  }

  // Persist identity graph updates + target fact rows
  soipCommitIdentityIndex_(idIndex);

  if (schema.sourceSystem === 'WAIE_FUEL') {
    soipAppendRows_(SOIP_CONFIG.SHEETS.FUEL_TRANSACTIONS, rowsToInsert);
  } else if (schema.sourceSystem === 'GPS_TRACKING') {
    soipAppendRows_(SOIP_CONFIG.SHEETS.TRACKING_RECORDS, rowsToInsert);
  } else if (schema.sourceSystem === 'SAP_MAINTENANCE') {
    soipAppendRows_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS, rowsToInsert);
  }

  return {
    ingestedCount: ingestedCount,
    duplicateCount: duplicateCount,
    skippedEmptyCount: skippedEmptyCount,
    newVehiclesRegistered: idIndex.newVehicles.length,
    newIdentityMappings: idIndex.newMappings.length,
    identityConflicts: idIndex.conflicts
  };
}

function soipNormalizeOperationalStatus_(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return 'UNKNOWN';
  if (/inactive|inac\b|retired|out of service|decommission|scrap|sold|متوقف|غير نشط|موقوف|خارج الخدمة/.test(s)) return 'INACTIVE';
  if (/maint|repair|workshop|صيانة|ورشة/.test(s)) return 'MAINTENANCE';
  if (/\bact\b|active|operat|running|in service|نشط|عامل|بالخدمة/.test(s)) return 'ACTIVE';
  return 'UNKNOWN';
}

function soipNormalizeAssignmentMode_(raw) {
  const s = String(raw || '').toUpperCase().trim();
  if (!s || s === '0') return '';
  if (s.indexOf('24') !== -1 || /^\d{4,}$/.test(s)) return 'EMP-24HR';
  if (s.indexOf('NON-REG') !== -1 || s.indexOf('NONREG') !== -1) return 'NON-REGU';
  if (s.indexOf('REG') !== -1) return 'REGULAR';
  return s;
}

function soipNormalizeMovementStatus_(raw, dist, isMissingTelemetry) {
  if (isMissingTelemetry) return 'NO_SIGNAL';
  const s = String(raw || '').trim();
  const low = s.toLowerCase();
  if (!s) return dist > 0 ? 'STOPPED' : 'NO_SIGNAL';
  if (/غير متصل|غير نشط|اطفاء الطاقة|إطفاء الطاقة|no_signal|no signal|offline|disconnect/.test(low)) return 'NO_SIGNAL';
  if (/متحرك|moving|drive|driving/.test(low)) return 'MOVING';
  if (/متمركز|تشغيل|idle|ignition|parked_on/.test(low)) return 'IDLE';
  if (/مطفئ|مطفأ|stopped|parked|off/.test(low)) return 'STOPPED';
  return s.toUpperCase();
}

function soipClassifyFailureCategory_(rawCat, desc) {
  const hay = (String(rawCat || '') + ' ' + String(desc || '')).toLowerCase();
  if (/engine|محرك|زيت|حرارة|overheat/.test(hay)) return 'ENGINE';
  if (/brake|فرامل|مكابح/.test(hay)) return 'BRAKES';
  if (/trans|gear|قير|ناقل/.test(hay)) return 'TRANSMISSION';
  if (/electr|battery|alternator|كهرباء|بطارية/.test(hay)) return 'ELECTRICAL';
  if (/tire|wheel|إطار|كفر/.test(hay)) return 'TIRES';
  if (/fuel|injector|pump|وقود|طرمبة|بخاخ/.test(hay)) return 'FUEL_SYSTEM';
  if (/ac|cool|تكييف|مكيف/.test(hay)) return 'HVAC';
  return rawCat ? String(rawCat).toUpperCase().trim() : 'GENERAL';
}
