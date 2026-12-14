import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createSeedEndpoints } from './seedData.js';

const MAX_LOGS = 500;

export class DataStore {
  constructor({ filePath = null, seed = true } = {}) {
    this.filePath = filePath;
    this.endpoints = [];
    this.logs = [];

    if (this.filePath) {
      this.#loadFromDisk(seed);
    } else if (seed) {
      this.endpoints = createSeedEndpoints();
    }
  }

  #loadFromDisk(seed) {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.endpoints = Array.isArray(parsed.endpoints) ? parsed.endpoints : [];
        this.logs = Array.isArray(parsed.logs) ? parsed.logs.slice(0, MAX_LOGS) : [];
        return;
      }
    } catch {
      // Fall through to fresh initialization if file is corrupted
    }

    if (seed) {
      this.endpoints = createSeedEndpoints();
    }
    this.#persist();
  }

  #persist() {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempPath = `${this.filePath}.tmp`;
    const payload = JSON.stringify(
      {
        version: '1.0',
        updatedAt: new Date().toISOString(),
        endpoints: this.endpoints,
        logs: this.logs,
      },
      null,
      2
    );
    fs.writeFileSync(tempPath, payload, 'utf8');
    fs.renameSync(tempPath, this.filePath);
  }

  listEndpoints() {
    return [...this.endpoints];
  }

  getEndpoint(id) {
    return this.endpoints.find((ep) => ep.id === id) || null;
  }

  createEndpoint(data) {
    const now = new Date().toISOString();
    const endpoint = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    this.endpoints.unshift(endpoint);
    this.#persist();
    return endpoint;
  }

  updateEndpoint(id, patch) {
    const idx = this.endpoints.findIndex((ep) => ep.id === id);
    if (idx === -1) return null;
    const updated = {
      ...this.endpoints[idx],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    this.endpoints[idx] = updated;
    this.#persist();
    return updated;
  }

  deleteEndpoint(id) {
    const idx = this.endpoints.findIndex((ep) => ep.id === id);
    if (idx === -1) return false;
    this.endpoints.splice(idx, 1);
    this.#persist();
    return true;
  }

  importEndpoints(endpointsData, mode = 'merge') {
    const now = new Date().toISOString();
    const created = endpointsData.map((item) => ({
      id: crypto.randomUUID(),
      ...item,
      createdAt: now,
      updatedAt: now,
    }));

    if (mode === 'replace') {
      this.endpoints = created;
    } else {
      // Replace any endpoint with identical method+path, otherwise prepend
      for (const incoming of created) {
        const existingIdx = this.endpoints.findIndex(
          (ep) => ep.method === incoming.method && ep.path === incoming.path
        );
        if (existingIdx !== -1) {
          this.endpoints[existingIdx] = {
            ...incoming,
            id: this.endpoints[existingIdx].id,
            createdAt: this.endpoints[existingIdx].createdAt,
          };
        } else {
          this.endpoints.unshift(incoming);
        }
      }
    }

    this.#persist();
    return this.listEndpoints();
  }

  resetToSeed() {
    this.endpoints = createSeedEndpoints();
    this.logs = [];
    this.#persist();
    return this.listEndpoints();
  }

  addLog(entry) {
    const record = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.logs.unshift(record);
    if (this.logs.length > MAX_LOGS) {
      this.logs = this.logs.slice(0, MAX_LOGS);
    }
    this.#persist();
    return record;
  }

  listLogs({ method, statusCategory, search, limit = 100 } = {}) {
    let result = this.logs;

    if (method && method !== 'ALL') {
      result = result.filter((log) => log.method === method.toUpperCase());
    }

    if (statusCategory && statusCategory !== 'ALL') {
      if (statusCategory === '2xx') {
        result = result.filter((l) => l.statusCode >= 200 && l.statusCode < 300);
      } else if (statusCategory === '4xx') {
        result = result.filter((l) => l.statusCode >= 400 && l.statusCode < 500);
      } else if (statusCategory === '5xx') {
        result = result.filter((l) => l.statusCode >= 500 && l.statusCode < 600);
      }
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (l) =>
          l.path.toLowerCase().includes(q) ||
          (l.endpointName && l.endpointName.toLowerCase().includes(q)) ||
          String(l.statusCode).includes(q)
      );
    }

    const parsedLimit = Math.min(Math.max(Number(limit) || 100, 1), MAX_LOGS);
    return result.slice(0, parsedLimit);
  }

  clearLogs() {
    this.logs = [];
    this.#persist();
  }
}
