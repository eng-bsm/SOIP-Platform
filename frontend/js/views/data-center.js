/**
 * View 02: Data Intelligence & Intelligent Upload Center (مركز ذكاء البيانات والرفع)
 * Supports independent uploads for SAP, WAIE Fuel, GPS Tracking, and Maintenance (.xlsx, .xls, .csv),
 * drag-and-drop, pre-upload Dynamic Schema Discovery, analyst column mapping review,
 * 8-state processing progress, duplicate detection, and retry workflows.
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.data_center = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;

  const sourcesResp = await window.SOIP_API.call('sources.list', { page: 1, pageSize: 50 });
  const adapters = await window.SOIP_API.call('adapters.list', {});
  const sources = sourcesResp.items || [];

  const adapterOptions = '<option value="AUTO">' + I.bi('تحديد تلقائي للمصدر (موصى به)', 'Auto-Detect Source (Recommended)') + '</option>' +
    adapters.map(function(a) {
      return '<option value="' + I.escHtml(a.source_system) + '">' + I.escHtml(I.bi(a.display_name_ar, a.display_name_en)) + '</option>';
    }).join('');

  container.innerHTML =
    '<div class="grid-2">' +
      // Left: Upload Workspace
      '<div class="panel">' +
        '<div class="panel-header">' +
          '<div>' +
            '<div class="panel-title">' + I.bi('رفع التقارير التشغيلية بشكل مستقل', 'Independent Operational Report Upload') + '</div>' +
            '<div class="panel-subtitle">' + I.bi('ارفع كل تقرير على حدة (SAP / واعي / GPS / الصيانة) — يدعم .xlsx و .xls و .csv', 'Upload each report independently (SAP / WAIE / GPS / Maintenance) — supports .xlsx, .xls, .csv') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="panel-body">' +
          '<div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;">' +
            '<select id="upload-source-select" class="select" style="flex:1;min-width:200px;">' + adapterOptions + '</select>' +
            '<input id="upload-period-override" class="input mono" placeholder="YYYY-MM (' + I.bi('تلقائي', 'Auto') + ')" style="width:165px;" />' +
          '</div>' +

          '<div class="dropzone" id="soip-dropzone">' +
            '<div style="font-size:26px;margin-bottom:6px;">⬆</div>' +
            '<div style="font-weight:700;color:#0B1F3A;">' + I.bi('اسحب وأفلت ملف Excel أو CSV هنا، أو اضغط للاختيار', 'Drag & drop Excel or CSV report here, or click to browse') + '</div>' +
            '<div style="font-size:12px;color:#64748B;margin-top:4px;">' + I.bi('يُحفظ الملف الأصلي في خزنة Drive المقيدة، ويبدأ التحليل الجزئي أو المتقاطع تلقائياً', 'Original file preserved in restricted Drive vault; partial or cross-source analysis runs automatically') + '</div>' +
            '<input type="file" id="soip-file-input" accept=".xlsx,.xls,.csv" style="display:none;" />' +
          '</div>' +

          '<div id="upload-progress-box" style="display:none;margin-top:12px;padding:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">' +
            '<div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;">' +
              '<span id="upload-stage-label">Uploaded</span>' +
              '<span id="upload-pct-label" class="mono">0%</span>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill" id="upload-progress-fill" style="width:0%;"></div></div>' +
            '<div id="upload-error-detail" style="display:none;margin-top:8px;font-size:12px;color:#B91C1C;"></div>' +
          '</div>' +

          // Clearly labeled Synthetic Test Data Loader (for immediate authorized evaluation)
          '<div style="margin-top:16px;padding:12px;background:#F0FDFA;border:1px solid #99F6E4;border-radius:8px;">' +
            '<div style="font-size:12.5px;font-weight:700;color:#0F766E;margin-bottom:6px;">' +
              I.bi('بيانات اختبار اصطناعية معتمدة للتجربة الفورية (SYNTHETIC DATA ONLY)', 'Labeled Synthetic Test Datasets (For Immediate Verification)') +
            '</div>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button class="btn btn-sm" data-synth="sap_fleet">1. SAP Fleet (2026-10)</button>' +
              '<button class="btn btn-sm" data-synth="waie_fuel_oct">2. WAIE Fuel (2026-10)</button>' +
              '<button class="btn btn-sm" data-synth="gps_oct">3. GPS Tracking (2026-10)</button>' +
              '<button class="btn btn-sm" data-synth="sap_maint_oct">4. Maintenance (2026-10)</button>' +
              '<button class="btn btn-sm" data-synth="hist_sep">5. Historical (2026-09)</button>' +
              '<button class="btn btn-sm btn-primary" id="btn-load-all-synth">' + I.bi('رفع الحزمة الاصطناعية كاملة', 'Ingest Full Synthetic Batch') + '</button>' +
              '<button class="btn btn-sm btn-danger" id="btn-dc-reset">' + I.bi('تصفير السجلات', 'Reset Data') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      // Right: Dynamic Schema Discovery & Interactive Review Panel
      '<div class="panel">' +
        '<div class="panel-header">' +
          '<div class="panel-title">' + I.bi('محرك الفهم الديناميكي للبنية وفحص الجودة', 'Dynamic Schema Discovery & Quality Inspector') + '</div>' +
        '</div>' +
        '<div class="panel-body" id="schema-inspector-body">' +
          '<div class="empty-state" style="padding:26px 12px;">' +
            '<h3>' + I.bi('اختر ملفاً لمعاينة البنية واكتشاف الأعمدة', 'Select a file to inspect schema & column mappings') + '</h3>' +
            '<p style="font-size:12.5px;">' + I.bi('يكتشف المحرك صف العناوين، أنواع الحقول، التواريخ، معرفات المركبات، القيم المفقودة، والتكرارات قبل اعتماد الاستيعاب.', 'Engine detects header rows, field types, dates, vehicle identifiers, missing values, duplicates, and prompt-injection threats before ingestion.') + '</p>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    // Bottom: Source Registry & Processing History
    '<div class="panel">' +
      '<div class="panel-header">' +
        '<div class="panel-title">' + I.bi('سجل المصادر وتاريخ المعالجة (Source Registry)', 'Source Registry & Processing History') + '</div>' +
        '<span class="badge badge-neutral mono">' + sources.length + ' ' + I.bi('ملف', 'files') + '</span>' +
      '</div>' +
      '<div class="table-wrap">' +
        (sources.length > 0
          ? '<table class="data-table"><thead><tr>' +
              '<th>ID</th>' +
              '<th>' + I.bi('النظام المصدر', 'Source System') + '</th>' +
              '<th>' + I.bi('اسم الملف', 'File Name') + '</th>' +
              '<th>' + I.bi('الفترة', 'Period') + '</th>' +
              '<th>' + I.bi('حالة المعالجة', 'Status') + '</th>' +
              '<th>' + I.bi('نطاق التحليل', 'Mode') + '</th>' +
              '<th>' + I.bi('المستوعب / مكرر', 'Ingested / Dup') + '</th>' +
              '<th>' + I.bi('الجودة', 'Quality') + '</th>' +
              '<th>' + I.bi('الإجراءات', 'Actions') + '</th>' +
            '</tr></thead><tbody>' +
            sources.map(function(s) {
              return '<tr>' +
                '<td class="mono">' + I.escHtml(s.source_id) + '</td>' +
                '<td><strong>' + I.escHtml(s.source_system) + '</strong></td>' +
                '<td>' + I.escHtml(s.file_name) + (s.error_message ? '<div style="font-size:11px;color:#B91C1C;">' + I.escHtml(s.error_message) + '</div>' : '') + '</td>' +
                '<td class="mono">' + I.escHtml(s.reporting_period) + '</td>' +
                '<td>' + S.statusBadge(s.processing_status) + '</td>' +
                '<td>' + S.statusBadge(s.analysis_mode) + '</td>' +
                '<td class="mono">' + I.escHtml(s.ingested_count) + ' / ' + I.escHtml(s.duplicate_count) + '</td>' +
                '<td class="mono"><strong>' + I.escHtml(s.quality_score) + '%</strong></td>' +
                '<td><button class="btn btn-sm retry-job-btn" data-sid="' + I.escHtml(s.source_id) + '">' + I.bi('إعادة التحليل', 'Re-Analyze') + '</button></td>' +
              '</tr>';
            }).join('') +
            '</tbody></table>'
          : '<div class="empty-state">' + I.bi('لم يتم رفع أي تقارير بعد.', 'No reports uploaded yet.') + '</div>') +
      '</div>' +
    '</div>';

  // Wire Dropzone & File Input
  const dropzone = document.getElementById('soip-dropzone');
  const fileInput = document.getElementById('soip-file-input');

  dropzone.onclick = function() { fileInput.click(); };
  dropzone.ondragover = function(e) { e.preventDefault(); dropzone.classList.add('dragover'); };
  dropzone.ondragleave = function() { dropzone.classList.remove('dragover'); };
  dropzone.ondrop = function(e) {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleSelectedFile(e.dataTransfer.files[0]);
  };
  fileInput.onchange = function() {
    if (fileInput.files && fileInput.files[0]) handleSelectedFile(fileInput.files[0]);
  };

  function setProgress(label, pct, stateKind, detailMsg) {
    const box = document.getElementById('upload-progress-box');
    const fill = document.getElementById('upload-progress-fill');
    const detail = document.getElementById('upload-error-detail');
    box.style.display = 'block';
    document.getElementById('upload-stage-label').textContent = label;
    document.getElementById('upload-pct-label').textContent = pct + '%';
    fill.style.width = pct + '%';
    fill.style.background = stateKind === 'error' ? '#DC2626' : (stateKind === 'warn' ? '#D97706' : '#0D9488');
    if (detailMsg) {
      detail.style.display = 'block';
      detail.style.color = stateKind === 'error' ? '#B91C1C' : '#A16207';
      detail.textContent = detailMsg;
    } else {
      detail.style.display = 'none';
      detail.textContent = '';
    }
  }

  async function handleSelectedFile(file) {
    try {
      setProgress('Uploaded → Parsing...', 25);
      const parsed = await window.SOIP_PARSER.parseFile(file);
      await inspectAndShowSchema(parsed);
    } catch (err) {
      setProgress('Failed', 100, 'error', err.message);
      S.toast(err.message, 'error');
    }
  }

  async function inspectAndShowSchema(parsedPayload) {
    setProgress('Validating → Schema Discovery...', 55);
    const preferredSource = document.getElementById('upload-source-select').value;
    // Send lightweight sample (first 120 rows) for instant schema inspection in GAS without 2MB RPC lag!
    const sampleRows = parsedPayload.rows.length > 120 ? parsedPayload.rows.slice(0, 120) : parsedPayload.rows;
    const inspectRes = await window.SOIP_API.call('upload.inspectFile', {
      fileName: parsedPayload.fileName,
      sizeBytes: parsedPayload.sizeBytes,
      mimeType: parsedPayload.mimeType,
      rows: sampleRows,
      preferredSourceSystem: preferredSource
    });

    if (!inspectRes.valid) {
      setProgress('Failed Validation', 100, 'error', (inspectRes.errors || []).join(' '));
      S.toast((inspectRes.errors || []).join(' '), 'error');
      return;
    }

    // Preserve accurate full data row count from parsed workbook
    inspectRes.schemaReport.totalDataRows = Math.max(0, parsedPayload.rows.length - (inspectRes.schemaReport.headerRowIndex + 1));
    S.state.pendingUploadInspection = { parsed: parsedPayload, inspect: inspectRes };
    setProgress(
      inspectRes.schemaReport.requiresReview ? 'Requires Review' : 'Ready to Ingest',
      80,
      inspectRes.schemaReport.requiresReview ? 'warn' : 'ok'
    );
    renderSchemaInspector(parsedPayload, inspectRes);
  }

  function renderSchemaInspector(parsed, inspectRes) {
    const sc = inspectRes.schemaReport;
    const box = document.getElementById('schema-inspector-body');
    const canonicalChoices = [
      '', 'equipment_number', 'fleet_number', 'plate_number', 'plate_number_ar', 'vehicle_type',
      'manufacturer', 'model', 'make_year', 'department', 'location_name', 'operational_status',
      'assignment_mode', 'fuel_type', 'fuel_capacity',
      'transaction_id', 'fuel_card_id', 'transaction_date', 'fuel_quantity', 'fuel_cost', 'fuel_station', 'odometer_reading',
      'gps_device_id', 'tracker_label', 'timestamp', 'distance_km', 'work_hours_km', 'after_hours_km', 'weekend_km', 'odometer_km',
      'movement_status', 'gps_availability', 'last_communication', 'location_zone',
      'work_order', 'maintenance_date', 'maintenance_type', 'failure_category', 'failure_description', 'maintenance_status', 'cost'
    ];

    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">' +
        '<div><strong>' + I.escHtml(parsed.fileName) + '</strong> (' + sc.totalDataRows + ' ' + I.bi('صف', 'rows') + ')</div>' +
        '<div>' + S.statusBadge(sc.sourceSystem) + ' ' + S.statusBadge(sc.requiresReview ? 'Requires Review' : 'Ready') + '</div>' +
      '</div>' +
      (inspectRes.isDuplicateFile
        ? '<div class="coverage-bar mode-partial" style="margin-bottom:10px;">' + I.bi('تنبيه: تم رفع ملف مطابق (SHA-256) سابقاً برقم: ', 'Warning: Identical file fingerprint already ingested: ') + I.escHtml(inspectRes.duplicateSourceId) + '</div>'
        : '') +
      '<div class="evidence-grid">' +
        '<div class="evidence-kv">' + I.bi('الفترة المكتشفة', 'Detected Period') + '<strong class="mono">' + I.escHtml(sc.reportingPeriod) + '</strong></div>' +
        '<div class="evidence-kv">' + I.bi('جودة البيانات', 'Quality Score') + '<strong class="mono">' + sc.qualityScore + '%</strong></div>' +
        '<div class="evidence-kv">' + I.bi('ثقة المطابقة', 'Mapping Conf.') + '<strong class="mono">' + Math.round(sc.averageMappingConfidence * 100) + '%</strong></div>' +
        '<div class="evidence-kv">' + I.bi('صف العناوين', 'Header Row') + '<strong class="mono">#' + (sc.headerRowIndex + 1) + '</strong></div>' +
      '</div>' +
      (sc.qualityIssues.length > 0
        ? '<div style="margin-bottom:10px;font-size:12px;color:#A16207;">' +
            sc.qualityIssues.map(function(q) { return '• ' + I.escHtml(I.bi(q.message_ar, q.message_en)); }).join('<br>') +
          '</div>'
        : '') +
      (sc.securityFlags && sc.securityFlags.length > 0
        ? '<div style="margin-bottom:10px;font-size:12px;color:#B91C1C;font-weight:700;">' +
            sc.securityFlags.map(function(sf) { return '🛡 ' + I.escHtml(I.bi(sf.message_ar, sf.message_en)); }).join('<br>') +
          '</div>'
        : '') +
      '<div class="table-wrap" style="max-height:210px;overflow-y:auto;margin-bottom:12px;">' +
        '<table class="data-table"><thead><tr><th>' + I.bi('العمود الأصلي', 'Raw Header') + '</th><th>' + I.bi('النوع', 'Type') + '</th><th>' + I.bi('الحقل الموحد', 'Canonical Field') + '</th><th>' + I.bi('الثقة', 'Conf.') + '</th></tr></thead><tbody>' +
        sc.mappings.concat(sc.unmappedColumns).map(function(col) {
          return '<tr>' +
            '<td><strong>' + I.escHtml(col.rawHeader) + '</strong></td>' +
            '<td class="mono">' + I.escHtml(col.inferredType) + '</td>' +
            '<td><select class="select select-compact col-override-sel" data-raw="' + I.escHtml(col.rawHeader) + '">' +
              canonicalChoices.map(function(opt) {
                return '<option value="' + opt + '"' + (col.canonicalField === opt ? ' selected' : '') + '>' + (opt || '— Unmapped —') + '</option>';
              }).join('') +
            '</select></td>' +
            '<td class="mono">' + (col.confidence ? Math.round(col.confidence * 100) + '%' : '—') + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table>' +
      '</div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">' +
        (parsed.sheetNames && parsed.sheetNames.length > 1
          ? '<select id="sheet-selector" class="select select-compact">' +
              parsed.sheetNames.map(function(sn) { return '<option value="' + I.escHtml(sn) + '"' + (sn === parsed.selectedSheet ? ' selected' : '') + '>Sheet: ' + I.escHtml(sn) + '</option>'; }).join('') +
            '</select>'
          : '') +
        (inspectRes.isDuplicateFile
          ? '<button class="btn" id="btn-force-ingest">' + I.bi('إعادة الاستيعاب رغم التكرار', 'Re-Ingest Anyway') + '</button>'
          : '') +
        '<button class="btn btn-primary" id="btn-confirm-ingest">' + I.bi('اعتماد الاستيعاب وتشغيل التحليل الآلي', 'Confirm Ingestion & Run Autonomous Analysis') + '</button>' +
      '</div>';

    const sheetSel = document.getElementById('sheet-selector');
    if (sheetSel && parsed.sheetsMap) {
      sheetSel.onchange = function() {
        const nextSheet = sheetSel.value;
        parsed.selectedSheet = nextSheet;
        parsed.rows = parsed.sheetsMap[nextSheet] || [];
        inspectAndShowSchema(parsed);
      };
    }

    function collectOverrides() {
      const overrides = {};
      box.querySelectorAll('.col-override-sel').forEach(function(sel) {
        if (sel.value) overrides[sel.dataset.raw] = sel.value;
      });
      return overrides;
    }

    document.getElementById('btn-confirm-ingest').onclick = async function() {
      const overridePeriod = document.getElementById('upload-period-override').value.trim() || null;
      await runIngestion(parsed, collectOverrides(), overridePeriod, true, false);
    };
    const forceBtn = document.getElementById('btn-force-ingest');
    if (forceBtn) {
      forceBtn.onclick = async function() {
        const overridePeriod = document.getElementById('upload-period-override').value.trim() || null;
        await runIngestion(parsed, collectOverrides(), overridePeriod, true, true);
      };
    }
  }

  async function runIngestion(parsed, overrides, overridePeriod, confirmedByAnalyst, allowDuplicateOverride) {
    try {
      setProgress('Processing → Normalizing → Analyzing...', 85);
      const preferredSource = document.getElementById('upload-source-select').value;

      // Project wide workbooks (e.g. 88-col SAP) down to ONLY mapped columns before RPC so GAS runs 10x faster!
      let rowsToSend = parsed.rows;
      const pending = S.state.pendingUploadInspection;
      if (pending && pending.inspect && pending.inspect.schemaReport && parsed.rows.length > 1) {
        const sc = pending.inspect.schemaReport;
        const headerIdx = sc.headerRowIndex || 0;
        const headerRow = parsed.rows[headerIdx] || [];
        const keepIndices = [];
        const keepSet = {};
        (sc.mappings || []).forEach(function(m) {
          if (m.colIndex !== undefined && !keepSet[m.colIndex]) {
            keepSet[m.colIndex] = true;
            keepIndices.push(m.colIndex);
          }
        });
        if (overrides) {
          headerRow.forEach(function(h, idx) {
            if (overrides[String(h || '').trim()] && !keepSet[idx]) {
              keepSet[idx] = true;
              keepIndices.push(idx);
            }
          });
        }
        keepIndices.sort(function(a, b) { return a - b; });
        if (keepIndices.length >= 2 && keepIndices.length < headerRow.length) {
          rowsToSend = [];
          for (let r = headerIdx; r < parsed.rows.length; r++) {
            const srcRow = parsed.rows[r] || [];
            rowsToSend.push(keepIndices.map(function(ci) { return srcRow[ci] === undefined ? '' : srcRow[ci]; }));
          }
        }
      }

      // Avoid shipping multi-megabyte rawContent duplicates over google.script.run RPC
      const compactRaw = (parsed.rawContent && parsed.rawContent.length <= 200000) ? parsed.rawContent : '';

      const res = await window.SOIP_API.call('upload.ingestFile', {
        fileName: parsed.fileName,
        sizeBytes: parsed.sizeBytes,
        mimeType: parsed.mimeType,
        rows: rowsToSend,
        rawContent: compactRaw,
        preferredSourceSystem: preferredSource,
        columnOverrides: overrides || null,
        overridePeriod: overridePeriod || null,
        confirmedByAnalyst: Boolean(confirmedByAnalyst),
        allowDuplicateOverride: Boolean(allowDuplicateOverride)
      });
      setProgress(res.sourceRecord.processing_status + ' (' + res.sourceRecord.analysis_mode + ')', 100, 'ok');
      S.toast(
        I.bi('تم الاستيعاب بنجاح: ', 'Ingested successfully: ') +
        res.sourceRecord.file_name + ' — ' + res.sourceRecord.processing_status +
        (res.analysisResult ? (' | ' + res.analysisResult.findingsCount + ' ' + I.bi('نتيجة تحليلية', 'findings')) : '')
      );
      await window.SOIP_APP.refreshCurrentView();
    } catch (err) {
      const isDup = err && err.code === 'ERR_DUPLICATE_FILE';
      setProgress(
        isDup ? I.bi('ملف مكرر (تم منعه تلقائياً)', 'Duplicate File Blocked') : 'Failed',
        100,
        isDup ? 'warn' : 'error',
        isDup
          ? I.bi('هذا الملف مرفوع ومستوعب مسبقاً في السجل (لحماية الأرقام من التكرار). إذا أردت البدء من جديد صفّر البيانات من إدارة النظام، أو ارفع ملفاً مختلفاً.', err.message)
          : err.message
      );
      S.toast(err.message, isDup ? 'warn' : 'error');
    }
  }

  // Retry Job buttons
  container.querySelectorAll('.retry-job-btn').forEach(function(btn) {
    btn.onclick = async function() {
      try {
        const res = await window.SOIP_API.call('upload.retryJob', { source_id: btn.dataset.sid });
        S.toast(I.bi('تمت إعادة التحليل: ', 'Re-analysis completed: ') + res.analysisResult.findingsCount + ' findings.');
        window.SOIP_APP.refreshCurrentView();
      } catch (err) {
        S.toast(err.message, 'error');
      }
    };
  });

  // Synthetic test dataset quick-load buttons (runs real CSV parser + full backend ingestion!)
  container.querySelectorAll('[data-synth]').forEach(function(btn) {
    btn.onclick = async function() {
      const key = btn.dataset.synth;
      const batch = window.SOIP_SYNTHETIC_BUNDLES && window.SOIP_SYNTHETIC_BUNDLES[key];
      if (!batch) return;
      const files = Array.isArray(batch) ? batch : [batch];
      for (let i = 0; i < files.length; i++) {
        const rows = window.SOIP_PARSER.parseCsvText(files[i].csv);
        await runIngestion({
          fileName: files[i].fileName,
          sizeBytes: files[i].csv.length,
          mimeType: 'text/csv',
          rows: rows,
          rawContent: files[i].csv
        }, null, null, false);
      }
    };
  });

  document.getElementById('btn-load-all-synth').onclick = async function() {
    const order = ['sap_fleet', 'hist_sep', 'waie_fuel_oct', 'gps_oct', 'sap_maint_oct'];
    for (let k = 0; k < order.length; k++) {
      const batch = window.SOIP_SYNTHETIC_BUNDLES[order[k]];
      const files = Array.isArray(batch) ? batch : [batch];
      for (let i = 0; i < files.length; i++) {
        try {
          const rows = window.SOIP_PARSER.parseCsvText(files[i].csv);
          await runIngestion({
            fileName: files[i].fileName,
            sizeBytes: files[i].csv.length,
            mimeType: 'text/csv',
            rows: rows,
            rawContent: files[i].csv
          }, null, null, false);
        } catch (e) {
          // Skip if already ingested duplicate
        }
      }
    }
    window.SOIP_APP.navigate('executive');
  };

  const resetDcBtn = document.getElementById('btn-dc-reset');
  if (resetDcBtn) {
    resetDcBtn.onclick = async function() {
      try {
        await window.SOIP_API.call('admin.resetSyntheticWorkspace', {});
        S.state.chatHistory = [];
        S.toast(I.bi('تم تصفير جميع السجلات بنجاح. يمكنك الآن رفع ملفات جديدة من الصفر.', 'Workspace reset. Ready for fresh uploads.'));
        await window.SOIP_APP.refreshCurrentView();
      } catch (err) {
        S.toast(err.message, 'error');
      }
    };
  }
};
