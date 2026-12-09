/**
 * Accepts an icon URL from a request body: an http(s) URL, a path this API serves
 * ("/category-icons/..." or "/uploads/..."), or null/"" to clear it.
 * Returns undefined when the field was not sent (leave unchanged).
 */
function parseIconUrl(raw) {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const v = String(raw).trim();
  if (!v) return null;
  if (v.length > 500) return undefined;
  if (/^https?:\/\//i.test(v) || v.startsWith("/category-icons/") || v.startsWith("/uploads/")) {
    return v;
  }
  return undefined;
}

module.exports = { parseIconUrl };
