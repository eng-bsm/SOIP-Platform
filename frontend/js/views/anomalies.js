/**
 * View 07: Anomaly Detection Center (مركز كشف الشذوذ متعدد الطبقات)
 * Displays Layer A (Rules), Layer B (Statistical), and Layer C (Cross-Source) findings
 * with evidence records, balanced non-accusatory explanations, and verification actions.
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.anomalies = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;

  let filters = { layer: 'ALL', severity: 'ALL', rule_code: 'ALL', page: 1 };

  async function load() {
    const period = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
    const res = await window.SOIP_API.call('analytics.getFindings', Object.assign({ period: period, pageSize: 25 }, filters));
    const items = res.items || [];
    const pg = res.pagination;

    container.innerHTML =
      '<div class="panel">' +
        '<div class="panel-header">' +
          '<div class="panel-title">' + I.bi('محرك كشف الشذوذ متعدد الطبقات (Layers A / B / C)', 'Multi-Layer Anomaly Detection Center') + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<select id="anom-rule" class="select select-compact">' +
              '<option value="ALL">' + I.bi('جميع أنواع الشذوذ', 'All Anomaly Types') + '</option>' +
              Object.keys(I.RULE_LABELS || {}).map(function(rc) {
                return '<option value="' + rc + '"' + (filters.rule_code === rc ? ' selected' : '') + '>' + I.escHtml(I.ruleLabel(rc)) + '</option>';
              }).join('') +
            '</select>' +
            '<select id="anom-layer" class="select select-compact">' +
              '<option value="ALL">' + I.bi('جميع الطبقات', 'All Layers') + '</option>' +
              '<option value="LAYER_A_RULE"' + (filters.layer === 'LAYER_A_RULE' ? ' selected' : '') + '>Layer A: Rules (F001-D001)</option>' +
              '<option value="LAYER_B_STATISTICAL"' + (filters.layer === 'LAYER_B_STATISTICAL' ? ' selected' : '') + '>Layer B: Statistical (MAD/IQR/OLS/Shift)</option>' +
              '<option value="LAYER_C_CROSS_SOURCE"' + (filters.layer === 'LAYER_C_CROSS_SOURCE' ? ' selected' : '') + '>Layer C: Cross-Source</option>' +
            '</select>' +
            '<select id="anom-sev" class="select select-compact">' +
              '<option value="ALL">' + I.bi('كل مستويات الخطورة', 'All Severities') + '</option>' +
              '<option value="CRITICAL"' + (filters.severity === 'CRITICAL' ? ' selected' : '') + '>' + I.t('sev_CRITICAL') + '</option>' +
              '<option value="HIGH"' + (filters.severity === 'HIGH' ? ' selected' : '') + '>' + I.t('sev_HIGH') + '</option>' +
              '<option value="MEDIUM"' + (filters.severity === 'MEDIUM' ? ' selected' : '') + '>' + I.t('sev_MEDIUM') + '</option>' +
            '</select>' +
            '<button class="btn btn-sm btn-primary" id="anom-rerun">' + I.t('runAnalysis') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="panel-body">' +
          (items.length === 0
            ? '<div class="empty-state"><h3>' + I.bi('لا توجد نتائج شذوذ مطابقة للفلاتر الحالية', 'No anomalies matching current filters') + '</h3><p>' + I.t('noDataDesc') + '</p></div>'
            : items.map(function(f) {
                const ev = f.evidence || {};
                const evCells = Object.keys(ev).slice(0, 8).map(function(k) {
                  const val = Array.isArray(ev[k]) ? ev[k].join(', ') : ev[k];
                  return '<div class="evidence-kv"><span style="color:#64748B;">' + I.escHtml(k) + '</span><strong class="mono">' + I.escHtml(val === null || val === undefined ? '—' : val) + '</strong></div>';
                }).join('');

                return '<div class="finding-card sev-' + I.escHtml(f.severity) + '">' +
                  '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
                    '<div>' +
                      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">' +
                        '<span class="badge badge-navy">' + I.escHtml(I.ruleLabel(f.rule_code)) + '</span>' +
                        S.severityBadge(f.severity) +
                        S.statusBadge(f.verification_status) +
                        '<span class="mono" style="font-size:11.5px;color:#475569;">' + I.bi('ثقة البيانات: ', 'Confidence: ') + f.data_confidence + '%</span>' +
                      '</div>' +
                      '<h3 style="font-size:14.5px;margin-top:4px;">' + I.escHtml(I.bi(f.title_ar, f.title_en)) + '</h3>' +
                      '<div style="font-size:11.5px;color:#64748B;" class="mono">' + I.escHtml(f.finding_id) + ' • ' + I.escHtml(f.unified_vehicle_id) + ' • ' + I.escHtml(f.reporting_period) + ' (' + I.escHtml(f.analysis_scope) + ')</div>' +
                    '</div>' +
                    '<div style="display:flex;gap:6px;">' +
                      '<button class="btn btn-sm btn-primary open-case-btn" data-fid="' + I.escHtml(f.finding_id) + '">' + I.t('openCase') + '</button>' +
                      '<button class="btn btn-sm ai-interp-btn" data-fid="' + I.escHtml(f.finding_id) + '">' + I.t('aiExplain') + '</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="evidence-grid">' + evCells + '</div>' +
                  '<div class="grid-2" style="margin-bottom:0;font-size:12.5px;">' +
                    '<div>' +
                      '<strong style="color:#0B1F3A;">' + I.bi('التفسيرات المحتملة (غير اتهامية):', 'Possible Explanations (Non-Accusatory):') + '</strong>' +
                      '<ul style="margin:4px 0 0;padding-inline-start:18px;">' +
                        (f.possible_explanations || []).map(function(ex) { return '<li>' + I.escHtml(I.bi(ex.ar, ex.en)) + '</li>'; }).join('') +
                      '</ul>' +
                    '</div>' +
                    '<div>' +
                      '<strong style="color:#0F766E;">' + I.bi('إجراءات التحقق الموصى بها:', 'Recommended Verification Procedures:') + '</strong>' +
                      '<ul style="margin:4px 0 0;padding-inline-start:18px;">' +
                        (f.recommended_action || []).map(function(ac) { return '<li>' + I.escHtml(I.bi(ac.ar, ac.en)) + '</li>'; }).join('') +
                      '</ul>' +
                    '</div>' +
                  '</div>' +
                '</div>';
              }).join('')) +
        '</div>' +
        '<div class="pagination-bar">' +
          '<span>' + I.bi('إجمالي النتائج: ', 'Total Findings: ') + pg.total + ' (' + pg.page + '/' + pg.totalPages + ')</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button class="btn btn-sm" id="anom-prev"' + (pg.page <= 1 ? ' disabled' : '') + '>' + I.bi('السابق', 'Prev') + '</button>' +
            '<button class="btn btn-sm" id="anom-next"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>' + I.bi('التالي', 'Next') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('anom-rule').onchange = function(e) { filters.rule_code = e.target.value; filters.page = 1; load(); };
    document.getElementById('anom-layer').onchange = function(e) { filters.layer = e.target.value; filters.page = 1; load(); };
    document.getElementById('anom-sev').onchange = function(e) { filters.severity = e.target.value; filters.page = 1; load(); };
    document.getElementById('anom-prev').onclick = function() { if (filters.page > 1) { filters.page--; load(); } };
    document.getElementById('anom-next').onclick = function() { if (filters.page < pg.totalPages) { filters.page++; load(); } };
    document.getElementById('anom-rerun').onclick = async function() {
      try {
        const out = await window.SOIP_API.call('analytics.runFullAnalysis', { period: period });
        S.toast(I.bi('اكتمل التحليل: ', 'Analysis complete: ') + out.findingsCount + ' ' + I.bi('نتيجة', 'findings'));
        load();
      } catch (err) { S.toast(err.message, 'error'); }
    };

    container.querySelectorAll('.open-case-btn').forEach(function(btn) {
      btn.onclick = async function() {
        try {
          const out = await window.SOIP_API.call('cases.createFromFinding', { finding_id: btn.dataset.fid });
          S.toast(out.alreadyExists
            ? I.bi('الحالة مفتوحة مسبقاً: ', 'Case already exists: ') + out.caseRecord.case_id
            : I.bi('تم فتح حالة التحقيق: ', 'Investigation case created: ') + out.caseRecord.case_id);
          load();
        } catch (err) { S.toast(err.message, 'error'); }
      };
    });

    container.querySelectorAll('.ai-interp-btn').forEach(function(btn) {
      btn.onclick = async function() {
        S.state.pendingAiPrompt = I.bi(
          'فسّر النتيجة التحليلية رقم ' + btn.dataset.fid + ' واقترح خطة التحقق الميداني.',
          'Interpret finding ' + btn.dataset.fid + ' with balanced explanations and verification steps.'
        );
        window.SOIP_APP.navigate('ai_analyst');
      };
    });
  }
  await load();
};
