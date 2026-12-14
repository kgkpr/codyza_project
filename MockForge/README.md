# MockForge — Simulated REST API Platform

MockForge is a developer platform that enables frontend teams to design, simulate, inspect, and export custom REST APIs without waiting for backend services to be built.

> **Note:** Inspired by the developer-experience problem addressed by Puppeteer (Hack the North 2025), MockForge is an original implementation built from scratch with **Node.js**, **Express**, and **React**.

---

## Key Features

- **Custom REST API Endpoints**: Create, edit, enable/disable, and delete endpoints supporting dynamic path parameters (e.g., `/tasks/:id`, `/users/:userId/posts`).
- **Full CRUD HTTP Methods**: Supports `GET`, `POST`, `PUT`, and `DELETE` requests (with CORS enabled for external clients).
- **Customizable JSON Responses & Templates**: Configure HTTP status codes, custom response headers, and JSON payloads with dynamic tokens:
  - `{{uuid}}` — generated UUID v4
  - `{{timestamp}}` — current ISO-8601 timestamp
  - `{{randomInt(min,max)}}` — bounded random integer
  - `{{params.id}}`, `{{query.search}}`, `{{body.title}}`, `{{headers.authorization}}`
- **Network Delay & Server Error Simulation**: Configure fixed latency (`delayMs`), random jitter (`delayJitterMs`), failure probability (`0–100%`), custom error status codes (`400`, `401`, `429`, `500`, `503`, etc.), and custom JSON error bodies — plus one-click chaos presets (`Healthy`, `Slow 3G`, `Flaky 50%`, `Rate Limit`, `Outage`).
- **Real-Time Request & Response Logs**: Every incoming request to `/mock/*` (including unmatched 404s) is captured with headers, payloads, status codes, actual duration, and fault-injection flags, streamed live to the dashboard via Server-Sent Events (SSE).
- **Export & Import Configurations**: Export API definitions as re-importable **MockForge JSON** or industry-standard **OpenAPI 3.0 JSON**, and import configs in `merge` or `replace` mode.
- **Built-In Live Request Tester**: Test any endpoint directly inside the dashboard or copy a ready-to-run `curl` command.
- **Working Separate Demo Application (`TaskPulse`)**: A standalone React app (`demo-app/`) running on its own port that consumes the simulated REST API to demonstrate CRUD, loading skeletons under latency, and error recovery under simulated server failures.
- **Automated Test Suite**: Unit + integration tests for the backend engine (`Vitest` + `Supertest`) and component tests for the React dashboard (`Vitest` + React Testing Library).

---

## Architecture

```text
MockForge/
├── backend/              # Node.js + Express server (port 4000)
│   ├── src/
│   │   ├── app.js                  # Express app factory
│   │   ├── index.js                # Server entry point
│   │   ├── engine/
│   │   │   ├── routeMatcher.js     # Static & :param route matching
│   │   │   ├── templateEngine.js   # Dynamic JSON token renderer
│   │   │   ├── mockExecutor.js     # Latency, error injection, & logging
│   │   │   └── openApiExporter.js  # OpenAPI 3.0.3 generator
│   │   ├── routes/
│   │   │   ├── adminRoutes.js      # /admin/* CRUD, logs, SSE, export/import
│   │   │   └── mockRoutes.js       # /mock/* dynamic REST router
│   │   ├── services/logBus.js      # Live SSE event bus
│   │   ├── store/
│   │   │   ├── DataStore.js        # Atomic JSON persistence (+ in-memory test mode)
│   │   │   └── seedData.js         # Pre-seeded Tasks & Users demo endpoints
│   │   └── validation/schemas.js   # Zod request validation
│   └── tests/                      # Vitest + Supertest suite
├── dashboard/            # React + Vite developer UI (port 5173)
│   └── src/
│       ├── api/client.js
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── EndpointEditor.jsx
│       │   ├── LogViewer.jsx
│       │   └── ExportImportModal.jsx
│       └── test/App.test.jsx       # React Testing Library suite
└── demo-app/             # Standalone React demo client "TaskPulse" (port 5174)
    └── src/
        ├── api.js
        └── App.jsx
```

---

## Quick Start

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Start all three services together
```bash
npm run dev
```

This launches:
- **MockForge API Server**: `http://localhost:4000` (Mock base URL: `http://localhost:4000/mock`)
- **MockForge Dashboard**: `http://localhost:5173`
- **TaskPulse Demo App**: `http://localhost:5174`

### 3. Try the Live Demo Walkthrough
1. Open **TaskPulse Demo App** (`http://localhost:5174`) — it immediately loads tasks from `GET http://localhost:4000/mock/tasks`.
2. Add, complete, and delete tasks to exercise `POST /tasks`, `PUT /tasks/:id`, and `DELETE /tasks/:id`.
3. Open **MockForge Dashboard** (`http://localhost:5173`) and switch to **Request Logs** to watch those requests stream in real time.
4. Select `GET /tasks` in the sidebar, click **Slow 3G (1500ms)**, click **Save Changes**, then click **Reload** in TaskPulse to see loading skeletons and live latency telemetry.
5. Next, click **Outage (100% 503)**, save, and reload TaskPulse to verify graceful error handling and retry recovery.
6. Click **Export / Import** in the sidebar to download your endpoints as MockForge JSON or OpenAPI 3.0 JSON.

---

## Running Automated Tests

Run all backend and frontend tests:
```bash
npm test
```

Or run them individually:
```bash
npm run test:backend
npm run test:dashboard
```

Build both frontend apps for production:
```bash
npm run build
```
