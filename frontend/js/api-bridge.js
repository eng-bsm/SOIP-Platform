/**
 * SOIP | Seamless Dual-Mode API Bridge
 * - Inside Google Apps Script Web App: calls google.script.run.soipApiDispatch()
 * - Locally in browser / test runner: invokes the loaded gas/*.gs soipApiDispatch() directly
 */
window.SOIP_API = (function() {
  function isGasProduction() {
    return Boolean(window.google && window.google.script && window.google.script.run);
  }

  function call(action, payload) {
    const envelope = {
      action: action,
      payload: payload || {},
      meta: {
        lang: window.SOIP_I18N ? window.SOIP_I18N.getLang() : 'ar',
        clientVersion: '1.0.0'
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

    // Local runtime invoking exact GAS server controller cleanly via microtask
    return Promise.resolve().then(function() {
      if (typeof window.soipApiDispatch !== 'function') {
        throw { code: 'ERR_NO_BACKEND', message: 'GAS backend modules are not loaded.' };
      }
      const resp = window.soipApiDispatch(envelope);
      if (resp && resp.ok) return resp.data;
      throw (resp && resp.error ? resp.error : { code: 'ERR_UNKNOWN', message: 'Server error' });
    });
  }

  return {
    call: call,
    isGasProduction: isGasProduction
  };
})();
