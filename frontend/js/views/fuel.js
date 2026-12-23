/**
 * View 04: Fuel Intelligence (ذكاء الوقود - WAIE)
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.fuel = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;
  const C = window.SOIP_CHARTS;

  let page = 1;
  async function load() {
    const period = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
    const res = await window.SOIP_API.call('analytics.getModuleData', { module: 'fuel', period: period, page: page, pageSize: 25 });

    if (res.awaitingData) {
      container.innerHTML = '<div class="panel"><div class="empty-state"><h3>' + I.t('awaitingDataDual') + '</h3><p>' + I.bi('ارفع تقرير نظام واعي للوقود (WAIE) لتفعيل تحليل الاستهلاك والمحطات.', 'Upload a WAIE Fuel report to activate consumption & station intelligence.') + '</p></div></div>';
      return;
    }

    const stationBars = (res.stationBreakdown || []).map(function(st) {
      return { label: st.station + ' (' + st.count + ')', value: st.liters };
    });
    const stationCostBars = (res.stationBreakdown || []).map(function(st) {
      return { label: st.station, value: st.cost };
    });
    const items = res.table.items || [];
    const pg = res.table.pagination;

    container.innerHTML =
      '<div class="grid-2">' +
        '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('كمية الوقود حسب المحطة (لتر)', 'Fuel Volume by Station (L)') + '</div></div><div class="panel-body">' + C.renderHorizontalBar(stationBars, { color: '#0D9488', unit: 'L' }) + '</div></div>' +
        '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('التكلفة حسب المحطة (SAR)', 'Fuel Spend by Station (SAR)') + '</div></div><div class="panel-body">' + C.renderHorizontalBar(stationCostBars, { color: '#0B1F3A', unit: 'SAR' }) + '</div></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('سجل عمليات الوقود المعتمدة (WAIE)', 'Validated Fuel Transactions Ledger') + '</div></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Txn ID</th><th>' + I.bi('المركبة', 'Vehicle ID') + '</th><th>' + I.bi('التاريخ', 'Date') + '</th>' +
          '<th>' + I.bi('الكمية (L)', 'Liters') + '</th><th>' + I.bi('التكلفة', 'Cost') + '</th>' +
          '<th>' + I.bi('المحطة', 'Station') + '</th><th>' + I.bi('العداد', 'Odometer') + '</th><th>' + I.bi('بطاقة الوقود', 'Fuel Card') + '</th>' +
        '</tr></thead><tbody>' +
        items.map(function(r) {
          return '<tr>' +
            '<td class="mono">' + I.escHtml(r.transaction_id) + '</td>' +
            '<td class="mono"><strong>' + I.escHtml(r.unified_vehicle_id) + '</strong> <span style="color:#64748B;">(' + I.escHtml(r.raw_vehicle_ref) + ')</span></td>' +
            '<td class="mono">' + I.escHtml(r.transaction_date) + '</td>' +
            '<td class="mono"><strong>' + I.fmtNum(r.fuel_quantity, 1) + '</strong></td>' +
            '<td class="mono">' + I.fmtNum(r.fuel_cost, 2) + '</td>' +
            '<td>' + I.escHtml(r.fuel_station) + '</td>' +
            '<td class="mono">' + (r.odometer_reading !== '' ? I.fmtNum(r.odometer_reading, 0) : '—') + '</td>' +
            '<td class="mono">' + I.escHtml(r.fuel_card_id || '—') + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table></div>' +
        '<div class="pagination-bar">' +
          '<span>' + I.bi('صفحة ', 'Page ') + pg.page + ' / ' + pg.totalPages + ' (' + pg.total + ' ' + I.bi('عملية', 'transactions') + ')</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button class="btn btn-sm" id="fuel-prev"' + (pg.page <= 1 ? ' disabled' : '') + '>' + I.bi('السابق', 'Prev') + '</button>' +
            '<button class="btn btn-sm" id="fuel-next"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>' + I.bi('التالي', 'Next') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('fuel-prev').onclick = function() { if (page > 1) { page--; load(); } };
    document.getElementById('fuel-next').onclick = function() { if (page < pg.totalPages) { page++; load(); } };
  }
  await load();
};
