/** Best-effort minimization, not a guarantee that arbitrary user text is anonymous. */
export function sanitizeDiagnostics(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    return value
      .slice(0, 32768)
      .replace(/-----BEGIN (?:[A-Z0-9_-]+ )?PRIVATE KEY-----(?:[^-]|-(?!----END))*?(?:-----END (?:[A-Z0-9_-]+ )?PRIVATE KEY-----|$)/gis, '[private key redacted]')
      .replace(/\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\b/g, '[jwt redacted]')
      .replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{36,}|AKIA[0-9A-Z]{16}|sk_(?:live|test)_[0-9a-zA-Z]{24,})\b/g, '[token redacted]')
      .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [redacted]')
      .replace(/\b(password|token|secret|api[_-]?key|license[_-]?key)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email redacted]')
      .replace(/([A-Z]:[\\/]Users[\\/])[^\\/"'\n\r]+/gi, '$1[user]')
      .replace(/(?:^|\s|["'\/])(?:Users|home)\/([^\/"'\n\r]+)/gi, '/home/[user]')
      .slice(0, 4096);
  }
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function' || typeof value === 'symbol') return '[omitted]';
  if (!value || typeof value !== 'object') return value;
  if (depth >= 6 || seen.has(value)) return '[omitted]';
  seen.add(value);
  if (Array.isArray(value)) return value.slice(-60).map(item => sanitizeDiagnostics(item, depth + 1, seen));
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value).slice(0, 40)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    result[key] = /password|secret|token|authorization|cookie|license.?key|api.?key|email|user.?name|customer.?name|instance.?id|private.?key|access.?key|session|credential|auth/i.test(key)
      ? '[redacted]' : sanitizeDiagnostics(item, depth + 1, seen);
  }
  return result;
}
