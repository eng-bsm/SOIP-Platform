/**
 * SOIP | Seamless Dual-Mode API Bridge + Flexible Live Gemini Intelligence Engine
 * - Inside Google Apps Script Web App: calls google.script.run.soipApiDispatch()
 * - On GitHub Pages / Local Browser: invokes gas/*.gs soipApiDispatch() in-browser
 *   and, when a session-only Gemini key is configured, feeds a query-aware aggregated
 *   analytics packet (departments, zones, vehicle classes, rule counts, top anomalies,
 *   and targeted entity matches) to Gemini so it can explain its methodology, generate
 *   live charts & exportable tables on demand, and craft creative strategic recommendations.
 */
window.SOIP_API = (function() {
  const SESSION_KEY_STORAGE = 'SOIP_SESSION_GEMINI_KEY';
  const SESSION_MODEL_STORAGE = 'SOIP_SESSION_GEMINI_MODEL';

  function isGasProduction() {
    return Boolean(window.google && window.google.script && window.google.script.run);
  }

  function getSessionGeminiKey() {
    try { return (sessionStorage.getItem(SESSION_KEY_STORAGE) || '').trim(); } catch (e) { return ''; }
  }

  function getSessionGeminiModel() {
    try { return (sessionStorage.getItem(SESSION_MODEL_STORAGE) || 'gemini-3.5-flash-lite').trim(); } catch (e) { return 'gemini-3.5-flash-lite'; }
  }

  function setSessionGeminiKey(key, model) {
    try {
      const cleanKey = String(key || '').trim();
      if (cleanKey) sessionStorage.setItem(SESSION_KEY_STORAGE, cleanKey);
      else sessionStorage.removeItem(SESSION_KEY_STORAGE);
      if (model) sessionStorage.setItem(SESSION_MODEL_STORAGE, String(model).trim());
    } catch (e) {}
  }

  function clearSessionGeminiKey() {
    try { sessionStorage.removeItem(SESSION_KEY_STORAGE); } catch (e) {}
  }

  /**
   * Builds a compact, query-aware verified analytical packet directly from the in-browser
   * operational tables so Gemini can produce accurate tables, charts, department rankings,
   * vehicle drilldowns, and ROI savings estimates without ever sending raw Excel files.
   */
  function buildRichQueryPacket(question, period, lang, baseResult) {
    let execSummary = null;
    try {
      const s = window.soipApiDispatch({ action: 'analytics.getExecutiveSummary', payload: { period: period || null }, meta: { lang: lang } });
      if (s && s.ok) execSummary = s.data;
    } catch (e) {}

    let fleetMod = null;
    try {
      const fm = window.soipApiDispatch({ action: 'analytics.getModuleData', payload: { module: 'fleet', period: period || null, page: 1, pageSize: 2000 }, meta: { lang: lang } });
      if (fm && fm.ok) fleetMod = fm.data;
    } catch (e) {}

    let allFindings = [];
    try {
      const fn = window.soipApiDispatch({ action: 'analytics.getFindings', payload: { period: period || null, page: 1, pageSize: 1000 }, meta: { lang: lang } });
      if (fn && fn.ok && fn.data && fn.data.items) allFindings = fn.data.items;
    } catch (e) {}

    const fleetItems = (fleetMod && fleetMod.table && fleetMod.table.items) ? fleetMod.table.items : [];
    const departments = (fleetMod && fleetMod.departmentBreakdown) ? fleetMod.departmentBreakdown.slice(0, 15).map(function(d) {
      return {
        department: d.department,
        vehicles: d.count,
        fuelLiters: Number((d.fuelLiters || 0).toFixed(1)),
        distanceKm: Number((d.distanceKm || 0).toFixed(1)),
        avgL100: d.distanceKm > 0 ? Number(((d.fuelLiters / d.distanceKm) * 100).toFixed(1)) : null
      };
    }) : [];

    // Aggregate by vehicle type/class
    const classMap = {};
    fleetItems.forEach(function(v) {
      const t = v.vehicle_type || 'Unspecified';
      if (!classMap[t]) classMap[t] = { vehicleType: t, vehicles: 0, fuelLiters: 0, distanceKm: 0, anomalies: 0 };
      classMap[t].vehicles++;
      classMap[t].fuelLiters += Number(v.fuel_liters) || 0;
      classMap[t].distanceKm += Number(v.distance_km) || 0;
      classMap[t].anomalies += Number(v.anomalies_count) || 0;
    });
    const vehicleClasses = Object.keys(classMap).map(function(k) {
      const c = classMap[k];
      return {
        vehicleType: c.vehicleType,
        vehicles: c.vehicles,
        fuelLiters: Number(c.fuelLiters.toFixed(1)),
        distanceKm: Number(c.distanceKm.toFixed(1)),
        avgL100: c.distanceKm > 0 ? Number(((c.fuelLiters / c.distanceKm) * 100).toFixed(1)) : null,
        anomalies: c.anomalies
      };
    }).sort(function(a, b) { return b.fuelLiters - a.fuelLiters; }).slice(0, 12);

    // Top 12 fuel-consuming vehicles + Top 12 highest-anomaly vehicles
    const topFuelVehicles = fleetItems.slice().sort(function(a, b) { return (b.fuel_liters || 0) - (a.fuel_liters || 0); }).slice(0, 12).map(function(v) {
      return {
        fleetNo: v.fleet_number || v.unified_vehicle_id,
        plate: v.plate_number || v.plate_number_ar || '',
        type: v.vehicle_type,
        dept: v.department,
        mode: v.assignment_mode || '',
        fuelLiters: Number((v.fuel_liters || 0).toFixed(1)),
        distanceKm: Number((v.distance_km || 0).toFixed(1)),
        lPer100km: v.efficiency_l100,
        anomalies: v.anomalies_count
      };
    });

    // Group representative top examples per anomaly rule (F001, F002, T001, T002, D001, STAT-MAD-IQR, STAT-CORR, CROSS-MULTI)
    const ruleExamples = {};
    allFindings.forEach(function(f) {
      if (!ruleExamples[f.rule_code]) ruleExamples[f.rule_code] = [];
      if (ruleExamples[f.rule_code].length < 5) {
        const ev = f.evidence || {};
        ruleExamples[f.rule_code].push({
          vehicle: ev.fleet_number || ev.plate_number || f.unified_vehicle_id,
          severity: f.severity,
          fuelL: ev.fuel_liters !== undefined ? ev.fuel_liters : undefined,
          distKm: ev.recorded_distance_km !== undefined ? ev.recorded_distance_km : ev.distance_km,
          l100: ev.liters_per_100km !== undefined ? ev.liters_per_100km : undefined,
          offHoursKm: ev.after_hours_km !== undefined ? ((Number(ev.after_hours_km) || 0) + (Number(ev.weekend_km) || 0)) : undefined,
          trackerLabel: ev.gps_tracker_label || undefined,
          plate: ev.plate_number || undefined,
          dept: ev.department || undefined
        });
      }
    });

    // Targeted search: if user mentioned a specific fleet number (W01277), plate, city, or department in their question
    const qLower = String(question || '').toLowerCase();
    const fleetMatches = (String(question || '').match(/\bW\d{3,6}\b/gi) || []).map(function(x) { return x.toUpperCase(); });
    const targetedVehicles = fleetItems.filter(function(v) {
      const fn = String(v.fleet_number || '').toUpperCase();
      if (fleetMatches.indexOf(fn) !== -1) return true;
      if (qLower.length >= 3) {
        const dept = String(v.department || '').toLowerCase();
        const loc = String(v.location_name || '').toLowerCase();
        if ((dept && qLower.indexOf(dept) !== -1) || (loc && loc.length >= 3 && qLower.indexOf(loc) !== -1)) {
          return (v.anomalies_count || 0) > 0;
        }
      }
      return false;
    }).slice(0, 15).map(function(v) {
      return {
        fleetNo: v.fleet_number || v.unified_vehicle_id,
        plate: v.plate_number || v.plate_number_ar || '',
        dept: v.department,
        loc: v.location_name || '',
        type: v.vehicle_type,
        fuelLiters: Number((v.fuel_liters || 0).toFixed(1)),
        distanceKm: Number((v.distance_km || 0).toFixed(1)),
        lPer100km: v.efficiency_l100,
        anomalies: v.anomalies_count
      };
    });

    // Quantified savings potential estimates (factual fuel liters linked to F001 + excessive F002)
    let f001TotalLiters = 0;
    let t001TotalLiters = 0;
    let t002TotalOffHoursKm = 0;
    allFindings.forEach(function(f) {
      const ev = f.evidence || {};
      if (f.rule_code === 'F001') f001TotalLiters += Number(ev.fuel_liters) || 0;
      if (f.rule_code === 'T001') t001TotalLiters += Number(ev.fuel_liters) || 0;
      if (f.rule_code === 'T002') t002TotalOffHoursKm += (Number(ev.after_hours_km) || 0) + (Number(ev.weekend_km) || 0);
    });

    return {
      role: lang !== 'en' ? baseResult.role.name_ar : baseResult.role.name_en,
      coveragePeriod: execSummary ? execSummary.coveragePeriod : null,
      analysisMode: execSummary ? execSummary.analysisMode : null,
      kpis: execSummary ? execSummary.kpis : null,
      anomalyCountsByRule: execSummary ? execSummary.anomalyByRule : null,
      anomalyCountsBySeverity: execSummary ? execSummary.anomalyBySeverity : null,
      impactMetrics: {
        f001FuelWithoutMovementLiters: Number(f001TotalLiters.toFixed(1)),
        t001FuelWithDisconnectedGpsLiters: Number(t001TotalLiters.toFixed(1)),
        t002RegularVehiclesOffHoursKm: Number(t002TotalOffHoursKm.toFixed(1))
      },
      topDepartments: departments,
      topVehicleClasses: vehicleClasses,
      topGeographicZones: execSummary && execSummary.geographicDistribution ? execSummary.geographicDistribution.slice(0, 10) : [],
      topFuelVehicles: topFuelVehicles,
      examplesByRule: ruleExamples,
      targetedMatches: targetedVehicles,
      dataLimitations: (baseResult.response && baseResult.response.dataLimitations) || []
    };
  }

  async function callLiveGeminiFromBrowser(apiKey, model, question, lang, baseResult, period, recentHistory) {
    const isAr = lang !== 'en';
    const roleName = isAr ? baseResult.role.name_ar : baseResult.role.name_en;
    const baseResp = baseResult.response || {};
    const evidencePacket = buildRichQueryPacket(question, period, lang, baseResult);

    const historyText = (recentHistory || []).slice(0, 3).map(function(h) {
      return 'Previous Q: ' + h.question + '\nPrevious Summary: ' + ((h.result && h.result.response && h.result.response.executiveSummary) || '').substring(0, 260);
    }).join('\n---\n');

    const systemPrompt =
      'You are an elite, creative Senior Fleet & Operations Intelligence Strategist acting as "' + roleName + '" for Saudi Energy (مركز التحليل الذكي للأسطول — السعودية للطاقة).\n' +
      'YOUR MISSION:\n' +
      '1. Respond in ' + (isAr ? 'sharp, executive, insightful Arabic (العربية التنفيذية الإبداعية الواضحة)' : 'sharp, creative executive English') + '.\n' +
      '2. ALWAYS explain transparently WHAT YOU DID in `analysisSteps` (3 to 5 concise steps describing which datasets, filters, cross-joins, and statistical rules you ran to answer THIS specific question).\n' +
      '3. BE FLEXIBLE & VISUAL: Whenever the question benefits from a comparison, ranking, distribution, or the user asks for a chart/table/summary, generate:\n' +
      '   - `dynamicChart`: {"type":"bar" or "donut","title":"Arabic/EN chart title","unit":"L | km | حالة | %","items":[{"label":"...","value":123}]} (up to 10 items, numeric values ONLY from the packet!)\n' +
      '   - `dynamicTable`: {"title":"Table title","columns":["Col1","Col2",...],"rows":[["v1","v2",...]]} (clean structured table directly answering the user\'s question, up to 15 rows!)\n' +
      '   (If a chart or table is genuinely not needed for a simple conversational question, set it to null — otherwise ALWAYS include rich visuals!)\n' +
      '4. BE CREATIVE & STRATEGIC IN RECOMMENDATIONS: Do NOT give generic advice! Propose concrete, innovative, high-ROI fleet initiatives grounded in the actual numbers (e.g., fuel-card geofencing / automatic WAIE-GPS lock on F001 zero-km vehicles saving exact liters, shift-policy audit for T002 off-hours km, GPS unit health SLA for T001, plate-to-tracker reconciliation for D001, class-level rightsizing / idle-cutout).\n' +
      '5. STRICT DATA INTEGRITY: Every single number, fleet number (Wxxxx), department, and count MUST come strictly from the VERIFIED PACKET below. NEVER invent numbers. Keep language non-accusatory (separate facts from hypotheses).\n' +
      '6. Return VALID JSON ONLY matching this exact schema:\n' +
      '{"analysisSteps":["step 1","step 2"],"executiveSummary":"rich direct answer to the user question","dynamicChart":{"type":"bar","title":"string","unit":"string","items":[{"label":"string","value":0}]}|null,"dynamicTable":{"title":"string","columns":["string"],"rows":[["string"]]}|null,"keyFindings":["string"],"supportingEvidence":[{"ref":"Rule or Fleet ID","metric":"Exact number/metric","detail":"Verified detail"}],"possibleExplanations":["string"],"dataLimitations":["string"],"recommendedActions":["Concrete creative recommendation with expected operational impact"],"confidenceAssessment":{"level":"HIGH","score":92,"rationale":"string"}}';

    const reqPayload = JSON.stringify({
      contents: [{
        role: 'user',
        parts: [{
          text: systemPrompt +
            (historyText ? '\n\nRECENT CONVERSATION CONTEXT:\n' + historyText : '') +
            '\n\nUSER QUESTION:\n' + question +
            '\n\nVERIFIED ANALYTICAL PACKET (JSON):\n' + JSON.stringify(evidencePacket)
        }]
      }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 16384,
        responseMimeType: 'application/json'
      }
    });

    // Resilient JSON parser: handles fenced JSON and recovers gracefully if a response is ever near token ceiling
    function parseGeminiJsonResilient(raw) {
      let s = String(raw || '').replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
      const firstBrace = s.indexOf('{');
      if (firstBrace > 0) s = s.substring(firstBrace);
      try {
        return JSON.parse(s);
      } catch (e1) {
        // Attempt structural close if truncated near end of JSON
        let repaired = s;
        // Strip trailing incomplete key/value fragment after last complete comma or bracket
        const lastGood = Math.max(repaired.lastIndexOf('},'), repaired.lastIndexOf('],'), repaired.lastIndexOf('",'));
        if (lastGood > 200) {
          repaired = repaired.substring(0, lastGood + 1);
          // Count open braces/brackets outside strings and close them in LIFO order
          const stack = [];
          let inStr = false, esc = false;
          for (let i = 0; i < repaired.length; i++) {
            const ch = repaired[i];
            if (esc) { esc = false; continue; }
            if (ch === '\\') { esc = true; continue; }
            if (ch === '"') { inStr = !inStr; continue; }
            if (inStr) continue;
            if (ch === '{') stack.push('}');
            else if (ch === '[') stack.push(']');
            else if (ch === '}' || ch === ']') stack.pop();
          }
          if (inStr) repaired += '"';
          while (stack.length > 0) repaired += stack.pop();
          return JSON.parse(repaired);
        }
        throw e1;
      }
    }

    // Resilient live call: if primary model hits temporary 503/429 high demand, failover cleanly!
    const tryModels = [model];
    ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.0-flash', 'gemini-2.5-pro'].forEach(function(alt) {
      if (tryModels.indexOf(alt) === -1) tryModels.push(alt);
    });

    let res = null;
    let usedModel = model;
    let lastErrMsg = '';
    for (let i = 0; i < tryModels.length; i++) {
      const mId = tryModels[i];
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(mId) + ':generateContent?key=' + encodeURIComponent(apiKey);
      const attempt = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: reqPayload
      });
      if (attempt.ok) {
        res = attempt;
        usedModel = mId;
        break;
      }
      let errMsg = 'HTTP ' + attempt.status;
      try {
        const errJson = await attempt.json();
        if (errJson && errJson.error && errJson.error.message) errMsg = errJson.error.message;
      } catch (e) {}
      lastErrMsg = errMsg;
      if (attempt.status !== 503 && attempt.status !== 429 && attempt.status !== 404) {
        throw new Error(errMsg);
      }
    }

    if (!res) {
      throw new Error(lastErrMsg || 'Temporary high demand on Gemini API');
    }

    const json = await res.json();
    const parts = (json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts) || [];
    // Concatenate non-thought text parts (Gemini 3.5/2.5 thinking models may emit thought parts before the JSON text part!)
    const rawText = parts
      .filter(function(p) { return p && typeof p.text === 'string' && !p.thought; })
      .map(function(p) { return p.text; })
      .join('') || (parts[0] && parts[0].text) || '';

    const parsed = parseGeminiJsonResilient(rawText);
    if (!parsed || !parsed.executiveSummary) {
      throw new Error('Empty structured response from Gemini');
    }

    let normEvidence = baseResp.supportingEvidence || [];
    if (Array.isArray(parsed.supportingEvidence) && parsed.supportingEvidence.length > 0) {
      normEvidence = parsed.supportingEvidence.map(function(item, idx) {
        if (item && typeof item === 'object') {
          return {
            ref: String(item.ref || item.id || item.code || ('EV-' + (idx + 1))),
            metric: String(item.metric || item.value || item.count || '—'),
            detail: String(item.detail || item.description || item.summary || '')
          };
        }
        return { ref: 'EV-' + (idx + 1), metric: '—', detail: String(item || '') };
      });
    }

    let normConf = baseResp.confidenceAssessment || { level: 'HIGH', score: 90, rationale: '' };
    if (parsed.confidenceAssessment && typeof parsed.confidenceAssessment === 'object') {
      normConf = {
        level: String(parsed.confidenceAssessment.level || normConf.level || 'HIGH'),
        score: Number(parsed.confidenceAssessment.score || normConf.score || 90),
        rationale: String(parsed.confidenceAssessment.rationale || normConf.rationale || '')
      };
    } else if (typeof parsed.confidenceAssessment === 'string' && parsed.confidenceAssessment.trim()) {
      normConf = { level: normConf.level || 'HIGH', score: normConf.score || 90, rationale: parsed.confidenceAssessment.trim() };
    }

    // Validate optional dynamicChart
    let dynChart = null;
    if (parsed.dynamicChart && Array.isArray(parsed.dynamicChart.items) && parsed.dynamicChart.items.length > 0) {
      const validItems = parsed.dynamicChart.items
        .map(function(it) { return { label: String(it.label || ''), value: Number(it.value) || 0 }; })
        .filter(function(it) { return it.label; });
      if (validItems.length > 0) {
        dynChart = {
          type: parsed.dynamicChart.type === 'donut' ? 'donut' : 'bar',
          title: String(parsed.dynamicChart.title || ''),
          unit: String(parsed.dynamicChart.unit || ''),
          items: validItems.slice(0, 12)
        };
      }
    }

    // Validate optional dynamicTable
    let dynTable = null;
    if (parsed.dynamicTable && Array.isArray(parsed.dynamicTable.columns) && parsed.dynamicTable.columns.length > 0 && Array.isArray(parsed.dynamicTable.rows) && parsed.dynamicTable.rows.length > 0) {
      dynTable = {
        title: String(parsed.dynamicTable.title || ''),
        columns: parsed.dynamicTable.columns.map(function(c) { return String(c || ''); }),
        rows: parsed.dynamicTable.rows.slice(0, 20).map(function(row) {
          return Array.isArray(row) ? row.map(function(cell) { return cell === null || cell === undefined ? '—' : String(cell); }) : [String(row)];
        })
      };
    }

    return {
      usedModel: usedModel,
      response: {
        analysisSteps: Array.isArray(parsed.analysisSteps) ? parsed.analysisSteps.map(String) : [],
        executiveSummary: String(parsed.executiveSummary || baseResp.executiveSummary || ''),
        dynamicChart: dynChart,
        dynamicTable: dynTable,
        keyFindings: Array.isArray(parsed.keyFindings) && parsed.keyFindings.length ? parsed.keyFindings : (baseResp.keyFindings || []),
        supportingEvidence: normEvidence,
        possibleExplanations: Array.isArray(parsed.possibleExplanations) && parsed.possibleExplanations.length ? parsed.possibleExplanations : (baseResp.possibleExplanations || []),
        dataLimitations: Array.isArray(parsed.dataLimitations) && parsed.dataLimitations.length ? parsed.dataLimitations : (baseResp.dataLimitations || []),
        recommendedActions: Array.isArray(parsed.recommendedActions) && parsed.recommendedActions.length ? parsed.recommendedActions : (baseResp.recommendedActions || []),
        confidenceAssessment: normConf
      }
    };
  }

  async function discoverWorkingGeminiModel(apiKey) {
    const listUrl = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(apiKey);
    const res = await fetch(listUrl);
    if (!res.ok) return null;
    const data = await res.json();
    const candidates = (data.models || [])
      .filter(function(m) {
        return m.name && /gemini/i.test(m.name) &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.indexOf('generateContent') !== -1;
      })
      .map(function(m) { return m.name.replace(/^models\//, ''); });
    if (candidates.length === 0) return null;
    const preferred = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.0-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'];
    for (let i = 0; i < preferred.length; i++) {
      if (candidates.indexOf(preferred[i]) !== -1) return preferred[i];
    }
    const anyFlash = candidates.find(function(c) { return /flash/i.test(c) && !/image|audio|tts|exp/i.test(c); });
    return anyFlash || candidates[0];
  }

  async function testSessionGeminiKey(key, model) {
    const k = String(key || getSessionGeminiKey() || '').trim();
    let m = String(model || getSessionGeminiModel() || 'gemini-3.5-flash-lite').trim();
    if (!k) throw new Error('الرجاء إدخال مفتاح Gemini API أولاً | Please enter a Gemini API key first.');

    async function ping(modelId) {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelId) + ':generateContent?key=' + encodeURIComponent(k);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK only.' }] }],
          generationConfig: { maxOutputTokens: 16 }
        })
      });
      if (res.ok) return { ok: true, model: modelId };
      let msg = 'HTTP ' + res.status;
      try {
        const j = await res.json();
        if (j && j.error && j.error.message) msg = j.error.message;
      } catch (e) {}
      return { ok: false, status: res.status, message: msg };
    }

    let attempt = await ping(m);
    if (attempt.ok) return { ok: true, model: m };

    if (attempt.status === 404 || attempt.status === 400 || attempt.status === 503 || /no longer available|not found|high demand/i.test(attempt.message)) {
      const discovered = await discoverWorkingGeminiModel(k);
      if (discovered && discovered !== m) {
        const retry = await ping(discovered);
        if (retry.ok) {
          setSessionGeminiKey(k, discovered);
          return { ok: true, model: discovered, autoDiscovered: true };
        }
      }
    }
    throw new Error(attempt.message);
  }

  function call(action, payload) {
    const envelope = {
      action: action,
      payload: payload || {},
      meta: {
        lang: window.SOIP_I18N ? window.SOIP_I18N.getLang() : 'ar',
        clientVersion: '1.2.0'
      }
    };

    if (isGasProduction()) {
      return new Promise(function(resolve, reject) {
        window.google.script.run
          .withSuccessHandler(function(resp) {
            if (resp && resp.ok) resolve(resp.data);
            else reject(resp && resp.error ? resp.error : { code: 'ERR_UNKNOWN', message: 'Unknown GAS RPC failure' });
          })
          .withFailureHandler(function(err) {
            reject({ code: 'ERR_TRANSPORT', message: err && err.message ? err.message : String(err) });
          })
          .soipApiDispatch(envelope);
      });
    }

    return Promise.resolve().then(async function() {
      if (typeof window.soipApiDispatch !== 'function') {
        throw { code: 'ERR_NO_BACKEND', message: 'GAS backend modules are not loaded.' };
      }
      const resp = window.soipApiDispatch(envelope);
      if (!resp || !resp.ok) {
        throw (resp && resp.error ? resp.error : { code: 'ERR_UNKNOWN', message: 'Server error' });
      }

      if (action === 'ai.askAnalyst' && typeof fetch === 'function') {
        const sessionKey = getSessionGeminiKey();
        if (sessionKey) {
          const model = getSessionGeminiModel();
          try {
            const recentHist = (window.SOIP_STATE && window.SOIP_STATE.state && window.SOIP_STATE.state.chatHistory) || [];
            const liveOut = await callLiveGeminiFromBrowser(
              sessionKey,
              model,
              (payload && payload.question) || '',
              (payload && payload.lang) || envelope.meta.lang,
              resp.data,
              payload && payload.period,
              recentHist
            );
            resp.data.mode = 'GEMINI_LIVE';
            resp.data.model = liveOut.usedModel || model;
            resp.data.apiStatus = 'LIVE_SESSION_CONNECTED';
            resp.data.response = liveOut.response;
          } catch (liveErr) {
            resp.data.apiStatus = 'LIVE_FALLBACK: ' + (liveErr && liveErr.message ? liveErr.message : String(liveErr));
          }
        }
      }

      return resp.data;
    });
  }

  return {
    call: call,
    isGasProduction: isGasProduction,
    getSessionGeminiKey: getSessionGeminiKey,
    getSessionGeminiModel: getSessionGeminiModel,
    setSessionGeminiKey: setSessionGeminiKey,
    clearSessionGeminiKey: clearSessionGeminiKey,
    testSessionGeminiKey: testSessionGeminiKey
  };
})();
