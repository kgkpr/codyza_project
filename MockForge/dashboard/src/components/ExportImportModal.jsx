import React, { useState } from 'react';
import { Download, FileJson, Upload, X } from 'lucide-react';
import { apiClient } from '../api/client.js';

function triggerJsonDownload(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function ExportImportModal({ onClose, onImported, onNotify }) {
  const [importText, setImportText] = useState('');
  const [mode, setMode] = useState('merge');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleExportMockForge = async () => {
    try {
      const config = await apiClient.exportConfig();
      triggerJsonDownload('mockforge-config.json', config);
      onNotify?.('Exported MockForge JSON configuration');
    } catch (err) {
      onNotify?.(`Export failed: ${err.message}`, true);
    }
  };

  const handleExportOpenApi = async () => {
    try {
      const spec = await apiClient.exportOpenApi();
      triggerJsonDownload('mockforge-openapi-3.0.json', spec);
      onNotify?.('Exported OpenAPI 3.0 specification');
    } catch (err) {
      onNotify?.(`OpenAPI export failed: ${err.message}`, true);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result || ''));
      setError('');
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    setError('');
    let parsed;
    try {
      parsed = JSON.parse(importText);
    } catch (err) {
      setError(`Invalid JSON: ${err.message}`);
      return;
    }

    const endpoints = Array.isArray(parsed) ? parsed : parsed.endpoints;
    if (!Array.isArray(endpoints) || endpoints.length === 0) {
      setError('Configuration must contain a non-empty "endpoints" array.');
      return;
    }

    setBusy(true);
    try {
      const result = await apiClient.importConfig({ mode, endpoints });
      onImported?.(result.endpoints);
      onNotify?.(`Imported ${result.imported} endpoints (${mode} mode)`);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Export and Import">
      <div className="modal-card">
        <div className="modal-header">
          <h3>Export & Import API Configuration</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <label className="field-label">Export Current Endpoints</label>
        <div className="export-grid">
          <button type="button" className="btn btn-primary" onClick={handleExportMockForge}>
            <Download size={15} />
            MockForge JSON
          </button>
          <button type="button" className="btn" onClick={handleExportOpenApi}>
            <FileJson size={15} />
            OpenAPI 3.0 JSON
          </button>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '16px 0' }} />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <label className="field-label" style={{ margin: 0 }}>
            Import MockForge Config JSON
          </label>
          <select
            className="select"
            style={{ width: 150, padding: '5px 8px', fontSize: 12 }}
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="merge">Merge with existing</option>
            <option value="replace">Replace all</option>
          </select>
        </div>

        <input
          type="file"
          accept=".json,application/json"
          onChange={handleFileUpload}
          style={{ marginBottom: 10, fontSize: 12 }}
        />

        <textarea
          className="textarea code-editor small"
          placeholder='Paste exported JSON here (e.g. { "endpoints": [...] })'
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          spellCheck={false}
        />

        {error && (
          <div className="validation-error" role="alert">
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleImport}
            disabled={busy || !importText.trim()}
          >
            <Upload size={14} />
            {busy ? 'Importing...' : 'Import Configuration'}
          </button>
        </div>
      </div>
    </div>
  );
}
