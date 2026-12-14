import React, { useMemo, useState } from 'react';
import {
  Download,
  Plus,
  RotateCcw,
  Search,
  Server,
} from 'lucide-react';

export function Sidebar({
  endpoints,
  selectedId,
  onSelect,
  onCreateNew,
  onOpenExportModal,
  onResetSeed,
  serverOnline,
}) {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return endpoints.filter((ep) => {
      if (methodFilter !== 'ALL' && ep.method !== methodFilter) return false;
      if (!q) return true;
      return (
        ep.name.toLowerCase().includes(q) ||
        ep.path.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q)
      );
    });
  }, [endpoints, search, methodFilter]);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-title">
          <div className="brand-logo" aria-hidden="true">
            <Server size={17} />
          </div>
          <div>
            <h1>MockForge</h1>
            <span>Simulated REST Platform</span>
          </div>
        </div>
        <span className={`status-pill ${serverOnline ? '' : 'offline'}`}>
          <span className="status-dot" />
          {serverOnline ? 'Online' : 'Offline'}
        </span>
      </div>

      <div className="sidebar-actions">
        <button type="button" className="btn btn-primary" onClick={onCreateNew}>
          <Plus size={15} />
          New Endpoint
        </button>

        <div className="search-box">
          <Search size={14} />
          <input
            type="text"
            aria-label="Filter endpoints"
            placeholder="Search endpoints..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          {['ALL', 'GET', 'POST', 'PUT', 'DELETE'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className="btn btn-sm"
              style={{
                flex: 1,
                padding: '4px 4px',
                fontSize: '11px',
                borderColor: methodFilter === m ? 'var(--accent)' : undefined,
                background: methodFilter === m ? 'var(--accent-soft)' : undefined,
              }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="endpoint-list" role="list" aria-label="Configured endpoints">
        {filtered.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 12px' }}>
            No endpoints match your filter.
          </div>
        ) : (
          filtered.map((ep) => (
            <button
              key={ep.id}
              type="button"
              role="listitem"
              onClick={() => onSelect(ep.id)}
              className={`endpoint-item ${ep.id === selectedId ? 'active' : ''} ${
                ep.enabled ? '' : 'disabled'
              }`}
            >
              <div className="endpoint-item-top">
                <span className={`method-badge method-${ep.method}`}>{ep.method}</span>
                <span className="endpoint-path">{ep.path}</span>
              </div>
              <div className="endpoint-item-meta">
                <span>{ep.name}</span>
                <div className="meta-badges">
                  <span className="mini-tag">{ep.statusCode}</span>
                  {ep.delayMs > 0 && <span className="mini-tag warn">{ep.delayMs}ms</span>}
                  {ep.errorRate > 0 && (
                    <span className="mini-tag danger">{ep.errorRate}% err</span>
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      <div className="sidebar-footer">
        <button type="button" className="btn btn-sm" onClick={onOpenExportModal}>
          <Download size={14} />
          Export / Import
        </button>
        <button type="button" className="btn btn-sm" onClick={onResetSeed}>
          <RotateCcw size={14} />
          Reset Demo
        </button>
      </div>
    </aside>
  );
}
