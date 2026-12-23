/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 08: Multi-Layer Intelligence Engine (Layers A, B, C) & KPI Aggregation
 *
 * Layer A: Deterministic Operational Rules (F001, F002, T001, S001, M001, D001)
 * Layer B: Statistical Anomaly Detection (Modified Z-Score/MAD, Tukey IQR,
 *          Historical Baseline Shift, Fuel-Distance Regression Residual, Maintenance Spike)
 * Layer C: Cross-Source Operational Intelligence (Fuel+Tracking, Fuel+SAP,
 *          Tracking+Maintenance, Fuel+Tracking+Maintenance)
 *
 * GOVERNANCE: Never concludes theft or misconduct automatically.
 * Every finding cites underlying record IDs, numerical evidence, and balanced explanations.
 */

function soipRunAnalyticalEngine_(user, targetPeriod, options) {
  const cfg = soipGetRuntimeConfig_(false);
  const T = cfg.thresholds;
  const opts = options || {};

  const vehicles = soipReadTable_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER);
  const allFuel = soipReadTable_(SOIP_CONFIG.SHEETS.FUEL_TRANSACTIONS);
  const allTracking = soipReadTable_(SOIP_CONFIG.SHEETS.TRACKING_RECORDS);
  const allMaint = soipReadTable_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS);
  const identityRows = soipReadTable_(SOIP_CONFIG.SHEETS.IDENTITY_REGISTRY);
  const sources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);

  // Determine available periods if targetPeriod is not specified
  const availablePeriods = soipCollectAvailablePeriods_(allFuel, allTracking, allMaint, sources);
  const period = targetPeriod && targetPeriod !== 'ALL' ? targetPeriod : (availablePeriods[availablePeriods.length - 1] || 'UNKNOWN');

  if (period === 'UNKNOWN' && vehicles.length === 0) {
    return { period: 'UNKNOWN', analysisScope: 'PARTIAL', findingsCount: 0, findings: [] };
  }

  const periodFuel = allFuel.filter(function(r) { return period === 'UNKNOWN' || r.reporting_period === period; });
  const periodTracking = allTracking.filter(function(r) { return period === 'UNKNOWN' || r.reporting_period === period; });
  const periodMaint = allMaint.filter(function(r) { return period === 'UNKNOWN' || r.reporting_period === period; });

  const hasSap = vehicles.length > 0;
  const hasFuel = periodFuel.length > 0;
  const hasTracking = periodTracking.length > 0;
  const hasMaint = periodMaint.length > 0;
  const analysisScope = (hasSap && hasFuel && hasTracking) ? 'COMPLETE' : 'PARTIAL';

  const vehicleMap = {};
  vehicles.forEach(function(v) { vehicleMap[v.unified_vehicle_id] = v; });

  // Aggregate per vehicle for target period
  const fuelByVeh = soipAggregateFuelByVehicle_(periodFuel);
  const trackByVeh = soipAggregateTrackingByVehicle_(periodTracking);
  const maintByVeh = soipAggregateMaintByVehicle_(periodMaint);
  const allMaintByVeh = soipAggregateMaintByVehicle_(allMaint);

  // Historical baseline aggregation (all periods prior to current)
  const priorFuel = allFuel.filter(function(r) { return r.reporting_period && r.reporting_period < period; });
  const priorFuelByVehPeriod = soipAggregateFuelByVehicleAndPeriod_(priorFuel);

  const findings = [];
  const nowIso = new Date().toISOString();

  function pushFinding(f) {
    findings.push({
      finding_id: soipGenId_('FND'),
      rule_code: f.rule_code,
      layer: f.layer,
      unified_vehicle_id: f.unified_vehicle_id,
      reporting_period: period,
      detection_type: f.detection_type,
      detection_date: nowIso,
      title_ar: f.title_ar,
      title_en: f.title_en,
      evidence_json: JSON.stringify(f.evidence),
      severity: f.severity,
      data_confidence: Math.round(Math.max(10, Math.min(99, f.data_confidence))),
      possible_explanations_json: JSON.stringify(f.possible_explanations),
      recommended_action_json: JSON.stringify(f.recommended_action),
      analysis_scope: analysisScope,
      verification_status: 'UNREVIEWED'
    });
  }

  // =========================================================================
  // LAYER A: DETERMINISTIC OPERATIONAL RULES
  // =========================================================================

  // --- Rule F001: Fuel Without Recorded Movement ---
  if (hasFuel && hasTracking) {
    Object.keys(fuelByVeh).forEach(function(vid) {
      const fAgg = fuelByVeh[vid];
      const tAgg = trackByVeh[vid];
      const dist = tAgg ? tAgg.totalDistance : null;

      // Only trigger F001 when GPS telemetry was actually available (measured 0 km), not #N/A missing telemetry (which triggers T001)
      if (fAgg.totalLiters >= T.F001_MIN_FUEL_LITERS && dist !== null && dist <= T.F001_MAX_DISTANCE_KM && tAgg.avgGpsAvailability > 0) {
        const veh = vehicleMap[vid] || {};
        pushFinding({
          rule_code: 'F001',
          layer: 'LAYER_A_RULE',
          unified_vehicle_id: vid,
          detection_type: 'FUEL_TRACKING_CONFLICT',
          title_ar: 'تعبئة وقود دون حركة مسجلة في التتبع (' + (veh.fleet_number || veh.plate_number || vid) + ')',
          title_en: 'Fuel Consumption Without Recorded GPS Movement (' + (veh.fleet_number || veh.plate_number || vid) + ')',
          severity: fAgg.totalLiters >= 120 ? 'CRITICAL' : 'HIGH',
          data_confidence: tAgg.avgGpsAvailability >= 70 ? 91 : 74,
          evidence: {
            vehicle_id: vid,
            fleet_number: veh.fleet_number || '',
            plate_number: veh.plate_number || '',
            fuel_liters: Number(fAgg.totalLiters.toFixed(1)),
            fuel_cost: Number(fAgg.totalCost.toFixed(2)),
            fuel_transactions_count: fAgg.count,
            transaction_ids: fAgg.ids.slice(0, 10),
            recorded_distance_km: Number(dist.toFixed(1)),
            gps_availability_pct: Number(tAgg.avgGpsAvailability.toFixed(1)),
            tracking_record_ids: tAgg.ids.slice(0, 10)
          },
          possible_explanations: [
            { ar: 'عطل فني أو انقطاع في جهاز التتبع (GPS)', en: 'Tracking device malfunction or intermittent telemetry' },
            { ar: 'نقص في بيانات التتبع أو اختلاف حدود الفترة الزمنية للتقرير', en: 'Missing GPS data or reporting period boundary mismatch' },
            { ar: 'عدم تطابق ربط المركبة أو بطاقة الوقود بين النظامين', en: 'Incorrect vehicle or fuel-card identity mapping' },
            { ar: 'خطأ في قيد عملية الوقود أو استخدام مصرح لمولدات/معدات ثابتة', en: 'Fuel transaction entry error or authorized stationary equipment usage' },
            { ar: 'احتمال استخدام وقود غير مصرح به (يتطلب تحققاً ميدانياً قبل الاستنتاج)', en: 'Potential unauthorized fuel usage (requires field verification before conclusion)' }
          ],
          recommended_action: [
            { ar: 'التحقق من حالة جهاز التتبع وآخر قراءة لعداد المسافات (Odometer)', en: 'Verify GPS hardware health and cross-check physical odometer reading' },
            { ar: 'مراجعة فواتير محطة الوقود وتطابق بطاقة الوقود مع لوحة المركبة', en: 'Audit fuel station receipts and confirm fuel card assignment to vehicle plate' },
            { ar: 'مراجعة سجل التشغيل والمهام مع الإدارة المالكة للمركبة', en: 'Confirm operational dispatch logs with the owning department' }
          ]
        });
      }
    });
  }

  // --- Rule F002: Excessive Fuel Consumption vs Peer Group (Efficiency-Aware when GPS is available) ---
  if (hasFuel) {
    const peersByType = {};
    Object.keys(fuelByVeh).forEach(function(vid) {
      const vType = (vehicleMap[vid] && vehicleMap[vid].vehicle_type) || 'Unspecified';
      const tAgg = trackByVeh[vid];
      const dist = tAgg ? tAgg.totalDistance : null;
      const l100 = (dist !== null && dist >= 50) ? (fuelByVeh[vid].totalLiters / dist) * 100 : null;
      if (!peersByType[vType]) peersByType[vType] = [];
      peersByType[vType].push({ vid: vid, liters: fuelByVeh[vid].totalLiters, dist: dist, l100: l100 });
    });

    Object.keys(peersByType).forEach(function(vType) {
      const group = peersByType[vType];
      if (group.length < 3) return;
      const values = group.map(function(g) { return g.liters; });
      const med = soipMedian_(values);
      if (med <= 0) return;

      const validEffs = group.filter(function(g) { return g.l100 !== null; }).map(function(g) { return g.l100; });
      const medL100 = validEffs.length >= 3 ? soipMedian_(validEffs) : null;

      group.forEach(function(g) {
        const ratio = g.liters / med;
        const effRatio = (g.l100 !== null && medL100 && medL100 > 0) ? (g.l100 / medL100) : null;
        // When GPS distance is available, avoid flagging normal-efficiency high-mileage vehicles;
        // require efficiency >= 1.35x peer median L/100km (or fall back to raw liters when GPS is absent/zero).
        const efficiencyExcessive = (effRatio === null) ? true : (effRatio >= 1.35);

        if (ratio >= T.F002_PEER_MULTIPLIER && g.liters >= 100 && efficiencyExcessive) {
          const veh = vehicleMap[g.vid] || {};
          const lPer100 = g.l100 !== null ? Number(g.l100.toFixed(1)) : null;
          pushFinding({
            rule_code: 'F002',
            layer: 'LAYER_A_RULE',
            unified_vehicle_id: g.vid,
            detection_type: 'FUEL_EXCESSIVE',
            title_ar: 'استهلاك وقود مرتفع مقارنة بالمركبات المماثلة (' + (veh.fleet_number || veh.plate_number || g.vid) + ')',
            title_en: 'Excessive Fuel Consumption Relative to Peer Vehicles (' + (veh.fleet_number || veh.plate_number || g.vid) + ')',
            severity: (ratio >= 2.2 || (effRatio !== null && effRatio >= 2.2)) ? 'CRITICAL' : 'HIGH',
            data_confidence: hasTracking ? 91 : 76,
            evidence: {
              vehicle_id: g.vid,
              fleet_number: veh.fleet_number || '',
              vehicle_type: vType,
              fuel_liters: Number(g.liters.toFixed(1)),
              peer_median_liters: Number(med.toFixed(1)),
              peer_group_size: group.length,
              ratio_to_peer_median: Number(ratio.toFixed(2)),
              distance_km: g.dist !== null ? Number(g.dist.toFixed(1)) : null,
              liters_per_100km: lPer100,
              peer_median_l100: medL100 !== null ? Number(medL100.toFixed(1)) : null,
              transaction_ids: fuelByVeh[g.vid].ids.slice(0, 10)
            },
            possible_explanations: [
              { ar: 'مهام تشغيلية مكثفة أو ساعات عمل إضافية في طرق شاقة', en: 'Higher operational workload, longer routes, or heavy-duty terrain' },
              { ar: 'خلل ميكانيكي يرفع استهلاك الوقود (البخاخات، المحرك، ضغط الإطارات)', en: 'Mechanical inefficiency increasing burn rate (injectors, engine, tires)' },
              { ar: 'تصنيف خاطئ لفئة المركبة في السجل الرئيسي', en: 'Vehicle class miscategorized in SAP Fleet Master' },
              { ar: 'استخدام بطاقة الوقود لأكثر من مركبة أو تعبئة غير مبررة', en: 'Shared fuel card usage across vehicles or unexplained refueling' }
            ],
            recommended_action: [
              { ar: 'مقارنة الكفاءة (لتر/100كم) مع المسافة المقطوعة وفحص سجل الصيانة', en: 'Compare L/100km efficiency against distance and review maintenance history' },
              { ar: 'مراجعة تواتر وتوقيت عمليات التعبئة خلال الشهر', en: 'Inspect refueling frequency and timestamps for clustered fill-ups' }
            ]
          });
        }
      });
    });
  }

  // --- Rule T001: Tracking Disconnection While Operational Activity Exists ---
  if (hasFuel) {
    Object.keys(fuelByVeh).forEach(function(vid) {
      const fAgg = fuelByVeh[vid];
      const tAgg = trackByVeh[vid];
      const isMissingTracking = hasTracking && !tAgg;
      const isLowAvailability = tAgg && tAgg.avgGpsAvailability < T.T001_MIN_GPS_AVAILABILITY;

      if (fAgg.totalLiters > 0 && (isMissingTracking || isLowAvailability)) {
        const veh = vehicleMap[vid] || {};
        pushFinding({
          rule_code: 'T001',
          layer: 'LAYER_A_RULE',
          unified_vehicle_id: vid,
          detection_type: 'TRACKING_DISCONNECTION',
          title_ar: 'انقطاع أو ضعف بيانات التتبع رغم وجود نشاط وقود (' + (veh.plate_number || vid) + ')',
          title_en: 'GPS Tracking Disconnection Despite Active Fuel Usage (' + (veh.plate_number || vid) + ')',
          severity: isMissingTracking ? 'HIGH' : 'MEDIUM',
          data_confidence: 86,
          evidence: {
            vehicle_id: vid,
            plate_number: veh.plate_number || '',
            fuel_liters: Number(fAgg.totalLiters.toFixed(1)),
            fuel_transactions_count: fAgg.count,
            tracking_present: Boolean(tAgg),
            gps_availability_pct: tAgg ? Number(tAgg.avgGpsAvailability.toFixed(1)) : 0,
            last_communication: tAgg ? tAgg.lastCommunication : 'NONE'
          },
          possible_explanations: [
            { ar: 'تلف جهاز التتبع أو فصل مصدر الطاقة أو انتهاء شريحة الاتصال', en: 'GPS hardware fault, power disconnection, or expired SIM connectivity' },
            { ar: 'تشغيل المركبة في مناطق ضعيفة التغطية الخلوية', en: 'Vehicle operating in low cellular coverage zones' },
            { ar: 'عدم ربط معرف جهاز التتبع بسجل المركبة الصحيح', en: 'Unlinked GPS Device ID in Identity Mapping Registry' }
          ],
          recommended_action: [
            { ar: 'فحص جهاز التتبع فنياً وجدولة صيانة فورية لوحدة GPS', en: 'Schedule technical inspection of the GPS unit and SIM status' },
            { ar: 'التحقق من جدول ربط المعرفات للتأكد من عدم تغير رقم اللوحة أو الجهاز', en: 'Audit Identity Mapping Registry for unlinked device or plate updates' }
          ]
        });
      }
    });
  }

  // --- Rule T002: High After-Hours / Weekend Usage on Regular-Shift (Non-24H) Vehicle ---
  if (hasSap && hasTracking) {
    Object.keys(trackByVeh).forEach(function(vid) {
      const veh = vehicleMap[vid];
      if (!veh || veh.assignment_mode !== 'REGULAR') return;
      const tAgg = trackByVeh[vid];
      const offHoursKm = tAgg.afterHoursKm + tAgg.weekendKm;
      const ratio = tAgg.totalDistance > 0 ? offHoursKm / tAgg.totalDistance : 0;
      if (offHoursKm >= 500 && ratio >= 0.45) {
        pushFinding({
          rule_code: 'T002',
          layer: 'LAYER_A_RULE',
          unified_vehicle_id: vid,
          detection_type: 'OFF_HOURS_UTILIZATION',
          title_ar: 'تشغيل مرتفع خارج أوقات الدوام أو في عطلة نهاية الأسبوع لمركبة دوام رسمي (' + (veh.fleet_number || veh.plate_number || vid) + ')',
          title_en: 'Elevated After-Hours / Weekend Usage on Regular-Shift Vehicle (' + (veh.fleet_number || veh.plate_number || vid) + ')',
          severity: offHoursKm >= 1500 ? 'HIGH' : 'MEDIUM',
          data_confidence: 88,
          evidence: {
            vehicle_id: vid,
            fleet_number: veh.fleet_number || '',
            plate_number: veh.plate_number || '',
            department: veh.department || '',
            assignment_mode: veh.assignment_mode,
            total_distance_km: Number(tAgg.totalDistance.toFixed(1)),
            work_hours_km: Number(tAgg.workHoursKm.toFixed(1)),
            after_hours_km: Number(tAgg.afterHoursKm.toFixed(1)),
            weekend_km: Number(tAgg.weekendKm.toFixed(1)),
            off_hours_pct: Number((ratio * 100).toFixed(1))
          },
          possible_explanations: [
            { ar: 'مهام طوارئ أو نوبات عمل إضافية مصرح بها خارج الدوام الرسمي', en: 'Authorized emergency dispatch or overtime field operations' },
            { ar: 'عدم تحديث تصنيف تخصيص المركبة (24 ساعة) في نظام SAP', en: '24-hour assignment status not yet updated in SAP Fleet Master' },
            { ar: 'استخدام شخصي أو غير مصرح به خارج ساعات العمل (يتطلب مراجعة الإدارة المالكة)', en: 'Potential unauthorized off-hours usage (requires owning department verification)' }
          ],
          recommended_action: [
            { ar: 'التحقق مع الإدارة المالكة من وجود تكليفات خارج الدوام أو تصريح 24 ساعة', en: 'Confirm overtime dispatch logs or 24H authorization with owning department' },
            { ar: 'تحديث حقل التخصيص في SAP إذا كانت المركبة مخصصة لنوبات طوارئ مستمرة', en: 'Update SAP assignment classification if vehicle supports continuous shifts' }
          ]
        });
      }
    });
  }

  // --- Rule S001: Status Conflict (Inactive in SAP + Activity in Fuel/Tracking) ---
  if (hasSap && (hasFuel || hasTracking)) {
    vehicles.forEach(function(v) {
      if (v.operational_status !== 'INACTIVE' && v.operational_status !== 'DECOMMISSIONED') return;
      const vid = v.unified_vehicle_id;
      const fAgg = fuelByVeh[vid];
      const tAgg = trackByVeh[vid];
      if ((fAgg && fAgg.totalLiters > 0) || (tAgg && tAgg.totalDistance > 5)) {
        pushFinding({
          rule_code: 'S001',
          layer: 'LAYER_A_RULE',
          unified_vehicle_id: vid,
          detection_type: 'STATUS_CONFLICT',
          title_ar: 'تعارض حالة تشغيلية: مركبة غير نشطة في SAP ولها نشاط فعلي (' + (v.plate_number || vid) + ')',
          title_en: 'Operational Status Conflict: Inactive in SAP With Recorded Activity (' + (v.plate_number || vid) + ')',
          severity: 'CRITICAL',
          data_confidence: 94,
          evidence: {
            vehicle_id: vid,
            plate_number: v.plate_number || '',
            sap_status: v.operational_status,
            department: v.department,
            fuel_liters: fAgg ? Number(fAgg.totalLiters.toFixed(1)) : 0,
            fuel_cost: fAgg ? Number(fAgg.totalCost.toFixed(2)) : 0,
            distance_km: tAgg ? Number(tAgg.totalDistance.toFixed(1)) : 0,
            transaction_ids: fAgg ? fAgg.ids.slice(0, 8) : []
          },
          possible_explanations: [
            { ar: 'تأخر تحديث حالة المركبة في نظام SAP بعد إعادتها للخدمة', en: 'Delayed status update in SAP after returning vehicle to active service' },
            { ar: 'نقل بطاقة الوقود أو جهاز التتبع لمركبة أخرى دون تحديث السجلات', en: 'Fuel card or GPS tracker reassigned to another vehicle without registry update' },
            { ar: 'تشغيل مركبة موقوفة دون اعتماد تشغيلي رسمي', en: 'Unauthorized operation of a suspended/decommissioned asset' }
          ],
          recommended_action: [
            { ar: 'التحقق من الحالة الفعلية للمركبة مع إدارة الأسطول وتحديث SAP فوراً', en: 'Confirm physical asset status with Fleet Operations and reconcile SAP record' },
            { ar: 'إيقاف بطاقة الوقود مؤقتاً إذا ثبت خروج المركبة من الخدمة', en: 'Suspend associated fuel card if vehicle is confirmed out of service' }
          ]
        });
      }
    });
  }

  // --- Rule M001: Repeated Maintenance (Similar Failures in Short Window) ---
  if (allMaint.length > 0) {
    Object.keys(allMaintByVeh).forEach(function(vid) {
      const records = allMaintByVeh[vid].records;
      const byCat = {};
      records.forEach(function(r) {
        const c = r.failure_category || 'GENERAL';
        if (!byCat[c]) byCat[c] = [];
        byCat[c].push(r);
      });

      Object.keys(byCat).forEach(function(cat) {
        const list = byCat[cat].sort(function(a, b) {
          return String(a.maintenance_date).localeCompare(String(b.maintenance_date));
        });
        if (list.length < T.M001_REPEAT_COUNT) return;

        // Check sliding window
        for (let i = 0; i <= list.length - T.M001_REPEAT_COUNT; i++) {
          const dStart = soipParseDate_(list[i].maintenance_date);
          const dEnd = soipParseDate_(list[i + T.M001_REPEAT_COUNT - 1].maintenance_date);
          if (!dStart || !dEnd) continue;
          const spanDays = Math.round((dEnd.getTime() - dStart.getTime()) / (1000 * 60 * 60 * 24));
          if (spanDays <= T.M001_WINDOW_DAYS) {
            const veh = vehicleMap[vid] || {};
            const totalCost = list.reduce(function(acc, r) { return acc + (Number(r.cost) || 0); }, 0);
            pushFinding({
              rule_code: 'M001',
              layer: 'LAYER_A_RULE',
              unified_vehicle_id: vid,
              detection_type: 'REPEATED_MAINTENANCE',
              title_ar: 'تكرار صيانة لنفس العطل (' + cat + ') خلال فترة قصيرة (' + (veh.plate_number || vid) + ')',
              title_en: 'Repeated ' + cat + ' Maintenance Failures Within ' + spanDays + ' Days (' + (veh.plate_number || vid) + ')',
              severity: list.length >= 4 ? 'HIGH' : 'MEDIUM',
              data_confidence: 90,
              evidence: {
                vehicle_id: vid,
                plate_number: veh.plate_number || '',
                failure_category: cat,
                occurrences: list.length,
                span_days: spanDays,
                total_cost: Number(totalCost.toFixed(2)),
                work_orders: list.map(function(x) { return x.work_order; })
              },
              possible_explanations: [
                { ar: 'عدم معالجة السبب الجذري للعطل في الإصلاحات السابقة', en: 'Root mechanical cause not resolved during prior workshop visits' },
                { ar: 'جودة قطع الغيار أو ضعف تنفيذ أعمال الصيانة', en: 'Substandard replacement parts or repair workmanship' },
                { ar: 'إساءة استخدام المركبة أو تجاوز الحمولة التشغيلية المقررة', en: 'Harsh driving behavior or operating beyond rated capacity' },
                { ar: 'ازدواجية فتح أوامر عمل لنفس العطل في النظام', en: 'Duplicate work order issuance for the same ongoing defect' }
              ],
              recommended_action: [
                { ar: 'إجراء فحص فني شامل للسبب الجذري ومراجعة ضمان الورشة', en: 'Conduct root-cause engineering inspection and audit workshop warranty' },
                { ar: 'تقييم الجدوى الاقتصادية لإحلال المركبة مقابل استمرار إصلاحها', en: 'Evaluate repair-vs-replace lifecycle cost threshold' }
              ]
            });
            break;
          }
        }
      });
    });
  }

  // --- Rule D001: Identity Conflict ---
  const conflictMappings = identityRows.filter(function(m) { return m.status === 'CONFLICT'; });
  const reportedConflictKeys = {};
  conflictMappings.forEach(function(cm) {
    const cKey = cm.identifier_type + '::' + cm.identifier_value;
    if (reportedConflictKeys[cKey]) return;
    reportedConflictKeys[cKey] = true;
    const related = identityRows.filter(function(m) {
      return m.identifier_type === cm.identifier_type && m.identifier_value === cm.identifier_value && m.status !== 'REVOKED';
    });
    const vehIds = [];
    related.forEach(function(r) {
      if (vehIds.indexOf(r.unified_vehicle_id) === -1) vehIds.push(r.unified_vehicle_id);
    });
    pushFinding({
      rule_code: 'D001',
      layer: 'LAYER_A_RULE',
      unified_vehicle_id: cm.unified_vehicle_id,
      detection_type: 'IDENTITY_CONFLICT',
      title_ar: 'تعارض معرف مركبة: ' + cm.identifier_type + ' (' + cm.raw_value + ') مرتبط بسجلات متعددة',
      title_en: 'Vehicle Identity Conflict: ' + cm.identifier_type + ' (' + cm.raw_value + ') Linked to Multiple Vehicles',
      severity: 'HIGH',
      data_confidence: 95,
      evidence: {
        identifier_type: cm.identifier_type,
        identifier_value: cm.raw_value,
        conflicting_vehicle_ids: vehIds,
        mapping_ids: related.map(function(r) { return r.mapping_id; }),
        sources: related.map(function(r) { return r.source_system; })
      },
      possible_explanations: [
        { ar: 'إعادة تخصيص بطاقة وقود أو جهاز تتبع دون تحديث تاريخ الانتهاء', en: 'Fuel card or GPS unit reassigned without recording effective end date' },
        { ar: 'خطأ إدخال في رقم اللوحة أو رقم المعدة بأحد الأنظمة المصدرية', en: 'Data entry typo in plate or equipment number in one source system' }
      ],
      recommended_action: [
        { ar: 'مراجعة سجل ربط المعرفات في إدارة النظام واعتماد الربط الصحيح', en: 'Review Identity Mapping Registry in System Administration and resolve active mapping' }
      ]
    });
  });

  // --- Rule D001 (Tracker Label vs Plate Mismatch in GPS) ---
  if (hasTracking) {
    const reportedLabelMismatch = {};
    periodTracking.forEach(function(tr) {
      const label = String(tr.tracker_label || '').trim();
      if (!label) return;
      const vid = tr.unified_vehicle_id;
      if (reportedLabelMismatch[vid]) return;
      // Skip 11-18 digit IMEI / hardware serial IDs
      const digitsOnly = label.replace(/\D/g, '');
      if (digitsOnly.length >= 11) return;
      // Extract 3-5 digit plate digits from tracker label (e.g. "5258 KTR" -> "5258")
      const labelDigitMatch = label.match(/\b(\d{3,5})\b/);
      if (!labelDigitMatch) return;
      const labelDigits = labelDigitMatch[1];

      const veh = vehicleMap[vid] || {};
      const knownDigits = [veh.plate_number, veh.plate_number_ar, veh.fleet_number]
        .map(function(x) { return String(x || '').replace(/[\u0660-\u0669]/g, function(d) { return String(d.charCodeAt(0) - 0x0660); }); })
        .join(' ');
      if (knownDigits && knownDigits.indexOf(labelDigits) === -1) {
        reportedLabelMismatch[vid] = true;
        pushFinding({
          rule_code: 'D001',
          layer: 'LAYER_A_RULE',
          unified_vehicle_id: vid,
          detection_type: 'TRACKER_PLATE_MISMATCH',
          title_ar: 'عدم تطابق رمز جهاز التتبع (' + label + ') مع لوحة المركبة (' + (veh.plate_number || veh.fleet_number || vid) + ')',
          title_en: 'GPS Tracker Label (' + label + ') Mismatches Vehicle Plate (' + (veh.plate_number || veh.fleet_number || vid) + ')',
          severity: 'HIGH',
          data_confidence: 92,
          evidence: {
            vehicle_id: vid,
            fleet_number: veh.fleet_number || '',
            plate_number: veh.plate_number || '',
            plate_number_ar: veh.plate_number_ar || '',
            gps_tracker_label: label,
            tracking_record_id: tr.record_id
          },
          possible_explanations: [
            { ar: 'نقل جهاز التتبع من مركبة أخرى دون تحديث اسم الجهاز في منصة التتبع', en: 'GPS unit transferred from another vehicle without updating tracker label' },
            { ar: 'خطأ في ربط رقم الأسطول بلوحة المركبة في تقرير التتبع', en: 'Fleet-to-plate mapping error in GPS tracking platform' }
          ],
          recommended_action: [
            { ar: 'التحقق من الرقم التسلسلي لجهاز التتبع المثبت فعلياً في المركبة ومطابقته مع اللوحة', en: 'Verify physical GPS tracker serial installed in vehicle and reconcile plate mapping' }
          ]
        });
      }
    });
  }

  // =========================================================================
  // LAYER B: STATISTICAL ANOMALY DETECTION (Non-AI Validated Math)
  // =========================================================================

  // --- B1: Robust Modified Z-Score (MAD) + Tukey IQR on Fuel Efficiency (L/100km) ---
  if (hasFuel && hasTracking) {
    const effPoints = [];
    Object.keys(fuelByVeh).forEach(function(vid) {
      const f = fuelByVeh[vid];
      const t = trackByVeh[vid];
      if (t && t.totalDistance >= 50 && f.totalLiters > 0) {
        const l100 = (f.totalLiters / t.totalDistance) * 100;
        effPoints.push({ vid: vid, liters: f.totalLiters, km: t.totalDistance, l100: l100 });
      }
    });

    if (effPoints.length >= 4) {
      const l100Vals = effPoints.map(function(p) { return p.l100; });
      const med = soipMedian_(l100Vals);
      const mad = soipMad_(l100Vals, med);
      const quartiles = soipQuartiles_(l100Vals);
      const upperFence = quartiles.q3 + (T.STAT_IQR_MULTIPLIER * quartiles.iqr);

      effPoints.forEach(function(pt) {
        const modZ = mad > 0 ? (0.6745 * (pt.l100 - med)) / mad : 0;
        if (modZ >= T.STAT_MODIFIED_Z || (quartiles.iqr > 0 && pt.l100 > upperFence && pt.l100 > med * 1.5)) {
          const veh = vehicleMap[pt.vid] || {};
          pushFinding({
            rule_code: 'STAT-MAD-IQR',
            layer: 'LAYER_B_STATISTICAL',
            unified_vehicle_id: pt.vid,
            detection_type: 'STATISTICAL_EFFICIENCY_OUTLIER',
            title_ar: 'شذوذ إحصائي في معدل استهلاك الوقود لكل 100 كم (' + (veh.plate_number || pt.vid) + ')',
            title_en: 'Statistical Fuel Efficiency Outlier (L/100km) via MAD/IQR (' + (veh.plate_number || pt.vid) + ')',
            severity: modZ >= 4.5 ? 'HIGH' : 'MEDIUM',
            data_confidence: 88,
            evidence: {
              method: 'Modified Z-Score (MAD) & Tukey IQR Fence',
              vehicle_id: pt.vid,
              liters_per_100km: Number(pt.l100.toFixed(2)),
              fleet_median_l100: Number(med.toFixed(2)),
              mad: Number(mad.toFixed(2)),
              modified_z_score: Number(modZ.toFixed(2)),
              tukey_upper_fence: Number(upperFence.toFixed(2)),
              fuel_liters: Number(pt.liters.toFixed(1)),
              distance_km: Number(pt.km.toFixed(1))
            },
            possible_explanations: [
              { ar: 'توقف مطول مع تشغيل المحرك (Idling) دون قطع مسافة مقابلة', en: 'Extended engine idling time without corresponding distance' },
              { ar: 'تسرب وقود أو خلل في منظومة الاحتراق', en: 'Fuel leak or combustion/drivetrain mechanical degradation' },
              { ar: 'نقص في قراءة المسافة المسجلة من GPS أو تعبئة غير متناسبة', en: 'Under-reported GPS mileage or disproportionate fuel transactions' }
            ],
            recommended_action: [
              { ar: 'فحص ساعات التشغيل المتوقف (Idle Hours) ومطابقة العداد الفعلي', en: 'Inspect engine idle hours and validate physical odometer against GPS' }
            ]
          });
        }
      });

      // --- B2: Fuel-vs-Distance Linear Regression Residual Analysis ---
      const reg = soipLinearRegression_(
        effPoints.map(function(p) { return p.km; }),
        effPoints.map(function(p) { return p.liters; })
      );
      if (reg && reg.residualStd > 0) {
        effPoints.forEach(function(pt) {
          const predicted = reg.slope * pt.km + reg.intercept;
          const residual = pt.liters - predicted;
          const zRes = residual / reg.residualStd;
          if (zRes >= 2.2 && residual >= 60) {
            const veh = vehicleMap[pt.vid] || {};
            pushFinding({
              rule_code: 'STAT-CORR',
              layer: 'LAYER_B_STATISTICAL',
              unified_vehicle_id: pt.vid,
              detection_type: 'STATISTICAL_CORRELATION_ANOMALY',
              title_ar: 'انحراف عن العلاقة الإحصائية المتوقعة بين المسافة والوقود (' + (veh.plate_number || pt.vid) + ')',
              title_en: 'Fuel-to-Distance Regression Residual Anomaly (' + (veh.plate_number || pt.vid) + ')',
              severity: zRes >= 3.0 ? 'HIGH' : 'MEDIUM',
              data_confidence: Math.round(70 + Math.abs(reg.r) * 25),
              evidence: {
                method: 'Ordinary Least Squares (Fuel ~ Distance)',
                pearson_r: Number(reg.r.toFixed(3)),
                actual_liters: Number(pt.liters.toFixed(1)),
                expected_liters: Number(Math.max(0, predicted).toFixed(1)),
                excess_residual_liters: Number(residual.toFixed(1)),
                residual_z_score: Number(zRes.toFixed(2)),
                distance_km: Number(pt.km.toFixed(1))
              },
              possible_explanations: [
                { ar: 'تباين طبيعي لمركبة ثقيلة ضمن أسطول مختلط', en: 'Heavy-duty asset class operating within a mixed-fleet regression' },
                { ar: 'استهلاك وقود غير مرتبط بالمسافة المسجلة', en: 'Fuel consumption decoupled from recorded distance travelled' }
              ],
              recommended_action: [
                { ar: 'التحقق من فئة المركبة ومطابقة فواتير الوقود مع مسار الحركة', en: 'Verify vehicle class and reconcile fuel receipts with trip logs' }
              ]
            });
          }
        });
      }
    }
  }

  // --- B3: Historical Baseline Shift (Period-over-Period Jump) ---
  if (hasFuel && Object.keys(priorFuelByVehPeriod).length > 0) {
    Object.keys(fuelByVeh).forEach(function(vid) {
      const histPeriods = priorFuelByVehPeriod[vid];
      if (!histPeriods) return;
      const histVals = Object.keys(histPeriods).map(function(p) { return histPeriods[p]; });
      if (histVals.length === 0) return;
      const baseline = soipMean_(histVals);
      const current = fuelByVeh[vid].totalLiters;
      if (baseline >= 40) {
        const pctChange = ((current - baseline) / baseline) * 100;
        if (pctChange >= T.STAT_SHIFT_PCT) {
          const veh = vehicleMap[vid] || {};
          pushFinding({
            rule_code: 'STAT-SHIFT',
            layer: 'LAYER_B_STATISTICAL',
            unified_vehicle_id: vid,
            detection_type: 'STATISTICAL_BASELINE_SHIFT',
            title_ar: 'قفزة مفاجئة في استهلاك الوقود بنسبة +' + Math.round(pctChange) + '% مقارنة بالمتوسط التاريخي (' + (veh.plate_number || vid) + ')',
            title_en: 'Sudden +' + Math.round(pctChange) + '% Fuel Spike vs Historical Baseline (' + (veh.plate_number || vid) + ')',
            severity: pctChange >= 85 ? 'HIGH' : 'MEDIUM',
            data_confidence: 87,
            evidence: {
              method: 'Historical Period-over-Period Baseline Shift',
              current_period: period,
              current_liters: Number(current.toFixed(1)),
              historical_baseline_liters: Number(baseline.toFixed(1)),
              prior_periods_count: histVals.length,
              pct_change: Number(pctChange.toFixed(1))
            },
            possible_explanations: [
              { ar: 'زيادة موسمية أو تكليف المركبة بمهام إضافية هذا الشهر', en: 'Seasonal demand or additional operational dispatch this period' },
              { ar: 'تغيير السائق أو تدهور مفاجئ في كفاءة المحرك', en: 'Driver reassignment or sudden mechanical efficiency drop' },
              { ar: 'عمليات تعبئة متكررة أو غير اعتيادية تتطلب مراجعة', en: 'Unusual refueling frequency requiring verification' }
            ],
            recommended_action: [
              { ar: 'مقارنة تغير المسافة المقطوعة خلال نفس الفترة التاريخية', en: 'Check whether distance travelled increased proportionally vs prior periods' }
            ]
          });
        }
      }
    });
  }

  // =========================================================================
  // LAYER C: CROSS-SOURCE COMPOUND INTELLIGENCE
  // =========================================================================
  const findingsByVeh = {};
  findings.forEach(function(f) {
    if (!findingsByVeh[f.unified_vehicle_id]) findingsByVeh[f.unified_vehicle_id] = [];
    findingsByVeh[f.unified_vehicle_id].push(f);
  });

  Object.keys(findingsByVeh).forEach(function(vid) {
    const vFindings = findingsByVeh[vid];
    const codes = vFindings.map(function(x) { return x.rule_code; });
    const hasFuelSignal = codes.some(function(c) { return c.indexOf('F00') === 0 || c.indexOf('STAT-') === 0; });
    const hasTrackSignal = codes.some(function(c) { return c === 'T001' || c === 'F001' || c === 'STAT-MAD-IQR' || c === 'STAT-CORR'; });
    const hasMaintSignal = codes.indexOf('M001') !== -1 || (maintByVeh[vid] && maintByVeh[vid].records.length >= 2);
    const hasSapSignal = codes.indexOf('S001') !== -1 || codes.indexOf('D001') !== -1;

    const convergingSources = [];
    if (hasFuelSignal) convergingSources.push('WAIE_FUEL');
    if (hasTrackSignal) convergingSources.push('GPS_TRACKING');
    if (hasMaintSignal) convergingSources.push('SAP_MAINTENANCE');
    if (hasSapSignal) convergingSources.push('SAP_FLEET');

    // Cross-Source Compound Signal: >= 3 distinct enterprise systems converging on the same vehicle
    if (convergingSources.length >= 3 && codes.length >= 2) {
      const veh = vehicleMap[vid] || {};
      pushFinding({
        rule_code: 'CROSS-MULTI',
        layer: 'LAYER_C_CROSS_SOURCE',
        unified_vehicle_id: vid,
        detection_type: 'CROSS_SOURCE_COMPOUND_RISK',
        title_ar: 'تقاطع مخاطر متعدد المصادر (' + convergingSources.join(' + ') + ') للمركبة ' + (veh.plate_number || vid),
        title_en: 'Multi-Source Converging Operational Risk (' + convergingSources.join(' + ') + ') for ' + (veh.plate_number || vid),
        severity: 'CRITICAL',
        data_confidence: 93,
        evidence: {
          vehicle_id: vid,
          plate_number: veh.plate_number || '',
          department: veh.department || '',
          converging_rules: codes,
          signals_count: convergingSources.length,
          sources_correlated: convergingSources
        },
        possible_explanations: [
          { ar: 'مركبة تعاني من مشكلة تشغيلية وإدارية مركبة (عطل متكرر + ضعف حوكمة تتبع/وقود)', en: 'Compounding operational and governance issue (mechanical + tracking/fuel controls)' },
          { ar: 'عدم مزامنة تحديثات الأنظمة الثلاثة بعد نقل أو إيقاف المركبة', en: 'Cross-system synchronization failure after asset transfer or suspension' }
        ],
        recommended_action: [
          { ar: 'فتح حالة تحقيق شاملة ذات أولوية قصوى ومراجعة ملف المركبة بالكامل', en: 'Open a High-Priority Investigation Case and audit full cross-system asset dossier' }
        ]
      });
    }
  });

  // Replace findings for this reporting period cleanly (idempotent re-analysis)
  soipReplaceMatchingRows_(
    SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS,
    function(existing) { return existing.reporting_period === period; },
    findings
  );

  return {
    period: period,
    analysisScope: analysisScope,
    findingsCount: findings.length,
    criticalCount: findings.filter(function(f) { return f.severity === 'CRITICAL'; }).length,
    highCount: findings.filter(function(f) { return f.severity === 'HIGH'; }).length,
    sourcesPresent: { sap: hasSap, fuel: hasFuel, tracking: hasTracking, maintenance: hasMaint }
  };
}

