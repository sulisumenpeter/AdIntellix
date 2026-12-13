import sanitizeHtml from 'sanitize-html';

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Strips HTML tags, script/style blocks, and ASCII control characters while
 * preserving normal prose characters cleanly.
 */
export function sanitizePlainText(input: string): string {
  const stripped = sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return stripped.replace(CONTROL_CHARS_RE, '').trim();
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and applies RFC-4180 CSV
 * quoting for a single cell value.
 */
export function sanitizeCsvCell(value: unknown): string {
  const cleaned = String(value ?? '').replace(CONTROL_CHARS_RE, '');
  const safe = FORMULA_PREFIX_RE.test(cleaned) ? `'${cleaned}` : cleaned;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
