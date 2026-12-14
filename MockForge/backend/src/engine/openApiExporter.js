/**
 * Converts MockForge endpoint definitions into an OpenAPI 3.0.3 JSON document.
 */
export function buildOpenApiSpec(endpoints, { serverUrl = 'http://localhost:4000/mock' } = {}) {
  const paths = {};

  for (const ep of endpoints) {
    // Convert :param syntax to OpenAPI {param} syntax
    const paramNames = [];
    const openApiPath = ep.path.replace(/:([a-zA-Z0-9_]+)/g, (_m, name) => {
      paramNames.push(name);
      return `{${name}}`;
    });

    if (!paths[openApiPath]) {
      paths[openApiPath] = {};
    }

    const methodKey = ep.method.toLowerCase();
    const parameters = paramNames.map((name) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: 'string' },
    }));

    const operation = {
      summary: ep.name,
      description: ep.description || `Simulated ${ep.method} ${ep.path} endpoint`,
      operationId: `${methodKey}_${ep.id.replace(/[^a-zA-Z0-9_]/g, '_')}`,
      ...(parameters.length > 0 ? { parameters } : {}),
      ...(ep.method === 'POST' || ep.method === 'PUT'
        ? {
            requestBody: {
              required: false,
              content: {
                'application/json': {
                  schema: { type: 'object' },
                },
              },
            },
          }
        : {}),
      responses: {
        [String(ep.statusCode)]: {
          description: `Simulated ${ep.statusCode} response`,
          content: {
            'application/json': {
              example: ep.responseBody,
            },
          },
        },
      },
      'x-mockforge': {
        enabled: ep.enabled,
        delayMs: ep.delayMs,
        delayJitterMs: ep.delayJitterMs,
        errorRate: ep.errorRate,
        errorStatusCode: ep.errorStatusCode,
      },
    };

    if (ep.errorRate > 0) {
      operation.responses[String(ep.errorStatusCode)] = {
        description: `Simulated error (${ep.errorRate}% probability)`,
        content: {
          'application/json': {
            example: ep.errorBody,
          },
        },
      };
    }

    paths[openApiPath][methodKey] = operation;
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'MockForge Simulated API',
      version: '1.0.0',
      description: 'Exported from MockForge API Simulation Platform',
    },
    servers: [{ url: serverUrl }],
    paths,
  };
}
