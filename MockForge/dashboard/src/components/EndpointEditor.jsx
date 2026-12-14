import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Play,
  Plus,
  Save,
  Sliders,
  Terminal,
  Trash2,
} from 'lucide-react';
import { MOCK_BASE, apiClient } from '../api/client.js';

const TEMPLATE_TOKENS = [
  '{{uuid}}',
  '{{timestamp}}',
  '{{randomInt(1,100)}}',
  '{{params.id}}',
  '{{query.search}}',
  '{{body.title}}',
];

const CHAOS_PRESETS = [
  { label: 'Healthy', delayMs: 0, delayJitterMs: 0, errorRate: 0, errorStatusCode: 500 },
  { label: 'Slow 3G (1500ms)', delayMs: 1500, delayJitterMs: 300, errorRate: 0, errorStatusCode: 500 },
  { label: 'Flaky (50% 500)', delayMs: 250, delayJitterMs: 100, errorRate: 50, errorStatusCode: 500 },
  { label: 'Rate Limit (100% 429)', delayMs: 100, delayJitterMs: 0, errorRate: 100, errorStatusCode: 429 },
  { label: 'Outage (100% 503)', delayMs: 400, delayJitterMs: 0, errorRate: 100, errorStatusCode: 503 },
];

const STATUS_OPTIONS = [200, 201, 202, 204, 400, 401, 403, 404, 409, 422, 429, 500, 502, 503];

function objectToHeaderRows(headersObj = {}) {
  return Object.entries(headersObj).map(([key, value], idx) => ({
    id: `${idx}-${key}`,
    key,
    value: String(value),
  }));
}

function headerRowsToObject(rows) {
  const result = {};
  for (const row of rows) {
    const k = row.key.trim();
    if (k) result[k] = row.value;
  }
  return result;
}

function resolveExamplePath(pattern) {
  return (pattern || '/').replace(/:([a-zA-Z0-9_]+)/g, (_m, name) =>
    name.toLowerCase().includes('id') ? 'tsk-101' : `sample_${name}`
  );
}

