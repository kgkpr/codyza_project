import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Clock, Search, Trash2 } from 'lucide-react';

function statusClass(code) {
  if (code >= 500) return 'status-5xx';
  if (code >= 400) return 'status-4xx';
  return 'status-2xx';
}

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString();
  } catch {
    return iso;
  }
}

export function LogViewer({ logs, sseConnected, onClearLogs }) {
  const [selectedId, setSelectedId] = useState(null);
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (methodFilter !== 'ALL' && log.method !== methodFilter) return false;
      if (statusFilter === '2xx' && (log.statusCode < 200 || log.statusCode >= 300)) return false;
      if (statusFilter === '4xx' && (log.statusCode < 400 || log.statusCode >= 500)) return false;
      if (statusFilter === '5xx' && (log.statusCode < 500 || log.statusCode >= 600)) return false;
      if (!q) return true;
      return (
        log.path.toLowerCase().includes(q) ||
        (log.endpointName && log.endpointName.toLowerCase().includes(q)) ||
        String(log.statusCode).includes(q)
      );
    });
  }, [logs, methodFilter, statusFilter, search]);

  const activeLog =
    filteredLogs.find((item) => item.id === selectedId) || filteredLogs[0] || null;

  return (
    <div>
      <div className="logs-toolbar">
        <div className="logs-filters">
          <span className={`status-pill ${sseConnected ? '' : 'offline'}`}>
            <span className="status-dot" />
            {sseConnected ? 'Live Stream' : 'Reconnecting'}
          </span>

          <div className="search-box" style={{ width: '230px' }}>
            <Search size={14} />
            <input
              type="text"
              placeholder="Filter path or status..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: '110px' }}
            aria-label="Filter logs by method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="ALL">All Methods</option>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="DELETE">DELETE</option>
          </select>

          <select
            className="select"
            style={{ width: '115px' }}
            aria-label="Filter logs by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="2xx">2xx Success</option>
            <option value="4xx">4xx Client</option>
            <option value="5xx">5xx Server</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={onClearLogs}
          disabled={logs.length === 0}
        >
          <Trash2 size={14} />
          Clear Logs
        </button>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="card empty-state">
          <Activity size={28} style={{ marginBottom: 10, opacity: 0.6 }} />
          <p style={{ margin: 0 }}>
            No incoming mock requests captured yet. Call any <code>/mock/*</code> endpoint or use
            the demo app to watch traffic stream in real time.
          </p>
        </div>
      ) : (
        <div className="logs-split">
          <div className="logs-table-wrap">
            {filteredLogs.map((log) => (
              <button
                key={log.id}
                type="button"
                className={`log-row ${activeLog?.id === log.id ? 'active' : ''}`}
                onClick={() => setSelectedId(log.id)}
              >
                <span className={`method-badge method-${log.method}`}>{log.method}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="log-row-path">{log.path}</div>
                  <div className="log-row-sub">
                    {log.endpointName || 'Unmatched route'} · {formatTime(log.timestamp)}
                  </div>
                </div>
                <div className="log-row-right">
                  {log.errorSimulated && (
                    <span className="mini-tag danger" title="Simulated error injected">
                      ERR
                    </span>
                  )}
                  <span className={`status-badge ${statusClass(log.statusCode)}`}>
                    {log.statusCode}
                  </span>
                  <span>{log.durationMs}ms</span>
                </div>
              </button>
            ))}
          </div>

          {activeLog && (
            <div className="log-detail">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 14,
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`method-badge method-${activeLog.method}`}>
                    {activeLog.method}
                  </span>
                  <code style={{ fontSize: 13 }}>{activeLog.fullUrl || activeLog.path}</code>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`status-badge ${statusClass(activeLog.statusCode)}`}>
                    HTTP {activeLog.statusCode}
                  </span>
                  <span className="mini-tag">
                    <Clock size={10} style={{ marginRight: 3 }} />
                    {activeLog.durationMs}ms (delay: {activeLog.simulatedDelayMs}ms)
                  </span>
                  {activeLog.errorSimulated && (
                    <span className="mini-tag danger">
                      <AlertTriangle size={10} style={{ marginRight: 3 }} />
                      Simulated Fault
                    </span>
                  )}
                </div>
              </div>

              {activeLog.requestBody !== null && activeLog.requestBody !== undefined && (
                <div className="detail-section">
                  <h4>Incoming Request Body</h4>
                  <div className="code-box">
                    <pre className="json-pre">
                      {JSON.stringify(activeLog.requestBody, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              <div className="detail-section">
                <h4>Simulated Response Body</h4>
                <div className="code-box">
                  <pre className="json-pre">
                    {JSON.stringify(activeLog.responseBody, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="detail-section">
                <h4>Response Headers</h4>
                <div className="code-box">
                  <pre className="json-pre">
                    {JSON.stringify(activeLog.responseHeaders || {}, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="detail-section">
                <h4>Incoming Request Headers</h4>
                <div className="code-box">
                  <pre className="json-pre">
                    {JSON.stringify(activeLog.requestHeaders || {}, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