/**
 * Computes all 10 Executive Command Center KPIs & analytical series strictly from validated data.
 * NEVER invents figures. Returns awaitingData=true when source tables are empty.
 */
function soipBuildExecutiveSummary_(requestedPeriod) {
  const vehicles = soipReadTable_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER);
  const allFuel = soipReadTable_(SOIP_CONFIG.SHEETS.FUEL_TRANSACTIONS);
  const allTracking = soipReadTable_(SOIP_CONFIG.SHEETS.TRACKING_RECORDS);
  const allMaint = soipReadTable_(SOIP_CONFIG.SHEETS.MAINTENANCE_RECORDS);
  const allFindings = soipReadTable_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS);
  const allCases = soipReadTable_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES);
  const sources = soipReadTable_(SOIP_CONFIG.SHEETS.SOURCE_REGISTRY);

  const periods = soipCollectAvailablePeriods_(allFuel, allTracking, allMaint, sources);
  const period = (requestedPeriod && requestedPeriod !== 'ALL' && periods.indexOf(requestedPeriod) !== -1)
    ? requestedPeriod
    : (periods.length > 0 ? periods[periods.length - 1] : null);

  const validSources = sources.filter(function(s) {
    return s.processing_status !== SOIP_CONFIG.STATES.FAILED && s.processing_status !== SOIP_CONFIG.STATES.REQUIRES_REVIEW;
  });

  const hasAnyData = vehicles.length > 0 || allFuel.length > 0 || allTracking.length > 0 || allMaint.length > 0;

  const periodFuel = period ? allFuel.filter(function(r) { return r.reporting_period === period; }) : allFuel;
  const periodTracking = period ? allTracking.filter(function(r) { return r.reporting_period === period; }) : allTracking;
  const periodMaint = period ? allMaint.filter(function(r) { return r.reporting_period === period; }) : allMaint;
  const periodFindings = period ? allFindings.filter(function(r) { return r.reporting_period === period; }) : allFindings;

  const hasSap = vehicles.length > 0;
  const hasFuel = periodFuel.length > 0;
  const hasTracking = periodTracking.length > 0;
  const hasMaint = periodMaint.length > 0;

  const analysisMode = !hasAnyData
    ? 'AWAITING_DATA'
    : (hasSap && hasFuel && hasTracking ? 'COMPLETE' : 'PARTIAL');

  const limitations = [];
  if (!hasSap) limitations.push({ ar: 'سجل الأسطول الرئيسي (SAP) غير مرفوع بعد', en: 'SAP Fleet Master has not been uploaded yet' });
  if (!hasFuel) limitations.push({ ar: 'تقرير الوقود (WAIE) غير متوفر للفترة المحددة', en: 'WAIE Fuel report unavailable for selected period' });
  if (!hasTracking) limitations.push({ ar: 'تقرير التتبع (GPS) غير متوفر للفترة المحددة', en: 'GPS Tracking report unavailable for selected period' });
  if (!hasMaint) limitations.push({ ar: 'تقارير الصيانة غير متوفرة للفترة المحددة', en: 'Maintenance records unavailable for selected period' });

  // Calculate strict validated KPIs (null when source unavailable)
  const totalFleet = hasSap ? vehicles.length : null;
  const activeVehicles = hasSap
    ? vehicles.filter(function(v) { return v.operational_status === 'ACTIVE'; }).length
    : null;
  const totalFuelLiters = hasFuel
    ? Number(periodFuel.reduce(function(s, r) { return s + (Number(r.fuel_quantity) || 0); }, 0).toFixed(1))
    : null;
  const totalFuelCost = hasFuel
    ? Number(periodFuel.reduce(function(s, r) { return s + (Number(r.fuel_cost) || 0); }, 0).toFixed(2))
    : null;
  const totalDistanceKm = hasTracking
    ? Number(periodTracking.reduce(function(s, r) { return s + (Number(r.distance_km) || 0); }, 0).toFixed(1))
    : null;
  const fuelEfficiency = (hasFuel && hasTracking && totalDistanceKm > 0)
    ? Number(((totalFuelLiters / totalDistanceKm) * 100).toFixed(2)) // L / 100 km
    : null;
  const maintenanceActivity = hasMaint ? periodMaint.length : null;
  const maintenanceCost = hasMaint
    ? Number(periodMaint.reduce(function(s, r) { return s + (Number(r.cost) || 0); }, 0).toFixed(2))
    : null;
  const detectedAnomalies = hasAnyData ? periodFindings.length : null;
  const highPriorityCases = hasAnyData
    ? periodFindings.filter(function(f) { return f.severity === 'CRITICAL' || f.severity === 'HIGH'; }).length
    : null;
  const openInvestigations = hasAnyData
    ? allCases.filter(function(c) { return c.verification_status !== 'Closed' && c.verification_status !== 'Dismissed'; }).length
    : null;
  const dataQualityScore = validSources.length > 0
    ? Math.round(validSources.reduce(function(s, src) { return s + (Number(src.quality_score) || 0); }, 0) / validSources.length)
    : null;

  // Historical trends across all available periods
  const trends = periods.map(function(p) {
    const pf = allFuel.filter(function(r) { return r.reporting_period === p; });
    const pt = allTracking.filter(function(r) { return r.reporting_period === p; });
    const pm = allMaint.filter(function(r) { return r.reporting_period === p; });
    const pfnd = allFindings.filter(function(r) { return r.reporting_period === p; });
    const liters = pf.reduce(function(s, r) { return s + (Number(r.fuel_quantity) || 0); }, 0);
    const dist = pt.reduce(function(s, r) { return s + (Number(r.distance_km) || 0); }, 0);
    const activeSet = {};
    pt.forEach(function(r) { if ((Number(r.distance_km) || 0) > 0) activeSet[r.unified_vehicle_id] = true; });
    return {
      period: p,
      fuelLiters: Number(liters.toFixed(1)),
      distanceKm: Number(dist.toFixed(1)),
      efficiencyL100: dist > 0 ? Number(((liters / dist) * 100).toFixed(2)) : null,
      activeMovingVehicles: Object.keys(activeSet).length,
      maintenanceCount: pm.length,
      anomaliesCount: pfnd.length
    };
  });

  // Geographic / Zone distribution from Tracking
  const zoneMap = {};
  periodTracking.forEach(function(r) {
    const z = r.location_zone || 'Unspecified';
    if (!zoneMap[z]) zoneMap[z] = { zone: z, vehicles: {}, distanceKm: 0 };
    zoneMap[z].vehicles[r.unified_vehicle_id] = true;
    zoneMap[z].distanceKm += Number(r.distance_km) || 0;
  });
  const geographicDistribution = Object.keys(zoneMap).map(function(z) {
    return {
      zone: z,
      vehicleCount: Object.keys(zoneMap[z].vehicles).length,
      distanceKm: Number(zoneMap[z].distanceKm.toFixed(1))
    };
  }).sort(function(a, b) { return b.distanceKm - a.distanceKm; });

  // Anomaly Breakdown by Layer & Severity
  const anomalyByRule = {};
  const anomalyBySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  periodFindings.forEach(function(f) {
    anomalyByRule[f.rule_code] = (anomalyByRule[f.rule_code] || 0) + 1;
    if (anomalyBySeverity[f.severity] !== undefined) anomalyBySeverity[f.severity]++;
  });

  // Investigation Progress Breakdown
  const caseProgress = {};
  SOIP_CONFIG.CASE_STATES.forEach(function(st) { caseProgress[st] = 0; });
  allCases.forEach(function(c) {
    caseProgress[c.verification_status] = (caseProgress[c.verification_status] || 0) + 1;
  });

  return {
    awaitingData: !hasAnyData,
    analysisMode: analysisMode,
    coveragePeriod: period,
    availablePeriods: periods,
    sourcesPresent: { sap: hasSap, fuel: hasFuel, tracking: hasTracking, maintenance: hasMaint },
    limitations: limitations,
    kpis: {
      totalFleet: totalFleet,
      activeVehicles: activeVehicles,
      fuelConsumptionLiters: totalFuelLiters,
      fuelCost: totalFuelCost,
      distanceTravelledKm: totalDistanceKm,
      fuelEfficiencyL100: fuelEfficiency,
      maintenanceActivity: maintenanceActivity,
      maintenanceCost: maintenanceCost,
      detectedAnomalies: detectedAnomalies,
      highPriorityCases: highPriorityCases,
      openInvestigations: openInvestigations,
      dataQualityScore: dataQualityScore
    },
    trends: trends,
    geographicDistribution: geographicDistribution,
    anomalyByRule: anomalyByRule,
    anomalyBySeverity: anomalyBySeverity,
    caseProgress: caseProgress,
    topFindings: periodFindings
      .slice()
      .sort(function(a, b) { return soipSeverityWeight_(b.severity) - soipSeverityWeight_(a.severity); })
      .slice(0, 8)
  };
}