export function EndpointEditor({ endpoint, isNew, onSave, onDelete, onNotify }) {
  const [name, setName] = useState(endpoint?.name || '');
  const [description, setDescription] = useState(endpoint?.description || '');
  const [method, setMethod] = useState(endpoint?.method || 'GET');
  const [path, setPath] = useState(endpoint?.path || '/example');
  const [enabled, setEnabled] = useState(endpoint?.enabled !== false);
  const [statusCode, setStatusCode] = useState(endpoint?.statusCode ?? 200);
  const [headerRows, setHeaderRows] = useState(() => objectToHeaderRows(endpoint?.headers));
  const [responseBodyText, setResponseBodyText] = useState(() =>
    JSON.stringify(endpoint?.responseBody ?? {}, null, 2)
  );
  const [delayMs, setDelayMs] = useState(endpoint?.delayMs ?? 0);
  const [delayJitterMs, setDelayJitterMs] = useState(endpoint?.delayJitterMs ?? 0);
  const [errorRate, setErrorRate] = useState(endpoint?.errorRate ?? 0);
  const [errorStatusCode, setErrorStatusCode] = useState(endpoint?.errorStatusCode ?? 500);
  const [errorBodyText, setErrorBodyText] = useState(() =>
    JSON.stringify(
      endpoint?.errorBody ?? { error: 'Simulated server error', code: 'SIMULATED_ERROR' },
      null,
      2
    )
  );
  const [jsonError, setJsonError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  // Try-It Tester state
  const [testPath, setTestPath] = useState(() => resolveExamplePath(endpoint?.path || '/example'));
  const [testQuery, setTestQuery] = useState('');
  const [testBody, setTestBody] = useState(
    JSON.stringify({ title: 'Ship MockForge demo', status: 'in_progress', priority: 'high' }, null, 2)
  );
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    if (!endpoint) return;
    setName(endpoint.name || '');
    setDescription(endpoint.description || '');
    setMethod(endpoint.method || 'GET');
    setPath(endpoint.path || '/');
    setEnabled(endpoint.enabled !== false);
    setStatusCode(endpoint.statusCode ?? 200);
    setHeaderRows(objectToHeaderRows(endpoint.headers));
    setResponseBodyText(JSON.stringify(endpoint.responseBody ?? {}, null, 2));
    setDelayMs(endpoint.delayMs ?? 0);
    setDelayJitterMs(endpoint.delayJitterMs ?? 0);
    setErrorRate(endpoint.errorRate ?? 0);
    setErrorStatusCode(endpoint.errorStatusCode ?? 500);
    setErrorBodyText(
      JSON.stringify(
        endpoint.errorBody ?? { error: 'Simulated server error', code: 'SIMULATED_ERROR' },
        null,
        2
      )
    );
    setJsonError('');
    setTestPath(resolveExamplePath(endpoint.path || '/'));
    setTestResult(null);
  }, [endpoint?.id, isNew]);

  const fullMockUrl = `${MOCK_BASE}${path.startsWith('/') ? path : `/${path}`}`;

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1500);
    } catch {
      onNotify?.('Unable to copy to clipboard', true);
    }
  };

  const buildCurlCommand = () => {
    const exampleUrl = `${MOCK_BASE}${resolveExamplePath(path)}`;
    if (method === 'POST' || method === 'PUT') {
      return `curl -X ${method} "${exampleUrl}" -H "Content-Type: application/json" -d '{"title":"Sample item"}'`;
    }
    return `curl -X ${method} "${exampleUrl}"`;
  };

  const handleFormatJson = (target) => {
    try {
      if (target === 'response') {
        const parsed = JSON.parse(responseBodyText);
        setResponseBodyText(JSON.stringify(parsed, null, 2));
      } else {
        const parsed = JSON.parse(errorBodyText);
        setErrorBodyText(JSON.stringify(parsed, null, 2));
      }
      setJsonError('');
    } catch (err) {
      setJsonError(`Invalid JSON: ${err.message}`);
    }
  };

  const insertToken = (token) => {
    setResponseBodyText((prev) => `${prev}${prev.endsWith('\n') ? '' : '\n'}${token}`);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    let parsedResponse;
    let parsedErrorBody;

    try {
      parsedResponse = responseBodyText.trim() ? JSON.parse(responseBodyText) : {};
    } catch (err) {
      setJsonError(`Response Body JSON error: ${err.message}`);
      return;
    }

    try {
      parsedErrorBody = errorBodyText.trim() ? JSON.parse(errorBodyText) : {};
    } catch (err) {
      setJsonError(`Error Body JSON error: ${err.message}`);
      return;
    }

    setJsonError('');
    setSaving(true);
    try {
      await onSave({
        name: name.trim() || `${method} ${path}`,
        description,
        method,
        path,
        enabled,
        statusCode: Number(statusCode),
        headers: headerRowsToObject(headerRows),
        responseBody: parsedResponse,
        delayMs: Number(delayMs),
        delayJitterMs: Number(delayJitterMs),
        errorRate: Number(errorRate),
        errorStatusCode: Number(errorStatusCode),
        errorBody: parsedErrorBody,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRunTest = async () => {
    setTestLoading(true);
    try {
      const result = await apiClient.sendMockRequest({
        method,
        path: testPath,
        queryString: testQuery,
        bodyText: testBody,
      });
      setTestResult(result);
    } catch (err) {
      onNotify?.(`Request failed: ${err.message}`, true);
    } finally {
      setTestLoading(false);
    }
  };

  const statusClass = (code) => {
    if (code >= 500) return 'status-5xx';
    if (code >= 400) return 'status-4xx';
    return 'status-2xx';
  };

  return (
    <form onSubmit={handleSave}>
      <div className="editor-header">
        <div className="editor-header-left">
          <span className={`method-badge method-${method}`}>{method}</span>
          <input
            type="text"
            className="title-input"
            aria-label="Endpoint Name"
            placeholder="Endpoint Name (e.g. List Tasks)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="editor-header-actions">
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            Enabled
          </label>
          {!isNew && endpoint?.id && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onDelete(endpoint.id)}
            >
              <Trash2 size={14} />
              Delete
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={14} />
            {saving ? 'Saving...' : isNew ? 'Create Endpoint' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Route Configuration */}
      <div className="card">
        <div className="route-bar">
          <div>
            <label className="field-label" htmlFor="ep-method">
              Method
            </label>
            <select
              id="ep-method"
              className="select mono"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="ep-path">
              Route Path (supports :params)
            </label>
            <input
              id="ep-path"
              type="text"
              className="input mono"
              placeholder="/users/:id"
              value={path}
              onChange={(e) => {
                setPath(e.target.value);
                setTestPath(resolveExamplePath(e.target.value));
              }}
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="ep-status">
              Status Code
            </label>
            <select
              id="ep-status"
              className="select mono"
              value={statusCode}
              onChange={(e) => setStatusCode(Number(e.target.value))}
            >
              {STATUS_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="url-preview">
          <div>
            Mock URL: <code>{fullMockUrl}</code>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => copyText('url', fullMockUrl)}
            >
              {copiedKey === 'url' ? <Check size={13} /> : <Copy size={13} />}
              {copiedKey === 'url' ? 'Copied' : 'Copy URL'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => copyText('curl', buildCurlCommand())}
            >
              {copiedKey === 'curl' ? <Check size={13} /> : <Terminal size={13} />}
              {copiedKey === 'curl' ? 'Copied' : 'Copy cURL'}
            </button>
          </div>
        </div>
      </div>

      <div className="editor-grid">
        {/* Left Column: Response JSON & Headers */}
        <div>
          <div className="card">
            <div className="card-title">
              <div className="card-title-left">
                <Code2 size={15} />
                <span>JSON Response Template</span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleFormatJson('response')}
              >
                Format JSON
              </button>
            </div>

            <div className="token-bar" aria-label="Dynamic template variables">
              {TEMPLATE_TOKENS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  className="token-chip"
                  onClick={() => insertToken(tok)}
                  title="Append dynamic token"
                >
                  {tok}
                </button>
              ))}
            </div>

            <textarea
              aria-label="Response Body JSON"
              className="textarea code-editor"
              value={responseBodyText}
              onChange={(e) => setResponseBodyText(e.target.value)}
              spellCheck={false}
            />

            {jsonError && (
              <div className="validation-error" role="alert">
                {jsonError}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <span>Custom Response Headers</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  setHeaderRows((prev) => [
                    ...prev,
                    { id: `${Date.now()}`, key: '', value: '' },
                  ])
                }
              >
                <Plus size={13} />
                Add Header
              </button>
            </div>

            {headerRows.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '12.5px' }}>
                No custom headers configured.
              </p>
            ) : (
              <div className="headers-list">
                {headerRows.map((row) => (
                  <div key={row.id} className="header-row">
                    <input
                      type="text"
                      className="input mono"
                      placeholder="Header-Name"
                      value={row.key}
                      onChange={(e) =>
                        setHeaderRows((prev) =>
                          prev.map((item) =>
                            item.id === row.id ? { ...item, key: e.target.value } : item
                          )
                        )
                      }
                    />
                    <input
                      type="text"
                      className="input mono"
                      placeholder="value"
                      value={row.value}
                      onChange={(e) =>
                        setHeaderRows((prev) =>
                          prev.map((item) =>
                            item.id === row.id ? { ...item, value: e.target.value } : item
                          )
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      aria-label="Remove header"
                      onClick={() =>
                        setHeaderRows((prev) => prev.filter((item) => item.id !== row.id))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Network Delay & Error Simulation + Live Tester */}
        <div>
          <div className="card">
            <div className="card-title">
              <div className="card-title-left">
                <Sliders size={15} />
                <span>Network Delay & Error Simulation</span>
              </div>
            </div>

            <div className="preset-row">
              {CHAOS_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="preset-btn"
                  onClick={() => {
                    setDelayMs(preset.delayMs);
                    setDelayJitterMs(preset.delayJitterMs);
                    setErrorRate(preset.errorRate);
                    setErrorStatusCode(preset.errorStatusCode);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="sim-grid">
              <div>
                <label className="field-label" htmlFor="delay-ms">
                  Fixed Delay (ms)
                </label>
                <div className="range-row">
                  <input
                    id="delay-ms"
                    type="range"
                    min="0"
                    max="5000"
                    step="50"
                    value={delayMs}
                    onChange={(e) => setDelayMs(Number(e.target.value))}
                  />
                  <span className="range-value">{delayMs} ms</span>
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="jitter-ms">
                  Random Jitter (ms)
                </label>
                <div className="range-row">
                  <input
                    id="jitter-ms"
                    type="range"
                    min="0"
                    max="2000"
                    step="50"
                    value={delayJitterMs}
                    onChange={(e) => setDelayJitterMs(Number(e.target.value))}
                  />
                  <span className="range-value">+{delayJitterMs} ms</span>
                </div>
              </div>
            </div>

            <div className="sim-grid">
              <div>
                <label className="field-label" htmlFor="error-rate">
                  Failure Probability (%)
                </label>
                <div className="range-row">
                  <input
                    id="error-rate"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={errorRate}
                    onChange={(e) => setErrorRate(Number(e.target.value))}
                  />
                  <span className="range-value">{errorRate}%</span>
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="error-status">
                  Simulated Error Status
                </label>
                <select
                  id="error-status"
                  className="select mono"
                  value={errorStatusCode}
                  onChange={(e) => setErrorStatusCode(Number(e.target.value))}
                >
                  {[400, 401, 403, 404, 408, 429, 500, 502, 503, 504].map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <label className="field-label" style={{ margin: 0 }}>
                  Simulated Error JSON Body
                </label>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleFormatJson('error')}
                >
                  Format
                </button>
              </div>
              <textarea
                aria-label="Simulated Error JSON Body"
                className="textarea code-editor small"
                value={errorBodyText}
                onChange={(e) => setErrorBodyText(e.target.value)}
                spellCheck={false}
              />
            </div>
          </div>

          {/* Built-in Live Request Runner */}
          {!isNew && (
            <div className="card">
              <div className="card-title">
                <div className="card-title-left">
                  <Play size={15} />
                  <span>Try Live Request</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={handleRunTest}
                  disabled={testLoading}
                >
                  <Play size={13} />
                  {testLoading ? 'Sending...' : `Send ${method}`}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.7fr', gap: '8px' }}>
                <div>
                  <label className="field-label">Resolved Path</label>
                  <input
                    type="text"
                    className="input mono"
                    value={testPath}
                    onChange={(e) => setTestPath(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Query String</label>
                  <input
                    type="text"
                    className="input mono"
                    placeholder="search=demo"
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                  />
                </div>
              </div>

              {(method === 'POST' || method === 'PUT') && (
                <div style={{ marginTop: '10px' }}>
                  <label className="field-label">Request JSON Body</label>
                  <textarea
                    className="textarea code-editor small"
                    value={testBody}
                    onChange={(e) => setTestBody(e.target.value)}
                    spellCheck={false}
                  />
                </div>
              )}

              {testResult && (
                <div className="runner-result">
                  <div className="runner-result-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={`status-badge ${statusClass(testResult.status)}`}>
                        HTTP {testResult.status}
                      </span>
                      {testResult.headers['x-mockforge-error-simulated'] === 'true' && (
                        <span className="mini-tag danger">
                          <AlertTriangle size={10} style={{ marginRight: 3 }} />
                          Simulated Error
                        </span>
                      )}
                    </div>
                    <span className="mono">{testResult.durationMs} ms</span>
                  </div>
                  <pre className="json-pre">
                    {typeof testResult.body === 'string'
                      ? testResult.body
                      : JSON.stringify(testResult.body, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
