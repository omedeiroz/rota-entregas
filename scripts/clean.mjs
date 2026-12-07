// Removes the previous build output from the repo root (GitHub Pages serves main / root).
import { rmSync, existsSync } from 'node:fs';
for (const p of ['assets', 'index.html', 'sw.js', 'version.json', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png'])
  if (existsSync(p)) rmSync(p, { recursive: true, force: true });
