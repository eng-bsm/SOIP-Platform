/**
 * SOIP | Main Enterprise SPA Controller & Router (12 Modules)
 */
window.SOIP_APP = (function() {
  const NAV_ITEMS = [
    { group: 'navGroupCore', id: 'executive', icon: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z' },
    { group: 'navGroupCore', id: 'data_center', icon: 'M19 15v4H5v-4H3v4a2 2 0 002 2h14a2 2 0 002-2v-4h-2zM11 16h2V6.83l3.59 3.58L18 9l-6-6-6 6 1.41 1.41L11 6.83V16z' },
    { group: 'navGroupDomains', id: 'fleet', icon: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z' },
    { group: 'navGroupDomains', id: 'fuel', icon: 'M19.77 7.23l.01-.01-3.72-3.72L15 4.56l2.11 2.11c-.94.36-1.61 1.26-1.61 2.33a2.5 2.5 0 002.5 2.5c.36 0 .69-.08 1-.21v7.21c0 .55-.45 1-1 1s-1-.45-1-1V14a2 2 0 00-2-2h-1V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16h10v-7.5h1.5v5a2.5 2.5 0 005 0V9c0-.69-.28-1.32-.73-1.77zM12 10H6V5h6v5z' },
    { group: 'navGroupDomains', id: 'tracking', icon: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z' },
    { group: 'navGroupDomains', id: 'maintenance', icon: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z' },
    { group: 'navGroupIntel', id: 'anomalies', icon: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z' },
    { group: 'navGroupIntel', id: 'ai_analyst', icon: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-9 10H7v-2h4v2zm6-3H7V7h10v2z' },
    { group: 'navGroupIntel', id: 'investigations', icon: 'M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z' },
    { group: 'navGroupIntel', id: 'reports', icon: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z' },
    { group: 'navGroupIntel', id: 'knowledge', icon: 'M12 2L1 7l11 5 9-4.09V17h2V7L12 2zm0 12.18L4.74 11 12 7.82 19.26 11 12 14.18zM5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z' },
    { group: 'navGroupIntel', id: 'admin', icon: 'M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 00.12-.61l-1.92-3.32a.49.49 0 00-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 00-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 00-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 00-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z' }
  ];

  function renderSidebar() {
    const I = window.SOIP_I18N;
    const S = window.SOIP_STATE;
    const navEl = document.getElementById('sidebar-nav');
    if (!navEl) return;

    const anomalyCount = S.state.summary && S.state.summary.kpis && S.state.summary.kpis.highPriorityCases > 0
      ? S.state.summary.kpis.highPriorityCases : 0;

    let html = '';
    let lastGroup = '';
    NAV_ITEMS.forEach(function(item) {
      if (item.group !== lastGroup) {
        html += '<div class="nav-section-label">' + I.escHtml(I.t(item.group)) + '</div>';
        lastGroup = item.group;
      }
      const active = S.state.currentRoute === item.id ? ' active' : '';
      const badge = item.id === 'anomalies' && anomalyCount > 0 ? '<span class="nav-badge">' + anomalyCount + '</span>' : '';
      html += '<button class="nav-item' + active + '" data-route="' + item.id + '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + item.icon + '"/></svg>' +
        '<span>' + I.escHtml(I.t('nav_' + item.id)) + '</span>' + badge +
      '</button>';
    });

    navEl.innerHTML = html;
    navEl.querySelectorAll('.nav-item').forEach(function(btn) {
      btn.onclick = function() {
        document.getElementById('sidebar').classList.remove('open');
        navigate(btn.dataset.route);
      };
    });

    // Brand & footer text (configurable from SOIP_I18N)
    document.getElementById('brand-title').textContent = I.t('brandTitle');
    document.getElementById('brand-sub').textContent = I.t('brandSub');
    const sess = S.state.session;
    if (sess && sess.user) {
      document.getElementById('sidebar-user').textContent = sess.user.email + ' (' + sess.user.role + ')';
      document.getElementById('sidebar-env').textContent = window.SOIP_API.isGasProduction()
        ? I.bi('متصل بالسحابة • Google Workspace', 'Cloud Connected • Google Workspace')
        : I.bi('محرك تحليل فوري عالي السرعة', 'Instant High-Speed Analytics Engine');
    }
  }

  function syncPeriodSelector(periods, activePeriod) {
    const I = window.SOIP_I18N;
    const S = window.SOIP_STATE;
    const sel = document.getElementById('period-selector');
    if (!sel) return;
    const opts = ['<option value="ALL">' + I.escHtml(I.t('periodAll')) + '</option>'].concat(
      (periods || []).map(function(p) {
        return '<option value="' + I.escHtml(p) + '"' + (S.state.selectedPeriod === p ? ' selected' : '') + '>' + I.escHtml(p) + '</option>';
      })
    );
    sel.innerHTML = opts.join('');
    if (S.state.selectedPeriod !== 'ALL' && periods && periods.indexOf(S.state.selectedPeriod) !== -1) {
      sel.value = S.state.selectedPeriod;
    }
  }

  async function navigate(routeId) {
    const I = window.SOIP_I18N;
    const S = window.SOIP_STATE;
    if (!window.SOIP_VIEWS || !window.SOIP_VIEWS[routeId]) routeId = 'executive';
    S.state.currentRoute = routeId;

    document.getElementById('page-title').textContent = I.t('nav_' + routeId);
    renderSidebar();

    const body = document.getElementById('workspace-body');
    body.innerHTML = '<div class="empty-state" style="padding:40px;">' + I.bi('جارٍ تحميل البيانات المعتمدة...', 'Loading validated operational data...') + '</div>';
    try {
      await window.SOIP_VIEWS[routeId](body);
      renderSidebar();
    } catch (err) {
      body.innerHTML = '<div class="coverage-bar mode-partial"><strong>Error:</strong> ' + I.escHtml(err.message || String(err)) + '</div>';
    }
  }

  async function refreshCurrentView() {
    await navigate(window.SOIP_STATE.state.currentRoute);
  }

  function updateTopbarLabels() {
    const I = window.SOIP_I18N;
    document.getElementById('lang-toggle-btn').textContent = I.t('languageToggle');
    document.getElementById('refresh-btn').textContent = I.t('refresh');
    document.title = I.t('brandTitle') + ' | ' + I.bi('السعودية للطاقة', 'Saudi Energy');
    const fb = document.getElementById('footer-brand');
    if (fb) fb.textContent = I.t('brandTitle') + ' • ' + I.bi('منظومة التحليل الاستباقي للأسطول', 'Proactive Fleet Intelligence System');
  }

  async function boot() {
    const I = window.SOIP_I18N;
    const S = window.SOIP_STATE;
    I.setLang('ar');
    updateTopbarLabels();

    document.getElementById('mobile-menu-btn').onclick = function() {
      document.getElementById('sidebar').classList.toggle('open');
    };
    document.getElementById('lang-toggle-btn').onclick = function() {
      I.setLang(I.getLang() === 'ar' ? 'en' : 'ar');
      updateTopbarLabels();
      refreshCurrentView();
    };
    document.getElementById('refresh-btn').onclick = refreshCurrentView;
    document.getElementById('period-selector').onchange = function(e) {
      S.state.selectedPeriod = e.target.value;
      refreshCurrentView();
    };

    try {
      S.state.session = await window.SOIP_API.call('auth.getSession', {});
      renderSidebar();
      await navigate('executive');
    } catch (err) {
      document.getElementById('workspace-body').innerHTML =
        '<div class="coverage-bar mode-partial"><strong>Authentication / Boot Error:</strong> ' + I.escHtml(err.message || String(err)) + '</div>';
    }
  }

  window.addEventListener('DOMContentLoaded', boot);
  return { navigate, refreshCurrentView, syncPeriodSelector };
})();