// =========================================================================
// STATISTICAL & AGGREGATION UTILITIES
// =========================================================================

function soipCollectAvailablePeriods_(fuel, tracking, maint, sources) {
  const set = {};
  const periodRe = /^20\d{2}-(0[1-9]|1[0-2])$/;
  function addIfValid(p) {
    const s = String(p || '').trim();
    if (periodRe.test(s)) set[s] = true;
  }
  fuel.forEach(function(r) { addIfValid(r.reporting_period); });
  tracking.forEach(function(r) { addIfValid(r.reporting_period); });
  maint.forEach(function(r) { addIfValid(r.reporting_period); });
  sources.forEach(function(s) {
    if (s.processing_status !== SOIP_CONFIG.STATES.FAILED) {
      addIfValid(s.reporting_period);
    }
  });
  return Object.keys(set).sort();
}

function soipAggregateFuelByVehicle_(rows) {
  const map = {};
  rows.forEach(function(r) {
    const vid = r.unified_vehicle_id;
    if (!map[vid]) map[vid] = { totalLiters: 0, totalCost: 0, count: 0, ids: [], stations: {} };
    map[vid].totalLiters += Number(r.fuel_quantity) || 0;
    map[vid].totalCost += Number(r.fuel_cost) || 0;
    map[vid].count++;
    map[vid].ids.push(r.transaction_id);
    if (r.fuel_station) map[vid].stations[r.fuel_station] = (map[vid].stations[r.fuel_station] || 0) + 1;
  });
  return map;
}

