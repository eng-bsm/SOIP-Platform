/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 03: Restricted Google Drive File Vault, File Validation & Archival
 */

/**
 * Gets or creates the private restricted Drive folder for raw uploaded files and reports.
 */
function soipGetDriveVaultFolder_() {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('SOIP_DRIVE_FOLDER_ID');
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      // Recreate if deleted
    }
  }
  const folder = DriveApp.createFolder('SOIP_Restricted_Vault');
  try {
    // Enforce private sharing (never public)
    folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  } catch (e) {
    // Domain policies may enforce private by default
  }
  props.setProperty('SOIP_DRIVE_FOLDER_ID', folder.getId());
  return folder;
}

/**
 * Validates file metadata, extension, size limits, and filename safety.
 */
function soipValidateUploadedFile_(fileMeta) {
  const errors = [];
  if (!fileMeta || !fileMeta.fileName) {
    errors.push('Missing file name.');
    return { valid: false, errors: errors };
  }

  const cleanName = String(fileMeta.fileName).replace(/[\\/:*?"<>|]/g, '_').trim();
  const ext = cleanName.indexOf('.') !== -1 ? cleanName.split('.').pop().toLowerCase() : '';

  if (SOIP_CONFIG.ALLOWED_EXTENSIONS.indexOf(ext) === -1) {
    errors.push('Unsupported file extension ".' + ext + '". Allowed: .xlsx, .xls, .csv');
  }

  const sizeBytes = Number(fileMeta.sizeBytes || 0);
  if (sizeBytes > SOIP_CONFIG.LIMITS.MAX_FILE_SIZE_BYTES) {
    errors.push(
      'File exceeds safe Apps Script limit (' +
      Math.round(SOIP_CONFIG.LIMITS.MAX_FILE_SIZE_BYTES / (1024 * 1024)) +
      ' MB). Route via Google Cloud Run backend.'
    );
  }

  if (!fileMeta.rows || !Array.isArray(fileMeta.rows) || fileMeta.rows.length === 0) {
    errors.push('File contains no readable tabular rows.');
  } else if (fileMeta.rows.length > SOIP_CONFIG.LIMITS.MAX_ROWS_PER_UPLOAD) {
    errors.push(
      'Row count (' + fileMeta.rows.length + ') exceeds GAS limit (' +
      SOIP_CONFIG.LIMITS.MAX_ROWS_PER_UPLOAD + '). Use Cloud Run overflow service.'
    );
  }

  return {
    valid: errors.length === 0,
    errors: errors,
    cleanFileName: cleanName,
    extension: ext
  };
}

/**
 * Preserves the original uploaded report in the restricted Google Drive vault.
 */
function soipArchiveOriginalFile_(sourceId, cleanFileName, rawContent, mimeType) {
  const stampedName = sourceId + '_' + cleanFileName;
  try {
    const folder = soipGetDriveVaultFolder_();
    const contentStr = typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent || '');
    const blob = Utilities.newBlob(contentStr, mimeType || 'text/csv', stampedName);
    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } catch (e) {
      // Inherit private folder permissions
    }
    return {
      driveFileId: file.getId(),
      fileName: stampedName,
      archivedAt: new Date().toISOString()
    };
  } catch (err) {
    // Graceful non-blocking fallback if Drive permissions are pending re-authorization
    return {
      driveFileId: 'ARCHIVE_PENDING',
      fileName: stampedName,
      archivedAt: new Date().toISOString(),
      warning: err && err.message ? err.message : String(err)
    };
  }
}

/**
 * Saves a generated report artifact into the restricted Drive vault.
 */
function soipArchiveGeneratedReport_(reportId, fileName, content, mimeType) {
  const folder = soipGetDriveVaultFolder_();
  const blob = Utilities.newBlob(content, mimeType || 'text/html', reportId + '_' + fileName);
  const file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  } catch (e) {
    // Inherit private folder permissions
  }
  return {
    driveFileId: file.getId(),
    fileName: file.getName()
  };
}
