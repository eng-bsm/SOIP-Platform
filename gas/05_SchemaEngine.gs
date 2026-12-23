/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 05: Dynamic Data Understanding & Schema Discovery Engine
 *
 * Does NOT assume fixed column names or fixed header rows.
 * Detects header rows (even below title banners), infers data types,
 * recognizes dates/identifiers/metrics, identifies data quality issues,
 * maps columns via adapter aliases + optional Gemini semantic assist,
 * and requires analyst validation when mapping confidence is uncertain.
 */

/**
 * Inspects a raw 2D matrix of spreadsheet rows and returns a full schema report.
 */
function soipDiscoverSchema_(rawMatrix, fileName, preferredSourceSystem, userOverrides) {
  const adapters = soipGetActiveAdapters_();
  const headerRowIndex = soipDetectHeaderRowIndex_(rawMatrix);
  const rawHeaders = (rawMatrix[headerRowIndex] || []).map(function(h, idx) {
    const clean = String(h === null || h === undefined ? '' : h).trim();
    return clean || ('Column_' + (idx + 1));
  });

  const dataRows = [];
  for (let r = headerRowIndex + 1; r < rawMatrix.length; r++) {
    const row = rawMatrix[r];
    if (!row || !Array.isArray(row)) continue;
    const nonEmpty = row.some(function(c) { return c !== null && c !== undefined && String(c).trim() !== ''; });
    if (nonEmpty) dataRows.push(row);
  }

  // Profile each column
  const columnProfiles = rawHeaders.map(function(header, colIdx) {
    return soipProfileColumn_(header, colIdx, dataRows);
  });

  // Identify source system automatically (unless user explicitly specified)
  const sourceDetection = soipIdentifySourceSystem_(fileName, rawHeaders, adapters, preferredSourceSystem);
  const adapter = sourceDetection.adapter;

  // Map raw columns -> canonical schema fields
  const mappings = [];
  const mappedCanonicals = {};
  const unmappedColumns = [];
  let confidenceSum = 0;
  let mappedCount = 0;

  columnProfiles.forEach(function(col) {
    let canonical = null;
    let confidence = 0;
    let method = 'UNMAPPED';

    // 1. Check explicit analyst overrides first
    if (userOverrides && userOverrides[col.rawHeader]) {
      canonical = userOverrides[col.rawHeader];
      confidence = 1.0;
      method = 'ANALYST_CONFIRMED';
    } else if (adapter) {
      // 2. Match against adapter aliases (exact or fuzzy token match)
      const match = soipMatchHeaderToAdapter_(col.rawHeader, col.inferredType, adapter.field_aliases);
      if (match) {
        canonical = match.field;
        confidence = match.confidence;
        method = match.method;
      }
    }

    if (canonical && !mappedCanonicals[canonical]) {
      mappedCanonicals[canonical] = col.rawHeader;
      confidenceSum += confidence;
      mappedCount++;
      mappings.push({
        rawHeader: col.rawHeader,
        colIndex: col.colIndex,
        canonicalField: canonical,
        inferredType: col.inferredType,
        confidence: Number(confidence.toFixed(2)),
        method: method,
        missingRate: col.missingRate,
        sampleValues: col.sampleValues
      });
    } else {
      unmappedColumns.push({
        rawHeader: col.rawHeader,
        colIndex: col.colIndex,
        inferredType: col.inferredType,
        missingRate: col.missingRate,
        sampleValues: col.sampleValues
      });
    }
  });

  // Check required fields
  const requiredFields = adapter ? adapter.required_fields : [];
  const missingRequiredFields = requiredFields.filter(function(rf) { return !mappedCanonicals[rf]; });

  // Also check if at least one vehicle identifier column exists
  const idFields = ['plate_number', 'plate_number_ar', 'equipment_number', 'fleet_number', 'tracker_label', 'gps_device_id', 'fuel_card_id'];
  const hasVehicleKey = idFields.some(function(f) { return Boolean(mappedCanonicals[f]); });
  if (!hasVehicleKey) {
    missingRequiredFields.push('vehicle_identifier (plate/equipment/fleet/device/card)');
  }

  // Detect reporting period(s) from date columns, filename, or source context
  const sourceSystemCode = adapter ? adapter.source_system : 'UNKNOWN';
  const periodInfo = soipDetectReportingPeriod_(dataRows, mappings, fileName, sourceSystemCode);

  // Detect data quality issues (focus missingness checks on mapped operational columns, ignoring unused ERP fields)
  const mappedColSet = {};
  mappings.forEach(function(m) { mappedColSet[m.colIndex] = true; });
  const qualityReport = soipEvaluateDataQuality_(dataRows, rawHeaders, columnProfiles, missingRequiredFields, mappedColSet);

  const avgConfidence = mappedCount > 0 ? Number((confidenceSum / mappedCount).toFixed(2)) : 0;
  const periodBlocking = periodInfo.period === 'UNKNOWN' && sourceSystemCode !== 'SAP_FLEET';
  const requiresReview =
    !adapter ||
    missingRequiredFields.length > 0 ||
    avgConfidence < SOIP_CONFIG.THRESHOLDS.SCHEMA_AUTO_ACCEPT_CONFIDENCE ||
    periodBlocking;

  const schemaSignature = soipSha256_(
    (adapter ? adapter.source_system : 'UNKNOWN') + '|' + rawHeaders.join('|')
  ).substring(0, 12);

  return {
    sourceSystem: adapter ? adapter.source_system : 'UNKNOWN',
    sourceConfidence: sourceDetection.confidence,
    sourceDisplayAr: adapter ? adapter.display_name_ar : 'مصدر غير معروف',
    sourceDisplayEn: adapter ? adapter.display_name_en : 'Unknown Source',
    headerRowIndex: headerRowIndex,
    totalDataRows: dataRows.length,
    rawHeaders: rawHeaders,
    mappings: mappings,
    unmappedColumns: unmappedColumns,
    missingRequiredFields: missingRequiredFields,
    averageMappingConfidence: avgConfidence,
    requiresReview: requiresReview,
    reportingPeriod: periodInfo.period,
    detectedPeriods: periodInfo.allPeriods,
    dateRange: periodInfo.dateRange,
    schemaVersion: 'v1-' + schemaSignature,
    qualityScore: qualityReport.score,
    qualityIssues: qualityReport.issues,
    securityFlags: qualityReport.securityFlags,
    duplicateRowsInFile: qualityReport.duplicateRowsInFile
  };
}

