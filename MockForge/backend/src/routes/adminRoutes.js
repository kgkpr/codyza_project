import express from 'express';
import {
  endpointInputSchema,
  endpointUpdateSchema,
  importConfigSchema,
} from '../validation/schemas.js';
import { buildOpenApiSpec } from '../engine/openApiExporter.js';

function formatZodError(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'root',
    message: issue.message,
  }));
}

export function createAdminRouter({ store, logBus }) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    const endpoints = store.listEndpoints();
    const logs = store.listLogs({ limit: 500 });
    res.json({
      status: 'ok',
      service: 'mockforge-backend',
      endpointCount: endpoints.length,
      enabledCount: endpoints.filter((e) => e.enabled).length,
      logCount: logs.length,
      timestamp: new Date().toISOString(),
    });
  });

  // Endpoints CRUD
  router.get('/endpoints', (_req, res) => {
    res.json({ endpoints: store.listEndpoints() });
  });

  router.get('/endpoints/:id', (req, res) => {
    const endpoint = store.getEndpoint(req.params.id);
    if (!endpoint) {
      return res.status(404).json({ error: 'Endpoint not found' });
    }
    return res.json({ endpoint });
  });

  router.post('/endpoints', (req, res) => {
    const parsed = endpointInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: formatZodError(parsed.error),
      });
    }
    const created = store.createEndpoint(parsed.data);
    return res.status(201).json({ endpoint: created });
  });

  router.put('/endpoints/:id', (req, res) => {
    const parsed = endpointUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: formatZodError(parsed.error),
      });
    }
    const updated = store.updateEndpoint(req.params.id, parsed.data);
    if (!updated) {
      return res.status(404).json({ error: 'Endpoint not found' });
    }
    return res.json({ endpoint: updated });
  });

  router.delete('/endpoints/:id', (req, res) => {
    const deleted = store.deleteEndpoint(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Endpoint not found' });
    }
    return res.json({ deleted: true, id: req.params.id });
  });

  // Request & Response Logs
  router.get('/logs', (req, res) => {
    const { method, statusCategory, search, limit } = req.query;
    const logs = store.listLogs({ method, statusCategory, search, limit });
    res.json({ logs, total: logs.length });
  });

  router.delete('/logs', (_req, res) => {
    store.clearLogs();
    logBus?.emitCleared();
    res.json({ cleared: true });
  });

  // Live SSE Stream for incoming mock requests
  router.get('/logs/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const onLog = (entry) => {
      res.write(`event: log\ndata: ${JSON.stringify(entry)}\n\n`);
    };

    const onCleared = () => {
      res.write(`event: cleared\ndata: {}\n\n`);
    };

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 20000);

    logBus?.on('log', onLog);
    logBus?.on('cleared', onCleared);

    req.on('close', () => {
      clearInterval(keepAlive);
      logBus?.off('log', onLog);
      logBus?.off('cleared', onCleared);
    });
  });

  // Export & Import Configurations
  router.get('/export', (_req, res) => {
    const payload = {
      format: 'mockforge-config',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      endpoints: store.listEndpoints().map(({ id, createdAt, updatedAt, ...rest }) => rest),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="mockforge-config.json"');
    res.json(payload);
  });

  router.get('/export/openapi', (req, res) => {
    const host = req.get('host') || 'localhost:4000';
    const protocol = req.protocol || 'http';
    const spec = buildOpenApiSpec(store.listEndpoints(), {
      serverUrl: `${protocol}://${host}/mock`,
    });
    res.setHeader('Content-Disposition', 'attachment; filename="mockforge-openapi.json"');
    res.json(spec);
  });

  router.post('/import', (req, res) => {
    const parsed = importConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid configuration format',
        details: formatZodError(parsed.error),
      });
    }
    const endpoints = store.importEndpoints(parsed.data.endpoints, parsed.data.mode);
    return res.json({
      imported: parsed.data.endpoints.length,
      mode: parsed.data.mode,
      endpoints,
    });
  });

  router.post('/reset', (_req, res) => {
    const endpoints = store.resetToSeed();
    logBus?.emitCleared();
    res.json({ reset: true, endpoints });
  });

  return router;
}
