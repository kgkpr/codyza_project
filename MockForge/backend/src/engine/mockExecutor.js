import { findMatchingEndpoint } from './routeMatcher.js';
import { renderTemplate } from './templateEngine.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function computeSimulatedDelay(endpoint, randomFn) {
  const base = Math.max(0, Number(endpoint.delayMs) || 0);
  const jitter = Math.max(0, Number(endpoint.delayJitterMs) || 0);
  if (jitter === 0) return base;
  return base + Math.floor(randomFn() * (jitter + 1));
}

function shouldSimulateError(endpoint, randomFn) {
  const rate = Number(endpoint.errorRate) || 0;
  if (rate <= 0) return false;
  if (rate >= 100) return true;
  return randomFn() * 100 < rate;
}

/**
 * Executes an incoming mock HTTP request against stored endpoint configs,
 * applies latency & error simulation, renders JSON templates, and records a log entry.
 */
export async function executeMockRequest({
  store,
  logBus,
  method,
  requestPath,
  fullUrl,
  query = {},
  headers = {},
  body = undefined,
  randomFn = Math.random,
}) {
  const startTime = Date.now();
  const endpoints = store.listEndpoints();
  const match = findMatchingEndpoint(endpoints, method, requestPath);

  if (!match) {
    const responseBody = {
      error: 'No mock endpoint matched this request',
      method,
      path: requestPath,
      hint: 'Create or enable this endpoint in the MockForge dashboard.',
    };
    const responseHeaders = {
      'content-type': 'application/json',
      'x-mockforge-matched': 'false',
    };
    const durationMs = Date.now() - startTime;

    const logEntry = store.addLog({
      method,
      path: requestPath,
      fullUrl,
      query,
      requestHeaders: headers,
      requestBody: body ?? null,
      endpointId: null,
      endpointName: null,
      matched: false,
      statusCode: 404,
      responseHeaders,
      responseBody,
      simulatedDelayMs: 0,
      durationMs,
      errorSimulated: false,
    });
    logBus?.emitLog(logEntry);

    return {
      statusCode: 404,
      headers: responseHeaders,
      body: responseBody,
      logEntry,
    };
  }

  const { endpoint, params } = match;
  const simulatedDelayMs = computeSimulatedDelay(endpoint, randomFn);

  if (simulatedDelayMs > 0) {
    await sleep(simulatedDelayMs);
  }

  const errorSimulated = shouldSimulateError(endpoint, randomFn);
  const context = { params, query, body, headers };

  const statusCode = errorSimulated ? endpoint.errorStatusCode : endpoint.statusCode;
  const rawBody = errorSimulated ? endpoint.errorBody : endpoint.responseBody;
  const renderedBody = statusCode === 204 ? null : renderTemplate(rawBody, context);

  const responseHeaders = {
    ...(endpoint.headers || {}),
    'X-MockForge-Endpoint': endpoint.id,
    'X-MockForge-Delay-Ms': String(simulatedDelayMs),
    'X-MockForge-Error-Simulated': String(errorSimulated),
  };

  const durationMs = Date.now() - startTime;

  const logEntry = store.addLog({
    method,
    path: requestPath,
    fullUrl,
    params,
    query,
    requestHeaders: headers,
    requestBody: body ?? null,
    endpointId: endpoint.id,
    endpointName: endpoint.name,
    matched: true,
    statusCode,
    responseHeaders,
    responseBody: renderedBody,
    simulatedDelayMs,
    durationMs,
    errorSimulated,
  });
  logBus?.emitLog(logEntry);

  return {
    statusCode,
    headers: responseHeaders,
    body: renderedBody,
    logEntry,
  };
}
