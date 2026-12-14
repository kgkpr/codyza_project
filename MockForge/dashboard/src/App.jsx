import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, Layers } from 'lucide-react';
import { MOCK_BASE, apiClient } from './api/client.js';
import { Sidebar } from './components/Sidebar.jsx';
import { EndpointEditor } from './components/EndpointEditor.jsx';
import { LogViewer } from './components/LogViewer.jsx';
import { ExportImportModal } from './components/ExportImportModal.jsx';

const NEW_ENDPOINT_DRAFT = {
  id: '__new__',
  name: 'New Custom Endpoint',
  description: '',
  method: 'GET',
  path: '/items',
  enabled: true,
  statusCode: 200,
  headers: { 'X-MockForge': 'custom' },
  responseBody: {
    message: 'Hello from MockForge',
    id: '{{uuid}}',
    timestamp: '{{timestamp}}',
  },
  delayMs: 0,
  delayJitterMs: 0,
  errorRate: 0,
  errorStatusCode: 500,
  errorBody: { error: 'Simulated server error', code: 'SIMULATED_ERROR' },
};

export default function App() {
  const [endpoints, setEndpoints] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [activeTab, setActiveTab] = useState('editor');
  const [logs, setLogs] = useState([]);
  const [serverOnline, setServerOnline] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadInitialData = useCallback(async () => {
    try {
      const [epRes, logRes] = await Promise.all([
        apiClient.listEndpoints(),
        apiClient.listLogs({ limit: 200 }),
      ]);
      const list = epRes.endpoints || [];
      setEndpoints(list);
      setLogs(logRes.logs || []);
      setServerOnline(true);
      if (list.length > 0) {
        setSelectedId((prev) => (prev && list.some((e) => e.id === prev) ? prev : list[0].id));
      }
    } catch (err) {
      setServerOnline(false);
      notify(`Cannot connect to MockForge backend: ${err.message}`, true);
    }
  }, [notify]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    const unsubscribe = apiClient.subscribeLogs({
      onLog: (entry) => {
        setLogs((prev) => [entry, ...prev].slice(0, 300));
        setServerOnline(true);
      },
      onCleared: () => {
        setLogs([]);
      },
      onStatus: (connected) => {
        setSseConnected(connected);
        if (connected) setServerOnline(true);
      },
    });

    return unsubscribe;
  }, []);

  const handleSelectEndpoint = (id) => {
    setCreatingNew(false);
    setSelectedId(id);
    setActiveTab('editor');
  };

  const handleCreateNew = () => {
    setCreatingNew(true);
    setSelectedId(null);
    setActiveTab('editor');
  };

  const handleSaveEndpoint = async (payload) => {
    try {
      if (creatingNew) {
        const res = await apiClient.createEndpoint(payload);
        setEndpoints((prev) => [res.endpoint, ...prev]);
        setCreatingNew(false);
        setSelectedId(res.endpoint.id);
        notify(`Created ${res.endpoint.method} ${res.endpoint.path}`);
      } else if (selectedId) {
        const res = await apiClient.updateEndpoint(selectedId, payload);
        setEndpoints((prev) =>
          prev.map((item) => (item.id === selectedId ? res.endpoint : item))
        );
        notify(`Saved ${res.endpoint.method} ${res.endpoint.path}`);
      }
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDeleteEndpoint = async (id) => {
    try {
      await apiClient.deleteEndpoint(id);
      setEndpoints((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id || null);
        }
        return next;
      });
      notify('Endpoint deleted');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleClearLogs = async () => {
    try {
      await apiClient.clearLogs();
      setLogs([]);
      notify('Request logs cleared');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleResetSeed = async () => {
    try {
      const res = await apiClient.resetSeed();
      setEndpoints(res.endpoints || []);
      setCreatingNew(false);
      setSelectedId(res.endpoints?.[0]?.id || null);
      setLogs([]);
      notify('Reset to default demo endpoints');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const activeEndpoint = creatingNew
    ? NEW_ENDPOINT_DRAFT
    : endpoints.find((ep) => ep.id === selectedId) || null;

  return (
    <div className="app-shell">
      <Sidebar
        endpoints={endpoints}
        selectedId={creatingNew ? null : selectedId}
        onSelect={handleSelectEndpoint}
        onCreateNew={handleCreateNew}
        onOpenExportModal={() => setShowExportModal(true)}
        onResetSeed={handleResetSeed}
        serverOnline={serverOnline}
      />

      <main className="main-area">
        <header className="topbar">
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'editor'}
              className={`tab-btn ${activeTab === 'editor' ? 'active' : ''}`}
              onClick={() => setActiveTab('editor')}
            >
              <Layers size={15} />
              Endpoint Designer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'logs'}
              className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`}
              onClick={() => setActiveTab('logs')}
            >
              <Activity size={15} />
              Request Logs
              <span className="tab-count">{logs.length}</span>
            </button>
          </div>

          <div className="topbar-meta">
            <span>Mock Base URL:</span>
            <span className="base-url-chip">{MOCK_BASE}</span>
          </div>
        </header>

        <section className="workspace-content">
          {activeTab === 'editor' ? (
            activeEndpoint ? (
              <EndpointEditor
                endpoint={activeEndpoint}
                isNew={creatingNew}
                onSave={handleSaveEndpoint}
                onDelete={handleDeleteEndpoint}
                onNotify={notify}
              />
            ) : (
              <div className="card empty-state">
                <p>Select an endpoint from the sidebar or create a new simulated API endpoint.</p>
                <button type="button" className="btn btn-primary" onClick={handleCreateNew}>
                  Create First Endpoint
                </button>
              </div>
            )
          ) : (
            <LogViewer
              logs={logs}
              sseConnected={sseConnected}
              onClearLogs={handleClearLogs}
            />
          )}
        </section>
      </main>

      {showExportModal && (
        <ExportImportModal
          onClose={() => setShowExportModal(false)}
          onImported={(nextEndpoints) => {
            setEndpoints(nextEndpoints);
            setCreatingNew(false);
            if (nextEndpoints[0]) setSelectedId(nextEndpoints[0].id);
          }}
          onNotify={notify}
        />
      )}

      {toast && (
        <div className={`toast-banner ${toast.isError ? 'error' : ''}`} role="status">
          {toast.isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
