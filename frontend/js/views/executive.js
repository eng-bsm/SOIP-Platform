/**
 * View 01: Executive Command Center (مركز القيادة التنفيذية)
 * Calculates all 10 operational indicators strictly from validated server data.
 * Never invents operational figures; displays "بانتظار البيانات | Awaiting Data" when empty.
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.executive = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;
  const C = window.SOIP_CHARTS;

  const periodParam = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
  const summary = await window.SOIP_API.call('analytics.getExecutiveSummary', { period: periodParam });
  S.state.summary = summary;
  window.SOIP_APP.syncPeriodSelector(summary.availablePeriods, summary.coveragePeriod);

  const k = summary.kpis;

  function renderKpi(labelKey, val, suffix, accentClass, subMeta) {
    const isMissing = val === null || val === undefined;
    return '<div class="kpi-card ' + (accentClass || '') + '">' +
      '<div class="kpi-label">' + I.escHtml(I.t(labelKey)) + '</div>' +
      (isMissing
        ? '<div class="kpi-value awaiting">' + I.escHtml(I.t('awaitingDataDual')) + '</div>'
        : '<div class="kpi-value mono">' + I.fmtNum(val, suffix === 'L/100km' ? 1 : 0) + (suffix ? ' <span style="font-size:12px;font-weight:600;color:#64748B;">' + I.escHtml(suffix) + '</span>' : '') + '</div>') +
      '<div class="kpi-meta">' + I.escHtml(subMeta || (summary.coveragePeriod ? (I.bi('الفترة: ', 'Period: ') + summary.coveragePeriod) : I.t('awaitingData'))) + '</div>' +
    '</div>';
  }

  const modeClass = summary.analysisMode === 'COMPLETE' ? 'mode-complete' : (summary.analysisMode === 'PARTIAL' ? 'mode-partial' : 'mode-awaiting');
  const src = summary.sourcesPresent || {};
  const sourcePills = [
    { key: 'sap', label: 'SAP' },
    { key: 'fuel', label: 'WAIE Fuel' },
    { key: 'tracking', label: 'GPS' },
    { key: 'maintenance', label: I.bi('الصيانة', 'Maintenance') }
  ].map(function(s) {
    return '<span class="se-source-chip' + (src[s.key] ? ' active' : '') + '">' +
      (src[s.key] ? '✓ ' : '○ ') + s.label + '</span>';
  }).join('');

  const limitationsHtml = summary.limitations && summary.limitations.length > 0
    ? '<div class="se-hero-sub" style="margin-top:6px;opacity:0.9;">' +
        '<strong>' + I.bi('التغطية الحالية:', 'Coverage:') + '</strong> ' +
        summary.limitations.map(function(l) { return I.escHtml(I.bi(l.ar, l.en)); }).join(' • ') +
      '</div>'
    : '<div class="se-hero-sub">' + I.bi('التحليل الاستباقي المتقاطع مفعل بالكامل عبر أنظمة SAP وواعي والتتبع', 'Full cross-source proactive intelligence active across SAP, WAIE, and GPS') + '</div>';

  // Anomaly breakdown by clear Arabic/English anomaly type
  const ruleItems = Object.keys(summary.anomalyByRule || {}).map(function(code) {
    return { label: I.ruleLabel(code), value: summary.anomalyByRule[code] };
  }).sort(function(a, b) { return b.value - a.value; });

  // Severity donut
  const sev = summary.anomalyBySeverity || {};
  const sevSegments = [
    { label: I.t('sev_CRITICAL'), value: sev.CRITICAL || 0, color: '#DC2626' },
    { label: I.t('sev_HIGH'), value: sev.HIGH || 0, color: '#EA580C' },
    { label: I.t('sev_MEDIUM'), value: sev.MEDIUM || 0, color: '#D97706' },
    { label: I.t('sev_LOW'), value: sev.LOW || 0, color: '#2563EB' }
  ];

  // Geographic distribution bars
  const geoItems = (summary.geographicDistribution || []).map(function(g) {
    return { label: g.zone + ' (' + g.vehicleCount + ')', value: g.distanceKm };
  });

  // Investigation progress bars
  const caseItems = Object.keys(summary.caseProgress || {}).map(function(st) {
    return { label: st, value: summary.caseProgress[st] };
  }).filter(function(x) { return x.value > 0; });

  container.innerHTML =
    '<section class="se-hero-banner">' +
      '<svg class="se-hero-wave" viewBox="0 0 1200 220" fill="none" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M0 175C220 90 420 205 680 115C900 38 1060 72 1200 22V220H0V175Z" fill="url(#heroWaveFill)"/>' +
        '<defs><linearGradient id="heroWaveFill" x1="0" y1="220" x2="1200" y2="0" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0%" stop-color="#0080FF"/><stop offset="55%" stop-color="#57CEFB"/><stop offset="100%" stop-color="#00FF86"/>' +
        '</linearGradient></defs>' +
      '</svg>' +
      '<div class="se-hero-content">' +
        '<div class="se-hero-eyebrow">' + I.bi('مركز التحليل الذكي للأسطول • الذكاء التشغيلي الاستباقي', 'Smart Fleet Intelligence Center • Proactive Analytics') +
          (summary.coveragePeriod ? ' • ' + I.escHtml(summary.coveragePeriod) : '') +
        '</div>' +
        '<div class="se-hero-title">' + I.escHtml(I.t('mode_' + summary.analysisMode)) + '</div>' +
        limitationsHtml +
      '</div>' +
      '<div class="se-hero-actions">' +
        sourcePills +
        '<button class="btn-hero-cta" id="exec-go-upload">' + I.bi('رفع التقارير وتحليلها', 'Upload & Analyze') + '</button>' +
      '</div>' +
    '</section>' +

    // 10 Operational KPIs
    '<div class="kpi-grid">' +
      renderKpi('kpi_totalFleet', k.totalFleet, '', '', I.bi('سجل الأسطول الموحد', 'Unified Vehicle Master')) +
      renderKpi('kpi_activeVehicles', k.activeVehicles, '', 'accent-emerald', k.totalFleet ? Math.round((k.activeVehicles / k.totalFleet) * 100) + '% ' + I.bi('من الأسطول', 'of fleet') : '') +
      renderKpi('kpi_fuelConsumption', k.fuelConsumptionLiters, 'L', 'accent-teal', k.fuelCost !== null ? I.bi('التكلفة: ', 'Cost: ') + I.fmtNum(k.fuelCost, 0) + ' SAR' : '') +
      renderKpi('kpi_distanceTravelled', k.distanceTravelledKm, 'km', 'accent-teal', I.bi('إجمالي حركة GPS', 'Total GPS telemetry')) +
      renderKpi('kpi_fuelEfficiency', k.fuelEfficiencyL100, 'L/100km', '', I.bi('متوسط الكفاءة الموزون', 'Weighted fleet burn rate')) +
      renderKpi('kpi_maintenanceActivity', k.maintenanceActivity, '', 'accent-amber', k.maintenanceCost !== null ? I.bi('التكلفة: ', 'Cost: ') + I.fmtNum(k.maintenanceCost, 0) + ' SAR' : '') +
      renderKpi('kpi_detectedAnomalies', k.detectedAnomalies, '', 'accent-amber', I.bi('الطبقات A + B + C', 'Layers A + B + C')) +
      renderKpi('kpi_highPriorityCases', k.highPriorityCases, '', 'accent-red', I.bi('حرج + عالي الأولوية', 'Critical + High')) +
      renderKpi('kpi_openInvestigations', k.openInvestigations, '', 'accent-red', I.bi('قيد التحقق / التحقيق', 'Active review cases')) +
      renderKpi('kpi_dataQualityScore', k.dataQualityScore, '%', 'accent-emerald', I.bi('متوسط جودة المصادر', 'Validated source quality')) +
    '</div>' +

    // Analytical Charts Row 1: Fuel Trends + Fleet Utilization Trends
    '<div class="grid-2">' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('اتجاه استهلاك الوقود والمقارنة التاريخية (لتر)', 'Fuel Consumption Trend & Historical Comparison (L)') + '</div></div>' +
        '<div class="panel-body">' + C.renderTrendSvg(summary.trends, 'fuelLiters', { color: '#0066CC' }) + '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('اتجاه المسافة المقطوعة وتشغيل الأسطول (كم)', 'Fleet Utilization & Distance Trend (km)') + '</div></div>' +
        '<div class="panel-body">' + C.renderTrendSvg(summary.trends, 'distanceKm', { color: '#001F5E' }) + '</div>' +
      '</div>' +
    '</div>' +

    // Analytical Charts Row 2: Anomalies by Rule + Severity Donut + Geo + Investigation Progress
    '<div class="grid-2">' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('الشذوذ التشغيلي حسب نوع الشذوذ ومستوى الخطورة', 'Operational Anomalies by Type & Severity') + '</div></div>' +
        '<div class="panel-body">' +
          '<div class="grid-2" style="margin-bottom:0;">' +
            '<div>' + C.renderDonut(sevSegments, I.bi('حالة', 'Findings')) + '</div>' +
            '<div>' + C.renderHorizontalBar(ruleItems, { color: '#001F5E', multiColor: true }) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('التوزيع الجغرافي (المسافة حسب المنطقة) وتقدم التحقيقات', 'Geographic Distribution (km by Zone) & Investigation Progress') + '</div></div>' +
        '<div class="panel-body">' +
          '<div class="grid-2" style="margin-bottom:0;">' +
            '<div>' + C.renderHorizontalBar(geoItems, { color: '#0066CC', unit: 'km' }) + '</div>' +
            '<div>' + (caseItems.length > 0
              ? C.renderHorizontalBar(caseItems, { color: '#D97706' })
              : '<div class="empty-state" style="padding:18px;font-size:12px;">' + I.bi('لا توجد حالات تحقيق مفتوحة بعد. افتح حالة من مركز الشذوذ.', 'No investigation cases opened yet. Escalate a finding from the Anomaly Center.') + '</div>') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    // Top Prioritized Evidence-Backed Findings
    '<div class="panel">' +
      '<div class="panel-header">' +
        '<div class="panel-title">' + I.bi('أبرز النتائج التحليلية ذات الأولوية (مدعومة بالأدلة)', 'Top Prioritized Evidence-Backed Findings') + '</div>' +
        '<button class="btn btn-sm" id="exec-view-anomalies">' + I.bi('عرض جميع النتائج', 'View All Findings') + '</button>' +
      '</div>' +
      '<div class="table-wrap">' +
        (summary.topFindings && summary.topFindings.length > 0
          ? '<table class="data-table"><thead><tr>' +
              '<th>' + I.bi('القاعدة', 'Rule') + '</th>' +
              '<th>' + I.bi('المركبة', 'Vehicle') + '</th>' +
              '<th>' + I.bi('النتيجة التحليلية', 'Finding') + '</th>' +
              '<th>' + I.bi('الخطورة', 'Severity') + '</th>' +
              '<th>' + I.bi('ثقة البيانات', 'Confidence') + '</th>' +
              '<th>' + I.bi('النطاق', 'Scope') + '</th>' +
              '<th>' + I.bi('الإجراء', 'Action') + '</th>' +
            '</tr></thead><tbody>' +
            summary.topFindings.map(function(f) {
              return '<tr>' +
                '<td><strong>' + I.escHtml(I.ruleLabel(f.rule_code)) + '</strong></td>' +
                '<td class="mono">' + I.escHtml(f.unified_vehicle_id) + '</td>' +
                '<td>' + I.escHtml(I.bi(f.title_ar, f.title_en)) + '</td>' +
                '<td>' + S.severityBadge(f.severity) + '</td>' +
                '<td class="mono">' + I.escHtml(f.data_confidence) + '%</td>' +
                '<td>' + S.statusBadge(f.analysis_scope) + '</td>' +
                '<td><button class="btn btn-sm btn-primary exec-escalate-btn" data-fid="' + I.escHtml(f.finding_id) + '">' + I.t('openCase') + '</button></td>' +
              '</tr>';
            }).join('') +
            '</tbody></table>'
          : '<div class="empty-state"><h3>' + I.t('noDataTitle') + '</h3><p>' + I.t('noDataDesc') + '</p></div>') +
      '</div>' +
    '</div>';

  document.getElementById('exec-go-upload').onclick = function() { window.SOIP_APP.navigate('data_center'); };
  document.getElementById('exec-view-anomalies').onclick = function() { window.SOIP_APP.navigate('anomalies'); };
  container.querySelectorAll('.exec-escalate-btn').forEach(function(btn) {
    btn.onclick = async function() {
      try {
        const res = await window.SOIP_API.call('cases.createFromFinding', { finding_id: btn.dataset.fid });
        S.toast(res.alreadyExists
          ? I.bi('الحالة موجودة مسبقاً: ', 'Case already exists: ') + res.caseRecord.case_id
          : I.bi('تم فتح حالة تحقيق بنجاح: ', 'Investigation case opened: ') + res.caseRecord.case_id);
        window.SOIP_APP.refreshCurrentView();
      } catch (err) {
        S.toast(err.message, 'error');
      }
    };
  });
};
