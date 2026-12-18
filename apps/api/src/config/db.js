import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { logger } from './logger.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/**
 * Fixed port for the persistent embedded database. The replica-set config stored
 * in the data directory records host:port, so a random port would stop the node
 * from rejoining its own replica set after a restart. 27117 avoids clashing with
 * a regular MongoDB on 27017.
 */
export const EMBEDDED_MONGO_PORT = 27117;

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
   * @param {{ uri?: string, persistDir?: string | null, port?: number }} [options]
   *   `persistDir: null` gives a throw-away in-memory DB on a random port (used by tests).
   * @returns {Promise<{ uri: string, embedded: boolean }>}
   */
  async connect({
    uri,
    persistDir = path.join(repoRoot, '.data', 'mongo'),
    port = EMBEDDED_MONGO_PORT,
  } = {}) {
    let connectionUri = uri;
    let embedded = false;

    if (!connectionUri) {
      // Development-only dependency: production installs skip it and must set MONGODB_URI.
      const { MongoMemoryReplSet } = await import('mongodb-memory-server').catch(() => {
        throw new Error(
          'MONGODB_URI is not set and the embedded dev database is not installed. Set MONGODB_URI.',
        );
      });
      const instanceOpts = [{ storageEngine: 'wiredTiger' }];
      if (persistDir) {
        fs.mkdirSync(persistDir, { recursive: true });
        instanceOpts[0].dbPath = persistDir;
        instanceOpts[0].port = port;
      }
      this.#memoryServer = await MongoMemoryReplSet.create({
        replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
        instanceOpts,
      });
      connectionUri = this.#memoryServer.getUri('zetmart');
      embedded = true;

      // mongodb-memory-server silently falls back to another port when the requested
      // one is busy; that would corrupt the persisted replica-set config on next start.
      const actualPort = Number(new URL(connectionUri).port);
      if (persistDir && actualPort !== port) {
        await this.#memoryServer.stop();
        this.#memoryServer = null;
        throw new Error(
          `Port ${port} for the embedded MongoDB is in use. Free it, or set MONGODB_URI to use your own MongoDB.`,
        );
      }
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
