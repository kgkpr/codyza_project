import express from 'express';
import { ALLOWED_METHODS } from '../validation/schemas.js';
import { executeMockRequest } from '../engine/mockExecutor.js';

export function createMockRouter({ store, logBus, randomFn }) {
  const router = express.Router();

  router.all('*', async (req, res) => {
    const method = req.method.toUpperCase();

    if (!ALLOWED_METHODS.includes(method)) {
      return res.status(405).json({
        error: `Method ${method} is not supported by MockForge`,
        allowedMethods: ALLOWED_METHODS,
      });
    }

    const result = await executeMockRequest({
      store,
      logBus,
      method,
      requestPath: req.path || '/',
      fullUrl: req.originalUrl,
      query: req.query,
      headers: req.headers,
      body: req.body,
      randomFn,
    });

    for (const [key, value] of Object.entries(result.headers || {})) {
      res.setHeader(key, value);
    }

    if (result.statusCode === 204) {
      return res.status(204).end();
    }

    return res.status(result.statusCode).json(result.body);
  });

  return router;
}
