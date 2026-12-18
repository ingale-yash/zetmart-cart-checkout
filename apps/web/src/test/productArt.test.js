import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Browsers refuse to render an SVG that is not well-formed XML, so a single
// unescaped character in a product name silently breaks its image.
const dir = path.resolve(import.meta.dirname, '../../public/images/products');
const files = readdirSync(dir).filter((f) => f.endsWith('.svg'));

describe('generated product art', () => {
  it('has an illustration for every seeded product', () => {
    expect(files).toHaveLength(18);
  });

  it.each(files)('%s is well-formed SVG', (file) => {
    const doc = new DOMParser().parseFromString(
      readFileSync(path.join(dir, file), 'utf8'),
      'image/svg+xml',
    );
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.documentElement.nodeName).toBe('svg');
  });
});
