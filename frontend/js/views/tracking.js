/**
 * View 05: Tracking Intelligence (ذكاء التتبع والحركة - GPS)
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.tracking = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;

  let page = 1;
  async function load() {
    const period = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
    const res = await window.SOIP_API.call('analytics.getModuleData', { module: 'tracking', period: period, page: page, pageSize: 25 });

    if (res.awaitingData) {
      container.innerHTML = '<div class="panel"><div class="empty-state"><h3>' + I.t('awaitingDataDual') + '</h3><p>' + I.bi('ارفع تقرير نظام التتبع GPS لتفعيل مراقبة المسافات وموثوقية الإشارة.', 'Upload a GPS Tracking report to activate distance & telemetry health monitoring.') + '</p></div></div>';
      return;
    }

    const items = res.table.items || [];
    const pg = res.table.pagination;

    container.innerHTML =
      '<div class="grid-3">' +
        '<div class="kpi-card accent-teal"><div class="kpi-label">' + I.bi('متوسط توفر إشارة GPS', 'Average GPS Availability') + '</div><div class="kpi-value mono">' + res.avgGpsAvailability + '%</div><div class="kpi-meta">' + I.bi('جودة اتصال أجهزة التتبع', 'Telemetry uptime ratio') + '</div></div>' +
        '<div class="kpi-card accent-red"><div class="kpi-label">' + I.bi('سجلات انقطاع / ضعف تغطية (<35%)', 'Disconnected / Low Signal (<35%)') + '</div><div class="kpi-value mono">' + res.disconnectedCount + '</div><div class="kpi-meta">' + I.bi('تتطلب فحص جهاز التتبع', 'Requires GPS hardware check') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">' + I.bi('إجمالي سجلات التتبع', 'Total Tracking Records') + '</div><div class="kpi-value mono">' + pg.total + '</div><div class="kpi-meta">' + I.bi('سجلات معتمدة ومزالة التكرار', 'Validated deduplicated logs') + '</div></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('سجلات حركة وتتبع المركبات (GPS Telemetry)', 'Vehicle Tracking & Movement Records') + '</div></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>' + I.bi('المركبة', 'Vehicle ID') + '</th><th>' + I.bi('الفترة / التاريخ', 'Date') + '</th>' +
          '<th>' + I.bi('المسافة (km)', 'Distance (km)') + '</th><th>' + I.bi('خارج الدوام / عطلة (km)', 'Off-Hours / Wknd') + '</th>' +
          '<th>' + I.bi('حالة الحركة', 'Movement') + '</th>' +
          '<th>' + I.bi('توفر GPS %', 'GPS Uptime') + '</th><th>' + I.bi('آخر اتصال', 'Last Comm.') + '</th><th>' + I.bi('المنطقة / الجهاز', 'Zone / Tracker') + '</th>' +
        '</tr></thead><tbody>' +
        items.map(function(r) {
          const offKm = (Number(r.after_hours_km) || 0) + (Number(r.weekend_km) || 0);
          return '<tr>' +
            '<td class="mono"><strong>' + I.escHtml(r.raw_vehicle_ref || r.unified_vehicle_id) + '</strong> <span style="color:#64748B;">(' + I.escHtml(r.unified_vehicle_id) + ')</span></td>' +
            '<td class="mono">' + I.escHtml(r.timestamp) + '</td>' +
            '<td class="mono"><strong>' + I.fmtNum(r.distance_km, 1) + '</strong></td>' +
            '<td class="mono">' + (r.after_hours_km !== '' || r.weekend_km !== '' ? I.fmtNum(offKm, 1) : '—') + '</td>' +
            '<td>' + S.statusBadge(r.movement_status) + '</td>' +
            '<td class="mono"><span class="badge ' + (Number(r.gps_availability) < 35 ? 'badge-critical' : 'badge-success') + '">' + I.fmtNum(r.gps_availability, 0) + '%</span></td>' +
            '<td class="mono">' + I.escHtml(r.last_communication) + '</td>' +
            '<td>' + I.escHtml(r.location_zone) + (r.tracker_label ? '<div class="mono" style="font-size:10.5px;color:#64748B;">' + I.escHtml(r.tracker_label) + '</div>' : '') + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table></div>' +
        '<div class="pagination-bar">' +
          '<span>' + I.bi('صفحة ', 'Page ') + pg.page + ' / ' + pg.totalPages + '</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button class="btn btn-sm" id="trk-prev"' + (pg.page <= 1 ? ' disabled' : '') + '>' + I.bi('السابق', 'Prev') + '</button>' +
            '<button class="btn btn-sm" id="trk-next"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>' + I.bi('التالي', 'Next') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('trk-prev').onclick = function() { if (page > 1) { page--; load(); } };
    document.getElementById('trk-next').onclick = function() { if (page < pg.totalPages) { page++; load(); } };
  }
  await load();
};
