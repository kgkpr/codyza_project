import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';
import { apiClient } from '../api/client.js';

vi.mock('../api/client.js', () => ({
  ADMIN_BASE: 'http://localhost:4000/admin',
  MOCK_BASE: 'http://localhost:4000/mock',
  apiClient: {
    listEndpoints: vi.fn(),
    listLogs: vi.fn(),
    createEndpoint: vi.fn(),
    updateEndpoint: vi.fn(),
    deleteEndpoint: vi.fn(),
    clearLogs: vi.fn(),
    exportConfig: vi.fn(),
    exportOpenApi: vi.fn(),
    importConfig: vi.fn(),
    resetSeed: vi.fn(),
    sendMockRequest: vi.fn(),
    subscribeLogs: vi.fn(() => () => {}),
  },
}));

const SAMPLE_ENDPOINTS = [
  {
    id: 'ep-1',
    name: 'List Tasks',
    description: 'Returns tasks',
    method: 'GET',
    path: '/tasks',
    enabled: true,
    statusCode: 200,
    headers: { 'X-Test': '1' },
    responseBody: { items: [{ id: '1', title: 'Demo' }] },
    delayMs: 100,
    delayJitterMs: 0,
    errorRate: 0,
    errorStatusCode: 500,
    errorBody: { error: 'boom' },
  },
];

const SAMPLE_LOGS = [
  {
    id: 'log-1',
    timestamp: '2026-12-14T12:00:00.000Z',
    method: 'GET',
    path: '/tasks',
    fullUrl: '/mock/tasks',
    endpointName: 'List Tasks',
    statusCode: 200,
    durationMs: 105,
    simulatedDelayMs: 100,
    errorSimulated: false,
    requestHeaders: {},
    responseHeaders: { 'X-Test': '1' },
    requestBody: null,
    responseBody: { items: [] },
  },
];

describe('MockForge Dashboard UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.listEndpoints.mockResolvedValue({ endpoints: SAMPLE_ENDPOINTS });
    apiClient.listLogs.mockResolvedValue({ logs: SAMPLE_LOGS });
    apiClient.subscribeLogs.mockImplementation(({ onStatus }) => {
      onStatus?.(true);
      return () => {};
    });
  });

  it('loads endpoints from the backend and displays them in the sidebar and editor', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('List Tasks')).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue('List Tasks')).toBeInTheDocument();
    expect(screen.getByLabelText(/route path/i)).toHaveValue('/tasks');
  });

  it('creates a new custom endpoint when submitted', async () => {
    const user = userEvent.setup();
    apiClient.createEndpoint.mockResolvedValue({
      endpoint: {
        id: 'ep-2',
        name: 'Create Invoice',
        description: '',
        method: 'POST',
        path: '/invoices',
        enabled: true,
        statusCode: 201,
        headers: {},
        responseBody: { created: true },
        delayMs: 0,
        delayJitterMs: 0,
        errorRate: 0,
        errorStatusCode: 500,
        errorBody: { error: 'fail' },
      },
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText('List Tasks')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /new endpoint/i }));

    const nameInput = screen.getByLabelText('Endpoint Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Create Invoice');

    const methodSelect = screen.getByLabelText('Method');
    await user.selectOptions(methodSelect, 'POST');

    const pathInput = screen.getByLabelText(/route path/i);
    await user.clear(pathInput);
    await user.type(pathInput, '/invoices');

    await user.click(screen.getByRole('button', { name: /create endpoint/i }));

    await waitFor(() => {
      expect(apiClient.createEndpoint).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Create Invoice',
          method: 'POST',
          path: '/invoices',
        })
      );
    });
  });

  it('shows a validation alert if response JSON is malformed', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByText('List Tasks')).toBeInTheDocument());

    const jsonEditor = screen.getByLabelText('Response Body JSON');
    await user.clear(jsonEditor);
    await user.type(jsonEditor, '{{not valid json');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/json error/i);
    expect(apiClient.updateEndpoint).not.toHaveBeenCalled();
  });

  it('switches to Request Logs tab and displays captured traffic', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByText('List Tasks')).toBeInTheDocument());

    await user.click(screen.getByRole('tab', { name: /request logs/i }));

    expect(await screen.findByText('/mock/tasks')).toBeInTheDocument();
    expect(screen.getByText(/HTTP 200/)).toBeInTheDocument();
  });
});