/**
 * Finds the most probable header row within the first 12 rows (handles Excel title banners).
 */
function soipDetectHeaderRowIndex_(matrix) {
  const maxScan = Math.min(matrix.length, 12);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < maxScan; i++) {
    const row = matrix[i];
    if (!Array.isArray(row)) continue;
    let nonEmpty = 0;
    let textCells = 0;
    let numericCells = 0;
    const seen = {};
    let uniqueCount = 0;

    for (let c = 0; c < row.length; c++) {
      const val = String(row[c] === null || row[c] === undefined ? '' : row[c]).trim();
      if (!val) continue;
      nonEmpty++;
      if (!seen[val.toLowerCase()]) {
        seen[val.toLowerCase()] = true;
        uniqueCount++;
      }
      if (/^-?\d+(\.\d+)?$/.test(val.replace(/,/g, ''))) {
        numericCells++;
      } else {
        textCells++;
      }
    }

    // Header rows typically have >= 3 columns, mostly unique text labels, very few pure numbers
    const score = (nonEmpty >= 3 ? nonEmpty * 2 : nonEmpty * 0.5) + (textCells * 1.5) + uniqueCount - (numericCells * 2);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Profiles a single column's inferred type, missing rate, and format consistency.
 */
function soipProfileColumn_(header, colIdx, dataRows) {
  const sampleLimit = Math.min(dataRows.length, 250);
  let emptyCount = 0;
  let numCount = 0;
  let dateCount = 0;
  let idLikeCount = 0;
  const samples = [];

  for (let r = 0; r < sampleLimit; r++) {
    const raw = dataRows[r][colIdx];
    const str = String(raw === null || raw === undefined ? '' : raw).trim();
    if (!str || str === '#N/A' || str === 'N/A' || str === '-') {
      emptyCount++;
      continue;
    }
    if (samples.length < 3) samples.push(str);

    if (soipParseDate_(str) !== null && /[\/\-]/.test(str)) {
      dateCount++;
    } else if (/^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(str) || /^-?\d+(\.\d+)?$/.test(str)) {
      numCount++;
    } else if (/^[A-Z0-9\-\u0600-\u06FF]{3,20}$/i.test(str.replace(/\s+/g, ''))) {
      idLikeCount++;
    }
  }

  const nonEmpty = Math.max(1, sampleLimit - emptyCount);
  let inferredType = 'TEXT';
  if (dateCount / nonEmpty >= 0.6) inferredType = 'DATE';
  else if (numCount / nonEmpty >= 0.7) inferredType = 'NUMBER';
  else if (idLikeCount / nonEmpty >= 0.65) inferredType = 'IDENTIFIER';

  const missingRate = sampleLimit > 0 ? Number(((emptyCount / sampleLimit) * 100).toFixed(1)) : 0;
  const mixedFormat = inferredType === 'NUMBER' && (nonEmpty - numCount) > 0 && ((nonEmpty - numCount) / nonEmpty > 0.05);

  return {
    rawHeader: header,
    colIndex: colIdx,
    inferredType: inferredType,
    missingRate: missingRate,
    mixedFormat: mixedFormat,
    sampleValues: samples
  };
}

/**
 * Scores each SourceAdapter against filename + discovered headers.
 */
function soipIdentifySourceSystem_(fileName, rawHeaders, adapters, preferredSourceSystem) {
  if (preferredSourceSystem && preferredSourceSystem !== 'AUTO') {
    for (let i = 0; i < adapters.length; i++) {
      if (adapters[i].source_system === preferredSourceSystem) {
        return { adapter: adapters[i], confidence: 1.0 };
      }
    }
  }

  const hay = (String(fileName || '') + ' ' + rawHeaders.join(' ')).toLowerCase();
  let best = null;
  let bestScore = 0;

  adapters.forEach(function(adp) {
    let score = 0;
    // Keyword hits
    (adp.signature_keywords || []).forEach(function(kw) {
      if (hay.indexOf(String(kw).toLowerCase()) !== -1) score += 2;
    });
    // Exact alias hits
    const aliases = adp.field_aliases || {};
    Object.keys(aliases).forEach(function(field) {
      const list = aliases[field] || [];
      for (let h = 0; h < rawHeaders.length; h++) {
        const normH = rawHeaders[h].toLowerCase().trim();
        if (list.indexOf(normH) !== -1) {
          score += 4;
          break;
        }
      }
    });
    if (score > bestScore) {
      bestScore = score;
      best = adp;
    }
  });

  if (!best || bestScore < 4) {
    return { adapter: null, confidence: 0 };
  }
  return {
    adapter: best,
    confidence: Number(Math.min(0.99, bestScore / 20).toFixed(2))
  };
}

/**
 * Matches a raw column header to canonical adapter fields.
 */
function soipMatchHeaderToAdapter_(rawHeader, inferredType, fieldAliases) {
  const norm = String(rawHeader || '').toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  let bestField = null;
  let bestConf = 0;
  let method = 'UNMAPPED';

  Object.keys(fieldAliases || {}).forEach(function(canonical) {
    const aliases = fieldAliases[canonical] || [];
    for (let i = 0; i < aliases.length; i++) {
      const alias = String(aliases[i]).toLowerCase().replace(/[_\-]+/g, ' ').trim();
      if (norm === alias) {
        if (0.98 > bestConf) {
          bestField = canonical;
          bestConf = 0.98;
          method = 'EXACT_ALIAS';
        }
      } else if (norm.indexOf(alias) !== -1 || alias.indexOf(norm) !== -1) {
        const ratio = Math.min(norm.length, alias.length) / Math.max(norm.length, alias.length, 1);
        const conf = 0.65 + (ratio * 0.25);
        if (conf > bestConf) {
          bestField = canonical;
          bestConf = conf;
          method = 'FUZZY_ALIAS';
        }
      }
    }
  });

  return bestField ? { field: bestField, confidence: bestConf, method: method } : null;
}

/**
 * Detects reporting period (YYYY-MM) from mapped date columns or filename.
 */
function soipDetectReportingPeriod_(dataRows, mappings, fileName, sourceSystem) {
  // SAP Fleet Master is an asset master snapshot applicable across all reporting periods
  if (sourceSystem === 'SAP_FLEET') {
    const fnMatchSap = fileName ? String(fileName).match(/(20\d{2})[-_](0[1-9]|1[0-2])/) : null;
    const pSap = fnMatchSap ? (fnMatchSap[1] + '-' + fnMatchSap[2]) : 'MASTER';
    return { period: pSap, allPeriods: [pSap], dateRange: null };
  }

  const dateCol = mappings.find(function(m) {
    return m.canonicalField === 'transaction_date' ||
           m.canonicalField === 'timestamp' ||
           m.canonicalField === 'maintenance_date' ||
           m.inferredType === 'DATE';
  });

  const periodCounts = {};
  let minDate = null;
  let maxDate = null;
  const scanRows = Math.min(dataRows.length, 500);

  if (dateCol) {
    for (let r = 0; r < scanRows; r++) {
      const dt = soipParseDate_(dataRows[r][dateCol.colIndex]);
      if (dt && dt.getUTCFullYear() >= 2015 && dt.getUTCFullYear() <= 2035) {
        const p = dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0');
        periodCounts[p] = (periodCounts[p] || 0) + 1;
        const iso = dt.toISOString().substring(0, 10);
        if (!minDate || iso < minDate) minDate = iso;
        if (!maxDate || iso > maxDate) maxDate = iso;
      }
    }
  }

  let periods = Object.keys(periodCounts).sort();

  // Fallback 1: detect YYYY-MM in filename (e.g. WAIE_Fuel_2026-12.xlsx)
  if (periods.length === 0 && fileName) {
    const fnMatch = String(fileName).match(/(20\d{2})[-_](0[1-9]|1[0-2])/);
    if (fnMatch) {
      periods = [fnMatch[1] + '-' + fnMatch[2]];
    }
  }

  // Fallback 2: For WAIE summary files without a date column, inherit the latest active tracking/fuel period!
  if (periods.length === 0 && sourceSystem === 'WAIE_FUEL') {
    try {
      const existingSrcs = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);
      const validPeriods = existingSrcs
        .map(function(s) { return s.reporting_period; })
        .filter(function(p) { return /^20\d{2}-(0[1-9]|1[0-2])$/.test(String(p || '')); })
        .sort();
      if (validPeriods.length > 0) {
        periods = [validPeriods[validPeriods.length - 1]];
      } else {
        const now = new Date();
        periods = [now.getUTCFullYear() + '-' + String(now.getUTCMonth() + 1).padStart(2, '0')];
      }
    } catch (e) {
      // Ignore
    }
  }

  let dominantPeriod = 'UNKNOWN';
  if (periods.length === 1) {
    dominantPeriod = periods[0];
  } else if (periods.length > 1) {
    let bestP = periods[0];
    let bestC = 0;
    periods.forEach(function(p) {
      if ((periodCounts[p] || 0) > bestC) {
        bestC = periodCounts[p];
        bestP = p;
      }
    });
    dominantPeriod = bestP;
  }

  return {
    period: dominantPeriod,
    allPeriods: periods,
    dateRange: minDate && maxDate ? { start: minDate, end: maxDate } : null
  };
}

