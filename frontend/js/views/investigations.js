/**
 * View 09: Investigations & Case Management (التحقيقات وإدارة الحالات)
 * Full lifecycle: Detected -> Pending Verification -> Under Investigation -> Confirmed / Dismissed -> Closed
 * Complete comments, attachment references, corrective actions, and immutable audit history.
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.investigations = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;

  const STATES = ['Detected', 'Pending Verification', 'Under Investigation', 'Confirmed', 'Dismissed', 'Closed'];
  let filterStatus = 'ALL';

  async function load() {
    const res = await window.SOIP_API.call('cases.list', { status: filterStatus, page: 1, pageSize: 50 });
    const cases = res.items || [];

    const countByState = {};
    STATES.forEach(function(st) { countByState[st] = 0; });
    cases.forEach(function(c) { countByState[c.verification_status] = (countByState[c.verification_status] || 0) + 1; });

    container.innerHTML =
      // Lifecycle Pipeline Summary
      '<div class="kpi-grid" style="grid-template-columns:repeat(6, minmax(0,1fr));">' +
        STATES.map(function(st) {
          return '<div class="kpi-card" style="min-height:76px;cursor:pointer;" data-st-filter="' + st + '">' +
            '<div class="kpi-label">' + I.escHtml(st) + '</div>' +
            '<div class="kpi-value mono" style="font-size:20px;">' + countByState[st] + '</div>' +
          '</div>';
        }).join('') +
      '</div>' +

      '<div class="panel">' +
        '<div class="panel-header">' +
          '<div class="panel-title">' + I.bi('سجل حالات التحقيق والتحقق الميداني', 'Investigation Cases & Verification Ledger') + '</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<select id="case-status-filter" class="select select-compact">' +
              '<option value="ALL">' + I.bi('جميع الحالات', 'All Statuses') + '</option>' +
              STATES.map(function(st) { return '<option value="' + st + '"' + (filterStatus === st ? ' selected' : '') + '>' + st + '</option>'; }).join('') +
            '</select>' +
            '<button class="btn btn-sm" id="go-to-anomalies">' + I.bi('+ فتح حالة من مركز الشذوذ', '+ Escalate from Anomaly Center') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="table-wrap">' +
          (cases.length === 0
            ? '<div class="empty-state"><h3>' + I.bi('لا توجد حالات تحقيق حالياً', 'No Investigation Cases Yet') + '</h3><p>' + I.bi('يمكنك تحويل أي نتيجة تحليلية من مركز كشف الشذوذ إلى حالة تحقيق رسمية مع سجل تدقيق كامل.', 'Escalate any validated finding from the Anomaly Detection Center into a formal tracked case.') + '</p></div>'
            : '<table class="data-table"><thead><tr>' +
                '<th>Case ID</th><th>' + I.bi('الفئة', 'Category') + '</th><th>' + I.bi('المركبة', 'Vehicle') + '</th>' +
                '<th>' + I.bi('الفترة', 'Period') + '</th><th>' + I.bi('الخطورة', 'Severity') + '</th>' +
                '<th>' + I.bi('المسؤول', 'Assigned Owner') + '</th><th>' + I.bi('الحالة', 'Status') + '</th>' +
                '<th>' + I.bi('تاريخ الإغلاق', 'Closure') + '</th><th>' + I.bi('إدارة', 'Manage') + '</th>' +
              '</tr></thead><tbody>' +
              cases.map(function(c) {
                return '<tr>' +
                  '<td class="mono"><strong>' + I.escHtml(c.case_id) + '</strong></td>' +
                  '<td>' + I.escHtml(c.detection_category) + '</td>' +
                  '<td class="mono">' + I.escHtml(c.unified_vehicle_id) + '</td>' +
                  '<td class="mono">' + I.escHtml(c.reporting_period) + '</td>' +
                  '<td>' + S.severityBadge(c.severity) + '</td>' +
                  '<td>' + I.escHtml(c.assigned_owner) + '</td>' +
                  '<td>' + S.statusBadge(c.verification_status) + '</td>' +
                  '<td class="mono">' + (c.closure_date ? I.escHtml(c.closure_date.substring(0, 10)) : '—') + '</td>' +
                  '<td><button class="btn btn-sm btn-primary manage-case-btn" data-cid="' + I.escHtml(c.case_id) + '">' + I.bi('مراجعة وتحديث', 'Review & Update') + '</button></td>' +
                '</tr>';
              }).join('') +
              '</tbody></table>') +
        '</div>' +
      '</div>';

    document.getElementById('case-status-filter').onchange = function(e) { filterStatus = e.target.value; load(); };
    document.getElementById('go-to-anomalies').onclick = function() { window.SOIP_APP.navigate('anomalies'); };
    container.querySelectorAll('[data-st-filter]').forEach(function(el) {
      el.onclick = function() { filterStatus = el.dataset.stFilter === filterStatus ? 'ALL' : el.dataset.stFilter; load(); };
    });

    container.querySelectorAll('.manage-case-btn').forEach(function(btn) {
      btn.onclick = function() {
        const c = cases.find(function(x) { return x.case_id === btn.dataset.cid; });
        if (c) openCaseModal(c);
      };
    });
  }

  function openCaseModal(c) {
    const ev = c.evidence || {};
    const evHtml = Object.keys(ev).map(function(k) {
      return '<div class="evidence-kv"><span style="color:#64748B;">' + I.escHtml(k) + '</span><strong class="mono">' + I.escHtml(Array.isArray(ev[k]) ? ev[k].join(', ') : ev[k]) + '</strong></div>';
    }).join('');

    const body =
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        S.severityBadge(c.severity) + S.statusBadge(c.verification_status) +
        '<span class="mono" style="font-size:12px;">' + I.escHtml(c.unified_vehicle_id) + ' • ' + I.escHtml(c.reporting_period) + '</span>' +
      '</div>' +
      '<div class="evidence-grid">' + evHtml + '</div>' +
      '<div class="grid-2" style="margin-top:12px;">' +
        '<div>' +
          '<label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">' + I.bi('تحديث مرحلة التحقيق', 'Update Lifecycle Status') + '</label>' +
          '<select id="modal-case-status" class="select" style="width:100%;">' +
            STATES.map(function(st) { return '<option value="' + st + '"' + (c.verification_status === st ? ' selected' : '') + '>' + st + '</option>'; }).join('') +
          '</select>' +
        '</div>' +
        '<div>' +
          '<label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">' + I.bi('المسؤول المكلف', 'Assigned Owner') + '</label>' +
          '<input id="modal-case-owner" class="input" style="width:100%;" value="' + I.escHtml(c.assigned_owner) + '" />' +
        '</div>' +
      '</div>' +
      '<div style="margin-bottom:12px;">' +
        '<label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">' + I.bi('الإجراء التصحيحي المتخذ', 'Corrective Action') + '</label>' +
        '<textarea id="modal-case-action" class="textarea" rows="2" style="width:100%;">' + I.escHtml(c.corrective_action || '') + '</textarea>' +
      '</div>' +
      '<div style="margin-bottom:12px;">' +
        '<label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">' + I.bi('إضافة ملاحظة تحقيق أو مرجع مرفق', 'Add Investigation Note or Attachment Ref') + '</label>' +
        '<div style="display:flex;gap:8px;">' +
          '<input id="modal-case-note" class="input" style="flex:1;" placeholder="' + I.bi('اكتب نتائج الفحص الميداني أو مرجع المستند...', 'Enter verification findings or document reference...') + '" />' +
          '<button class="btn" id="modal-add-note-btn">' + I.bi('إضافة ملاحظة', 'Add Note') + '</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:14px;">' +
        '<button class="btn btn-primary" id="modal-save-case-btn">' + I.bi('حفظ تحديث الحالة', 'Save Case Update') + '</button>' +
      '</div>' +
      '<div style="border-top:1px solid #E2E8F0;padding-top:10px;">' +
        '<strong style="font-size:13px;">' + I.bi('سجل التدقيق والملاحظات (Audit Trail)', 'Investigation Notes & Audit Trail') + '</strong>' +
        '<div style="max-height:180px;overflow-y:auto;margin-top:8px;">' +
          (c.notes || []).map(function(n) {
            return '<div style="padding:7px 10px;border:1px solid #E2E8F0;border-radius:6px;margin-bottom:6px;font-size:12px;background:#F8FAFC;">' +
              '<div style="display:flex;justify-content:space-between;color:#64748B;font-size:11px;"><strong>' + I.escHtml(n.author) + ' (' + I.escHtml(n.note_type) + ')</strong><span class="mono">' + I.escHtml(n.created_at) + '</span></div>' +
              '<div style="margin-top:3px;">' + I.escHtml(n.content) + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    S.showModal(I.bi('ملف التحقيق: ', 'Investigation Dossier: ') + '<span class="mono">' + I.escHtml(c.case_id) + '</span>', body);

    document.getElementById('modal-save-case-btn').onclick = async function() {
      try {
        await window.SOIP_API.call('cases.updateStatus', {
          case_id: c.case_id,
          verification_status: document.getElementById('modal-case-status').value,
          assigned_owner: document.getElementById('modal-case-owner').value.trim(),
          corrective_action: document.getElementById('modal-case-action').value.trim(),
          note: document.getElementById('modal-case-note').value.trim()
        });
        S.closeModal();
        S.toast(I.bi('تم تحديث حالة التحقيق وتسجيلها في سجل التدقيق.', 'Case status updated and audited.'));
        load();
      } catch (err) { S.toast(err.message, 'error'); }
    };

    document.getElementById('modal-add-note-btn').onclick = async function() {
      const txt = document.getElementById('modal-case-note').value.trim();
      if (!txt) return;
      try {
        await window.SOIP_API.call('cases.addNote', { case_id: c.case_id, content: txt });
        S.closeModal();
        S.toast(I.bi('تمت إضافة الملاحظة إلى سجل التحقيق.', 'Note added to investigation audit trail.'));
        load();
      } catch (err) { S.toast(err.message, 'error'); }
    };
  }

  await load();
};
