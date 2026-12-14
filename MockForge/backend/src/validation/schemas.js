import { z } from 'zod';

export const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'DELETE'];

export const normalizePath = (rawPath) => {
  const trimmed = String(rawPath || '').trim();
  if (!trimmed) return '/';
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const cleaned = withLeadingSlash.replace(/\/{2,}/g, '/');
  return cleaned.length > 1 && cleaned.endsWith('/') ? cleaned.slice(0, -1) : cleaned;
};

export const endpointInputSchema = z.object({
  name: z.string().trim().min(1, 'Endpoint name is required').max(120),
  description: z.string().max(500).optional().default(''),
  method: z.enum(ALLOWED_METHODS),
  path: z
    .string()
    .trim()
    .min(1, 'Path is required')
    .transform(normalizePath)
    .refine((val) => /^\/[a-zA-Z0-9_\-/:.]*$/.test(val), {
      message: 'Path may only contain letters, numbers, /, :, -, _, and .',
    }),
  enabled: z.boolean().optional().default(true),
  statusCode: z.coerce.number().int().min(100).max(599).optional().default(200),
  headers: z.record(z.string(), z.string()).optional().default({}),
  responseBody: z.any().default({}),
  delayMs: z.coerce.number().int().min(0).max(30000).optional().default(0),
  delayJitterMs: z.coerce.number().int().min(0).max(10000).optional().default(0),
  errorRate: z.coerce.number().min(0).max(100).optional().default(0),
  errorStatusCode: z.coerce.number().int().min(400).max(599).optional().default(500),
  errorBody: z
    .any()
    .optional()
    .default({ error: 'Simulated server error', code: 'SIMULATED_ERROR' }),
});

export const endpointUpdateSchema = endpointInputSchema.partial();

export const importConfigSchema = z.object({
  mode: z.enum(['merge', 'replace']).optional().default('merge'),
  endpoints: z.array(endpointInputSchema).min(1, 'At least one endpoint is required'),
});
