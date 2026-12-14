import { describe, expect, it } from 'vitest';
import { findMatchingEndpoint, matchRoutePattern } from '../src/engine/routeMatcher.js';

describe('routeMatcher', () => {
  it('matches exact static paths', () => {
    const res = matchRoutePattern('/tasks', '/tasks');
    expect(res.matched).toBe(true);
    expect(res.params).toEqual({});
  });

  it('extracts dynamic path parameters', () => {
    const res = matchRoutePattern('/users/:userId/tasks/:taskId', '/users/42/tasks/tsk-99');
    expect(res.matched).toBe(true);
    expect(res.params).toEqual({ userId: '42', taskId: 'tsk-99' });
  });

  it('prefers static route over parameterized route when both match', () => {
    const endpoints = [
      { id: 'param', method: 'GET', path: '/users/:id', enabled: true },
      { id: 'static', method: 'GET', path: '/users/me', enabled: true },
    ];
    const match = findMatchingEndpoint(endpoints, 'GET', '/users/me');
    expect(match?.endpoint.id).toBe('static');
  });

  it('ignores disabled endpoints and mismatched HTTP methods', () => {
    const endpoints = [
      { id: 'disabled', method: 'GET', path: '/tasks', enabled: false },
      { id: 'post-only', method: 'POST', path: '/tasks', enabled: true },
    ];
    expect(findMatchingEndpoint(endpoints, 'GET', '/tasks')).toBeNull();
    expect(findMatchingEndpoint(endpoints, 'POST', '/tasks')?.endpoint.id).toBe('post-only');
  });
});
