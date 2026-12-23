/**
 * View 08: AI Analyst Workspace (مساحة المحلل الذكي — Gemini Layer D)
 * 6 Specialized Analytical Roles + Arabic/English natural language Q&A +
 * Strict 7-section evidence-grounded response format + transparent API state disclosure.
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.ai_analyst = async function(container) {
  const I = window.SOIP_I18N;
  const S = window.SOIP_STATE;

  const ROLES = [
    { id: 'AUTO', ar: 'توجيه ذكي تلقائي', en: 'Auto-Route Specialist', descAr: 'يختار المحلل المتخصص الأنسب للسؤال تلقائياً', descEn: 'Automatically selects the right specialist persona' },
    { id: 'EXECUTIVE', ar: 'محلل الذكاء التنفيذي', en: 'Executive Intelligence Analyst', descAr: 'ملخصات استراتيجية ومقارنة الأداء', descEn: 'Strategic executive summaries & comparisons' },
    { id: 'FUEL_INTELLIGENCE', ar: 'محلل ذكاء الوقود', en: 'Fuel Intelligence Analyst', descAr: 'الاستهلاك والكفاءة والتناقضات (F001/F002)', descEn: 'Fuel efficiency, burn rate & anomalies' },
    { id: 'FLEET_TRACKING', ar: 'محلل تتبع الأسطول', en: 'Fleet Tracking Analyst', descAr: 'الحركة والمسافات وانقطاع GPS (T001)', descEn: 'Distance, movement & GPS reliability' },
    { id: 'MAINTENANCE', ar: 'محلل الصيانة والأعطال', en: 'Maintenance Analyst', descAr: 'تكرار الأعطال وتكاليف الورش (M001)', descEn: 'Recurring defects & workshop spend' },
    { id: 'OPERATIONAL_RISK', ar: 'محلل المخاطر والتحقيق', en: 'Operational Risk Analyst', descAr: 'أولويات التحقيق وخطط التحقق الميداني', descEn: 'Risk prioritization & verification steps' },
    { id: 'DATA_QUALITY', ar: 'محلل جودة البيانات', en: 'Data Quality Analyst', descAr: 'اكتمال المصادر وتعارض المعرفات (D001)', descEn: 'Completeness, duplicates & identity conflicts' }
  ];

  const SAMPLE_PROMPTS = I.getLang() === 'ar'
    ? [
        'حلل جميع التقارير وابحث عن أي شيء غير منطقي.',
        'ما أبرز التناقضات بين الوقود وحركة المركبات؟',
        'ما الحالات التي تستحق التحقيق؟',
        'هل توجد مركبات تستهلك وقودًا أكثر من المركبات المشابهة؟',
        'ما الأنماط الجديدة التي اكتشفتها؟',
        'قارن أداء الأسطول خلال الفترات المتاحة وما فرص تحسين الكفاءة؟'
      ]
    : [
        'Analyze all uploaded reports and identify anything illogical or inconsistent.',
        'What are the top contradictions between fuel transactions and vehicle GPS movement?',
        'Which cases warrant immediate operational investigation?',
        'Are any vehicles consuming significantly more fuel than peer vehicles?',
        'Summarize fleet performance trends and operational efficiency opportunities.'
      ];

  function render() {
    const isBrowserMode = !window.SOIP_API.isGasProduction();
    const hasSessionKey = Boolean(window.SOIP_API.getSessionGeminiKey && window.SOIP_API.getSessionGeminiKey());
    const activeModel = window.SOIP_API.getSessionGeminiModel ? window.SOIP_API.getSessionGeminiModel() : 'gemini-3.5-flash-lite';

    container.innerHTML =
      '<div class="ai-chat-layout">' +
        // Left: 6 Specialist Analytical Roles
        '<div class="panel">' +
          '<div class="panel-header"><div class="panel-title">' + I.bi('الأدوار التحليلية المتخصصة', 'Specialized Analytical Roles') + '</div></div>' +
          '<div class="panel-body">' +
            ROLES.map(function(r) {
              const active = S.state.selectedAiRole === r.id ? ' active' : '';
              return '<button class="role-card' + active + '" data-role="' + r.id + '">' +
                '<div style="font-weight:700;font-size:13px;color:#001F5E;">' + I.escHtml(I.bi(r.ar, r.en)) + '</div>' +
                '<div style="font-size:11.5px;color:#66799E;">' + I.escHtml(I.bi(r.descAr, r.descEn)) + '</div>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>' +

        // Right: Conversational Evidence Workspace
        '<div class="panel">' +
          '<div class="panel-header">' +
            '<div>' +
              '<div class="panel-title">' + I.bi('مساحة المحلل الذكي المدعوم بالأدلة (Gemini Layer D)', 'Evidence-Grounded AI Analyst Workspace (Gemini Layer D)') + '</div>' +
              '<div class="panel-subtitle">' + I.bi('يسترجع المحلل ملخصات وأدلة معتمدة فقط — لا يرسل ملفات Excel كاملة ولا يختلق أرقاماً.', 'Retrieves minimized verified analytical evidence only — never sends raw workbooks or fabricates figures.') + '</div>' +
            '</div>' +
            (isBrowserMode
              ? '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                  '<span class="badge ' + (hasSessionKey ? 'badge-success' : 'badge-neutral') + '">' +
                    (hasSessionKey ? '✓ Gemini Live (' + I.escHtml(activeModel) + ')' : I.bi('وضع الأدلة الحتمي', 'Deterministic Mode')) +
                  '</span>' +
                  '<button class="btn btn-sm" id="ai-toggle-key-bar">' + (hasSessionKey ? I.bi('إعدادات المفتاح', 'Key Settings') : I.bi('⚡ ربط مفتاح Gemini', '⚡ Connect Gemini Key')) + '</button>' +
                '</div>'
              : '') +
          '</div>' +
          '<div class="panel-body">' +
            (isBrowserMode
              ? '<div id="ai-quick-key-bar" style="display:none;background:#f0f7ff;border:1px solid #b3d9ff;border-radius:14px;padding:12px 14px;margin-bottom:14px;">' +
                  '<div style="font-size:12px;color:#001F5E;font-weight:700;margin-bottom:6px;">' + I.bi('أدخل مفتاح Gemini API لتفعيل التحليل الذكي الحي في هذه الجلسة (آمن في متصفحك فقط):', 'Enter your Gemini API Key for live AI analysis in this browser session (never stored on GitHub):') + '</div>' +
                  '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
                    '<input id="ai-quick-key-input" type="password" class="input mono" style="flex:1;min-width:200px;" placeholder="AIzaSy..." value="' + I.escHtml(window.SOIP_API.getSessionGeminiKey()) + '" />' +
                    '<select id="ai-quick-model" class="select select-compact">' +
                      '<option value="gemini-3.5-flash-lite"' + (activeModel === 'gemini-3.5-flash-lite' ? ' selected' : '') + '>gemini-3.5-flash-lite (موصى به)</option>' +
                      '<option value="gemini-3.5-flash"' + (activeModel === 'gemini-3.5-flash' ? ' selected' : '') + '>gemini-3.5-flash</option>' +
                      '<option value="gemini-2.5-pro"' + (activeModel === 'gemini-2.5-pro' ? ' selected' : '') + '>gemini-2.5-pro</option>' +
                    '</select>' +
                    '<button class="btn btn-sm btn-primary" id="ai-quick-save-key">' + I.bi('تفعيل الآن', 'Enable Now') + '</button>' +
                    (hasSessionKey ? '<button class="btn btn-sm btn-danger" id="ai-quick-clear-key">' + I.bi('فصل', 'Disconnect') + '</button>' : '') +
                    '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="font-size:11.5px;color:#0066CC;font-weight:700;">' + I.bi('احصل على مفتاح ↗', 'Get Key ↗') + '</a>' +
                  '</div>' +
                '</div>'
              : '') +
            '<div class="chip-row">' +
              SAMPLE_PROMPTS.map(function(p) {
                return '<button class="prompt-chip" data-prompt="' + I.escHtml(p) + '">' + I.escHtml(p) + '</button>';
              }).join('') +
            '</div>' +

            '<div style="display:flex;gap:8px;margin-bottom:16px;">' +
              '<input id="ai-question-input" class="input" style="flex:1;" placeholder="' + I.bi('اطرح سؤالك التحليلي بالعربية أو الإنجليزية...', 'Ask an operational intelligence question in Arabic or English...') + '" />' +
              '<button id="ai-send-btn" class="btn btn-primary">' + I.bi('تحليل الآن', 'Analyze') + '</button>' +
            '</div>' +

            '<div id="ai-thread">' +
              (S.state.chatHistory.length === 0
                ? '<div class="empty-state" style="padding:32px 14px;">' +
                    '<h3>' + I.bi('جاهز للإجابة على استفساراتك التشغيلية', 'Ready for Operational Intelligence Queries') + '</h3>' +
                    '<p style="font-size:12.5px;">' + I.bi('اختر أحد الأسئلة الجاهزة أعلاه أو اكتب استفسارك. كل إجابة تتضمن 7 أقسام منهجية: الملخص التنفيذي، النتائج، الأدلة، التفسيرات، القيود، التوصيات، ومستوى الثقة.', 'Click a quick prompt above or type your question. Every response includes all 7 structured governance sections.') + '</p>' +
                  '</div>'
                : S.state.chatHistory.map(renderTurn).join('')) +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    container.querySelectorAll('.role-card').forEach(function(btn) {
      btn.onclick = function() {
        S.state.selectedAiRole = btn.dataset.role;
        render();
      };
    });

    container.querySelectorAll('.prompt-chip').forEach(function(chip) {
      chip.onclick = function() {
        document.getElementById('ai-question-input').value = chip.dataset.prompt;
        submitQuestion(chip.dataset.prompt);
      };
    });

    const inputEl = document.getElementById('ai-question-input');
    document.getElementById('ai-send-btn').onclick = function() { submitQuestion(inputEl.value); };
    inputEl.onkeydown = function(e) { if (e.key === 'Enter') submitQuestion(inputEl.value); };

    const toggleKeyBtn = document.getElementById('ai-toggle-key-bar');
    if (toggleKeyBtn) {
      toggleKeyBtn.onclick = function() {
        const bar = document.getElementById('ai-quick-key-bar');
        bar.style.display = bar.style.display === 'none' ? 'block' : 'none';
      };
    }
    const quickSave = document.getElementById('ai-quick-save-key');
    if (quickSave) {
      quickSave.onclick = async function() {
        const k = document.getElementById('ai-quick-key-input').value.trim();
        const m = document.getElementById('ai-quick-model').value;
        if (!k) { S.toast(I.bi('أدخل مفتاح Gemini API أولاً', 'Please enter a Gemini API key first'), 'warn'); return; }
        quickSave.disabled = true;
        quickSave.textContent = I.bi('جارٍ التحقق...', 'Verifying...');
        try {
          const testOut = await window.SOIP_API.testSessionGeminiKey(k, m);
          const finalModel = (testOut && testOut.model) || m;
          window.SOIP_API.setSessionGeminiKey(k, finalModel);
          S.toast(I.bi('✓ تم ربط Gemini Live بنجاح (' + finalModel + ')!', '✓ Gemini Live connected (' + finalModel + ')!'));
          render();
        } catch (err) {
          S.toast(I.bi('تعذر التحقق من المفتاح: ', 'Key verification failed: ') + (err.message || err), 'error');
          quickSave.disabled = false;
          quickSave.textContent = I.bi('تفعيل الآن', 'Enable Now');
        }
      };
    }
    const quickClear = document.getElementById('ai-quick-clear-key');
    if (quickClear) {
      quickClear.onclick = function() {
        window.SOIP_API.clearSessionGeminiKey();
        S.toast(I.bi('تم فصل مفتاح Gemini عن الجلسة.', 'Disconnected Gemini session key.'));
        render();
      };
    }
  }

  function renderTurn(turn) {
    const r = turn.result.response;
    const modeBadge = turn.result.mode === 'GEMINI_LIVE'
      ? '<span class="badge badge-success">Gemini Live: ' + I.escHtml(turn.result.model) + '</span>'
      : '<span class="badge badge-medium">' + I.bi('محرك الأدلة المحلي الحتمي', 'Deterministic Evidence Mode') + ' (' + I.escHtml(turn.result.apiStatus) + ')</span>';

    return '<div class="ai-response-block">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<div style="font-weight:700;color:#0B1F3A;">💬 ' + I.escHtml(turn.question) + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<span class="badge badge-navy">' + I.escHtml(I.bi(turn.result.role.name_ar, turn.result.role.name_en)) + '</span>' +
          modeBadge +
        '</div>' +
      '</div>' +

      '<div class="ai-section"><h4>1. ' + I.bi('الملخص التنفيذي', 'Executive Summary') + '</h4><p style="margin:0;font-size:13.5px;">' + I.escHtml(r.executiveSummary) + '</p></div>' +

      '<div class="ai-section"><h4>2. ' + I.bi('أبرز النتائج (حقائق مستخلصة)', 'Key Findings (Verified Facts)') + '</h4>' +
        (r.keyFindings && r.keyFindings.length ? '<ul>' + r.keyFindings.map(function(x) { return '<li>' + I.escHtml(x) + '</li>'; }).join('') + '</ul>' : '<p style="margin:0;color:#64748B;">—</p>') +
      '</div>' +

      '<div class="ai-section"><h4>3. ' + I.bi('الأدلة الداعمة ومراجع السجلات', 'Supporting Evidence & Record References') + '</h4>' +
        (r.supportingEvidence && r.supportingEvidence.length
          ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>' + I.bi('المرجع', 'Ref') + '</th><th>' + I.bi('المؤشر / العدد', 'Metric') + '</th><th>' + I.bi('التفاصيل', 'Detail') + '</th></tr></thead><tbody>' +
            r.supportingEvidence.map(function(ev, idx) {
              if (ev && typeof ev === 'object') {
                return '<tr><td class="mono"><strong>' + I.escHtml(ev.ref || ('EV-' + (idx + 1))) + '</strong></td><td class="mono">' + I.escHtml(ev.metric || '—') + '</td><td>' + I.escHtml(ev.detail || '') + '</td></tr>';
              }
              return '<tr><td class="mono"><strong>EV-' + (idx + 1) + '</strong></td><td class="mono">—</td><td>' + I.escHtml(String(ev || '')) + '</td></tr>';
            }).join('') + '</tbody></table></div>'
          : '<p style="margin:0;color:#64748B;">—</p>') +
      '</div>' +

      '<div class="grid-2" style="margin-top:12px;margin-bottom:0;">' +
        '<div class="ai-section" style="margin-top:0;"><h4>4. ' + I.bi('التفسيرات المحتملة (فرضيات متوازنة)', 'Possible Explanations (Hypotheses)') + '</h4>' +
          (r.possibleExplanations && r.possibleExplanations.length ? '<ul>' + r.possibleExplanations.map(function(x) { return '<li>' + I.escHtml(x) + '</li>'; }).join('') + '</ul>' : '<p>—</p>') +
        '</div>' +
        '<div class="ai-section" style="margin-top:0;"><h4>6. ' + I.bi('الإجراءات والتوصيات الموصى بها', 'Recommended Actions') + '</h4>' +
          (r.recommendedActions && r.recommendedActions.length ? '<ul>' + r.recommendedActions.map(function(x) { return '<li>' + I.escHtml(x) + '</li>'; }).join('') + '</ul>' : '<p>—</p>') +
        '</div>' +
      '</div>' +

      '<div class="grid-2" style="margin-top:10px;margin-bottom:0;">' +
        '<div class="ai-section" style="margin-top:0;"><h4>5. ' + I.bi('حدود وقيود البيانات', 'Data Limitations') + '</h4>' +
          (r.dataLimitations && r.dataLimitations.length ? '<ul>' + r.dataLimitations.map(function(x) { return '<li>' + I.escHtml(x) + '</li>'; }).join('') + '</ul>' : '<p>—</p>') +
        '</div>' +
        '<div class="ai-section" style="margin-top:0;"><h4>7. ' + I.bi('تقييم الثقة التحليلية', 'Confidence Assessment') + '</h4>' +
          '<div style="font-size:13px;">' + (r.confidenceAssessment && typeof r.confidenceAssessment === 'object'
            ? '<strong>' + I.escHtml(r.confidenceAssessment.level) + ' (' + I.escHtml(r.confidenceAssessment.score) + '%)</strong> — ' + I.escHtml(r.confidenceAssessment.rationale)
            : I.escHtml(String(r.confidenceAssessment || '—'))) + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  async function submitQuestion(qText) {
    const q = String(qText || '').trim();
    if (!q) return;
    const btn = document.getElementById('ai-send-btn');
    if (btn) btn.disabled = true;
    try {
      const period = S.state.selectedPeriod === 'ALL' ? null : S.state.selectedPeriod;
      const result = await window.SOIP_API.call('ai.askAnalyst', {
        question: q,
        role: S.state.selectedAiRole,
        period: period,
        lang: I.getLang()
      });
      S.state.chatHistory.unshift({ question: q, result: result });
      render();
    } catch (err) {
      S.toast(err.message, 'error');
      if (btn) btn.disabled = false;
    }
  }

  render();

  // If navigated from Anomaly Center "AI Interpret" button, execute immediately
  if (S.state.pendingAiPrompt) {
    const p = S.state.pendingAiPrompt;
    S.state.pendingAiPrompt = null;
    document.getElementById('ai-question-input').value = p;
    await submitQuestion(p);
  }
};
