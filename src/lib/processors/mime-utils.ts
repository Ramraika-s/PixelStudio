export type SupportedOutputMime = 'image/png' | 'image/jpeg' | 'image/webp';

/**
 * Resolves the encoded output MIME type for an image operation.
 * Preserves PNG, WebP, and JPEG natively; falls back to JPEG (or PNG if preferPng)
 * for unsupported/empty MIME types.
 */
export function resolveOutputMime(
  inputMime: string,
  options?: { preferPng?: boolean; forceMime?: SupportedOutputMime }
): SupportedOutputMime {
  if (options?.forceMime) {
    return options.forceMime;
  }

  const normalized = inputMime.toLowerCase().trim();
  if (normalized === 'image/png') return 'image/png';
  if (normalized === 'image/webp') return 'image/webp';
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'image/jpeg';

  return options?.preferPng ? 'image/png' : 'image/jpeg';
}

export function mimeToExtension(mime: SupportedOutputMime): '.png' | '.jpg' | '.webp' {
  switch (mime) {
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'image/jpeg':
      return '.jpg';
  }
}

export function requiresOpaqueBackground(mime: SupportedOutputMime): boolean {
  return mime === 'image/jpeg';
}

/**
 * Replaces (or appends) the file extension and optionally inserts a suffix
 * before the extension. Safely handles dotfiles, multi-dot names, and extensionless names.
 */
export function buildOutputFileName(
  originalName: string,
  extension: string,
  suffix = ''
): string {
  const cleanExt = extension.startsWith('.') ? extension : `.${extension}`;
  const trimmed = originalName.trim() || 'image';
  const lastDot = trimmed.lastIndexOf('.');
  const baseName = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  return `${baseName}${suffix}${cleanExt}`;
}
