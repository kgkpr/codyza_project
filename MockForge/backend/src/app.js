import express from 'express';
import cors from 'cors';
import { DataStore } from './store/DataStore.js';
import { LogBus } from './services/logBus.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { createMockRouter } from './routes/mockRoutes.js';

export function createApp({ store, logBus = new LogBus(), randomFn = Math.random } = {}) {
  const activeStore = store || new DataStore({ seed: true });
  const app = express();

  app.use(
    cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      exposedHeaders: [
        'X-MockForge-Endpoint',
        'X-MockForge-Delay-Ms',
        'X-MockForge-Error-Simulated',
        'X-MockForge-Source',
      ],
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Malformed JSON error handler
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Malformed JSON request body' });
    }
    return next(err);
  });

  app.get('/', (_req, res) => {
    res.json({
      name: 'MockForge API Server',
      adminApi: '/admin',
      mockBaseUrl: '/mock',
      docs: 'Use /admin/endpoints to manage routes and /mock/* to invoke them.',
    });
  });

  app.use('/admin', createAdminRouter({ store: activeStore, logBus }));
  app.use('/mock', createMockRouter({ store: activeStore, logBus, randomFn }));

  return { app, store: activeStore, logBus };
}
