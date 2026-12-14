import { describe, expect, it } from 'vitest';
import { renderTemplate } from '../src/engine/templateEngine.js';

describe('templateEngine', () => {
  it('renders params, query, and body tokens recursively', () => {
    const template = {
      id: '{{params.id}}',
      greeting: 'Hello {{body.user.name}}',
      filter: '{{query.status}}',
      tags: ['{{params.id}}', 'static'],
    };

    const output = renderTemplate(template, {
      params: { id: 'tsk-7' },
      query: { status: 'open' },
      body: { user: { name: 'Ada' } },
    });

    expect(output).toEqual({
      id: 'tsk-7',
      greeting: 'Hello Ada',
      filter: 'open',
      tags: ['tsk-7', 'static'],
    });
  });

  it('generates uuid, timestamp, and bounded randomInt tokens', () => {
    const output = renderTemplate({
      id: '{{uuid}}',
      createdAt: '{{timestamp}}',
      score: '{{randomInt(10,20)}}',
    });

    expect(output.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(Number.isNaN(Date.parse(output.createdAt))).toBe(false);
    expect(typeof output.score).toBe('number');
    expect(output.score).toBeGreaterThanOrEqual(10);
    expect(output.score).toBeLessThanOrEqual(20);
  });
});
