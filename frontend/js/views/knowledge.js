/**
 * View 11: Knowledge Center (مركز المعرفة ومنهجيات التحليل)
 */
window.SOIP_VIEWS = window.SOIP_VIEWS || {};

window.SOIP_VIEWS.knowledge = async function(container) {
  const I = window.SOIP_I18N;
  const RULES = [
    { code: 'F001', layer: 'Layer A', ar: 'وقود دون حركة مسجلة', en: 'Fuel Without Recorded Movement', logic: 'Fuel >= 25L AND GPS Distance <= 2km in same period', noteAr: 'لا يستنتج سرقة تلقائياً؛ يعرض أعطال GPS وتباين الفترات والربط والاحتمال التشغيلي.', noteEn: 'Never auto-concludes theft; surfaces GPS faults, period mismatch, mapping error, and operational verification.' },
    { code: 'F002', layer: 'Layer A', ar: 'استهلاك وقود مرتفع عن الأقران', en: 'Excessive Fuel vs Peer Class', logic: 'Vehicle Fuel >= 1.65x Peer Class Median (min group n>=3)', noteAr: 'يقارن المركبة بوسيط فئتها (سيدان، دفع رباعي، شاحنة).', noteEn: 'Benchmarks each asset against same vehicle class median.' },
    { code: 'T001', layer: 'Layer A', ar: 'انقطاع أو ضعف التتبع', en: 'Tracking Disconnection', logic: 'Active Fuel Usage AND (Missing GPS OR Availability < 35%)', noteAr: 'يرصد فجوات تغطية أجهزة التتبع ويوجه لصيانة الجهاز.', noteEn: 'Detects telemetry blind spots while asset remains active.' },
    { code: 'S001', layer: 'Layer A', ar: 'تعارض الحالة التشغيلية', en: 'SAP Status Conflict', logic: 'SAP Status INACTIVE/DECOMMISSIONED AND (Fuel > 0 OR Dist > 5km)', noteAr: 'يرصد نشاطاً فعلياً لمركبات مسجلة كموقوفة في SAP.', noteEn: 'Flags operational activity on assets marked inactive in SAP.' },
    { code: 'M001', layer: 'Layer A', ar: 'تكرار الصيانة لنفس العطل', en: 'Repeated Maintenance Failure', logic: '>= 3 Work Orders of same failure subsystem within 60 days', noteAr: 'يكشف عدم معالجة السبب الجذري للأعطال المتكررة.', noteEn: 'Detects recurring mechanical defects requiring root-cause review.' },
    { code: 'D001', layer: 'Layer A', ar: 'تعارض معرفات المركبات', en: 'Vehicle Identity Conflict', logic: 'Same Plate/Equipment/FuelCard/GPS ID mapped to >1 Unified Vehicle ID', noteAr: 'يمنع الخلط بين المعرفات المختلفة ويحيلها لحوكمة السجل.', noteEn: 'Prevents conflating distinct keys across enterprise systems.' },
    { code: 'STAT-MAD-IQR', layer: 'Layer B', ar: 'شذوذ الكفاءة الإحصائي (MAD + IQR)', en: 'Statistical Efficiency Outlier (MAD/IQR)', logic: 'Modified Z-Score >= 3.0 OR L/100km > Q3 + 1.5*IQR', noteAr: 'طرق إحصائية مقاومة للقيم المتطرفة (Robust Non-Parametric).', noteEn: 'Outlier-resistant robust statistics computed deterministically.' },
    { code: 'STAT-CORR', layer: 'Layer B', ar: 'انحراف الانحدار (الوقود مقابل المسافة)', en: 'OLS Fuel-Distance Residual Anomaly', logic: 'OLS Residual Z-Score >= 2.2 AND Excess >= 60L', noteAr: 'يحسب خط الانحدار الخطي للأسطول ويكشف الانحرافات الموجبة.', noteEn: 'Linear regression residual modeling between distance and liters.' },
    { code: 'STAT-SHIFT', layer: 'Layer B', ar: 'قفزة تاريخية مفاجئة', en: 'Historical Baseline Shift', logic: 'Current Period Fuel >= +45% over Prior Historical Mean', noteAr: 'يقارن أداء المركبة الحالي بمتوسطها في الأشهر السابقة.', noteEn: 'Detects sudden month-over-month baseline regime changes.' },
    { code: 'CROSS-MULTI', layer: 'Layer C', ar: 'تقاطع مخاطر متعدد المصادر', en: 'Multi-Source Compound Risk', logic: '>= 3 independent system signals converging on same vehicle', noteAr: 'يدمج إشارات الوقود والتتبع و SAP والصيانة لتحديد الأولوية القصوى.', noteEn: 'Synthesizes converging multi-system signals into top-priority cases.' }
  ];

  container.innerHTML =
    '<div class="panel">' +
      '<div class="panel-header"><div class="panel-title">' + I.bi('كتالوج قواعد الذكاء التحليلي والطبقات الأربع (Layers A–D)', 'Multi-Layer Analytical Rules & Statistical Methodology Catalog') + '</div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr>' +
        '<th>Code</th><th>Layer</th><th>' + I.bi('القاعدة', 'Rule') + '</th><th>' + I.bi('المعادلة / المنطق', 'Logic / Threshold') + '</th><th>' + I.bi('منهجية الحوكمة', 'Governance Note') + '</th>' +
      '</tr></thead><tbody>' +
      RULES.map(function(r) {
        return '<tr>' +
          '<td class="mono"><strong>' + I.escHtml(r.code) + '</strong></td>' +
          '<td><span class="badge badge-navy">' + I.escHtml(r.layer) + '</span></td>' +
          '<td><strong>' + I.escHtml(I.bi(r.ar, r.en)) + '</strong></td>' +
          '<td class="mono" style="font-size:11.5px;">' + I.escHtml(r.logic) + '</td>' +
          '<td>' + I.escHtml(I.bi(r.noteAr, r.noteEn)) + '</td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>' +
    '</div>' +

    '<div class="grid-2">' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('مبادئ الحوكمة والأمن السيبراني في SOIP', 'SOIP Security & Analytical Governance Principles') + '</div></div>' +
        '<div class="panel-body" style="font-size:13px;">' +
          '<ul>' +
            '<li>' + I.bi('البيانات المرفوعة تُعامل كمدخلات غير موثوقة وتخضع لفحص حقن التعليمات (Prompt Injection) وصيغ Excel.', 'All uploaded spreadsheets are treated as untrusted input with prompt-injection & formula-injection sanitization.') + '</li>' +
            '<li>' + I.bi('مفتاح Gemini API يُحفظ حصراً في الخادم (ScriptProperties) ولا يظهر أبداً في الواجهة أو GitHub.', 'Gemini API keys reside strictly in server-side ScriptProperties and are never exposed to frontend or source control.') + '</li>' +
            '<li>' + I.bi('لا يُصنّف أي شذوذ إحصائي كمخالفة مؤكدة دون دورة تحقق بشرية رسمية وموثقة.', 'No statistical anomaly is ever auto-classified as a confirmed violation without formal human investigation.') + '</li>' +
            '<li>' + I.bi('قابلية التوسع: عند تجاوز حدود Apps Script (>25,000 صف أو >15MB)، يُفعّل مسار Google Cloud Run الموثق.', 'Scalability: Workloads exceeding Apps Script limits (>25k rows / >15MB) route via the documented Google Cloud Run backend.') + '</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><div class="panel-title">' + I.bi('خارطة مصادر البيانات المستقبلية القابلة للتوصيل', 'Extensible Future Data Sources Architecture') + '</div></div>' +
        '<div class="panel-body" style="font-size:13px;">' +
          '<ul>' +
            '<li><strong>Traffic Violations + GPS:</strong> ' + I.bi('مطابقة المخالفات المرورية مع موقع ووقت حركة المركبة.', 'Cross-validate traffic citations against GPS timestamp and zone.') + '</li>' +
            '<li><strong>Accidents + Maintenance:</strong> ' + I.bi('ربط الحوادث بأوامر الإصلاح وتكاليف التلفيات المتكررة.', 'Correlate accident reports with corrective workshop orders and costs.') + '</li>' +
            '<li><strong>Insurance + Vehicle History:</strong> ' + I.bi('مراقبة صلاحية التأمين والمركبات غير المغطاة النشطة.', 'Detect active vehicles operating with lapsed insurance policies.') + '</li>' +
            '<li><strong>Inspections & Facilities:</strong> ' + I.bi('دمج الفحص الدوري وتشغيل المرافق عبر محولات المصادر في إدارة النظام.', 'Plug in periodic inspections and facility assets via Admin Source Adapters.') + '</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +
    '</div>';
};
