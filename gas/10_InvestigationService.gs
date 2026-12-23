/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 10: Investigation & Case Management Service
 *
 * Lifecycle: Detected -> Pending Verification -> Under Investigation -> Confirmed / Dismissed -> Closed
 * Governance: Never automatically classifies a statistical anomaly as a confirmed violation.
 * Maintains a complete append-only audit trail of notes, attachments, status transitions, and corrective actions.
 */

function soipListCases_(filters) {
  const f = filters || {};
  let cases = soipReadTable_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES);
  const notes = soipReadTable_(SOIP_CONFIG.SHEETS.INVESTIGATION_NOTES);

  const notesByCase = {};
  notes.forEach(function(n) {
    if (!notesByCase[n.case_id]) notesByCase[n.case_id] = [];
    notesByCase[n.case_id].push(n);
  });

  if (f.status && f.status !== 'ALL') {
    cases = cases.filter(function(c) { return c.verification_status === f.status; });
  }
  if (f.severity && f.severity !== 'ALL') {
    cases = cases.filter(function(c) { return c.severity === f.severity; });
  }
  if (f.period && f.period !== 'ALL') {
    cases = cases.filter(function(c) { return c.reporting_period === f.period; });
  }

  cases.sort(function(a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); });

  const enriched = cases.map(function(c) {
    return Object.assign({}, c, {
      evidence: JSON.parse(c.evidence_json || '{}'),
      notes: (notesByCase[c.case_id] || []).sort(function(a, b) {
        return String(a.created_at).localeCompare(String(b.created_at));
      })
    });
  });

  return soipPaginate_(enriched, f.page || 1, f.pageSize || 50);
}

/**
 * Escalates an analytical finding into a formal investigation case (initial state: Detected).
 */
function soipCreateCaseFromFinding_(user, payload) {
  if (!payload || !payload.finding_id) {
    throw soipSecurityError_('ERR_VALIDATION', 'finding_id is required to open an investigation case.');
  }

  const findings = soipReadTable_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS);
  const finding = findings.find(function(f) { return f.finding_id === payload.finding_id; });
  if (!finding) {
    throw soipSecurityError_('ERR_VALIDATION', 'Analytical finding not found: ' + payload.finding_id);
  }

  // Prevent duplicate open case for the same finding
  const existingCases = soipReadTable_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES);
  const existing = existingCases.find(function(c) { return c.finding_id === finding.finding_id; });
  if (existing) {
    return { created: false, alreadyExists: true, caseRecord: existing };
  }

  const now = new Date().toISOString();
  const caseId = soipGenId_('CASE');
  const newCase = {
    case_id: caseId,
    finding_id: finding.finding_id,
    detection_category: finding.rule_code + ' | ' + finding.detection_type,
    unified_vehicle_id: finding.unified_vehicle_id,
    reporting_period: finding.reporting_period,
    evidence_json: finding.evidence_json,
    severity: finding.severity,
    assigned_owner: payload.assigned_owner || user.email,
    verification_status: 'Detected',
    corrective_action: '',
    created_at: now,
    updated_at: now,
    closure_date: ''
  };

  soipAppendRows_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES, [newCase]);
  soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS, 'finding_id', finding.finding_id, {
    verification_status: 'CASE_OPENED'
  });

  soipAppendRows_(SOIP_CONFIG.SHEETS.INVESTIGATION_NOTES, [{
    note_id: soipGenId_('NOTE'),
    case_id: caseId,
    author: user.email,
    note_type: 'STATUS_CHANGE',
    content: 'Case opened from finding ' + finding.finding_id + ' (' + finding.rule_code + '). Initial status: Detected (unverified).',
    attachment_meta_json: '{}',
    created_at: now
  }]);

  soipWriteAuditLog_(user, 'CASE_CREATED', 'InvestigationCases', caseId, 'SUCCESS', {
    finding_id: finding.finding_id,
    severity: finding.severity
  });

  return { created: true, caseRecord: newCase };
}

/**
 * Transitions case status along validated lifecycle and records corrective action / owner / closure date.
 */
function soipUpdateCaseStatus_(user, payload) {
  if (!payload || !payload.case_id || !payload.verification_status) {
    throw soipSecurityError_('ERR_VALIDATION', 'case_id and verification_status are required.');
  }
  if (SOIP_CONFIG.CASE_STATES.indexOf(payload.verification_status) === -1) {
    throw soipSecurityError_('ERR_VALIDATION', 'Invalid verification_status: ' + payload.verification_status);
  }

  const cases = soipReadTable_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES);
  const existing = cases.find(function(c) { return c.case_id === payload.case_id; });
  if (!existing) {
    throw soipSecurityError_('ERR_VALIDATION', 'Case not found: ' + payload.case_id);
  }

  const now = new Date().toISOString();
  const patch = {
    verification_status: payload.verification_status,
    updated_at: now
  };
  if (payload.assigned_owner !== undefined) patch.assigned_owner = payload.assigned_owner;
  if (payload.corrective_action !== undefined) patch.corrective_action = payload.corrective_action;
  if (payload.verification_status === 'Closed') {
    patch.closure_date = now;
  }

  soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES, 'case_id', payload.case_id, patch);

  // Sync finding verification status on terminal outcomes
  if (payload.verification_status === 'Confirmed' || payload.verification_status === 'Dismissed') {
    soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.ANALYTICAL_FINDINGS, 'finding_id', existing.finding_id, {
      verification_status: payload.verification_status === 'Confirmed' ? 'VERIFIED' : 'DISMISSED'
    });
  }

  const noteContent = 'Status changed: ' + existing.verification_status + ' -> ' + payload.verification_status +
    (payload.note ? ' | Note: ' + payload.note : '') +
    (payload.corrective_action ? ' | Corrective Action: ' + payload.corrective_action : '');

  soipAppendRows_(SOIP_CONFIG.SHEETS.INVESTIGATION_NOTES, [{
    note_id: soipGenId_('NOTE'),
    case_id: payload.case_id,
    author: user.email,
    note_type: 'STATUS_CHANGE',
    content: noteContent,
    attachment_meta_json: '{}',
    created_at: now
  }]);

  soipWriteAuditLog_(user, 'CASE_STATUS_UPDATED', 'InvestigationCases', payload.case_id, 'SUCCESS', {
    from: existing.verification_status,
    to: payload.verification_status
  });

  return { updated: true, case_id: payload.case_id, patch: patch };
}

/**
 * Adds a comment or attachment metadata record to an investigation case.
 */
function soipAddCaseNote_(user, payload) {
  if (!payload || !payload.case_id || !payload.content) {
    throw soipSecurityError_('ERR_VALIDATION', 'case_id and content are required.');
  }

  const now = new Date().toISOString();
  const note = {
    note_id: soipGenId_('NOTE'),
    case_id: payload.case_id,
    author: user.email,
    note_type: payload.attachmentMeta ? 'ATTACHMENT' : 'COMMENT',
    content: soipScanPromptInjection_(payload.content).sanitized,
    attachment_meta_json: JSON.stringify(payload.attachmentMeta || {}),
    created_at: now
  };

  soipAppendRows_(SOIP_CONFIG.SHEETS.INVESTIGATION_NOTES, [note]);
  soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.INVESTIGATION_CASES, 'case_id', payload.case_id, { updated_at: now });
  soipWriteAuditLog_(user, 'CASE_NOTE_ADDED', 'InvestigationCases', payload.case_id, 'SUCCESS', { note_id: note.note_id });

  return { added: true, note: note };
}
