const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export const ADMIN_BASE = `${API_BASE}/admin`;
export const MOCK_BASE = `${API_BASE}/mock`;

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    err.details = data?.details;
    throw err;
  }

  return data;
}

export const apiClient = {
  getHealth: () => requestJson(`${ADMIN_BASE}/health`),
  listEndpoints: () => requestJson(`${ADMIN_BASE}/endpoints`),
  createEndpoint: (payload) =>
    requestJson(`${ADMIN_BASE}/endpoints`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateEndpoint: (id, payload) =>
    requestJson(`${ADMIN_BASE}/endpoints/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteEndpoint: (id) =>
    requestJson(`${ADMIN_BASE}/endpoints/${id}`, {
      method: 'DELETE',
    }),
  listLogs: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.method && params.method !== 'ALL') qs.set('method', params.method);
    if (params.statusCategory && params.statusCategory !== 'ALL') {
      qs.set('statusCategory', params.statusCategory);
    }
    if (params.search) qs.set('search', params.search);
    if (params.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson(`${ADMIN_BASE}/logs${suffix}`);
  },
  clearLogs: () =>
    requestJson(`${ADMIN_BASE}/logs`, {
      method: 'DELETE',
    }),
  exportConfig: () => requestJson(`${ADMIN_BASE}/export`),
  exportOpenApi: () => requestJson(`${ADMIN_BASE}/export/openapi`),
  importConfig: (payload) =>
    requestJson(`${ADMIN_BASE}/import`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetSeed: () =>
    requestJson(`${ADMIN_BASE}/reset`, {
      method: 'POST',
    }),
  async sendMockRequest({ method, path, queryString = '', bodyText = '' }) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const suffix = queryString
      ? queryString.startsWith('?')
        ? queryString
        : `?${queryString}`
      : '';
    const url = `${MOCK_BASE}${normalizedPath}${suffix}`;
    const start = performance.now();

    const init = {
      method,
      headers: {},
    };

    if ((method === 'POST' || method === 'PUT') && bodyText.trim()) {
      init.headers['Content-Type'] = 'application/json';
      init.body = bodyText;
    }

    const res = await fetch(url, init);
    const durationMs = Math.round(performance.now() - start);
    const rawText = await res.text();
    let parsedBody = rawText;
    try {
      parsedBody = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsedBody = rawText;
    }

    const headers = {};
    res.headers.forEach((value, key) => {
      headers[key] = value;
    });

    return {
      url,
      status: res.status,
      ok: res.ok,
      durationMs,
      headers,
      body: parsedBody,
    };
  },
  subscribeLogs({ onLog, onCleared, onStatus }) {
    if (typeof EventSource === 'undefined') {
      return () => {};
    }
    const source = new EventSource(`${ADMIN_BASE}/logs/stream`);

    source.addEventListener('connected', () => onStatus?.(true));
    source.addEventListener('log', (event) => {
      try {
        onLog?.(JSON.parse(event.data));
      } catch {
        // Ignore malformed events
      }
    });
    source.addEventListener('cleared', () => onCleared?.());
    source.onerror = () => onStatus?.(false);

    return () => {
      source.close();
    };
  },
};
