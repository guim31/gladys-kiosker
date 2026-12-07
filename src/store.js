// -----------------------------------------------------------------------------
// What the integration remembers across restarts, in /data/kiosks.json (the
// only writable volume): for each configured address, the Kiosker deviceId
// and model last seen there. So a kiosk off at startup keeps its device in
// the Discovery tab and is reported offline instead of vanishing.
// Never the token: it stays in the Gladys configuration.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'kiosker-store' });

export const DEFAULT_STORE_PATH = '/data/kiosks.json';

export class Store {
  constructor(path = DEFAULT_STORE_PATH) {
    this.path = path;
  }

  async load() {
    try {
      const data = JSON.parse(await readFile(this.path, 'utf8'));
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.warn(`Cannot read ${this.path}, starting empty: ${err.message}`);
      }
      return {};
    }
  }

  async save(data) {
    try {
      await mkdir(dirname(this.path), { recursive: true });
      const tmp = `${this.path}.tmp`;
      await writeFile(tmp, JSON.stringify(data, null, 2));
      await rename(tmp, this.path);
    } catch (err) {
      logger.warn(`Cannot write ${this.path}: ${err.message}`);
    }
  }
}

/** In-memory store, for the tests. */
export class MemoryStore {
  constructor(data = {}) {
    this.data = structuredClone(data);
  }

  async load() {
    return structuredClone(this.data);
  }

  async save(data) {
    this.data = structuredClone(data);
  }
}
