/**
 * View 06: Maintenance Intelligence (ذكاء الصيانة والأعطال)
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.maintenance = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;
  const C = window.SOIP_CHARTS;

  let page = 1;
  async function load() {
    const period = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
    const res = await window.SOIP_API.call('analytics.getModuleData', { module: 'maintenance', period: period, page: page, pageSize: 25 });

    if (res.awaitingData) {
      container.innerHTML = '<div class="panel"><div class="empty-state"><h3>' + I.t('awaitingDataDual') + '</h3><p>' + I.bi('ارفع تقرير أوامر الصيانة (SAP Maintenance) لتفعيل كشف الأعطال المتكررة M001.', 'Upload a Maintenance report to activate recurring failure (M001) intelligence.') + '</p></div></div>';
      return;
    }

    const catCount = (res.categoryBreakdown || []).map(function(c) { return { label: c.category, value: c.count }; });
    const catCost = (res.categoryBreakdown || []).map(function(c) { return { label: c.category, value: c.cost }; });
    const items = res.table.items || [];
    const pg = res.table.pagination;

    container.innerHTML =
      '<div class="grid-2">' +
        '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('توزيع أوامر الصيانة حسب النظام الفرعي', 'Work Orders by Failure Category') + '</div></div><div class="panel-body">' + C.renderHorizontalBar(catCount, { color: '#D97706' }) + '</div></div>' +
        '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('تكلفة الصيانة حسب الفئة (SAR)', 'Maintenance Spend by Category (SAR)') + '</div></div><div class="panel-body">' + C.renderHorizontalBar(catCost, { color: '#0B1F3A', unit: 'SAR' }) + '</div></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('سجل أوامر العمل والصيانة', 'Maintenance Work Orders Ledger') + '</div></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Work Order</th><th>' + I.bi('المركبة', 'Vehicle ID') + '</th><th>' + I.bi('التاريخ', 'Date') + '</th>' +
          '<th>' + I.bi('النوع', 'Type') + '</th><th>' + I.bi('الفئة', 'Category') + '</th>' +
          '<th>' + I.bi('وصف العطل', 'Failure Description') + '</th><th>' + I.bi('الحالة', 'Status') + '</th><th>' + I.bi('التكلفة', 'Cost') + '</th>' +
        '</tr></thead><tbody>' +
        items.map(function(r) {
          return '<tr>' +
            '<td class="mono"><strong>' + I.escHtml(r.work_order) + '</strong></td>' +
            '<td class="mono">' + I.escHtml(r.unified_vehicle_id) + '</td>' +
            '<td class="mono">' + I.escHtml(r.maintenance_date) + '</td>' +
            '<td><span class="badge badge-neutral">' + I.escHtml(r.maintenance_type) + '</span></td>' +
            '<td><span class="badge badge-medium">' + I.escHtml(r.failure_category) + '</span></td>' +
            '<td>' + I.escHtml(r.failure_description) + '</td>' +
            '<td>' + S.statusBadge(r.maintenance_status) + '</td>' +
            '<td class="mono">' + (r.cost !== '' ? I.fmtNum(r.cost, 2) : '—') + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table></div>' +
        '<div class="pagination-bar">' +
          '<span>' + I.bi('صفحة ', 'Page ') + pg.page + ' / ' + pg.totalPages + '</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button class="btn btn-sm" id="mnt-prev"' + (pg.page <= 1 ? ' disabled' : '') + '>' + I.bi('السابق', 'Prev') + '</button>' +
            '<button class="btn btn-sm" id="mnt-next"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>' + I.bi('التالي', 'Next') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('mnt-prev').onclick = function() { if (page > 1) { page--; load(); } };
    document.getElementById('mnt-next').onclick = function() { if (page < pg.totalPages) { page++; load(); } };
  }
  await load();
};
