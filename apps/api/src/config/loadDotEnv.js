import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Loads the repo-root `.env` (if present) into `process.env` before config is read.
 *
 * Done in code rather than with `node --env-file-if-exists`: in `--watch` mode Node
 * also watches that path's directory (the repo root), and the embedded MongoDB
 * writing to `.data/` then triggers an endless restart loop. Variables already set
 * in the real environment win. Skipped under tests so a developer's `.env` can't
 * leak into the suite.
 */
const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../.env');

if (process.env.NODE_ENV !== 'test' && fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}
