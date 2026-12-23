/**
 * SOIP | Central Reactive UI State, Toast Notifications, Modals & Formatters
 */
window.SOIP_STATE = (function() {
  const state = {
    currentRoute: 'executive',
    selectedPeriod: 'ALL',
    session: null,
    summary: null,
    chatHistory: [],
    selectedAiRole: 'AUTO',
    pendingUploadInspection: null
  };

  function toast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function() {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(function() { el.remove(); }, 260);
    }, 4200);
  }

  function showModal(titleHtml, bodyHtml) {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.id = 'soip-modal';
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML =
      '<div class="modal-dialog">' +
        '<div class="panel-header">' +
          '<div class="panel-title">' + titleHtml + '</div>' +
          '<button class="btn btn-sm" id="soip-modal-close">✕</button>' +
        '</div>' +
        '<div class="panel-body">' + bodyHtml + '</div>' +
      '</div>';
    backdrop.addEventListener('click', function(e) {
      if (e.target === backdrop) closeModal();
    });
    document.body.appendChild(backdrop);
    document.getElementById('soip-modal-close').onclick = closeModal;
  }

  function closeModal() {
    const existing = document.getElementById('soip-modal');
    if (existing) existing.remove();
  }

  function severityBadge(sev) {
    const I = window.SOIP_I18N;
    const map = {
      CRITICAL: 'badge-critical',
      HIGH: 'badge-high',
      MEDIUM: 'badge-medium',
      LOW: 'badge-low'
    };
    return '<span class="badge ' + (map[sev] || 'badge-neutral') + '">' + I.escHtml(I.t('sev_' + sev) || sev) + '</span>';
  }

  function statusBadge(status) {
    const s = String(status || '');
    let cls = 'badge-neutral';
    if (/Completed|ACTIVE|VERIFIED|Confirmed|Closed|COMPLETE/i.test(s)) cls = 'badge-success';
    else if (/Failed|CONFLICT|CRITICAL|INACTIVE|DENIED/i.test(s)) cls = 'badge-critical';
    else if (/Requires Review|Awaiting|Pending|PARTIAL|PROPOSED|MAINTENANCE/i.test(s)) cls = 'badge-medium';
    else if (/Processing|Analyzing|Under Investigation|Detected/i.test(s)) cls = 'badge-low';
    return '<span class="badge ' + cls + '">' + window.SOIP_I18N.escHtml(s) + '</span>';
  }

  function downloadFile(fileName, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      URL.revokeObjectURL(url);
      a.remove();
    }, 100);
  }

  return {
    state: state,
    toast: toast,
    showModal: showModal,
    closeModal: closeModal,
    severityBadge: severityBadge,
    statusBadge: statusBadge,
    downloadFile: downloadFile
  };
})();