/**
 * Evaluates data quality score (0-100), duplicates, missingness, format inconsistencies, and security threats.
 */
function soipEvaluateDataQuality_(dataRows, rawHeaders, columnProfiles, missingRequiredFields, mappedColSet) {
  let score = 100;
  const issues = [];
  const securityFlags = [];

  if (missingRequiredFields.length > 0) {
    score -= Math.min(40, missingRequiredFields.length * 18);
    issues.push({
      severity: 'HIGH',
      code: 'DQ_MISSING_COLUMNS',
      message_en: 'Missing required columns: ' + missingRequiredFields.join(', '),
      message_ar: 'أعمدة إلزامية مفقودة: ' + missingRequiredFields.join('، ')
    });
  }

  // Check missingness & formatting ONLY on mapped analytical columns (ignores unused optional ERP fields like Oil Type / Warranty)
  let missingPenalty = 0;
  let mixedPenalty = 0;
  const hasMappedSet = mappedColSet && Object.keys(mappedColSet).length > 0;
  columnProfiles.forEach(function(col) {
    if (hasMappedSet && !mappedColSet[col.colIndex]) return;
    if (col.missingRate > 25) {
      missingPenalty = Math.min(20, missingPenalty + 4);
      if (issues.length < 6) {
        issues.push({
          severity: 'MEDIUM',
          code: 'DQ_MISSING_VALUES',
          message_en: 'Column "' + col.rawHeader + '" has ' + col.missingRate + '% missing values.',
          message_ar: 'العمود "' + col.rawHeader + '" يحتوي على نسبة قيم مفقودة ' + col.missingRate + '%.'
        });
      }
    }
    if (col.mixedFormat) {
      mixedPenalty = Math.min(12, mixedPenalty + 4);
      if (issues.length < 8) {
        issues.push({
          severity: 'MEDIUM',
          code: 'DQ_FORMAT_INCONSISTENCY',
          message_en: 'Column "' + col.rawHeader + '" contains inconsistent numeric formatting.',
          message_ar: 'العمود "' + col.rawHeader + '" يحتوي على تنسيقات رقمية غير متسقة.'
        });
      }
    }
  });
  score -= (missingPenalty + mixedPenalty);

  // Duplicate rows + prompt injection scan
  const rowHashes = {};
  let dupCount = 0;
  let injectionHits = 0;

  for (let r = 0; r < dataRows.length; r++) {
    const joined = dataRows[r].map(function(v) { return String(v === null || v === undefined ? '' : v).trim(); }).join('|');
    if (rowHashes[joined]) {
      dupCount++;
    } else {
      rowHashes[joined] = true;
    }

    const scan = soipScanPromptInjection_(joined);
    if (scan.suspicious) {
      injectionHits++;
    }
  }

  if (dupCount > 0) {
    score -= Math.min(20, Math.round((dupCount / Math.max(1, dataRows.length)) * 100));
    issues.push({
      severity: 'MEDIUM',
      code: 'DQ_DUPLICATE_ROWS',
      message_en: dupCount + ' duplicate row(s) detected inside uploaded file (will be deduplicated).',
      message_ar: 'تم اكتشاف ' + dupCount + ' صف/صفوف مكررة داخل الملف (سيتم استبعاد التكرار تلقائياً).'
    });
  }

  if (injectionHits > 0) {
    score -= 10;
    securityFlags.push({
      code: 'SEC_PROMPT_INJECTION_NEUTRALIZED',
      count: injectionHits,
      message_en: injectionHits + ' row(s) contained suspicious instruction/script patterns and were neutralized.',
      message_ar: 'تم رصد وتحييد أنماط حقن تعليمات مشبوهة في ' + injectionHits + ' صف/صفوف.'
    });
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    issues: issues,
    securityFlags: securityFlags,
    duplicateRowsInFile: dupCount
  };
}

