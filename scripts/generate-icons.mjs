/**
 * Одноразовий скрипт-генератор PNG-іконок для manifest.json.
 * Малює просту "діамантову" емблему (шар 3D-друку) без зовнішніх залежностей
 * для рендерингу — тільки піксельна математика + pngjs для кодування.
 *
 * Запуск: node scripts/generate-icons.js
 */
import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

const BG = [15, 23, 42]; // slate-950 #0f172a
const ACCENT = [16, 185, 129]; // emerald-500 #10b981
const ACCENT_DARK = [5, 150, 105]; // emerald-600 #059669

function inDiamond(px, py, cx, cy, r) {
  return Math.abs(px - cx) / r + Math.abs(py - cy) / r <= 1;
}

function drawIcon(size, { maskable = false } = {}) {
  const png = new PNG({ width: size, height: size });
  const cx = size / 2;
  const cy = size / 2;
  const outerR = maskable ? size * 0.3 : size * 0.36;
  const innerR = outerR * 0.55;
  const topOffset = outerR * 0.42;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;
      let color = BG;

      if (inDiamond(x, y, cx, cy - topOffset * 0.15, outerR)) {
        color = ACCENT;
      }
      if (inDiamond(x, y, cx, cy - topOffset * 0.15, innerR)) {
        color = ACCENT_DARK;
      }

      png.data[idx] = color[0];
      png.data[idx + 1] = color[1];
      png.data[idx + 2] = color[2];
      png.data[idx + 3] = 255;
    }
  }
  return png;
}

const outDir = path.resolve(process.cwd(), 'icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { size: 192, file: 'icon-192.png', maskable: false },
  { size: 512, file: 'icon-512.png', maskable: false },
  { size: 512, file: 'icon-maskable-512.png', maskable: true },
];

for (const t of targets) {
  const png = drawIcon(t.size, { maskable: t.maskable });
  const buffer = PNG.sync.write(png);
  fs.writeFileSync(path.join(outDir, t.file), buffer);
  console.log(`Generated ${t.file}`);
}
