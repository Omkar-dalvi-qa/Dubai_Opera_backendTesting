const DEFAULT_MAX_FILE_SIZE_MB = 20;

function parseMaxFileSizeMb(): number {
  const raw =
    process.env['POS_UPLOAD_MAX_FILE_SIZE_MB']?.trim() ||
    process.env['UPLOAD_MAX_FILE_SIZE_MB']?.trim();
  if (raw === undefined || raw === '') {
    return DEFAULT_MAX_FILE_SIZE_MB;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_MAX_FILE_SIZE_MB;
  }
  return parsed;
}

/** Max upload size in MB (`POS_UPLOAD_MAX_FILE_SIZE_MB` or `UPLOAD_MAX_FILE_SIZE_MB`, default 20). */
export function getPosUploadMaxFileSizeMb(): number {
  return parseMaxFileSizeMb();
}

export function getPosUploadMaxFileSizeBytes(): number {
  return getPosUploadMaxFileSizeMb() * 1024 * 1024;
}
