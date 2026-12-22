// Contracts keep only the shape of a response: key paths and types, never values.
const WATCHED_HEADERS = ['access-control-allow-origin', 'content-type', 'cache-control'];
const SECRET_HEADERS = new Set(['authorization', 'cookie', 'set-cookie', 'x-api-key', 'proxy-authorization']);
const ID_SEGMENT = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,}|[^/]*(@|%40)[^/]*|[A-Za-z0-9_-]{24,})$/i;
const DYNAMIC_KEY = /@|^\d+$|^[0-9a-f-]{16,}$/i;
const MAX_DEPTH = 8;
const MAX_KEYS = 2000;

export function normalizePath(url) {
  const path = String(url).split(/[?#]/)[0].replace(/^[a-z]+:\/\/[^/]+/i, '') || '/';
  return path.split('/').map((part) => (ID_SEGMENT.test(part) ? '{id}' : part)).join('/');
}

const typeOf = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

export function shape(value, prefix = '$', out = {}, depth = 0) {
  if (Object.keys(out).length >= MAX_KEYS) return out;
  const type = typeOf(value);
  out[prefix] = out[prefix] && out[prefix] !== type ? 'mixed' : type;
  if (depth >= MAX_DEPTH) return out;
  if (type === 'array') for (const item of value.slice(0, 50)) shape(item, `${prefix}[]`, out, depth + 1);
  if (type === 'object') {
    for (const [key, item] of Object.entries(value)) {
      shape(item, `${prefix}.${DYNAMIC_KEY.test(key) ? '{key}' : key}`, out, depth + 1);
    }
  }
  return out;
}

export function contract({ method, url, status, headers = {}, body = '' }) {
  const kept = {};
  for (const [name, value] of Object.entries(headers)) {
    const key = name.toLowerCase();
    if (WATCHED_HEADERS.includes(key) && !SECRET_HEADERS.has(key)) kept[key] = String(value).split(';')[0].trim();
  }
  let keys = {};
  try { keys = shape(JSON.parse(body)); } catch { /* not JSON: only status and headers are compared */ }
  return { method: String(method).toUpperCase(), path: normalizePath(url), status: Number(status), headers: kept, keys };
}

const id = (c) => `${c.method} ${c.path}`;

export function diff(baseline, current) {
  const findings = [];
  const now = new Map(current.map((c) => [id(c), c]));
  const add = (severity, code, endpoint, detail = '') => findings.push({ severity, code, endpoint, detail });
  for (const before of baseline) {
    const after = now.get(id(before));
    if (!after) { add('WARN', 'ENDPOINT_NOT_SEEN', id(before)); continue; }
    if (before.status !== after.status) {
      add(before.status < 400 && after.status >= 400 ? 'BREAKING' : 'WARN', 'STATUS_CHANGED', id(before), `${before.status} -> ${after.status}`);
    }
    for (const [key, type] of Object.entries(before.keys)) {
      if (!(key in after.keys)) add('BREAKING', 'MISSING_FIELD', id(before), key);
      else if (after.keys[key] !== type) {
        add(after.keys[key] === 'null' || type === 'null' ? 'WARN' : 'BREAKING', 'TYPE_CHANGED', id(before), `${key}: ${type} -> ${after.keys[key]}`);
      }
    }
    for (const key of Object.keys(after.keys)) if (!(key in before.keys)) add('SAFE', 'ADDED_FIELD', id(before), key);
    for (const name of new Set([...Object.keys(before.headers), ...Object.keys(after.headers)])) {
      if (before.headers[name] !== after.headers[name]) {
        add(name === 'access-control-allow-origin' ? 'BREAKING' : 'WARN', 'HEADER_DRIFT', id(before), `${name}: ${before.headers[name] ?? '-'} -> ${after.headers[name] ?? '-'}`);
      }
    }
  }
  const known = new Set(baseline.map(id));
  for (const c of current) if (!known.has(id(c))) add('SAFE', 'NEW_ENDPOINT', id(c));
  return findings;
}

export function failed(findings, failOn = 'breaking') {
  return findings.some((f) => f.severity === 'BREAKING' || (failOn === 'warn' && f.severity === 'WARN'));
}

export function toSarif(findings) {
  const level = { BREAKING: 'error', WARN: 'warning', SAFE: 'note' };
  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [{
      tool: { driver: { name: 'contract-drift-sentinel', rules: [...new Set(findings.map((f) => f.code))].map((code) => ({ id: code })) } },
      results: findings.map((f) => ({ ruleId: f.code, level: level[f.severity], message: { text: `${f.endpoint} ${f.detail}`.trim() } })),
    }],
  };
}
