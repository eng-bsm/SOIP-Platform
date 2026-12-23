/**
 * SOIP | Local Google Apps Script Runtime Polyfill (For Local Dev & Automated Testing)
 *
 * When deployed inside Google Apps Script Web App, this file is NOT loaded;
 * native GAS services execute server-side.
 * When opened locally in a browser or test runner, this provides faithful
 * SpreadsheetApp, DriveApp, PropertiesService, Session, LockService, Utilities (real SHA-256),
 * and UrlFetchApp mocks backed by localStorage so the EXACT gas/*.gs backend runs verbatim!
 */
(function() {
  if (typeof window === 'undefined') return;
  if (window.google && window.google.script && window.google.script.run) return; // Real GAS environment

  const STORAGE_KEY_DB = 'SOIP_LOCAL_SHEETS_V2';
  const STORAGE_KEY_PROPS = 'SOIP_LOCAL_PROPS_V2';
  const STORAGE_KEY_DRIVE = 'SOIP_LOCAL_DRIVE_V2';
  const IS_ISOLATED_TEST = Boolean(window.SOIP_TEST_MODE);

  let memoryDb = {};
  let memoryProps = {};
  let memoryDrive = {};
  let activeEmail = 'admin@soip-enterprise.local';

  function loadStore(key, fallback) {
    if (IS_ISOLATED_TEST) return fallback;
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveStore(key, val) {
    if (IS_ISOLATED_TEST) return;
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      // Handle 5MB browser localStorage quota gracefully for large 1,800+ row local workbooks:
      // Attempt storing a slimmed copy without heavy raw_json / schema_report_json columns while preserving full in-memory DB.
      if (key === STORAGE_KEY_DB && val && typeof val === 'object') {
        try {
          const slim = {};
          Object.keys(val).forEach(function(tbl) {
            const rows = val[tbl];
            if (!Array.isArray(rows) || rows.length === 0) { slim[tbl] = rows; return; }
            const hdr = rows[0];
            const dropIdx = {};
            hdr.forEach(function(col, idx) {
              if (col === 'raw_json' || col === 'schema_report_json') dropIdx[idx] = true;
            });
            slim[tbl] = rows.map(function(r, rIdx) {
              if (rIdx === 0) return r;
              return r.map(function(cell, cIdx) { return dropIdx[cIdx] ? '' : cell; });
            });
          });
          localStorage.setItem(key, JSON.stringify(slim));
        } catch (e2) {
          // Keep full state seamlessly in RAM (memoryDb) for current session
        }
      }
    }
  }

  memoryDb = loadStore(STORAGE_KEY_DB, {});
  memoryProps = loadStore(STORAGE_KEY_PROPS, {
    SOIP_SPREADSHEET_ID: 'LOCAL_SIM_SS_001',
    SOIP_DRIVE_FOLDER_ID: 'LOCAL_SIM_VAULT_001',
    SOIP_ENV_MODE: 'SYNTHETIC_DEV',
    GEMINI_MODEL: 'gemini-2.5-flash'
  });
  memoryDrive = loadStore(STORAGE_KEY_DRIVE, {});

  // Synchronous pure-JS SHA-256 (FIPS 180-4) so Utilities.computeDigest matches GAS byte-for-byte
  function sha256Bytes(str) {
    const utf8 = unescape(encodeURIComponent(String(str || '')));
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));

    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push((bitLen / Math.pow(2, i * 8)) & 0xff);

    function rrot(x, n) { return (x >>> n) | (x << (32 - n)); }

    for (let chunk = 0; chunk < bytes.length; chunk += 64) {
      const W = new Array(64);
      for (let i = 0; i < 16; i++) {
        W[i] = (bytes[chunk + i*4] << 24) | (bytes[chunk + i*4 + 1] << 16) | (bytes[chunk + i*4 + 2] << 8) | bytes[chunk + i*4 + 3];
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rrot(W[i-15], 7) ^ rrot(W[i-15], 18) ^ (W[i-15] >>> 3);
        const s1 = rrot(W[i-2], 17) ^ rrot(W[i-2], 19) ^ (W[i-2] >>> 10);
        W[i] = (W[i-16] + s0 + W[i-7] + s1) | 0;
      }
      let a=H[0], b=H[1], c=H[2], d=H[3], e=H[4], f=H[5], g=H[6], h=H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) | 0;
        const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = [(H[0]+a)|0,(H[1]+b)|0,(H[2]+c)|0,(H[3]+d)|0,(H[4]+e)|0,(H[5]+f)|0,(H[6]+g)|0,(H[7]+h)|0];
    }

    const digest = [];
    for (let i = 0; i < 8; i++) {
      digest.push((H[i] >>> 24) & 0xff, (H[i] >>> 16) & 0xff, (H[i] >>> 8) & 0xff, H[i] & 0xff);
    }
    return digest;
  }

  function makeSheetWrapper(sheetName) {
    if (!memoryDb[sheetName]) memoryDb[sheetName] = [];
    return {
      getName: function() { return sheetName; },
      getLastRow: function() { return memoryDb[sheetName].length; },
      clearContents: function() {
        memoryDb[sheetName] = [];
        saveStore(STORAGE_KEY_DB, memoryDb);
      },
      getRange: function(row, col, numRows, numCols) {
        return {
          getValues: function() {
            const tbl = memoryDb[sheetName] || [];
            const out = [];
            for (let r = 0; r < numRows; r++) {
              const srcRow = tbl[row - 1 + r] || [];
              const line = [];
              for (let c = 0; c < numCols; c++) {
                const v = srcRow[col - 1 + c];
                line.push(v === undefined ? '' : v);
              }
              out.push(line);
            }
            return out;
          },
          setValues: function(matrix) {
            const tbl = memoryDb[sheetName] || [];
            for (let r = 0; r < matrix.length; r++) {
              const targetRowIdx = row - 1 + r;
              if (!tbl[targetRowIdx]) tbl[targetRowIdx] = [];
              for (let c = 0; c < matrix[r].length; c++) {
                tbl[targetRowIdx][col - 1 + c] = matrix[r][c];
              }
            }
            memoryDb[sheetName] = tbl;
            saveStore(STORAGE_KEY_DB, memoryDb);
          }
        };
      }
    };
  }

  const ssInstance = {
    getId: function() { return memoryProps.SOIP_SPREADSHEET_ID || 'LOCAL_SIM_SS_001'; },
    getSheetByName: function(name) { return memoryDb[name] ? makeSheetWrapper(name) : null; },
    insertSheet: function(name) { memoryDb[name] = []; saveStore(STORAGE_KEY_DB, memoryDb); return makeSheetWrapper(name); }
  };

  window.SpreadsheetApp = {
    openById: function() { return ssInstance; },
    create: function() { return ssInstance; }
  };

  window.PropertiesService = {
    getScriptProperties: function() {
      return {
        getProperty: function(k) { return memoryProps[k] !== undefined ? String(memoryProps[k]) : null; },
        setProperty: function(k, v) { memoryProps[k] = String(v); saveStore(STORAGE_KEY_PROPS, memoryProps); },
        deleteProperty: function(k) { delete memoryProps[k]; saveStore(STORAGE_KEY_PROPS, memoryProps); }
      };
    }
  };

  window.DriveApp = {
    Access: { PRIVATE: 'PRIVATE' },
    Permission: { NONE: 'NONE' },
    getFolderById: function(id) {
      return {
        getId: function() { return id; },
        setSharing: function() {},
        createFile: function(blob) {
          const fid = 'DRV-' + Math.random().toString(36).substring(2, 10).toUpperCase();
          memoryDrive[fid] = { id: fid, name: blob.name, mimeType: blob.mimeType, size: blob.content.length, createdAt: new Date().toISOString() };
          saveStore(STORAGE_KEY_DRIVE, memoryDrive);
          return {
            getId: function() { return fid; },
            getName: function() { return blob.name; },
            setSharing: function() {}
          };
        }
      };
    },
    createFolder: function(name) {
      return window.DriveApp.getFolderById('LOCAL_SIM_VAULT_001');
    }
  };

  window.Utilities = {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    Charset: { UTF_8: 'UTF_8' },
    computeDigest: function(alg, str) { return sha256Bytes(str); },
    newBlob: function(content, mimeType, name) { return { content: String(content || ''), mimeType: mimeType, name: name }; }
  };

  window.LockService = {
    getScriptLock: function() {
      return { waitLock: function() {}, releaseLock: function() {} };
    }
  };

  window.Session = {
    getActiveUser: function() { return { getEmail: function() { return activeEmail; } }; },
    getEffectiveUser: function() { return { getEmail: function() { return activeEmail; } }; }
  };

  window.Logger = { log: function() {} };

  window.UrlFetchApp = {
    fetch: function(url) {
      // In local browser mode, live external Gemini calls are intentionally disabled
      // to protect API keys (keys must live on server-side GAS or Cloud Run).
      throw new Error('Local browser simulator does not expose external Gemini API keys. Configure GEMINI_API_KEY in GAS ScriptProperties for live Gemini.');
    }
  };

  window.SOIP_LOCAL_SIM = {
    isLocalSimulator: true,
    setActiveEmail: function(email) { activeEmail = email; },
    getActiveEmail: function() { return activeEmail; },
    hardResetAll: function() {
      memoryDb = {};
      memoryDrive = {};
      saveStore(STORAGE_KEY_DB, memoryDb);
      saveStore(STORAGE_KEY_DRIVE, memoryDrive);
    }
  };
})();