function soipAggregateFuelByVehicleAndPeriod_(rows) {
  const map = {};
  rows.forEach(function(r) {
    const vid = r.unified_vehicle_id;
    const p = r.reporting_period;
    if (!map[vid]) map[vid] = {};
    map[vid][p] = (map[vid][p] || 0) + (Number(r.fuel_quantity) || 0);
  });
  return map;
}

function soipAggregateTrackingByVehicle_(rows) {
  const map = {};
  rows.forEach(function(r) {
    const vid = r.unified_vehicle_id;
    if (!map[vid]) {
      map[vid] = {
        totalDistance: 0,
        workHoursKm: 0,
        afterHoursKm: 0,
        weekendKm: 0,
        availSum: 0,
        count: 0,
        ids: [],
        lastCommunication: '',
        trackerLabel: ''
      };
    }
    map[vid].totalDistance += Number(r.distance_km) || 0;
    map[vid].workHoursKm += Number(r.work_hours_km) || 0;
    map[vid].afterHoursKm += Number(r.after_hours_km) || 0;
    map[vid].weekendKm += Number(r.weekend_km) || 0;
    map[vid].availSum += Number(r.gps_availability) || 0;
    map[vid].count++;
    map[vid].ids.push(r.record_id);
    if (r.tracker_label && !map[vid].trackerLabel) map[vid].trackerLabel = r.tracker_label;
    if (r.last_communication && r.last_communication > map[vid].lastCommunication) {
      map[vid].lastCommunication = r.last_communication;
    }
  });
  Object.keys(map).forEach(function(vid) {
    map[vid].avgGpsAvailability = map[vid].count > 0 ? map[vid].availSum / map[vid].count : 0;
  });
  return map;
}

