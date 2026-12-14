import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { DataStore } from './store/DataStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 4000;
const STORE_PATH =
  process.env.MOCKFORGE_STORE_PATH || path.join(__dirname, '..', 'data', 'store.json');

const store = new DataStore({ filePath: STORE_PATH, seed: true });
const { app } = createApp({ store });

app.listen(PORT, () => {
  console.log(`[MockForge] Server running at http://localhost:${PORT}`);
  console.log(`[MockForge] Admin API:  http://localhost:${PORT}/admin/endpoints`);
  console.log(`[MockForge] Mock Base:  http://localhost:${PORT}/mock`);
});
