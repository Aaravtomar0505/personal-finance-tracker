/**
 * Simple XSS sanitization helpers for user-supplied strings.
 * Strips HTML tags and dangerous script/event patterns before storing in DB.
 */
function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

function isValidDateString(dateStr) {
  return typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

module.exports = {
  sanitizeText,
  isValidDateString,
};
