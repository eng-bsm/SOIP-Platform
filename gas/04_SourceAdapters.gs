/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 04: Configurable Source Adapter System
 *
 * Tuned for real-world SAP Fleet Master exports (including 80+ column ERP extracts),
 * WAIE Fuel reports (both detailed transaction ledgers and 4-column period summaries),
 * Arabic/English GPS Tracking reports (with work/after-hours/weekend breakdown),
 * SAP Maintenance work orders, plus dynamic registration of future enterprise sources.
 */

const SOIP_DEFAULT_ADAPTERS = [
  {
    adapter_id: 'ADP-SAP-FLEET',
    source_system: 'SAP_FLEET',
    display_name_ar: 'سجل الأسطول الرئيسي (SAP)',
    display_name_en: 'SAP Fleet Master Registry',
    target_table: 'VehicleMaster',
    signature_keywords: [
      'equipment no', 'equipment number', 'curntusrstatus', 'fleet type', 'class desc',
      'equipment description', 'functional location', 'chassis no', 'isitimara', 'mvpi',
      'owned/leased', 'main work center', 'رقم المعدة', 'رقم الأسطول', 'نوع المركبة',
      'الإدارة', 'حالة المركبة', 'sap'
    ],
    field_aliases: {
      equipment_number: ['equipment no', 'equipment number', 'equipment_number', 'equipment_no', 'equip_id', 'eq_no', 'رقم المعدة', 'المعدة'],
      fleet_number: ['fleet no', 'fleet number', 'fleet_number', 'fleet_no', 'fleet_id', 'رقم الأسطول', 'الأسطول'],
      plate_number: ['plate no(en)', 'plate no (en)', 'plate number', 'plate_number', 'plate_no', 'license plate', 'plate', 'اللوحة بالانجليزي'],
      plate_number_ar: ['plate no(ar)', 'plate no (ar)', 'رقم اللوحة', 'اللوحة', 'لوحة المركبة'],
      vehicle_type: ['equipment description', 'class desc', 'vehicle type', 'vehicle_type', 'fleet type desc.', 'category', 'asset_class', 'نوع المركبة', 'الفئة'],
      manufacturer: ['manufacturer', 'make', 'الشركة المصنعة'],
      model: ['model no', 'model', 'vehicle_model', 'make_model', 'الموديل', 'الطراز'],
      make_year: ['make year', 'year', 'سنة الصنع'],
      department: ['address details 2', 'cost center description', 'department', 'dept', 'division', 'الإدارة', 'القسم'],
      location_name: ['functional location description', 'location description', 'location', 'الموقع'],
      operational_status: ['curntusrstatus', 'operational status', 'operational_status', 'employee status', 'system status', 'status', 'asset_status', 'الحالة التشغيلية', 'الحالة'],
      assignment_mode: ['room', '24-h assign.', 'assignment'],
      fuel_type: ['fuel type', 'نوع الوقود'],
      fuel_capacity: ['fuel capacity', 'fuel fillable capacity', 'سعة الخزان']
    },
    required_fields: [],
    relationships: ['WAIE_FUEL', 'GPS_TRACKING', 'SAP_MAINTENANCE']
  },
  {
    adapter_id: 'ADP-WAIE-FUEL',
    source_system: 'WAIE_FUEL',
    display_name_ar: 'نظام إدارة الوقود (واعي - WAIE)',
    display_name_en: 'WAIE Fuel Management System',
    target_table: 'FuelTransactions',
    signature_keywords: [
      'استهلاك الوقود (واعي)', 'استهلاك الوقود', 'واعي', 'fuel quantity', 'fuel cost',
      'fuel station', 'fuel card', 'waie', 'liters', 'الوقود', 'لتر', 'المحطة', 'بطاقة الوقود', 'تكلفة الوقود'
    ],
    field_aliases: {
      transaction_id: ['transaction id', 'transaction_id', 'txn_id', 'receipt_no', 'رقم العملية', 'رقم الفاتورة'],
      fleet_number: ['fleet no', 'fleet number', 'fleet_number', 'fleet_no', 'vehicle_id', 'رقم الأسطول', 'رقم المركبة'],
      plate_number: ['plate no(en)', 'plate no (en)', 'plate number', 'plate_number', 'plate_no', 'plate', 'vehicle_plate'],
      plate_number_ar: ['plate no(ar)', 'plate no (ar)', 'رقم اللوحة', 'اللوحة'],
      fuel_card_id: ['fuel card', 'fuel_card_id', 'card_id', 'card_no', 'بطاقة الوقود', 'رقم البطاقة'],
      transaction_date: ['transaction date', 'transaction_date', 'date', 'fuel_date', 'txn_date', 'تاريخ التعبئة', 'التاريخ'],
      fuel_quantity: ['استهلاك الوقود (واعي)', 'استهلاك الوقود', 'fuel quantity', 'fuel_quantity', 'liters', 'qty', 'quantity', 'volume', 'الكمية', 'كمية الوقود', 'اللتر'],
      fuel_cost: ['fuel cost', 'fuel_cost', 'cost', 'amount', 'total_amount', 'التكلفة', 'المبلغ', 'قيمة الوقود'],
      fuel_station: ['fuel station', 'fuel_station', 'station', 'station_name', 'المحطة', 'اسم المحطة'],
      odometer_reading: ['odometer', 'odometer_reading', 'km_reading', 'mileage', 'العداد', 'قراءة العداد']
    },
    // Transaction date is optional to support WAIE period summary exports!
    required_fields: ['fuel_quantity'],
    relationships: ['GPS_TRACKING', 'SAP_FLEET', 'SAP_MAINTENANCE']
  },
  {
    adapter_id: 'ADP-GPS-TRACKING',
    source_system: 'GPS_TRACKING',
    display_name_ar: 'نظام التتبع والملاحة (GPS)',
    display_name_en: 'Vehicle GPS & Tracking System',
    target_table: 'TrackingRecords',
    signature_keywords: [
      'المسافة الإجمالية', 'الأميال الأخيرة', 'وقت آخر اتصال', 'إحداثيات', 'أخر تحرك',
      'الاستخدام خلال أوقات العمل', 'الاستخدام خارج أوقات العمل', 'نهاية الأسبوع', 'نوع الاتصال',
      'gps', 'distance', 'tracking', 'movement', 'gps availability', 'المسافة', 'التتبع', 'الحركة'
    ],
    field_aliases: {
      fleet_number: ['fleet no', 'fleet number', 'fleet_number', 'fleet_no', 'vehicle_id', 'رقم الأسطول'],
      plate_number: ['plate no(en)', 'plate no (en)', 'plate number', 'plate_number', 'plate_no', 'plate', 'vehicle'],
      plate_number_ar: ['plate no(ar)', 'plate no (ar)', 'رقم اللوحة', 'اللوحة'],
      gps_device_id: ['device id', 'gps_device_id', 'tracker_id', 'imei', 'رقم الجهاز', 'معرف التتبع'],
      tracker_label: ['رمز المركبة', 'tracker label', 'vehicle label'],
      timestamp: ['تاريخ الانتهاء', 'اخر تحديث', 'تاريخ البدء', 'timestamp', 'date', 'report_date', 'period_date', 'التاريخ', 'الوقت'],
      distance_km: ['المسافة الإجمالية (كم)', 'المسافة الإجمالية', 'distance', 'distance_km', 'total_distance', 'km', 'kilometers', 'المسافة', 'الكيلومترات'],
      work_hours_km: ['الاستخدام خلال أوقات العمل (07:00 حتى 15:30) (كم)', 'الاستخدام خلال أوقات العمل'],
      after_hours_km: ['الاستخدام خارج أوقات العمل (15:30 حتى 07:00) (كم)', 'الاستخدام خارج أوقات العمل'],
      weekend_km: ['الاستخدام خلال إجازة نهاية الأسبوع (كم)', 'الاستخدام خلال إجازة نهاية الأسبوع'],
      odometer_km: ['الأميال الأخيرة (كم)', 'الأميال الأخيرة', 'odometer'],
      movement_status: ['حالة', 'movement status', 'movement_status', 'motion', 'status', 'حالة الحركة'],
      gps_availability: ['gps availability', 'gps_availability', 'uptime', 'signal_pct', 'نسبة التغطية', 'توفر الإشارة'],
      last_communication: ['وقت آخر اتصال', 'last communication', 'last_communication', 'last_ping', 'last_seen', 'آخر اتصال'],
      location_zone: ['المنطقة', 'location', 'location_zone', 'zone', 'region', 'city', 'الموقع']
    },
    required_fields: ['distance_km'],
    relationships: ['WAIE_FUEL', 'SAP_FLEET', 'SAP_MAINTENANCE']
  },
  {
    adapter_id: 'ADP-SAP-MAINT',
    source_system: 'SAP_MAINTENANCE',
    display_name_ar: 'أوامر الصيانة والأعطال (SAP)',
    display_name_en: 'Maintenance & Work Orders System',
    target_table: 'MaintenanceRecords',
    signature_keywords: ['work order', 'maintenance', 'failure', 'repair', 'workshop', 'أمر عمل', 'صيانة', 'عطل', 'وصف العطل', 'تكلفة الصيانة'],
    field_aliases: {
      work_order: ['work order', 'work_order', 'wo_number', 'order_id', 'أمر العمل', 'رقم أمر العمل'],
      equipment_number: ['equipment no', 'equipment number', 'equipment_number', 'equipment_no', 'رقم المعدة'],
      plate_number: ['plate no(en)', 'plate number', 'plate_number', 'plate_no', 'plate', 'رقم اللوحة'],
      fleet_number: ['fleet no', 'fleet number', 'fleet_number', 'fleet_no', 'رقم الأسطول'],
      maintenance_date: ['maintenance date', 'maintenance_date', 'order_date', 'date', 'تاريخ الصيانة', 'التاريخ'],
      maintenance_type: ['maintenance type', 'maintenance_type', 'type', 'order_type', 'نوع الصيانة'],
      failure_category: ['failure category', 'failure_category', 'subsystem', 'category', 'فئة العطل', 'النظام الفرعي'],
      failure_description: ['failure description', 'failure_description', 'description', 'problem', 'وصف العطل', 'التفاصيل'],
      maintenance_status: ['maintenance status', 'maintenance_status', 'status', 'حالة الصيانة', 'الحالة'],
      cost: ['cost', 'maintenance_cost', 'total_cost', 'amount', 'التكلفة', 'تكلفة الصيانة']
    },
    required_fields: ['maintenance_date', 'failure_description'],
    relationships: ['SAP_FLEET', 'GPS_TRACKING', 'WAIE_FUEL']
  }
];

