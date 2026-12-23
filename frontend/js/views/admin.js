/**
 * View 12: System Administration & Governance (إدارة النظام والحوكمة)
 * Manages: RBAC Users, Identity Mapping Registry & D001 Conflict Resolution,
 * Configurable Source Adapters (Future Sources), Analytical Thresholds & Gemini/Retention Config,
 * and Immutable Security Audit Log.
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.admin = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;

  let activeTab = 'config';

  async function load() {
    const userRole = S.state.session && S.state.session.user ? S.state.session.user.role : 'VIEWER';
    const isAdmin = userRole === 'ADMIN';

    let tabContent = '';
    try {
      if (activeTab === 'config') {
        const cfg = await window.SOIP_API.call('admin.getConfig', {});
        const isBrowserMode = !window.SOIP_API.isGasProduction();
        const hasSessionKey = Boolean(window.SOIP_API.getSessionGeminiKey && window.SOIP_API.getSessionGeminiKey());
        const sessionModel = window.SOIP_API.getSessionGeminiModel ? window.SOIP_API.getSessionGeminiModel() : 'gemini-3.5-flash-lite';

        const sessionGeminiCard = isBrowserMode
          ? '<div class="panel" style="border-color:#b3d9ff;">' +
              '<div class="panel-header" style="background:linear-gradient(180deg,#ffffff 0%,#f0f7ff 100%);">' +
                '<div>' +
                  '<div class="panel-title">⚡ ' + I.bi('ربط Gemini AI المباشر للجلسة الحالية (آمن — لا يُحفظ في GitHub)', 'Live Session Gemini AI Connector (Secure — Browser Session Only)') + '</div>' +
                  '<div class="panel-subtitle">' + I.bi('يُحفظ المفتاح في ذاكرة الجلسة المؤقتة (sessionStorage) فقط ويُحذف فور إغلاق المتصفح. لا يُرسل إلا ملخصات الأدلة المعتمدة.', 'Stored strictly in temporary browser sessionStorage (cleared on tab close). Sends only minimized verified evidence.') + '</div>' +
                '</div>' +
                '<span class="badge ' + (hasSessionKey ? 'badge-success' : 'badge-neutral') + '">' +
                  (hasSessionKey ? I.bi('✓ متصل للجلسة (' + sessionModel + ')', '✓ Connected (' + sessionModel + ')') : I.bi('○ غير مربوط بعد', '○ Not Connected')) +
                '</span>' +
              '</div>' +
              '<div class="panel-body">' +
                '<div style="display:grid;grid-template-columns:1fr 200px;gap:10px;align-items:end;margin-bottom:10px;">' +
                  '<label style="font-size:12.5px;"><strong>' + I.bi('مفتاح Gemini API (احصل عليه من Google AI Studio)', 'Gemini API Key (from Google AI Studio)') + '</strong>' +
                    '<input id="session-gemini-key" type="password" class="input mono" style="width:100%;margin-top:4px;" placeholder="AIzaSy..." value="' + I.escHtml(window.SOIP_API.getSessionGeminiKey()) + '" />' +
                  '</label>' +
                  '<label style="font-size:12.5px;"><strong>' + I.bi('النموذج', 'Model') + '</strong>' +
                    '<select id="session-gemini-model" class="select" style="width:100%;margin-top:4px;">' +
                      '<option value="gemini-3.5-flash-lite"' + (sessionModel === 'gemini-3.5-flash-lite' ? ' selected' : '') + '>gemini-3.5-flash-lite (موصى به)</option>' +
                      '<option value="gemini-3.5-flash"' + (sessionModel === 'gemini-3.5-flash' ? ' selected' : '') + '>gemini-3.5-flash</option>' +
                      '<option value="gemini-2.5-pro"' + (sessionModel === 'gemini-2.5-pro' ? ' selected' : '') + '>gemini-2.5-pro</option>' +
                    '</select>' +
                  '</label>' +
                '</div>' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
                  '<button class="btn btn-primary" id="btn-save-session-gemini">' + I.bi('حفظ وتفعيل للجلسة', 'Save & Enable for Session') + '</button>' +
                  '<button class="btn" id="btn-test-session-gemini">' + I.bi('اختبار الاتصال الآن', 'Test Connection') + '</button>' +
                  (hasSessionKey ? '<button class="btn btn-danger" id="btn-clear-session-gemini">' + I.bi('مسح المفتاح', 'Clear Key') + '</button>' : '') +
                  '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="font-size:12px;color:#0066CC;font-weight:700;margin-inline-start:auto;">' + I.bi('إنشاء مفتاح مجاني من Google AI Studio ↗', 'Get API Key from Google AI Studio ↗') + '</a>' +
                '</div>' +
                '<div id="session-gemini-status" style="margin-top:8px;font-size:12px;"></div>' +
              '</div>' +
            '</div>'
          : '';

        tabContent =
          sessionGeminiCard +
          '<div class="grid-2">' +
            '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('إعدادات Gemini API والحوكمة السحابية', 'Gemini AI & Governance Configuration') + '</div></div><div class="panel-body">' +
              '<div class="evidence-grid">' +
                '<div class="evidence-kv">Gemini API Key<strong>' + (hasSessionKey ? '✓ Active (Browser Session)' : (cfg.geminiConfigured ? '✓ Configured (Server ScriptProperties)' : '○ Not Configured')) + '</strong></div>' +
                '<div class="evidence-kv">' + I.bi('وضع البيئة', 'Environment Mode') + '<strong class="mono">' + I.escHtml(cfg.environmentMode) + '</strong></div>' +
              '</div>' +
              '<div style="display:flex;flex-direction:column;gap:10px;margin-top:10px;">' +
                '<label style="font-size:12.5px;"><strong>' + I.bi('نموذج Gemini المعتمد', 'Gemini Model') + '</strong><input id="cfg-model" class="input" style="width:100%;margin-top:4px;" value="' + I.escHtml(cfg.geminiModel) + '" /></label>' +
                '<label style="font-size:12.5px;display:flex;align-items:center;gap:8px;"><input type="checkbox" id="cfg-approved"' + (cfg.geminiApprovedForData ? ' checked' : '') + ' /> ' + I.bi('موافقة الجهة التنظيمية على إرسال ملخصات الأدلة إلى Gemini API', 'Organizational authorization granted for sending minimized evidence to Gemini API') + '</label>' +
                '<label style="font-size:12.5px;"><strong>' + I.bi('رابط Cloud Run الاختياري (للملفات الضخمة >25k صف)', 'Optional Cloud Run Overflow URL (>25k rows)') + '</strong><input id="cfg-cloudrun" class="input" style="width:100%;margin-top:4px;" placeholder="https://soip-analytics-xxxx.run.app" value="' + I.escHtml(cfg.cloudRunEndpoint) + '" /></label>' +
                '<label style="font-size:12.5px;"><strong>' + I.bi('سياسة الاحتفاظ بالبيانات (بالأيام)', 'Data Retention Policy (Days)') + '</strong><input id="cfg-retention" type="number" class="input mono" style="width:140px;margin-top:4px;display:block;" value="' + I.escHtml(cfg.retentionDays) + '" /></label>' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">' +
                  '<button class="btn btn-primary" id="btn-save-cfg"' + (!isAdmin ? ' disabled' : '') + '>' + I.bi('حفظ الإعدادات', 'Save Configuration') + '</button>' +
                  '<button class="btn" id="btn-purge-old"' + (!isAdmin ? ' disabled' : '') + '>' + I.bi('تطبيق سياسة الاحتفاظ', 'Run Retention Purge') + '</button>' +
                  '<button class="btn btn-danger" id="btn-reset-synth"' + (!isAdmin ? ' disabled' : '') + '>' + I.bi('تصفير بيانات الاختبار الاصطناعية', 'Reset Synthetic Workspace') + '</button>' +
                '</div>' +
              '</div>' +
            '</div></div>' +

            '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('عتبات محرك الكشف التحليلي', 'Analytical Detection Thresholds') + '</div></div><div class="panel-body">' +
              '<div class="grid-2">' +
                '<label style="font-size:12px;">F001 Min Fuel (L)<input id="th-f001" type="number" class="input mono" style="width:100%;" value="' + cfg.thresholds.F001_MIN_FUEL_LITERS + '" /></label>' +
                '<label style="font-size:12px;">F002 Peer Ratio<input id="th-f002" type="number" step="0.05" class="input mono" style="width:100%;" value="' + cfg.thresholds.F002_PEER_MULTIPLIER + '" /></label>' +
                '<label style="font-size:12px;">T001 Min GPS %<input id="th-t001" type="number" class="input mono" style="width:100%;" value="' + cfg.thresholds.T001_MIN_GPS_AVAILABILITY + '" /></label>' +
                '<label style="font-size:12px;">M001 Repeat Count<input id="th-m001" type="number" class="input mono" style="width:100%;" value="' + cfg.thresholds.M001_REPEAT_COUNT + '" /></label>' +
                '<label style="font-size:12px;">STAT MAD Z-Score<input id="th-mad" type="number" step="0.1" class="input mono" style="width:100%;" value="' + cfg.thresholds.STAT_MODIFIED_Z + '" /></label>' +
                '<label style="font-size:12px;">STAT Baseline Shift %<input id="th-shift" type="number" class="input mono" style="width:100%;" value="' + cfg.thresholds.STAT_SHIFT_PCT + '" /></label>' +
              '</div>' +
            '</div></div>' +
          '</div>';
      } else if (activeTab === 'identity') {
        const idRes = await window.SOIP_API.call('identity.list', { page: 1, pageSize: 60 });
        const rows = idRes.items || [];
        tabContent =
          '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('سجل ربط معرفات المركبات وحل تعارضات D001', 'Vehicle Identity Mapping Registry & D001 Conflict Resolver') + '</div></div>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr>' +
            '<th>Mapping ID</th><th>Unified Vehicle</th><th>ID Type</th><th>Raw Value</th><th>Source</th><th>Conf.</th><th>Status</th><th>Action</th>' +
          '</tr></thead><tbody>' +
          (rows.length ? rows.map(function(m) {
            return '<tr>' +
              '<td class="mono">' + I.escHtml(m.mapping_id) + '</td>' +
              '<td class="mono"><strong>' + I.escHtml(m.unified_vehicle_id) + '</strong></td>' +
              '<td><span class="badge badge-neutral">' + I.escHtml(m.identifier_type) + '</span></td>' +
              '<td class="mono">' + I.escHtml(m.raw_value) + '</td>' +
              '<td>' + I.escHtml(m.source_system) + '</td>' +
              '<td class="mono">' + Math.round(Number(m.confidence) * 100) + '%</td>' +
              '<td>' + S.statusBadge(m.status) + '</td>' +
              '<td>' + (m.status === 'CONFLICT' || m.status === 'PROPOSED'
                ? '<button class="btn btn-sm btn-primary res-id-btn" data-mid="' + I.escHtml(m.mapping_id) + '" data-st="VERIFIED">✓ Verify</button> ' +
                  '<button class="btn btn-sm res-id-btn" data-mid="' + I.escHtml(m.mapping_id) + '" data-st="REVOKED">✕ Revoke</button>'
                : '—') + '</td>' +
            '</tr>';
          }).join('') : '<tr><td colspan="8" style="text-align:center;color:#64748B;">' + I.t('awaitingDataDual') + '</td></tr>') +
          '</tbody></table></div></div>';
      } else if (activeTab === 'adapters') {
        const adapters = await window.SOIP_API.call('adapters.list', {});
        tabContent =
          '<div class="grid-2">' +
            '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('محولات المصادر المسجلة', 'Registered Source Adapters') + '</div></div>' +
              '<div class="table-wrap"><table class="data-table"><thead><tr><th>Code</th><th>Name</th><th>Target Table</th><th>Relationships</th></tr></thead><tbody>' +
              adapters.map(function(a) {
                return '<tr><td class="mono"><strong>' + I.escHtml(a.source_system) + '</strong></td><td>' + I.escHtml(I.bi(a.display_name_ar, a.display_name_en)) + '</td><td class="mono">' + I.escHtml(a.target_table) + '</td><td class="mono" style="font-size:11px;">' + I.escHtml((a.relationships || []).join(', ')) + '</td></tr>';
              }).join('') + '</tbody></table></div></div>' +
            '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('تسجيل مصدر بيانات مستقبلي جديد', 'Register New Future Enterprise Source Adapter') + '</div></div><div class="panel-body">' +
              '<div style="display:flex;flex-direction:column;gap:9px;">' +
                '<input id="adp-code" class="input mono" placeholder="e.g. TRAFFIC_VIOLATIONS / ACCIDENTS / INSURANCE" />' +
                '<input id="adp-ar" class="input" placeholder="' + I.bi('الاسم بالعربية (مثل: المخالفات المرورية)', 'Arabic Display Name') + '" />' +
                '<input id="adp-en" class="input" placeholder="English Display Name (e.g. Traffic Violations System)" />' +
                '<input id="adp-kw" class="input" placeholder="' + I.bi('كلمات مفتاحية لاكتشاف الأعمدة (مفصولة بفاصلة)', 'Signature keywords (comma-separated)') + '" />' +
                '<button class="btn btn-primary" id="btn-add-adapter"' + (!isAdmin ? ' disabled' : '') + '>' + I.bi('تسجيل المحول وتفعيل التحليل', 'Register Adapter') + '</button>' +
              '</div>' +
            '</div></div>' +
          '</div>';
      } else if (activeTab === 'users') {
        const users = isAdmin ? await window.SOIP_API.call('admin.listUsers', {}) : [];
        tabContent =
          '<div class="grid-2">' +
            '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('دليل المستخدمين والصلاحيات (RBAC)', 'RBAC User Directory') + '</div></div>' +
              '<div class="table-wrap"><table class="data-table"><thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Dept</th><th>Status</th></tr></thead><tbody>' +
              users.map(function(u) {
                return '<tr><td class="mono">' + I.escHtml(u.email) + '</td><td>' + I.escHtml(u.display_name) + '</td><td><span class="badge badge-navy">' + I.escHtml(u.role) + '</span></td><td>' + I.escHtml(u.department) + '</td><td>' + S.statusBadge(String(u.active) !== 'false' ? 'ACTIVE' : 'INACTIVE') + '</td></tr>';
              }).join('') + '</tbody></table></div></div>' +
            '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('إضافة أو تعديل صلاحية مستخدم', 'Provision / Update User Role') + '</div></div><div class="panel-body">' +
              '<div style="display:flex;flex-direction:column;gap:9px;">' +
                '<input id="usr-email" class="input" placeholder="analyst@company.com" />' +
                '<input id="usr-name" class="input" placeholder="' + I.bi('الاسم الكامل', 'Display Name') + '" />' +
                '<select id="usr-role" class="select"><option value="LEAD_ANALYST">LEAD_ANALYST</option><option value="INVESTIGATOR">INVESTIGATOR</option><option value="EXECUTIVE">EXECUTIVE</option><option value="VIEWER">VIEWER</option><option value="ADMIN">ADMIN</option></select>' +
                '<input id="usr-dept" class="input" placeholder="' + I.bi('الإدارة', 'Department') + '" />' +
                '<button class="btn btn-primary" id="btn-save-user"' + (!isAdmin ? ' disabled' : '') + '>' + I.bi('حفظ المستخدم', 'Save User') + '</button>' +
              '</div>' +
            '</div></div>' +
          '</div>';
      } else if (activeTab === 'audit') {
        const aud = await window.SOIP_API.call('admin.getAuditLog', { page: 1, pageSize: 60 });
        const rows = aud.items || [];
        tabContent =
          '<div class="panel"><div class="panel-header"><div class="panel-title">' + I.bi('سجل التدقيق الأمني والتشغيلي (Immutable Audit Log)', 'Security & Operations Audit Log') + '</div></div>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Timestamp</th><th>Actor</th><th>Role</th><th>Action</th><th>Target</th><th>Outcome</th></tr></thead><tbody>' +
          rows.map(function(a) {
            return '<tr><td class="mono" style="font-size:11px;">' + I.escHtml(a.timestamp) + '</td><td class="mono">' + I.escHtml(a.actor_email) + '</td><td>' + I.escHtml(a.actor_role) + '</td><td class="mono"><strong>' + I.escHtml(a.action) + '</strong></td><td class="mono">' + I.escHtml(a.target_entity + ':' + a.target_id) + '</td><td>' + S.statusBadge(a.outcome) + '</td></tr>';
          }).join('') + '</tbody></table></div></div>';
      }
    } catch (err) {
      tabContent = '<div class="coverage-bar mode-partial">' + I.escHtml(err.message) + '</div>';
    }

    container.innerHTML =
      '<div class="tabs">' +
        '<button class="tab-btn' + (activeTab === 'config' ? ' active' : '') + '" data-tab="config">' + I.bi('الإعدادات والعتبات', 'Config & Thresholds') + '</button>' +
        '<button class="tab-btn' + (activeTab === 'identity' ? ' active' : '') + '" data-tab="identity">' + I.bi('سجل ربط المعرفات (D001)', 'Identity Registry') + '</button>' +
        '<button class="tab-btn' + (activeTab === 'adapters' ? ' active' : '') + '" data-tab="adapters">' + I.bi('محولات المصادر المستقبلية', 'Source Adapters') + '</button>' +
        '<button class="tab-btn' + (activeTab === 'users' ? ' active' : '') + '" data-tab="users">' + I.bi('المستخدمون والصلاحيات', 'RBAC Users') + '</button>' +
        '<button class="tab-btn' + (activeTab === 'audit' ? ' active' : '') + '" data-tab="audit">' + I.bi('سجل التدقيق الأمني', 'Audit Log') + '</button>' +
      '</div>' + tabContent;

    container.querySelectorAll('.tab-btn').forEach(function(b) {
      b.onclick = function() { activeTab = b.dataset.tab; load(); };
    });

    const saveSessionGeminiBtn = document.getElementById('btn-save-session-gemini');
    if (saveSessionGeminiBtn) saveSessionGeminiBtn.onclick = function() {
      const k = document.getElementById('session-gemini-key').value.trim();
      const m = document.getElementById('session-gemini-model').value;
      window.SOIP_API.setSessionGeminiKey(k, m);
      S.toast(k
        ? I.bi('تم تفعيل Gemini Live للجلسة الحالية بنجاح (' + m + ').', 'Gemini Live enabled for current session (' + m + ').')
        : I.bi('تم مسح مفتاح الجلسة.', 'Session key cleared.'));
      load();
    };
    const testSessionGeminiBtn = document.getElementById('btn-test-session-gemini');
    if (testSessionGeminiBtn) testSessionGeminiBtn.onclick = async function() {
      const st = document.getElementById('session-gemini-status');
      const k = document.getElementById('session-gemini-key').value.trim();
      const m = document.getElementById('session-gemini-model').value;
      st.style.color = '#0066CC';
      st.textContent = I.bi('جارٍ اختبار الاتصال المباشر مع Gemini API...', 'Testing live connection to Gemini API...');
      try {
        const testOut = await window.SOIP_API.testSessionGeminiKey(k, m);
        const finalModel = (testOut && testOut.model) || m;
        window.SOIP_API.setSessionGeminiKey(k, finalModel);
        st.style.color = '#047857';
        st.textContent = I.bi('✓ نجح الاتصال المباشر! Gemini Live جاهز الآن في مساحة المحلل الذكي (' + finalModel + ').', '✓ Connected! Gemini Live is ready in AI Analyst Workspace (' + finalModel + ').');
        S.toast(I.bi('تم الاتصال بـ Gemini API بنجاح (' + finalModel + ')!', 'Connected to Gemini API (' + finalModel + ')!'));
      } catch (err) {
        st.style.color = '#B91C1C';
        st.textContent = I.bi('فشل الاتصال: ', 'Connection failed: ') + (err.message || err);
      }
    };
    const clearSessionGeminiBtn = document.getElementById('btn-clear-session-gemini');
    if (clearSessionGeminiBtn) clearSessionGeminiBtn.onclick = function() {
      window.SOIP_API.clearSessionGeminiKey();
      S.toast(I.bi('تم مسح مفتاح Gemini من الجلسة.', 'Session Gemini key cleared.'));
      load();
    };

    const saveCfgBtn = document.getElementById('btn-save-cfg');
    if (saveCfgBtn) saveCfgBtn.onclick = async function() {
      try {
        await window.SOIP_API.call('admin.updateConfig', {
          geminiModel: document.getElementById('cfg-model').value.trim(),
          geminiApprovedForData: document.getElementById('cfg-approved').checked,
          cloudRunEndpoint: document.getElementById('cfg-cloudrun').value.trim(),
          retentionDays: Number(document.getElementById('cfg-retention').value || 365),
          thresholds: {
            F001_MIN_FUEL_LITERS: Number(document.getElementById('th-f001').value),
            F002_PEER_MULTIPLIER: Number(document.getElementById('th-f002').value),
            T001_MIN_GPS_AVAILABILITY: Number(document.getElementById('th-t001').value),
            M001_REPEAT_COUNT: Number(document.getElementById('th-m001').value),
            STAT_MODIFIED_Z: Number(document.getElementById('th-mad').value),
            STAT_SHIFT_PCT: Number(document.getElementById('th-shift').value)
          }
        });
        S.toast(I.bi('تم حفظ إعدادات النظام والعتبات التحليلية.', 'Configuration and thresholds saved.'));
      } catch (err) { S.toast(err.message, 'error'); }
    };

    const purgeBtn = document.getElementById('btn-purge-old');
    if (purgeBtn) purgeBtn.onclick = async function() {
      try {
        const res = await window.SOIP_API.call('admin.purgeExpiredData', {});
        S.toast(I.bi('تم تطبيق سياسة الاحتفاظ وحذف: ', 'Retention purge completed, removed rows: ') + res.purgedRows);
      } catch (err) { S.toast(err.message, 'error'); }
    };

    const resetBtn = document.getElementById('btn-reset-synth');
    if (resetBtn) resetBtn.onclick = async function() {
      try {
        await window.SOIP_API.call('admin.resetSyntheticWorkspace', {});
        S.state.chatHistory = [];
        S.toast(I.bi('تم تصفير بيانات الاختبار الاصطناعية. اللوحة الآن في وضع "بانتظار البيانات".', 'Synthetic workspace reset to Awaiting Data state.'));
        window.SOIP_APP.navigate('executive');
      } catch (err) { S.toast(err.message, 'error'); }
    };

    container.querySelectorAll('.res-id-btn').forEach(function(btn) {
      btn.onclick = async function() {
        try {
          await window.SOIP_API.call('identity.resolveConflict', { mapping_id: btn.dataset.mid, status: btn.dataset.st });
          S.toast(I.bi('تم تحديث حالة ربط المعرف بنجاح.', 'Identity mapping updated.'));
          load();
        } catch (err) { S.toast(err.message, 'error'); }
      };
    });

    const addAdpBtn = document.getElementById('btn-add-adapter');
    if (addAdpBtn) addAdpBtn.onclick = async function() {
      try {
        await window.SOIP_API.call('adapters.register', {
          source_system: document.getElementById('adp-code').value.trim(),
          display_name_ar: document.getElementById('adp-ar').value.trim(),
          display_name_en: document.getElementById('adp-en').value.trim(),
          signature_keywords: document.getElementById('adp-kw').value.split(',').map(function(s) { return s.trim(); }).filter(Boolean)
        });
        S.toast(I.bi('تم تسجيل محول المصدر الجديد بنجاح.', 'New source adapter registered.'));
        load();
      } catch (err) { S.toast(err.message, 'error'); }
    };

    const saveUsrBtn = document.getElementById('btn-save-user');
    if (saveUsrBtn) saveUsrBtn.onclick = async function() {
      try {
        await window.SOIP_API.call('admin.upsertUser', {
          email: document.getElementById('usr-email').value.trim(),
          display_name: document.getElementById('usr-name').value.trim(),
          role: document.getElementById('usr-role').value,
          department: document.getElementById('usr-dept').value.trim()
        });
        S.toast(I.bi('تم حفظ صلاحيات المستخدم بنجاح.', 'User role saved.'));
        load();
      } catch (err) { S.toast(err.message, 'error'); }
    };
  }

  await load();
};