function soipAggregateMaintByVehicle_(rows) {
  const map = {};
  rows.forEach(function(r) {
    const vid = r.unified_vehicle_id;
    if (!map[vid]) map[vid] = { records: [], totalCost: 0 };
    map[vid].records.push(r);
    map[vid].totalCost += Number(r.cost) || 0;
  });
  return map;
}

function soipMean_(arr) {
  if (!arr.length) return 0;
  return arr.reduce(function(a, b) { return a + b; }, 0) / arr.length;
}

function soipMedian_(arr) {
  if (!arr.length) return 0;
  const s = arr.slice().sort(function(a, b) { return a - b; });
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function soipMad_(arr, med) {
  const devs = arr.map(function(v) { return Math.abs(v - med); });
  return soipMedian_(devs);
}

function soipQuartiles_(arr) {
  const s = arr.slice().sort(function(a, b) { return a - b; });
  const mid = Math.floor(s.length / 2);
  const lower = s.slice(0, mid);
  const upper = s.length % 2 === 0 ? s.slice(mid) : s.slice(mid + 1);
  const q1 = soipMedian_(lower);
  const q3 = soipMedian_(upper);
  return { q1: q1, q3: q3, iqr: q3 - q1 };
}

function soipLinearRegression_(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = soipMean_(xs);
  const my = soipMean_(ys);
  let num = 0, denX = 0, denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0) return null;
  const slope = num / denX;
  const intercept = my - slope * mx;
  const r = denY > 0 ? num / Math.sqrt(denX * denY) : 0;

  let sse = 0;
  for (let i = 0; i < n; i++) {
    const err = ys[i] - (slope * xs[i] + intercept);
    sse += err * err;
  }
  const residualStd = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  return { slope: slope, intercept: intercept, r: r, residualStd: residualStd };
}

function soipSeverityWeight_(sev) {
  if (sev === 'CRITICAL') return 4;
  if (sev === 'HIGH') return 3;
  if (sev === 'MEDIUM') return 2;
  return 1;
}