function soipEnsureDefaultAdapters_() {
  const existing = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_ADAPTERS);
  // Refresh built-in adapters when schema version upgrades while preserving custom adapters
  const customOnly = existing.filter(function(r) {
    return !SOIP_DEFAULT_ADAPTERS.some(function(d) { return d.adapter_id === r.adapter_id; });
  });
  if (existing.length > 0) {
    const sap = existing.find(function(r) { return r.adapter_id === 'ADP-SAP-FLEET'; });
    if (sap && String(sap.signature_keywords_json || '').indexOf('curntusrstatus') !== -1) {
      return existing;
    }
  }

  const now = new Date().toISOString();
  const rows = SOIP_DEFAULT_ADAPTERS.map(function(a) {
    return {
      adapter_id: a.adapter_id,
      source_system: a.source_system,
      display_name_ar: a.display_name_ar,
      display_name_en: a.display_name_en,
      target_table: a.target_table,
      signature_keywords_json: JSON.stringify(a.signature_keywords),
      field_aliases_json: JSON.stringify(a.field_aliases),
      required_fields_json: JSON.stringify(a.required_fields),
      relationships_json: JSON.stringify(a.relationships),
      active: 'true',
      created_at: now
    };
  }).concat(customOnly);

  soipReplaceMatchingRows_(SOIP_CONFIG.SHEETS.SOURCE_ADAPTERS, function() { return true; }, rows);
  return rows;
}

