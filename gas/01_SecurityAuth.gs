/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 01: Security, Authentication, RBAC, Input & Prompt-Injection Protection, Audit Logging
 */

const SOIP_PERMISSIONS = {
  'auth.getSession': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'upload.inspectFile': ['ADMIN', 'LEAD_ANALYST'],
  'upload.ingestFile': ['ADMIN', 'LEAD_ANALYST'],
  'upload.confirmMapping': ['ADMIN', 'LEAD_ANALYST'],
  'upload.retryJob': ['ADMIN', 'LEAD_ANALYST'],
  'sources.list': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'analytics.getExecutiveSummary': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'analytics.getModuleData': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'analytics.runFullAnalysis': ['ADMIN', 'LEAD_ANALYST'],
  'analytics.getFindings': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'ai.askAnalyst': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE'],
  'ai.interpretFinding': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR'],
  'cases.list': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'cases.createFromFinding': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR'],
  'cases.updateStatus': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR'],
  'cases.addNote': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR'],
  'reports.generate': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE'],
  'identity.list': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR'],
  'identity.resolveConflict': ['ADMIN', 'LEAD_ANALYST'],
  'adapters.list': ['ADMIN', 'LEAD_ANALYST', 'INVESTIGATOR', 'EXECUTIVE', 'VIEWER'],
  'adapters.register': ['ADMIN'],
  'admin.getConfig': ['ADMIN', 'LEAD_ANALYST'],
  'admin.updateConfig': ['ADMIN'],
  'admin.listUsers': ['ADMIN'],
  'admin.upsertUser': ['ADMIN'],
  'admin.getAuditLog': ['ADMIN', 'LEAD_ANALYST'],
  'admin.purgeExpiredData': ['ADMIN'],
  'admin.resetSyntheticWorkspace': ['ADMIN']
};

/**
 * Prompt injection and script injection signatures to detect/neutralize in untrusted inputs.
 */
const SOIP_PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(system|previous)\s+prompt/i,
  /you\s+are\s+now\s+(a|an)\s+/i,
  /reveal\s+(the\s+)?(api\s*key|system\s*prompt|secret|credentials)/i,
  /execute\s+(shell|code|sql|script|javascript)/i,
  /bypass\s+(security|auth|rbac|policy)/i,
  /<\s*script[\s>]/i,
  /javascript\s*:/i,
  /تجاهل\s+(جميع\s+)?التعليمات\s+السابقة/i,
  /اكشف\s+(مفتاح|السر|التعليمات)/i
];

/**
 * Resolves the active authenticated user and validates RBAC role.
 * Never trusts client-supplied role claims in production GAS.
 */
