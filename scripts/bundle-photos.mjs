#!/usr/bin/env node
/**
 * Keep assets/photos in step with the photo ids in src/data/photos.ts and
 * src/data/tradePhotos.ts: downloads any missing photo (640px wide, JPEG) and
 * rewrites src/data/bundledPhotos.ts. Run it after changing a photo id:
 *
 *   node scripts/bundle-photos.mjs
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets/photos');
mkdirSync(dir, { recursive: true });

const photos = readFileSync(join(root, 'src/data/photos.ts'), 'utf8');
const trades = readFileSync(join(root, 'src/data/tradePhotos.ts'), 'utf8');
const ids = new Set([...photos.matchAll(/'((?:photo-[0-9]+-[0-9a-f]+)|(?:sleek-[a-z0-9-]+))'/g)].map((m) => m[1]));
for (const m of trades.matchAll(/:\s*'([0-9]+-[0-9a-f]+)'/g)) ids.add(`photo-${m[1]}`);

let fetched = 0;
for (const id of ids) {
  const file = join(dir, `${id}.jpg`);
  if (existsSync(file) && statSync(file).size > 1000) continue;
  // Sleek's own photos (sleek-…) are added by hand, never downloaded.
  if (id.startsWith('sleek-')) {
    console.warn(`missing own photo ${id}.jpg`);
    continue;
  }
  const res = await fetch(`https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=60&fm=jpg`);
  if (!res.ok) {
    console.warn(`skipped ${id}: HTTP ${res.status}`);
    continue;
  }
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  fetched++;
}

const have = readdirSync(dir).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)).filter((id) => ids.has(id)).sort();
const out = [
  '/**',
  " * The app's photos, shipped inside the app (assets/photos), so phones show them",
  ' * with no network and nothing has to be copied in at launch. Generated from',
  ' * PHOTO_IDS in data/photos.ts: run `node scripts/bundle-photos.mjs` after changing ids.',
  ' */',
  '/* eslint-disable @typescript-eslint/no-require-imports */',
  'export const BUNDLED_PHOTOS: Record<string, number> = {',
  ...have.map((id) => `  '${id}': require('../../assets/photos/${id}.jpg'),`),
  '};',
  '',
].join('\n');
writeFileSync(join(root, 'src/data/bundledPhotos.ts'), out);
console.log(`${have.length} photos bundled (${fetched} downloaded). Unused files in assets/photos: ${readdirSync(dir).filter((f) => !ids.has(f.slice(0, -4))).length}`);