function soipGetActiveAdapters_() {
  const raw = soipEnsureDefaultAdapters_();
  return raw
    .filter(function(r) { return String(r.active).toLowerCase() !== 'false'; })
    .map(function(r) {
      return {
        adapter_id: r.adapter_id,
        source_system: r.source_system,
        display_name_ar: r.display_name_ar,
        display_name_en: r.display_name_en,
        target_table: r.target_table,
        signature_keywords: JSON.parse(r.signature_keywords_json || '[]'),
        field_aliases: JSON.parse(r.field_aliases_json || '{}'),
        required_fields: JSON.parse(r.required_fields_json || '[]'),
        relationships: JSON.parse(r.relationships_json || '[]'),
        active: true
      };
    });
}

function soipRegisterSourceAdapter_(user, payload) {
  if (!payload || !payload.source_system || !payload.display_name_en) {
    throw soipSecurityError_('ERR_VALIDATION', 'source_system and display_name_en are required.');
  }
  const normalizedCode = String(payload.source_system).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const existing = soipGetActiveAdapters_();
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].source_system === normalizedCode) {
      throw soipSecurityError_('ERR_VALIDATION', 'Adapter "' + normalizedCode + '" already exists.');
    }
  }

  const row = {
    adapter_id: soipGenId_('ADP'),
    source_system: normalizedCode,
    display_name_ar: payload.display_name_ar || payload.display_name_en,
    display_name_en: payload.display_name_en,
    target_table: payload.target_table || 'VehicleMaster',
    signature_keywords_json: JSON.stringify(payload.signature_keywords || [normalizedCode.toLowerCase()]),
    field_aliases_json: JSON.stringify(payload.field_aliases || {}),
    required_fields_json: JSON.stringify(payload.required_fields || []),
    relationships_json: JSON.stringify(payload.relationships || ['SAP_FLEET', 'GPS_TRACKING']),
    active: 'true',
    created_at: new Date().toISOString()
  };

  soipAppendRows_(SOIP_CONFIG.SHEETS.SOURCE_ADAPTERS, [row]);
  soipWriteAuditLog_(user, 'ADAPTER_REGISTERED', 'SourceAdapters', row.adapter_id, 'SUCCESS', {
    source_system: normalizedCode
  });
  return row;
}
