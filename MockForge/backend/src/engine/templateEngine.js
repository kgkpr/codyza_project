import crypto from 'node:crypto';

function getByPath(obj, pathStr) {
  if (!obj || typeof obj !== 'object') return undefined;
  return pathStr.split('.').reduce((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    return acc[key];
  }, obj);
}

function resolveToken(expression, context) {
  const expr = expression.trim();

  if (expr === 'uuid') {
    return crypto.randomUUID();
  }

  if (expr === 'timestamp') {
    return new Date().toISOString();
  }

  if (expr === 'randomInt') {
    return Math.floor(Math.random() * 1000) + 1;
  }

  const randomRangeMatch = expr.match(/^randomInt\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)$/);
  if (randomRangeMatch) {
    const min = Number(randomRangeMatch[1]);
    const max = Number(randomRangeMatch[2]);
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    return Math.floor(Math.random() * (high - low + 1)) + low;
  }

  if (expr.startsWith('params.')) {
    return getByPath(context.params, expr.slice('params.'.length));
  }

  if (expr.startsWith('query.')) {
    return getByPath(context.query, expr.slice('query.'.length));
  }

  if (expr.startsWith('body.')) {
    return getByPath(context.body, expr.slice('body.'.length));
  }

  if (expr.startsWith('headers.')) {
    return getByPath(context.headers, expr.slice('headers.'.length).toLowerCase());
  }

  return undefined;
}

const EXACT_TOKEN_REGEX = /^\{\{\s*([^{}]+?)\s*\}\}$/;
const INLINE_TOKEN_REGEX = /\{\{\s*([^{}]+?)\s*\}\}/g;

/**
 * Recursively renders dynamic template tokens inside any JSON value.
 */
export function renderTemplate(value, context = {}) {
  if (typeof value === 'string') {
    const exactMatch = value.match(EXACT_TOKEN_REGEX);
    if (exactMatch) {
      const resolved = resolveToken(exactMatch[1], context);
      return resolved !== undefined ? resolved : '';
    }

    return value.replace(INLINE_TOKEN_REGEX, (_match, expr) => {
      const resolved = resolveToken(expr, context);
      if (resolved === undefined || resolved === null) return '';
      return typeof resolved === 'object' ? JSON.stringify(resolved) : String(resolved);
    });
  }

  if (Array.isArray(value)) {
    return value.map((item) => renderTemplate(item, context));
  }

  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = renderTemplate(v, context);
    }
    return out;
  }

  return value;
}
