const DEFAULT_MAX_FILE_SIZE_MB = 5;

function parseMaxFileSizeMb(): number {
  const raw = process.env['UPLOAD_MAX_FILE_SIZE_MB']?.trim();
  if (raw === undefined || raw === '') {
    return DEFAULT_MAX_FILE_SIZE_MB;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_MAX_FILE_SIZE_MB;
  }
  return parsed;
}

/** Max upload size in megabytes (from `DASHBOARD_UPLOAD_MAX_FILE_SIZE_MB`, default 20). */
export function getDashboardUploadMaxFileSizeMb(): number {
  console.log('UPLOAD_MAX_FILE_SIZE_MB ====>', process.env['UPLOAD_MAX_FILE_SIZE_MB']);
  return parseMaxFileSizeMb();
}

export function getDashboardUploadMaxFileSizeBytes(): number {
  return getDashboardUploadMaxFileSizeMb() * 1024 * 1024;
}
