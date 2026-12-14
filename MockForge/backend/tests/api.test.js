import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { DataStore } from '../src/store/DataStore.js';

function makeTestApp({ seed = false, randomFn = Math.random } = {}) {
  const store = new DataStore({ filePath: null, seed });
  return createApp({ store, randomFn });
}

describe('MockForge API Platform', () => {
  it('creates, lists, updates, and deletes custom REST endpoints', async () => {
    const { app } = makeTestApp({ seed: false });

    const createRes = await request(app)
      .post('/admin/endpoints')
      .send({
        name: 'Get Orders',
        method: 'GET',
        path: '/orders',
        statusCode: 200,
        responseBody: { orders: [{ id: 1 }] },
      })
      .expect(201);

    const id = createRes.body.endpoint.id;
    expect(id).toBeTruthy();

    const listRes = await request(app).get('/admin/endpoints').expect(200);
    expect(listRes.body.endpoints).toHaveLength(1);

    const updateRes = await request(app)
      .put(`/admin/endpoints/${id}`)
      .send({ statusCode: 202, delayMs: 50 })
      .expect(200);
    expect(updateRes.body.endpoint.statusCode).toBe(202);
    expect(updateRes.body.endpoint.delayMs).toBe(50);

    await request(app).delete(`/admin/endpoints/${id}`).expect(200);
    const afterDelete = await request(app).get('/admin/endpoints').expect(200);
    expect(afterDelete.body.endpoints).toHaveLength(0);
  });

  it('supports GET, POST, PUT, and DELETE mock endpoints with customizable JSON responses', async () => {
    const { app } = makeTestApp({ seed: true });

    const getRes = await request(app).get('/mock/tasks').expect(200);
    expect(Array.isArray(getRes.body.items)).toBe(true);
    expect(getRes.headers['x-mockforge-source']).toBe('seed-tasks');

    const postRes = await request(app)
      .post('/mock/tasks')
      .send({ title: 'Build tests', status: 'todo', priority: 'high', assignee: 'Kai' })
      .expect(201);
    expect(postRes.body.title).toBe('Build tests');
    expect(postRes.body.priority).toBe('high');
    expect(postRes.body.id).toMatch(/^tsk-\d+$/);

    const putRes = await request(app)
      .put('/mock/tasks/tsk-101')
      .send({ title: 'Updated task', status: 'done', priority: 'low', assignee: 'Maya' })
      .expect(200);
    expect(putRes.body.id).toBe('tsk-101');
    expect(putRes.body.status).toBe('done');

    const delRes = await request(app).delete('/mock/tasks/tsk-101').expect(200);
    expect(delRes.body.deleted).toBe(true);
    expect(delRes.body.id).toBe('tsk-101');
  });

  it('simulates network latency accurately', async () => {
    const { app } = makeTestApp({ seed: false });

    await request(app)
      .post('/admin/endpoints')
      .send({
        name: 'Slow Endpoint',
        method: 'GET',
        path: '/slow',
        statusCode: 200,
        delayMs: 140,
        responseBody: { ok: true },
      })
      .expect(201);

    const start = Date.now();
    const res = await request(app).get('/mock/slow').expect(200);
    const elapsed = Date.now() - start;

    expect(elapsed).toBeGreaterThanOrEqual(120);
    expect(res.headers['x-mockforge-delay-ms']).toBe('140');
    expect(res.body).toEqual({ ok: true });
  });

  it('simulates server errors according to errorRate, statusCode, and custom errorBody', async () => {
    const { app } = makeTestApp({ seed: false, randomFn: () => 0.25 });

    await request(app)
      .post('/admin/endpoints')
      .send({
        name: 'Flaky Payments',
        method: 'POST',
        path: '/payments',
        statusCode: 200,
        responseBody: { charged: true },
        errorRate: 50, // 0.25 * 100 = 25 < 50 => triggers error
        errorStatusCode: 503,
        errorBody: { error: 'Payment gateway down', retryable: true },
      })
      .expect(201);

    const res = await request(app).post('/mock/payments').send({ amount: 50 }).expect(503);
    expect(res.headers['x-mockforge-error-simulated']).toBe('true');
    expect(res.body).toEqual({ error: 'Payment gateway down', retryable: true });
  });

  it('captures incoming request and response logs, supports filtering and clearing', async () => {
    const { app } = makeTestApp({ seed: true });

    await request(app)
      .post('/mock/tasks')
      .send({ title: 'Log check', status: 'todo', priority: 'medium', assignee: 'Dev' })
      .expect(201);

    await request(app).get('/mock/does-not-exist').expect(404);

    const allLogs = await request(app).get('/admin/logs').expect(200);
    expect(allLogs.body.logs).toHaveLength(2);
    expect(allLogs.body.logs[0].statusCode).toBe(404);
    expect(allLogs.body.logs[0].matched).toBe(false);
    expect(allLogs.body.logs[1].method).toBe('POST');
    expect(allLogs.body.logs[1].requestBody.title).toBe('Log check');

    const postLogs = await request(app).get('/admin/logs?method=POST').expect(200);
    expect(postLogs.body.logs).toHaveLength(1);

    await request(app).delete('/admin/logs').expect(200);
    const cleared = await request(app).get('/admin/logs').expect(200);
    expect(cleared.body.logs).toHaveLength(0);
  });

  it('exports MockForge JSON and OpenAPI 3.0 configs and imports configurations', async () => {
    const { app } = makeTestApp({ seed: true });

    const exportRes = await request(app).get('/admin/export').expect(200);
    expect(exportRes.body.format).toBe('mockforge-config');
    expect(exportRes.body.endpoints.length).toBeGreaterThanOrEqual(4);

    const openApiRes = await request(app).get('/admin/export/openapi').expect(200);
    expect(openApiRes.body.openapi).toBe('3.0.3');
    expect(openApiRes.body.paths['/tasks'].get).toBeDefined();
    expect(openApiRes.body.paths['/tasks/{id}'].put).toBeDefined();

    // Import into a fresh app in replace mode
    const { app: targetApp } = makeTestApp({ seed: false });
    const importRes = await request(targetApp)
      .post('/admin/import')
      .send({
        mode: 'replace',
        endpoints: exportRes.body.endpoints,
      })
      .expect(200);

    expect(importRes.body.imported).toBe(exportRes.body.endpoints.length);

    // Imported route should immediately serve requests
    await request(targetApp).get('/mock/tasks').expect(200);
  });

  it('rejects unsupported HTTP methods with 405 and validates invalid endpoint payloads', async () => {
    const { app } = makeTestApp({ seed: true });

    await request(app).patch('/mock/tasks').expect(405);

    const invalid = await request(app)
      .post('/admin/endpoints')
      .send({ name: '', method: 'INVALID', path: '' })
      .expect(400);
    expect(invalid.body.error).toBe('Validation failed');
  });
});
