/**
 * Generates the blueprint-style product illustrations in public/images/products.
 * Run: node apps/web/scripts/generate-product-art.mjs
 * Pure SVG (no external assets), so images never break or hotlink.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedProductsData } from '../../api/src/seed/products.data.js';

const outDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/images/products',
);
fs.mkdirSync(outDir, { recursive: true });

const STROKE = '#0f1c2e';
const ACCENT = '#f76707';

/** Category motifs drawn on a 400×400 canvas, centred around (200, 190). */
const motifs = {
  'Power Tools': (v) => `
    <g stroke="${STROKE}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
      <path d="M95 135 h170 a30 30 0 0 1 30 30 v20 a30 30 0 0 1 -30 30 h-60 l-25 95 h-55 l20 -95 h-50 a20 20 0 0 1 -20 -20 v-40 a20 20 0 0 1 20 -20z" fill="#fff"/>
      <rect x="295" y="160" width="${30 + v * 6}" height="30" rx="6" fill="#d9dfe7"/>
      <path d="M${325 + v * 6} 175 h${28 - v * 2}" stroke-width="8"/>
      <rect x="125" y="310" width="85" height="28" rx="6" fill="${ACCENT}"/>
      <circle cx="150" cy="175" r="16" fill="${ACCENT}"/>
      <path d="M215 160 v30 M235 160 v30" stroke="#5b6b80" stroke-width="5"/>
    </g>`,
  'Hand Tools': (v) => `
    <g stroke="${STROKE}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" transform="rotate(${-30 + v * 6} 200 200)">
      <path d="M110 170 a45 45 0 1 1 30 70 l110 0 a45 45 0 1 1 0 -50 l-110 0 a45 45 0 0 1 -30 -20z" fill="#fff"/>
      <circle cx="98" cy="205" r="18" fill="${ACCENT}"/>
      <path d="M300 182 l20 -12 v60 l-20 -12" fill="#d9dfe7"/>
      <path d="M160 205 h80" stroke="#5b6b80" stroke-width="4" stroke-dasharray="6 8"/>
    </g>`,
  Fasteners: (v) => `
    <g stroke="${STROKE}" stroke-width="6" stroke-linejoin="round">
      <polygon points="200,70 262,105 262,175 200,210 138,175 138,105" fill="#fff"/>
      <circle cx="200" cy="140" r="${26 + v}" fill="${ACCENT}"/>
      <rect x="178" y="205" width="44" height="125" fill="#d9dfe7"/>
      <path d="M178 225 l44 12 M178 250 l44 12 M178 275 l44 12 M178 300 l44 12" stroke-width="4"/>
    </g>`,
  'Electronics & Components': (v) => `
    <g stroke="${STROKE}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
      <rect x="110" y="100" width="180" height="180" rx="14" fill="#fff"/>
      <rect x="150" y="140" width="100" height="100" rx="8" fill="${ACCENT}"/>
      ${[0, 1, 2, 3, 4]
        .map((i) => {
          const o = 125 + i * 37;
          return `<path d="M${o} 100 v-28 M${o} 280 v28 M110 ${o} h-28 M290 ${o} h28"/>`;
        })
        .join('')}
      <circle cx="${175 + v * 4}" cy="165" r="7" fill="#fff" stroke="none"/>
    </g>`,
  'Safety Gear': (v) => `
    <g stroke="${STROKE}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
      <path d="M95 250 a105 105 0 0 1 210 0z" fill="${ACCENT}"/>
      <path d="M200 145 v105 M160 160 l10 90 M240 160 l-10 90" stroke="#fff" stroke-width="6"/>
      <path d="M70 250 h260 a10 10 0 0 1 0 22 h-260 a10 10 0 0 1 0 -22z" fill="#fff"/>
      <rect x="${170 - v * 2}" y="290" width="${60 + v * 4}" height="16" rx="8" fill="#d9dfe7"/>
    </g>`,
};

const escape = (s) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

seedProductsData.forEach((p, index) => {
  const variant = index % 5;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${escape(p.name)}">
  <defs>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M20 0H0V20" fill="none" stroke="#3b82c4" stroke-opacity="0.12" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="400" height="400" fill="#eef3f9"/>
  <rect width="400" height="400" fill="url(#grid)"/>
  <circle cx="200" cy="195" r="150" fill="#fff" fill-opacity="0.55"/>
  ${motifs[p.category](variant)}
  <g font-family="ui-monospace, Menlo, Consolas, monospace" font-size="15" fill="#5b6b80">
    <text x="380" y="32" text-anchor="end">${escape(p.sku)}</text>
    <text x="380" y="380" text-anchor="end">${escape(p.brand.toUpperCase())}</text>
  </g>
  <path d="M20 372 h60 M20 366 v12 M80 366 v12" stroke="#5b6b80" stroke-width="1.5"/>
</svg>
`;
  fs.writeFileSync(path.join(outDir, `${p.slug}.svg`), svg);
});

console.log(`Generated ${seedProductsData.length} product illustrations in ${outDir}`);
