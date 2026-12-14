import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { callMockApi } from './api.js';

const DEFAULT_MOCK_URL = import.meta.env.VITE_MOCK_API_URL || 'http://localhost:4000/mock';

export default function App() {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_MOCK_URL);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [errorState, setErrorState] = useState(null);
  const [lastTrace, setLastTrace] = useState(null);

  // Create form
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [assignee, setAssignee] = useState('Jordan Kim');

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const { data, trace } = await callMockApi(baseUrl, {
        method: 'GET',
        path: '/tasks',
      });
      setLastTrace(trace);
      const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
      setTasks(list);
    } catch (err) {
      if (err.trace) setLastTrace(err.trace);
      setErrorState({
        message: err.message,
        status: err.trace?.status || 'NETWORK',
        payload: err.trace?.body || { error: err.message },
        retry: () => fetchTasks(),
      });
    } finally {
      setLoading(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setErrorState(null);
    setBusyId('create');

    const payload = {
      title: title.trim(),
      status: 'todo',
      priority,
      assignee: assignee.trim() || 'Unassigned',
    };

    try {
      const { data, trace } = await callMockApi(baseUrl, {
        method: 'POST',
        path: '/tasks',
        body: payload,
      });
      setLastTrace(trace);
      const created = {
        id: data?.id || `local-${Date.now()}`,
        title: data?.title || payload.title,
        status: data?.status || payload.status,
        priority: data?.priority || payload.priority,
        assignee: data?.assignee || payload.assignee,
        updatedAt: data?.updatedAt || new Date().toISOString(),
      };
      setTasks((prev) => [created, ...prev]);
      setTitle('');
    } catch (err) {
      if (err.trace) setLastTrace(err.trace);
      setErrorState({
        message: err.message,
        status: err.trace?.status || 'NETWORK',
        payload: err.trace?.body || { error: err.message },
        retry: () => handleCreateTask(e),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStatus = async (task) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    setErrorState(null);
    setBusyId(task.id);

    try {
      const { data, trace } = await callMockApi(baseUrl, {
        method: 'PUT',
        path: `/tasks/${task.id}`,
        body: {
          title: task.title,
          status: nextStatus,
          priority: task.priority,
          assignee: task.assignee,
        },
      });
      setLastTrace(trace);
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                status: data?.status || nextStatus,
                updatedAt: data?.updatedAt || new Date().toISOString(),
              }
            : item
        )
      );
    } catch (err) {
      if (err.trace) setLastTrace(err.trace);
      setErrorState({
        message: err.message,
        status: err.trace?.status || 'NETWORK',
        payload: err.trace?.body || { error: err.message },
        retry: () => handleToggleStatus(task),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTask = async (task) => {
    setErrorState(null);
    setBusyId(task.id);

    try {
      const { trace } = await callMockApi(baseUrl, {
        method: 'DELETE',
        path: `/tasks/${task.id}`,
      });
      setLastTrace(trace);
      setTasks((prev) => prev.filter((item) => item.id !== task.id));
    } catch (err) {
      if (err.trace) setLastTrace(err.trace);
      setErrorState({
        message: err.message,
        status: err.trace?.status || 'NETWORK',
        payload: err.trace?.body || { error: err.message },
        retry: () => handleDeleteTask(task),
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <Layers size={20} />
          </div>
          <div>
            <h1>TaskPulse Demo App</h1>
            <p>
              Separate React frontend built entirely against simulated MockForge REST endpoints
            </p>
          </div>
        </div>

        <button type="button" className="btn" onClick={fetchTasks} disabled={loading}>
          <RefreshCw size={14} />
          {loading ? 'Loading...' : 'Reload (GET /tasks)'}
        </button>
      </header>

      {/* Connection Bar */}
      <div className="card connection-bar">
        <label htmlFor="mock-url">Mock API Base URL</label>
        <input
          id="mock-url"
          type="text"
          className="input mono"
          style={{ flex: 1, minWidth: 260 }}
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
        />
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>
          Try adding delay or 503 errors in MockForge Dashboard (port 5173) and click Reload!
        </span>
      </div>

      {/* Simulated Error Recovery Banner */}
      {errorState && (
        <div className="error-banner" role="alert">
          <div className="error-banner-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <AlertTriangle size={17} />
              <span>
                API Request Failed (HTTP {errorState.status}): {errorState.message}
              </span>
            </div>
            <button type="button" className="btn btn-danger" onClick={errorState.retry}>
              <RefreshCw size={13} />
              Retry Request
            </button>
          </div>
          <pre className="error-pre">{JSON.stringify(errorState.payload, null, 2)}</pre>
        </div>
      )}

      {/* Create Task Form (POST /tasks) */}
      <div className="card">
        <form className="form-grid" onSubmit={handleCreateTask}>
          <input
            type="text"
            className="input"
            placeholder="Add a task to test POST /tasks..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select
            className="select"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            aria-label="Priority"
          >
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
          <input
            type="text"
            className="input"
            placeholder="Assignee"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busyId === 'create' || !title.trim()}
          >
            <Plus size={15} />
            {busyId === 'create' ? 'Creating...' : 'Add Task'}
          </button>
        </form>
      </div>

      {/* Task Board */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <strong>Tasks ({tasks.length})</strong>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            Click check to call <code>PUT /tasks/:id</code> · Click trash to call{' '}
            <code>DELETE /tasks/:id</code>
          </span>
        </div>

        {loading ? (
          <div className="task-list" aria-busy="true" aria-label="Loading tasks">
            <div className="skeleton" />
            <div className="skeleton" />
            <div className="skeleton" />
          </div>
        ) : tasks.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px 0' }}>
            No tasks returned from <code>GET /tasks</code>.
          </p>
        ) : (
          <div className="task-list">
            {tasks.map((task) => {
              const isDone = task.status === 'done';
              return (
                <div key={task.id} className="task-card">
                  <div className="task-left">
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: 6 }}
                      onClick={() => handleToggleStatus(task)}
                      disabled={busyId === task.id}
                      aria-label={`Toggle ${task.title}`}
                    >
                      {isDone ? (
                        <CheckCircle2 size={18} color="#059669" />
                      ) : (
                        <Circle size={18} color="#94a3b8" />
                      )}
                    </button>
                    <div>
                      <div className={`task-title ${isDone ? 'done' : ''}`}>{task.title}</div>
                      <div className="task-meta">
                        <span className="pill pill-status">{task.id}</span>
                        <span className={`pill pill-${task.priority || 'medium'}`}>
                          {task.priority || 'medium'}
                        </span>
                        <span>{task.assignee || 'Unassigned'}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleDeleteTask(task)}
                    disabled={busyId === task.id}
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live API Telemetry Card */}
      {lastTrace && (
        <div className="telemetry-card">
          <div className="telemetry-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <strong className="mono">{lastTrace.method}</strong>
              <code style={{ color: '#38bdf8' }}>{lastTrace.url}</code>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="mono">HTTP {lastTrace.status}</span>
              <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={12} />
                {lastTrace.durationMs}ms
              </span>
              {lastTrace.errorSimulated && (
                <span style={{ color: '#fda4af', fontWeight: 600 }}>Simulated Error</span>
              )}
              <span style={{ color: '#94a3b8' }}>{lastTrace.timestamp}</span>
            </div>
          </div>
          <pre className="telemetry-pre">{JSON.stringify(lastTrace.body, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
