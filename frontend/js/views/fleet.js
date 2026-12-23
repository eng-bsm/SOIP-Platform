/**
 * View 03: Fleet Intelligence (ذكاء الأسطول)
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.fleet = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;
  const C = window.SOIP_CHARTS;

  let page = 1;
  async function load() {
    const period = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
    const res = await window.SOIP_API.call('analytics.getModuleData', { module: 'fleet', period: period, page: page, pageSize: 25 });

    if (res.awaitingData) {
      container.innerHTML = '<div class="panel"><div class="empty-state"><h3>' + I.t('awaitingDataDual') + '</h3><p>' + I.t('noDataDesc') + '</p></div></div>';
      return;
    }

    const deptFuel = (res.departmentBreakdown || []).map(function(d) { return { label: d.department + ' (' + d.count + ')', value: d.fuelLiters }; });
    const deptDist = (res.departmentBreakdown || []).map(function(d) { return { label: d.department, value: d.distanceKm }; });
    const items = res.table.items || [];
    const pg = res.table.pagination;

    container.innerHTML =
      '<div class="grid-2">' +
        '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('استهلاك الوقود حسب الإدارة (لتر)', 'Fuel Consumption by Department (L)') + '</div></div><div class="panel-body">' + C.renderHorizontalBar(deptFuel, { color: '#0D9488', unit: 'L' }) + '</div></div>' +
        '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('المسافة المقطوعة حسب الإدارة (كم)', 'Distance Travelled by Department (km)') + '</div></div><div class="panel-body">' + C.renderHorizontalBar(deptDist, { color: '#0B1F3A', unit: 'km' }) + '</div></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header">' +
          '<div class="panel-title">' + I.bi('سجل الأسطول الموحد (Vehicle Master)', 'Unified Fleet Asset Registry') + '</div>' +
          '<input id="fleet-search" class="input" placeholder="' + I.bi('بحث باللوحة / المعدة / الإدارة...', 'Search plate / equipment / dept...') + '" style="width:240px;" />' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Unified / Fleet</th><th>' + I.bi('اللوحة', 'Plate') + '</th><th>' + I.bi('رقم المعدة', 'Equipment') + '</th>' +
          '<th>' + I.bi('الفئة والموديل', 'Type & Model') + '</th><th>' + I.bi('الإدارة / التخصيص', 'Dept / Mode') + '</th>' +
          '<th>' + I.bi('الحالة (SAP)', 'SAP Status') + '</th><th>' + I.bi('الوقود (L)', 'Fuel (L)') + '</th>' +
          '<th>' + I.bi('المسافة (km)', 'Dist (km)') + '</th><th>L/100km</th><th>' + I.bi('الشذوذ', 'Flags') + '</th>' +
        '</tr></thead><tbody id="fleet-tbody">' +
        items.map(function(v) {
          return '<tr data-search="' + I.escHtml((v.unified_vehicle_id + ' ' + (v.fleet_number || '') + ' ' + v.plate_number + ' ' + (v.plate_number_ar || '') + ' ' + v.equipment_number + ' ' + v.department).toLowerCase()) + '">' +
            '<td class="mono"><strong>' + I.escHtml(v.fleet_number || v.unified_vehicle_id) + '</strong>' + (v.fleet_number ? '<div style="font-size:10.5px;color:#64748B;">' + I.escHtml(v.unified_vehicle_id) + '</div>' : '') + '</td>' +
            '<td class="mono">' + I.escHtml(v.plate_number || '—') + (v.plate_number_ar ? '<div style="font-size:11px;color:#475569;font-family:inherit;">' + I.escHtml(v.plate_number_ar) + '</div>' : '') + '</td>' +
            '<td class="mono">' + I.escHtml(v.equipment_number || '—') + '</td>' +
            '<td>' + I.escHtml(v.vehicle_type) + (v.model ? ' <span style="color:#64748B;">(' + I.escHtml(v.model) + ')</span>' : '') + '</td>' +
            '<td>' + I.escHtml(v.department) + (v.assignment_mode ? ' <span class="badge badge-neutral mono">' + I.escHtml(v.assignment_mode) + '</span>' : '') + '</td>' +
            '<td>' + S.statusBadge(v.operational_status) + '</td>' +
            '<td class="mono">' + I.fmtNum(v.fuel_liters, 1) + '</td>' +
            '<td class="mono">' + I.fmtNum(v.distance_km, 1) + '</td>' +
            '<td class="mono">' + (v.efficiency_l100 !== null ? v.efficiency_l100 : '—') + '</td>' +
            '<td>' + (v.anomalies_count > 0 ? '<span class="badge badge-critical">' + v.anomalies_count + '</span>' : '<span class="badge badge-success">0</span>') + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table></div>' +
        '<div class="pagination-bar">' +
          '<span>' + I.bi('صفحة ', 'Page ') + pg.page + ' / ' + pg.totalPages + ' (' + pg.total + ' ' + I.bi('مركبة', 'vehicles') + ')</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button class="btn btn-sm" id="fleet-prev"' + (pg.page <= 1 ? ' disabled' : '') + '>' + I.bi('السابق', 'Prev') + '</button>' +
            '<button class="btn btn-sm" id="fleet-next"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>' + I.bi('التالي', 'Next') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('fleet-search').oninput = function(e) {
      const q = e.target.value.toLowerCase().trim();
      container.querySelectorAll('#fleet-tbody tr').forEach(function(tr) {
        tr.style.display = !q || tr.dataset.search.indexOf(q) !== -1 ? '' : 'none';
      });
    };
    document.getElementById('fleet-prev').onclick = function() { if (page > 1) { page--; load(); } };
    document.getElementById('fleet-next').onclick = function() { if (page < pg.totalPages) { page++; load(); } };
  }
  await load();
};
