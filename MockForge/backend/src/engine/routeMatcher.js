import { normalizePath } from '../validation/schemas.js';

function splitSegments(pathname) {
  const normalized = normalizePath(pathname);
  if (normalized === '/') return [];
  return normalized.slice(1).split('/');
}

/**
 * Matches an incoming request path against a route pattern (e.g. /tasks/:id).
 * Returns { matched: true, params, specificity } or { matched: false }.
 */
export function matchRoutePattern(pattern, requestPath) {
  const patternSegments = splitSegments(pattern);
  const requestSegments = splitSegments(requestPath);

  if (patternSegments.length !== requestSegments.length) {
    return { matched: false, params: {}, specificity: -1 };
  }

  const params = {};
  let specificity = 0;

  for (let i = 0; i < patternSegments.length; i += 1) {
    const pSeg = patternSegments[i];
    const rSeg = requestSegments[i];

    if (pSeg.startsWith(':') && pSeg.length > 1) {
      const paramName = pSeg.slice(1);
      params[paramName] = decodeURIComponent(rSeg);
      specificity += 1;
    } else if (pSeg === rSeg) {
      // Static segments rank strictly higher than dynamic parameter segments
      specificity += 10;
    } else {
      return { matched: false, params: {}, specificity: -1 };
    }
  }

  return { matched: true, params, specificity };
}

/**
 * Finds the best-matching enabled endpoint for a given HTTP method and path.
 */
export function findMatchingEndpoint(endpoints, method, requestPath) {
  const upperMethod = String(method || '').toUpperCase();
  let best = null;

  for (const endpoint of endpoints) {
    if (!endpoint.enabled) continue;
    if (endpoint.method !== upperMethod) continue;

    const result = matchRoutePattern(endpoint.path, requestPath);
    if (result.matched) {
      if (!best || result.specificity > best.specificity) {
        best = { endpoint, params: result.params, specificity: result.specificity };
      }
    }
  }

  return best;
}
