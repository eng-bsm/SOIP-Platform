/**
 * SOIP | Bilingual Internationalization Engine (Arabic RTL Default + English LTR)
 */
window.SOIP_I18N = (function() {
  const DICT = {
    ar: {
      brandTitle: 'مركز التحليل الذكي للأسطول',
      brandSub: 'السعودية للطاقة • ذكاء العمليات',
      appName: 'مركز التحليل الذكي للأسطول',
      appShort: 'مركز التحليل الذكي للأسطول',
      awaitingData: 'بانتظار البيانات',
      awaitingDataDual: 'بانتظار البيانات | Awaiting Data',
      periodAll: 'جميع الفترات',
      runAnalysis: 'تشغيل التحليل الشامل',
      refresh: 'تحديث',
      languageToggle: 'English',
      // Navigation (12 Modules)
      navGroupCore: 'القيادة والبيانات',
      navGroupDomains: 'ذكاء المجالات التشغيلية',
      navGroupIntel: 'الذكاء والتحقيق والحوكمة',
      nav_executive: 'مركز القيادة التنفيذية',
      nav_data_center: 'مركز ذكاء البيانات والرفع',
      nav_fleet: 'ذكاء الأسطول',
      nav_fuel: 'ذكاء الوقود',
      nav_tracking: 'ذكاء التتبع والحركة',
      nav_maintenance: 'ذكاء الصيانة',
      nav_anomalies: 'مركز كشف الشذوذ',
      nav_ai_analyst: 'مساحة المحلل الذكي',
      nav_investigations: 'التحقيقات وإدارة الحالات',
      nav_reports: 'التقارير والرؤى',
      nav_knowledge: 'مركز المعرفة',
      nav_admin: 'إدارة النظام والحوكمة',
      // KPIs (10 Executive Indicators)
      kpi_totalFleet: 'إجمالي الأسطول',
      kpi_activeVehicles: 'المركبات النشطة',
      kpi_fuelConsumption: 'استهلاك الوقود (لتر)',
      kpi_distanceTravelled: 'المسافة المقطوعة (كم)',
      kpi_fuelEfficiency: 'كفاءة الوقود (لتر/100كم)',
      kpi_maintenanceActivity: 'أوامر الصيانة',
      kpi_detectedAnomalies: 'الشذوذ المكتشف',
      kpi_highPriorityCases: 'الحالات عالية الأولوية',
      kpi_openInvestigations: 'التحقيقات المفتوحة',
      kpi_dataQualityScore: 'مؤشر جودة البيانات',
      // Coverage modes
      mode_COMPLETE: 'تحليل مكتمل متعدد المصادر (SAP + WAIE + GPS)',
      mode_PARTIAL: 'تحليل جزئي — بعض المصادر غير متوفرة لهذه الفترة',
      mode_AWAITING_DATA: 'بانتظار رفع التقارير التشغيلية (SAP / واعي للوقود / التتبع GPS)',
      // Severities
      sev_CRITICAL: 'حرج',
      sev_HIGH: 'عالي',
      sev_MEDIUM: 'متوسط',
      sev_LOW: 'منخفض',
      // Case States
      case_Detected: 'مكتشف',
      case_PendingVerification: 'بانتظار التحقق',
      case_UnderInvestigation: 'قيد التحقيق',
      case_Confirmed: 'مؤكد',
      case_Dismissed: 'مستبعد',
      case_Closed: 'مغلق',
      // Actions
      uploadBtn: 'رفع وتحليل التقرير',
      inspectBtn: 'فحص البنية المسبق',
      openCase: 'فتح حالة تحقيق',
      aiExplain: 'تفسير بالذكاء الاصطناعي',
      exportCsv: 'تصدير Excel / CSV',
      exportPdf: 'طباعة / حفظ PDF',
      noDataTitle: 'بانتظار البيانات التشغيلية',
      noDataDesc: 'قم برفع تقارير SAP أو واعي للوقود أو التتبع GPS بشكل مستقل عبر مركز ذكاء البيانات لتفعيل التحليل الآلي.'
    },
    en: {
      brandTitle: 'Smart Fleet Intelligence Center',
      brandSub: 'Saudi Energy • Operations Analytics',
      appName: 'Smart Fleet Intelligence Center',
      appShort: 'Smart Fleet Intelligence Center',
      awaitingData: 'Awaiting Data',
      awaitingDataDual: 'بانتظار البيانات | Awaiting Data',
      periodAll: 'All Periods',
      runAnalysis: 'Run Full Analysis',
      refresh: 'Refresh',
      languageToggle: 'العربية',
      navGroupCore: 'Command & Ingestion',
      navGroupDomains: 'Operational Domains',
      navGroupIntel: 'Intelligence & Governance',
      nav_executive: 'Executive Command Center',
      nav_data_center: 'Data Intelligence Center',
      nav_fleet: 'Fleet Intelligence',
      nav_fuel: 'Fuel Intelligence',
      nav_tracking: 'Tracking Intelligence',
      nav_maintenance: 'Maintenance Intelligence',
      nav_anomalies: 'Anomaly Detection Center',
      nav_ai_analyst: 'AI Analyst Workspace',
      nav_investigations: 'Investigations & Cases',
      nav_reports: 'Reports & Insights',
      nav_knowledge: 'Knowledge Center',
      nav_admin: 'System Administration',
      kpi_totalFleet: 'Total Fleet',
      kpi_activeVehicles: 'Active Vehicles',
      kpi_fuelConsumption: 'Fuel Consumption (L)',
      kpi_distanceTravelled: 'Distance Travelled (km)',
      kpi_fuelEfficiency: 'Fuel Efficiency (L/100km)',
      kpi_maintenanceActivity: 'Maintenance Activity',
      kpi_detectedAnomalies: 'Detected Anomalies',
      kpi_highPriorityCases: 'High-Priority Cases',
      kpi_openInvestigations: 'Open Investigations',
      kpi_dataQualityScore: 'Data Quality Score',
      mode_COMPLETE: 'Complete Cross-Source Analysis (SAP + WAIE + GPS)',
      mode_PARTIAL: 'Partial Analysis — Some sources unavailable for this period',
      mode_AWAITING_DATA: 'Awaiting operational report uploads (SAP / WAIE Fuel / GPS Tracking)',
      sev_CRITICAL: 'Critical',
      sev_HIGH: 'High',
      sev_MEDIUM: 'Medium',
      sev_LOW: 'Low',
      case_Detected: 'Detected',
      case_PendingVerification: 'Pending Verification',
      case_UnderInvestigation: 'Under Investigation',
      case_Confirmed: 'Confirmed',
      case_Dismissed: 'Dismissed',
      case_Closed: 'Closed',
      uploadBtn: 'Upload & Analyze Report',
      inspectBtn: 'Inspect Schema First',
      openCase: 'Open Investigation Case',
      aiExplain: 'AI Interpret',
      exportCsv: 'Export Excel / CSV',
      exportPdf: 'Print / Save PDF',
      noDataTitle: 'Awaiting Operational Data',
      noDataDesc: 'Upload SAP, WAIE Fuel, or GPS Tracking reports independently in the Data Intelligence Center to start autonomous analysis.'
    }
  };

  let currentLang = 'ar';

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'ar';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  }

  function getLang() {
    return currentLang;
  }

  function t(key) {
    return (DICT[currentLang] && DICT[currentLang][key]) || (DICT.en && DICT.en[key]) || key;
  }

  function bi(arText, enText) {
    return currentLang === 'ar' ? (arText || enText || '') : (enText || arText || '');
  }

  function fmtNum(val, decimals) {
    if (val === null || val === undefined || val === '') return t('awaitingDataDual');
    const n = Number(val);
    if (isNaN(n)) return String(val);
    return n.toLocaleString('en-US', {
      minimumFractionDigits: decimals || 0,
      maximumFractionDigits: decimals !== undefined ? decimals : 1
    });
  }

  function escHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const RULE_LABELS = {
    F001: { ar: 'تعبئة وقود دون حركة مسجلة (F001)', en: 'Fuel Without GPS Movement (F001)' },
    F002: { ar: 'استهلاك وقود مرتفع عن المثيل (F002)', en: 'Excessive Peer Fuel Burn (F002)' },
    T001: { ar: 'انقطاع التتبع مع وجود وقود (T001)', en: 'GPS Disconnection With Fuel (T001)' },
    T002: { ar: 'تشغيل خارج الدوام والعطلات (T002)', en: 'After-Hours & Weekend Usage (T002)' },
    S001: { ar: 'نشاط لمركبة غير نشطة في ساب (S001)', en: 'Activity on Inactive SAP Asset (S001)' },
    M001: { ar: 'تكرار أعطال الصيانة (M001)', en: 'Repeated Maintenance Failures (M001)' },
    D001: { ar: 'تعارض اللوحة مع جهاز التتبع (D001)', en: 'Tracker-to-Plate Mismatch (D001)' },
    'STAT-MAD-IQR': { ar: 'شذوذ إحصائي في كفاءة الوقود (MAD/IQR)', en: 'Statistical Efficiency Outlier (MAD/IQR)' },
    'STAT-CORR': { ar: 'انحراف العلاقة بين الوقود والمسافة (OLS)', en: 'Fuel-Distance Regression Anomaly (OLS)' },
    'STAT-SHIFT': { ar: 'قفزة مفاجئة عن المتوسط التاريخي (Shift)', en: 'Historical Baseline Spike (Shift)' },
    'CROSS-MULTI': { ar: 'تقاطع مخاطر متعدد المصادر (مركّب)', en: 'Multi-Source Compound Risk' }
  };

  function ruleLabel(code) {
    const entry = RULE_LABELS[code];
    if (!entry) return String(code || '');
    return currentLang === 'ar' ? entry.ar : entry.en;
  }

  return { setLang, getLang, t, bi, ruleLabel, RULE_LABELS, fmtNum, escHtml };
})();
