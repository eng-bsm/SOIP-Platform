/**
 * SOIP | Zero-Dependency Client-Side CSV & XLSX (OOXML ZIP) Parser
 *
 * Parses .csv (UTF-8 / Arabic / BOM / comma or semicolon delimited)
 * and .xlsx (modern OOXML ZIP archive using native browser DecompressionStream + DOMParser)
 * directly in the browser before sending compact structured arrays to the server.
 */
window.SOIP_PARSER = (function() {
  async function parseFile(file) {
    const name = file.name || 'upload.csv';
    const ext = name.indexOf('.') !== -1 ? name.split('.').pop().toLowerCase() : '';
    const sizeBytes = file.size || 0;

    if (ext === 'csv') {
      const text = await readAsText(file);
      const rows = parseCsvText(text);
      return {
        fileName: name,
        extension: 'csv',
        sizeBytes: sizeBytes,
        mimeType: 'text/csv',
        sheetNames: ['CSV'],
        selectedSheet: 'CSV',
        rows: rows,
        rawContent: text.substring(0, 400000)
      };
    }

    if (ext === 'xlsx') {
      const buf = await readAsArrayBuffer(file);
      const parsed = await parseXlsxBuffer(buf);
      return {
        fileName: name,
        extension: 'xlsx',
        sizeBytes: sizeBytes,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        sheetNames: parsed.sheetNames,
        selectedSheet: parsed.selectedSheet,
        sheetsMap: parsed.sheetsMap,
        rows: parsed.rows,
        rawContent: JSON.stringify(parsed.rows.slice(0, 5000))
      };
    }

    if (ext === 'xls') {
      // Check if XML SpreadsheetML (.xls exported by Excel/SAP)
      const text = await readAsText(file);
      if (text.indexOf('<Workbook') !== -1 || text.indexOf('<Table') !== -1) {
        const rows = parseSpreadsheetMlXml(text);
        return {
          fileName: name,
          extension: 'xls',
          sizeBytes: sizeBytes,
          mimeType: 'application/vnd.ms-excel',
          sheetNames: ['Sheet1'],
          selectedSheet: 'Sheet1',
          rows: rows,
          rawContent: text.substring(0, 400000)
        };
      }
      // Binary BIFF8 .xls
      throw new Error(
        'Legacy binary .xls format detected. For security and high-fidelity Arabic parsing, please save as .xlsx or .csv (UTF-8) before uploading, or enable Google Drive automatic conversion in GAS.'
      );
    }

    throw new Error('Unsupported file type ".' + ext + '". Allowed: .xlsx, .xls (XML), .csv');
  }

  function readAsText(file) {
    return new Promise(function(resolve, reject) {
      const r = new FileReader();
      r.onload = function() { resolve(String(r.result || '')); };
      r.onerror = function() { reject(new Error('Failed to read file as text.')); };
      r.readAsText(file, 'UTF-8');
    });
  }

  function readAsArrayBuffer(file) {
    return new Promise(function(resolve, reject) {
      const r = new FileReader();
      r.onload = function() { resolve(r.result); };
      r.onerror = function() { reject(new Error('Failed to read file binary buffer.')); };
      r.readAsArrayBuffer(file);
    });
  }

  /**
   * RFC-4180 CSV parser with automatic delimiter detection (, or ;) and UTF-8 BOM handling.
   */
  function parseCsvText(raw) {
    let text = String(raw || '').replace(/^\uFEFF/, '');
    if (!text.trim()) return [];

    // Detect delimiter from first non-empty line
    const firstLine = text.split(/\r?\n/)[0] || '';
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semiCount = (firstLine.match(/;/g) || []).length;
    const delim = semiCount > commaCount ? ';' : ',';

    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(field.trim());
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field.trim());
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field.trim());
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field.trim());
      rows.push(row);
    }
    return rows.filter(function(r) { return r.some(function(c) { return c !== ''; }); });
  }

  /**
   * Parses SpreadsheetML 2003 XML (.xls exports from SAP / ERP systems).
   */
  function parseSpreadsheetMlXml(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const xmlRows = doc.getElementsByTagName('Row');
    const rows = [];
    for (let i = 0; i < xmlRows.length; i++) {
      const cells = xmlRows[i].getElementsByTagName('Cell');
      const row = [];
      for (let c = 0; c < cells.length; c++) {
        const dataEl = cells[c].getElementsByTagName('Data')[0];
        row.push(dataEl ? (dataEl.textContent || '').trim() : '');
      }
      if (row.some(Boolean)) rows.push(row);
    }
    return rows;
  }

  /**
   * Pure-JS OOXML .xlsx parser (ZIP Central Directory + deflate-raw DecompressionStream + XML).
   */
  async function parseXlsxBuffer(arrayBuffer) {
    const entries = await unzipEntries(new Uint8Array(arrayBuffer));
    const decoder = new TextDecoder('utf-8');

    // Parse shared strings if present
    const sharedStrings = [];
    if (entries['xl/sharedStrings.xml']) {
      const ssXml = decoder.decode(entries['xl/sharedStrings.xml']);
      const doc = new DOMParser().parseFromString(ssXml, 'text/xml');
      const sis = doc.getElementsByTagName('si');
      for (let i = 0; i < sis.length; i++) {
        const ts = sis[i].getElementsByTagName('t');
        let joined = '';
        for (let j = 0; j < ts.length; j++) joined += ts[j].textContent || '';
        sharedStrings.push(joined);
      }
    }

    // Detect date-formatted cell style indices from xl/styles.xml (fixes Excel serial date numbers!)
    const dateStyleIndices = parseExcelDateStyleIndices(entries['xl/styles.xml'] ? decoder.decode(entries['xl/styles.xml']) : '');

    // Discover worksheet names & paths from workbook.xml + rels
    const sheetNames = [];
    const sheetPaths = [];
    const relMap = {};
    if (entries['xl/_rels/workbook.xml.rels']) {
      const relDoc = new DOMParser().parseFromString(decoder.decode(entries['xl/_rels/workbook.xml.rels']), 'text/xml');
      const rels = relDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute('Id');
        let target = (rels[i].getAttribute('Target') || '').replace(/^\/+/, '');
        if (target && target.indexOf('xl/') !== 0) target = 'xl/' + target;
        if (id && target) relMap[id] = target;
      }
    }

    if (entries['xl/workbook.xml']) {
      const wbDoc = new DOMParser().parseFromString(decoder.decode(entries['xl/workbook.xml']), 'text/xml');
      const sheets = wbDoc.getElementsByTagName('sheet');
      for (let i = 0; i < sheets.length; i++) {
        const sName = sheets[i].getAttribute('name') || ('Sheet' + (i + 1));
        const rId = sheets[i].getAttribute('r:id') || sheets[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        sheetNames.push(sName);
        sheetPaths.push((rId && relMap[rId]) || ('xl/worksheets/sheet' + (i + 1) + '.xml'));
      }
    }

    if (sheetPaths.length === 0) {
      Object.keys(entries).filter(function(k) { return /^xl\/worksheets\/.*\.xml$/i.test(k); }).sort().forEach(function(k, idx) {
        sheetNames.push('Sheet' + (idx + 1));
        sheetPaths.push(k);
      });
    }

    const sheetsMap = {};
    let bestSheetName = sheetNames[0] || 'Sheet1';
    let bestRowCount = -1;

    for (let s = 0; s < sheetPaths.length; s++) {
      const sPath = sheetPaths[s];
      const sName = sheetNames[s];
      if (!entries[sPath]) continue;
      const parsedRows = parseWorksheetXml(decoder.decode(entries[sPath]), sharedStrings, dateStyleIndices);
      sheetsMap[sName] = parsedRows;
      if (parsedRows.length > bestRowCount) {
        bestRowCount = parsedRows.length;
        bestSheetName = sName;
      }
    }

    const rows = sheetsMap[bestSheetName] || [];
    if (rows.length === 0 && Object.keys(sheetsMap).length === 0) {
      throw new Error('Invalid .xlsx file: no readable worksheet XML found.');
    }

    return {
      sheetNames: sheetNames.length ? sheetNames : ['Sheet1'],
      selectedSheet: bestSheetName,
      sheetsMap: sheetsMap,
      rows: rows
    };
  }

  function parseWorksheetXml(xmlText, sharedStrings, dateStyleIndices) {
    const sheetDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const rowEls = sheetDoc.getElementsByTagName('row');
    const rows = [];

    for (let r = 0; r < rowEls.length; r++) {
      const cellEls = rowEls[r].getElementsByTagName('c');
      const rowArr = [];
      for (let c = 0; c < cellEls.length; c++) {
        const cell = cellEls[c];
        const ref = cell.getAttribute('r') || '';
        const colIdx = ref ? colRefToIndex(ref) : c;
        const type = cell.getAttribute('t');
        const styleIdx = cell.getAttribute('s');
        const vEl = cell.getElementsByTagName('v')[0];
        const isEl = cell.getElementsByTagName('is')[0];
        let val = '';
        if (type === 's' && vEl) {
          val = sharedStrings[parseInt(vEl.textContent, 10)] || '';
        } else if (type === 'inlineStr' && isEl) {
          val = isEl.textContent || '';
        } else if (vEl) {
          val = vEl.textContent || '';
          if ((!type || type === 'n') && styleIdx !== null && dateStyleIndices[parseInt(styleIdx, 10)]) {
            const serial = parseFloat(val);
            if (!isNaN(serial) && serial > 25000 && serial < 70000) {
              const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86400000));
              if (!isNaN(dt.getTime())) val = dt.toISOString().substring(0, 10);
            }
          }
        }
        while (rowArr.length < colIdx) rowArr.push('');
        rowArr[colIdx] = String(val).trim();
      }
      if (rowArr.some(function(x) { return x !== ''; })) rows.push(rowArr);
    }
    return rows;
  }

  function parseExcelDateStyleIndices(stylesXml) {
    const dateStyles = {};
    if (!stylesXml) return dateStyles;
    try {
      const doc = new DOMParser().parseFromString(stylesXml, 'text/xml');
      const customDateFmtIds = {};
      const numFmts = doc.getElementsByTagName('numFmt');
      for (let i = 0; i < numFmts.length; i++) {
        const id = parseInt(numFmts[i].getAttribute('numFmtId'), 10);
        const code = String(numFmts[i].getAttribute('formatCode') || '').toLowerCase();
        if (/[ymd]/.test(code) && !/\[h\]/.test(code)) customDateFmtIds[id] = true;
      }
      const cellXfs = doc.getElementsByTagName('cellXfs')[0];
      if (!cellXfs) return dateStyles;
      const xfs = cellXfs.getElementsByTagName('xf');
      for (let i = 0; i < xfs.length; i++) {
        const fid = parseInt(xfs[i].getAttribute('numFmtId') || '0', 10);
        if ((fid >= 14 && fid <= 22) || (fid >= 45 && fid <= 47) || customDateFmtIds[fid]) {
          dateStyles[i] = true;
        }
      }
    } catch (e) {
      // Ignore malformed style XML
    }
    return dateStyles;
  }

  function colRefToIndex(cellRef) {
    const letters = cellRef.replace(/[^A-Z]/gi, '').toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
  }

  async function unzipEntries(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // Locate End of Central Directory (0x06054b50)
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd === -1) throw new Error('Invalid .xlsx archive (ZIP EOCD not found).');

    const cdOffset = dv.getUint32(eocd + 16, true);
    const cdCount = dv.getUint16(eocd + 10, true);
    const decoder = new TextDecoder('utf-8');
    const out = {};
    let ptr = cdOffset;

    for (let i = 0; i < cdCount; i++) {
      if (dv.getUint32(ptr, true) !== 0x02014b50) break;
      const method = dv.getUint16(ptr + 10, true);
      const compSize = dv.getUint32(ptr + 20, true);
      const nameLen = dv.getUint16(ptr + 28, true);
      const extraLen = dv.getUint16(ptr + 30, true);
      const commentLen = dv.getUint16(ptr + 32, true);
      const localHeaderOffset = dv.getUint32(ptr + 42, true);
      const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

      const lhNameLen = dv.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = dv.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);

      if (method === 0) {
        out[fileName] = slice;
      } else if (method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('Browser lacks DecompressionStream for .xlsx; please upload UTF-8 .csv or use Chrome/Edge 80+.');
        }
        const ds = new DecompressionStream('deflate-raw');
        const stream = new Blob([slice]).stream().pipeThrough(ds);
        const ab = await new Response(stream).arrayBuffer();
        out[fileName] = new Uint8Array(ab);
      }

      ptr += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  }

  return { parseFile, parseCsvText };
})();
