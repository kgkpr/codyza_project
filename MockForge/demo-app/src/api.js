export async function callMockApi(baseUrl, { method, path, body }) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${cleanBase}${cleanPath}`;
  const start = performance.now();

  const options = {
    method,
    headers: {},
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);
  const durationMs = Math.round(performance.now() - start);
  const raw = await res.text();

  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  const trace = {
    method,
    url,
    status: res.status,
    durationMs,
    simulatedDelayMs: res.headers.get('x-mockforge-delay-ms'),
    errorSimulated: res.headers.get('x-mockforge-error-simulated') === 'true',
    body: data,
    timestamp: new Date().toLocaleTimeString(),
  };

  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status} error from simulated API`);
    err.trace = trace;
    throw err;
  }

  return { data, trace };
}
