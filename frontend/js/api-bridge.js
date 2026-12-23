/**
 * SOIP | Seamless Dual-Mode API Bridge + Optional Session-Only Live Gemini Connector
 * - Inside Google Apps Script Web App: calls google.script.run.soipApiDispatch()
 * - On GitHub Pages / Local Browser: invokes gas/*.gs soipApiDispatch() in-browser
 *   and, when the user provides a session-only Gemini API key (stored strictly in
 *   sessionStorage, never in GitHub or source code), calls Gemini REST API with
 *   ONLY the minimized verified evidence packet produced by Layer A/B/C.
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
    try {
      sessionStorage.removeItem(SESSION_KEY_STORAGE);
    } catch (e) {}
  }

  async function callLiveGeminiFromBrowser(apiKey, model, question, lang, baseResult) {
    const isAr = lang !== 'en';
    const roleName = isAr ? baseResult.role.name_ar : baseResult.role.name_en;
    const baseResp = baseResult.response || {};
    const evidencePacket = {
      role: roleName,
      executiveSummaryFacts: baseResp.executiveSummary || '',
      verifiedFindings: baseResp.keyFindings || [],
      supportingEvidence: (baseResp.supportingEvidence || []).slice(0, 14),
      dataLimitations: baseResp.dataLimitations || []
    };

    const systemPrompt =
      'You are the "' + roleName + '" inside Saudi Energy Smart Fleet Intelligence Center (مركز التحليل الذكي للأسطول).\n' +
      'STRICT GOVERNANCE RULES:\n' +
      '1. Answer ONLY in ' + (isAr ? 'clear, executive Saudi/Modern Standard Arabic' : 'concise executive English') + '.\n' +
      '2. Base EVERY number, vehicle ID, and finding STRICTLY on the verified evidence packet below. NEVER invent figures or vehicles.\n' +
      '3. Maintain neutral, non-accusatory language: NEVER conclude theft or fraud automatically; separate verified facts from hypotheses.\n' +
      '4. Return VALID JSON ONLY matching this exact schema:\n' +
      '{"executiveSummary":"string","keyFindings":["string"],"supportingEvidence":["string"],"possibleExplanations":["string"],"dataLimitations":["string"],"recommendedActions":["string"],"confidenceAssessment":"string"}';

    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{
            text: systemPrompt + '\n\nUSER QUESTION:\n' + question + '\n\nVERIFIED ANALYTICAL EVIDENCE PACKET (JSON):\n' + JSON.stringify(evidencePacket)
          }]
        }],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!res.ok) {
      let errMsg = 'HTTP ' + res.status;
      try {
        const errJson = await res.json();
        if (errJson && errJson.error && errJson.error.message) errMsg = errJson.error.message;
      } catch (e) {}
      throw new Error(errMsg);
    }

    const json = await res.json();
    const rawText = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts && json.candidates[0].content.parts[0]
      ? json.candidates[0].content.parts[0].text
      : '';

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed || !parsed.executiveSummary) {
      throw new Error('Empty structured response from Gemini');
    }

    return {
      executiveSummary: String(parsed.executiveSummary || baseResp.executiveSummary || ''),
      keyFindings: Array.isArray(parsed.keyFindings) && parsed.keyFindings.length ? parsed.keyFindings : (baseResp.keyFindings || []),
      supportingEvidence: Array.isArray(parsed.supportingEvidence) && parsed.supportingEvidence.length ? parsed.supportingEvidence : (baseResp.supportingEvidence || []),
      possibleExplanations: Array.isArray(parsed.possibleExplanations) && parsed.possibleExplanations.length ? parsed.possibleExplanations : (baseResp.possibleExplanations || []),
      dataLimitations: Array.isArray(parsed.dataLimitations) && parsed.dataLimitations.length ? parsed.dataLimitations : (baseResp.dataLimitations || []),
      recommendedActions: Array.isArray(parsed.recommendedActions) && parsed.recommendedActions.length ? parsed.recommendedActions : (baseResp.recommendedActions || []),
      confidenceAssessment: String(parsed.confidenceAssessment || baseResp.confidenceAssessment || '')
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
    // Prefer newest flash-lite / flash models
    const preferred = [
      'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.0-flash', 'gemini-2.5-flash-lite',
      'gemini-2.5-flash', 'gemini-2.0-flash'
    ];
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

    // Auto-discover latest active model on this key if the selected model was deprecated/unavailable
    if (attempt.status === 404 || attempt.status === 400 || /no longer available|not found/i.test(attempt.message)) {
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
        clientVersion: '1.1.0'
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

    // Browser / GitHub Pages runtime invoking exact backend modules cleanly via microtask
    return Promise.resolve().then(async function() {
      if (typeof window.soipApiDispatch !== 'function') {
        throw { code: 'ERR_NO_BACKEND', message: 'GAS backend modules are not loaded.' };
      }
      const resp = window.soipApiDispatch(envelope);
      if (!resp || !resp.ok) {
        throw (resp && resp.error ? resp.error : { code: 'ERR_UNKNOWN', message: 'Server error' });
      }

      // Layer D Live Gemini Enhancement when user has configured a session-only API key in browser
      if (action === 'ai.askAnalyst' && typeof fetch === 'function') {
        const sessionKey = getSessionGeminiKey();
        if (sessionKey) {
          const model = getSessionGeminiModel();
          try {
            const liveResp = await callLiveGeminiFromBrowser(
              sessionKey,
              model,
              (payload && payload.question) || '',
              (payload && payload.lang) || envelope.meta.lang,
              resp.data
            );
            resp.data.mode = 'GEMINI_LIVE';
            resp.data.model = model;
            resp.data.apiStatus = 'LIVE_SESSION_CONNECTED';
            resp.data.response = liveResp;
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
