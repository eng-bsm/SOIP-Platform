/**
 * SOIP | Zero-Dependency Enterprise SVG Charting Engine
 * Renders crisp, responsive, RTL-aware SVG charts (Bar, Multi-Line Trend, Donut)
 * with zero reliance on external CDNs so offline & GAS HtmlService render flawlessly.
 */
window.SOIP_CHARTS = (function() {
  // Saudi Energy Official Chart Palette
  const PALETTE = ['#0066CC', '#001F5E', '#00B5E2', '#00D68F', '#F59E0B', '#DC2626', '#66799E'];

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /**
   * Horizontal Bar Chart — ideal for Arabic labels, departments, stations, zones, rule counts.
   */
  function renderHorizontalBar(items, opts) {
    if (!items || items.length === 0) {
      return '<div class="empty-state" style="padding:20px;">' + esc((opts && opts.emptyText) || 'بانتظار البيانات | Awaiting Data') + '</div>';
    }
    const maxVal = Math.max.apply(null, items.map(function(d) { return Number(d.value) || 0; }).concat([1]));
    const color = (opts && opts.color) || '#0D9488';
    const unit = (opts && opts.unit) || '';

    let html = '<div style="display:flex;flex-direction:column;gap:9px;">';
    items.slice(0, 8).forEach(function(item, idx) {
      const val = Number(item.value) || 0;
      const pct = Math.max(2, Math.round((val / maxVal) * 100));
      const barColor = item.color || (opts && opts.multiColor ? PALETTE[idx % PALETTE.length] : color);
      html +=
        '<div>' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">' +
            '<span style="font-weight:600;color:#1E293B;">' + esc(item.label) + '</span>' +
            '<span class="mono" style="color:#475569;font-weight:600;">' + val.toLocaleString('en-US', { maximumFractionDigits: 1 }) + (unit ? ' ' + esc(unit) : '') + '</span>' +
          '</div>' +
          '<div style="height:9px;background:#EDF2F7;border-radius:99px;overflow:hidden;">' +
            '<div style="height:100%;width:' + pct + '%;background:' + barColor + ';border-radius:99px;transition:width .3s ease;"></div>' +
          '</div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  /**
   * SVG Trend Line / Bar Combo Chart for Historical Period Comparisons.
   */
  function renderTrendSvg(trends, metricKey, opts) {
    if (!trends || trends.length === 0) {
      return '<div class="empty-state" style="padding:20px;">' + esc((opts && opts.emptyText) || 'بانتظار البيانات | Awaiting Data') + '</div>';
    }
    const W = 520, H = 200, padL = 48, padR = 20, padT = 18, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const vals = trends.map(function(t) { return Number(t[metricKey]) || 0; });
    const maxV = Math.max.apply(null, vals.concat([1])) * 1.15;
    const color = (opts && opts.color) || '#0D9488';

    const points = trends.map(function(t, i) {
      const x = trends.length === 1
        ? padL + plotW / 2
        : padL + (i / (trends.length - 1)) * plotW;
      const y = padT + plotH - ((Number(t[metricKey]) || 0) / maxV) * plotH;
      return { x: x, y: y, label: t.period, val: Number(t[metricKey]) || 0 };
    });

    let gridSvg = '';
    for (let g = 0; g <= 3; g++) {
      const gy = padT + (g / 3) * plotH;
      const gv = Math.round(maxV * (1 - g / 3));
      gridSvg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#E2E8F0" stroke-dasharray="3,3" />';
      gridSvg += '<text x="' + (padL - 6) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="10" fill="#64748B">' + gv.toLocaleString('en-US') + '</text>';
    }

    let pathSvg = '';
    if (points.length > 1) {
      const d = points.map(function(p, idx) { return (idx === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
      const areaD = d + ' L' + points[points.length - 1].x.toFixed(1) + ',' + (padT + plotH) + ' L' + points[0].x.toFixed(1) + ',' + (padT + plotH) + ' Z';
      pathSvg += '<path d="' + areaD + '" fill="' + color + '" fill-opacity="0.10" />';
      pathSvg += '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.5" />';
    } else {
      const p = points[0];
      const barH = (padT + plotH) - p.y;
      pathSvg += '<rect x="' + (p.x - 24) + '" y="' + p.y + '" width="48" height="' + Math.max(2, barH) + '" rx="4" fill="' + color + '" fill-opacity="0.85" />';
    }

    let dotsSvg = '';
    const labelStep = points.length > 8 ? Math.ceil(points.length / 7) : 1;
    points.forEach(function(p, idx) {
      dotsSvg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.5" fill="#fff" stroke="' + color + '" stroke-width="2.5"><title>' + esc(p.label) + ': ' + p.val.toLocaleString('en-US') + '</title></circle>';
      if (points.length <= 8 || idx === 0 || idx === points.length - 1 || idx % labelStep === 0) {
        dotsSvg += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 9).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0F172A">' + p.val.toLocaleString('en-US', { maximumFractionDigits: 1 }) + '</text>';
        dotsSvg += '<text x="' + p.x.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10.5" fill="#475569">' + esc(p.label) + '</text>';
      }
    });

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;max-height:220px;display:block;" dir="ltr">' +
      gridSvg + pathSvg + dotsSvg + '</svg>';
  }

  /**
   * Donut Breakdown Chart (Severity / Investigation Status).
   */
  function renderDonut(segments, centerLabel) {
    const total = (segments || []).reduce(function(s, x) { return s + (Number(x.value) || 0); }, 0);
    if (total === 0) {
      return '<div class="empty-state" style="padding:20px;">بانتظار البيانات | Awaiting Data</div>';
    }
    const r = 48, cx = 62, cy = 62, circ = 2 * Math.PI * r;
    let offset = 0;
    let circles = '';
    let legend = '';

    segments.forEach(function(seg, i) {
      const val = Number(seg.value) || 0;
      if (val <= 0) return;
      const frac = val / total;
      const dash = frac * circ;
      const col = seg.color || PALETTE[i % PALETTE.length];
      circles += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="16" stroke-dasharray="' + dash.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" />';
      offset += dash;
      legend += '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;margin-bottom:5px;">' +
        '<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:3px;background:' + col + ';display:inline-block;"></span>' + esc(seg.label) + '</span>' +
        '<strong class="mono">' + val + ' (' + Math.round(frac * 100) + '%)</strong>' +
      '</div>';
    });

    return '<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">' +
      '<svg width="124" height="124" viewBox="0 0 124 124" style="flex-shrink:0;">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#EDF2F7" stroke-width="16" />' +
        circles +
        '<text x="' + cx + '" y="' + (cy + 3) + '" text-anchor="middle" font-size="18" font-weight="800" fill="#0B1F3A">' + total + '</text>' +
        '<text x="' + cx + '" y="' + (cy + 18) + '" text-anchor="middle" font-size="9.5" fill="#64748B">' + esc(centerLabel || '') + '</text>' +
      '</svg>' +
      '<div style="flex:1;min-width:150px;">' + legend + '</div>' +
    '</div>';
  }

  return { renderHorizontalBar, renderTrendSvg, renderDonut };
})();
