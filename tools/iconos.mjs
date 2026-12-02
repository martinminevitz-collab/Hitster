#!/usr/bin/env node
/* Dibuja los íconos de la app (icons/*.png) con el logo: círculo verde con un abanico de tres cartas
   (la del frente blanca, con la franja del año y dos renglones, como las del juego), sobre fondo negro. Es el mismo dibujo que icons/logo.svg.
   Uso: node tools/iconos.mjs */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "icons");
const FONDO = [0x12, 0x12, 0x12], VERDE = [0x1E, 0xD7, 0x60], TINTA = [0x04, 0x14, 0x0A];

// formas en coordenadas de 512x512
const enRect = (x, y, rx, ry, w, h, r) => { const cx = Math.max(rx + r, Math.min(x, rx + w - r)), cy = Math.max(ry + r, Math.min(y, ry + h - r)); return x >= rx && x <= rx + w && y >= ry && y <= ry + h && (x - cx) ** 2 + (y - cy) ** 2 <= r * r; };
// cartas de 104x146 que giran sobre un punto abajo al centro: [ángulo, color]
const OSCURA = [0x0B, 0x3B, 0x24], PAPEL = [0xFF, 0xFD, 0xF7], CARTAS = [[-16, TINTA], [16, TINTA], [0, PAPEL]];
function enCarta(x, y, ang) { const a = -ang * Math.PI / 180, px = 256, py = 470, dx = x - px, dy = y - py; const u = px + dx * Math.cos(a) - dy * Math.sin(a), v = py + dx * Math.sin(a) + dy * Math.cos(a); return enRect(u, v, 204, 180, 104, 146, 16) ? [u, v] : null; }
function color(x, y, maskable) {
  if (maskable) { x = 256 + (x - 256) / .8; y = 256 + (y - 256) / .8; } // el logo más chico, dentro de la zona segura
  else if (!enRect(x, y, 0, 0, 512, 512, 112)) return null; // esquinas redondeadas transparentes
  for (let i = CARTAS.length - 1; i >= 0; i--) { const [ang, c] = CARTAS[i], p = enCarta(x, y, ang); if (p) { if (i === 2) { const [u, v] = p; if (enRect(u, v, 216, 200, 80, 38, 9)) return VERDE; if (enRect(u, v, 220, 258, 72, 12, 6) || enRect(u, v, 220, 280, 50, 12, 6)) return OSCURA; } return c; } }
  if ((x - 256) ** 2 + (y - 256) ** 2 <= 184 * 184) return VERDE;
  return FONDO;
}
function png(size, maskable) {
  const S = 4, k = 512 / size, filas = [];
  for (let py = 0; py < size; py++) {
    const fila = Buffer.alloc(1 + size * 4);
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const c = color((px + (sx + .5) / S) * k, (py + (sy + .5) / S) * k, maskable);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
      const o = 1 + px * 4;
      if (a) { fila[o] = Math.round(r / a); fila[o + 1] = Math.round(g / a); fila[o + 2] = Math.round(b / a); }
      fila[o + 3] = Math.round(255 * a / (S * S));
    }
    filas.push(fila);
  }
  const crc = buf => { let c, t = 0xFFFFFFFF; for (const x of buf) { c = (t ^ x) & 255; for (let i = 0; i < 8; i++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t = (t >>> 8) ^ c; } return (t ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (tipo, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(tipo), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(Buffer.concat(filas), { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
for (const [f, s, m] of [["icon-192.png", 192, false], ["icon-512.png", 512, false], ["icon-maskable-512.png", 512, true], ["apple-touch-icon.png", 180, true]]) {
  fs.writeFileSync(path.join(DIR, f), png(s, m)); console.log(f);
}