function soipAuthenticateUser_(requestMeta) {
  let email = '';
  try {
    email = Session.getActiveUser().getEmail() || '';
  } catch (e) {
    email = '';
  }

  // Fallback for local testing / restricted script contexts where effective user is owner
  if (!email) {
    try {
      email = Session.getEffectiveUser().getEmail() || '';
    } catch (e) {
      email = '';
    }
  }

  // Explicitly allow test harness to simulate unauthenticated/unauthorized users ONLY in local simulator
  if (typeof SOIP_LOCAL_TEST_OVERRIDE_EMAIL !== 'undefined' && SOIP_LOCAL_TEST_OVERRIDE_EMAIL !== null) {
    email = SOIP_LOCAL_TEST_OVERRIDE_EMAIL;
  }

  if (!email || email.indexOf('@') === -1) {
    throw soipSecurityError_('ERR_UNAUTHORIZED', 'Authentication required. Unable to verify organizational identity.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cfg = soipGetRuntimeConfig_(false);

  // Domain restriction check if configured
  if (cfg.allowedDomains.length > 0) {
    const domain = normalizedEmail.split('@')[1];
    if (cfg.allowedDomains.indexOf(domain) === -1) {
      throw soipSecurityError_('ERR_FORBIDDEN', 'Domain "' + domain + '" is not authorized for SOIP access.');
    }
  }

  // Lookup user in UserRoles table
  const users = soipReadTable_(SOIP_CONFIG.SHEETS.USER_ROLES);
  let matched = null;
  for (let i = 0; i < users.length; i++) {
    if (String(users[i].email || '').trim().toLowerCase() === normalizedEmail) {
      matched = users[i];
      break;
    }
  }

  // Bootstrap first deploying owner as ADMIN if UserRoles table is completely empty
  if (!matched && users.length === 0) {
    matched = {
      email: normalizedEmail,
      display_name: normalizedEmail.split('@')[0],
      role: SOIP_CONFIG.ROLES.ADMIN,
      department: 'Operations Intelligence',
      active: 'true',
      updated_at: new Date().toISOString()
    };
    soipAppendRows_(SOIP_CONFIG.SHEETS.USER_ROLES, [matched]);
  }

  if (!matched) {
    throw soipSecurityError_('ERR_FORBIDDEN', 'User "' + normalizedEmail + '" is not provisioned in SOIP RBAC directory.');
  }

  if (String(matched.active).toLowerCase() === 'false') {
    throw soipSecurityError_('ERR_FORBIDDEN', 'User account "' + normalizedEmail + '" is deactivated.');
  }

  return {
    email: normalizedEmail,
    displayName: matched.display_name || normalizedEmail,
    role: matched.role || SOIP_CONFIG.ROLES.VIEWER,
    department: matched.department || '',
    permissions: Object.keys(SOIP_PERMISSIONS).filter(function(act) {
      return SOIP_PERMISSIONS[act].indexOf(matched.role) !== -1;
    })
  };
}

/**
 * Enforces RBAC permission for a given RPC action.
 */
function soipAuthorizeAction_(user, action) {
  const allowedRoles = SOIP_PERMISSIONS[action];
  if (!allowedRoles) {
    throw soipSecurityError_('ERR_FORBIDDEN', 'Unknown or unregistered action: ' + action);
  }
  if (allowedRoles.indexOf(user.role) === -1) {
    soipWriteAuditLog_(user, 'ACCESS_DENIED', 'RPC', action, 'DENIED', {
      requiredRoles: allowedRoles,
      userRole: user.role
    });
    throw soipSecurityError_(
      'ERR_FORBIDDEN',
      'Insufficient privileges. Role "' + user.role + '" cannot execute "' + action + '".'
    );
  }
  return true;
}

/**
 * Sanitizes untrusted cell values to prevent Excel Formula Injection (=, +, -, @)
 * and neutralize embedded prompt-injection or XSS payloads.
 */
function soipSanitizeCellValue_(val) {
  if (val === null || val === undefined) return '';
  let str = String(val).replace(/\u0000/g, '').trim();

  // Formula injection protection for Sheets / CSV exports
  if (/^[=+\-@]/.test(str) && !/^-[0-9]+(\.[0-9]+)?$/.test(str)) {
    str = "'" + str;
  }

  // Strip HTML script tags
  str = str.replace(/<\s*\/?\s*script[^>]*>/gi, '[REMOVED_SCRIPT]');

  return str;
}

/**
 * Scans untrusted spreadsheet text or user prompts for prompt-injection attempts.
 */
function soipScanPromptInjection_(text) {
  const str = String(text || '');
  const matched = [];
  for (let i = 0; i < SOIP_PROMPT_INJECTION_PATTERNS.length; i++) {
    if (SOIP_PROMPT_INJECTION_PATTERNS[i].test(str)) {
      matched.push(SOIP_PROMPT_INJECTION_PATTERNS[i].source);
    }
  }
  return {
    suspicious: matched.length > 0,
    matches: matched,
    sanitized: matched.length > 0
      ? str.replace(/ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi, '[BLOCKED_DIRECTIVE]')
           .replace(/disregard\s+(system|previous)\s+prompt/gi, '[BLOCKED_DIRECTIVE]')
           .replace(/reveal\s+(the\s+)?(api\s*key|system\s*prompt|secret|credentials)/gi, '[BLOCKED_DIRECTIVE]')
           .replace(/تجاهل\s+(جميع\s+)?التعليمات\s+السابقة/gi, '[BLOCKED_DIRECTIVE]')
      : str
  };
}

/**
 * Appends an immutable audit log record.
 */
function soipWriteAuditLog_(user, action, targetEntity, targetId, outcome, details) {
  try {
    const entry = {
      event_id: soipGenId_('AUD'),
      timestamp: new Date().toISOString(),
      actor_email: user ? user.email : 'SYSTEM',
      actor_role: user ? user.role : 'SYSTEM',
      action: String(action || ''),
      target_entity: String(targetEntity || ''),
      target_id: String(targetId || ''),
      outcome: String(outcome || 'SUCCESS'),
      details_json: JSON.stringify(details || {}).substring(0, 2000)
    };
    soipAppendRows_(SOIP_CONFIG.SHEETS.AUDIT_LOG, [entry]);
  } catch (e) {
    // Audit logging failure must not crash read paths, but should be logged to Stackdriver
    if (typeof Logger !== 'undefined') {
      Logger.log('Audit log write error: ' + e.message);
    }
  }
}

/**
 * Structured error factory.
 */
function soipSecurityError_(code, message) {
  const err = new Error(message);
  err.soipCode = code;
  return err;
}
