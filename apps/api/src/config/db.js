import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { logger } from './logger.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/**
 * Owns the MongoDB connection lifecycle.
 *
 * If a `MONGODB_URI` is supplied it connects to it. Otherwise it boots a local
 * single-node replica set via `mongodb-memory-server` (data persisted under
 * `.data/mongo`) so the app runs with zero external setup. A replica set is
 * required because order placement uses multi-document transactions.
 */
export class Database {
  /** @type {import('mongodb-memory-server').MongoMemoryReplSet | null} */
  #memoryServer = null;

  /**
   * @param {{ uri?: string, persistDir?: string | null }} [options]
   *   `persistDir: null` gives a throw-away in-memory DB (used by tests).
   * @returns {Promise<{ uri: string, embedded: boolean }>}
   */
  async connect({ uri, persistDir = path.join(repoRoot, '.data', 'mongo') } = {}) {
    let connectionUri = uri;
    let embedded = false;

    if (!connectionUri) {
      const { MongoMemoryReplSet } = await import('mongodb-memory-server');
      const instanceOpts = [{ storageEngine: 'wiredTiger' }];
      if (persistDir) {
        fs.mkdirSync(persistDir, { recursive: true });
        instanceOpts[0].dbPath = persistDir;
      }
      this.#memoryServer = await MongoMemoryReplSet.create({
        replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
        instanceOpts,
      });
      connectionUri = this.#memoryServer.getUri('zetmart');
      embedded = true;
      logger.info({ persistDir }, 'Started embedded MongoDB replica set');
    }

    mongoose.set('strictQuery', true);
    await mongoose.connect(connectionUri, { serverSelectionTimeoutMS: 10_000 });
    logger.info({ embedded }, 'Connected to MongoDB');
    return { uri: connectionUri, embedded };
  }

  /** @returns {boolean} */
  isConnected() {
    return mongoose.connection.readyState === 1;
  }

  async disconnect() {
    await mongoose.disconnect();
    if (this.#memoryServer) {
      await this.#memoryServer.stop();
      this.#memoryServer = null;
    }
  }
}