/**
 * Robust date parser supporting YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, ISO timestamps.
 */
function soipParseDate_(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  const s = String(val).trim();
  if (!s) return null;

  // ISO YYYY-MM-DD
  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) {
    const dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)));
    return isNaN(dt.getTime()) ? null : dt;
  }

  // DD/MM/YYYY or M/D/YYYY (with optional HH:mm:ss)
  m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (m) {
    const a = parseInt(m[1], 10);
    const b = parseInt(m[2], 10);
    const y = parseInt(m[3], 10);
    if (y >= 2100 || y < 2000) return null;
    // Smart DD/MM vs MM/DD disambiguation
    let day = a, month = b;
    if (b > 12 && a <= 12) {
      month = a;
      day = b;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dt = new Date(Date.UTC(y, month - 1, day));
      return isNaN(dt.getTime()) ? null : dt;
    }
  }

  // Only invoke native Date(s) when string explicitly contains a 4-digit year (avoids V8 parsing "12" as 2000-12!)
  if (/20\d{2}/.test(s) && /[A-Za-z\-\/]/.test(s)) {
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime()) && parsed.getUTCFullYear() >= 2015 && parsed.getUTCFullYear() <= 2099) {
      return parsed;
    }
  }
  return null;
}

/**
 * Robust numeric parser (handles Arabic-Indic digits, currency labels, commas).
 */
function soipParseNumber_(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  let s = String(val).trim();
  // Convert Arabic-Indic digits ٠-٩ to 0-9
  s = s.replace(/[\u0660-\u0669]/g, function(d) { return String(d.charCodeAt(0) - 0x0660); });
  s = s.replace(/,/g, '').replace(/[^0-9.\-]/g, '');
  if (!s || s === '-' || s === '.') return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
