// Prepara las fotos y animaciones de los jugadores que vienen con el juego (carpeta jugadores/).
// Uso: node tools/jugadores.mjs [carpeta]   (por defecto Documentos\fotos-hitster)
//  - Fotos: <carpeta>/sin-fondo/<Nombre>.png (sin fondo). Se recortan cuadradas con la cabeza arriba y se achican.
//  - Videos: <carpeta>/<Nombre>-robo.mp4, <Nombre>-festejo.mp4, <Nombre>-canje.mp4, <Nombre>-duelo.mp4 y <Nombre>-zafo.mp4 (le cantaron Hitster y estaba bien) (también .mov o .webm, o dentro de <carpeta>/videos).
//    Se recortan cuadrados, se achican y se les saca el sonido.
// Escribe jugadores/jugadores.json con lo que hay de cada uno.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawnSync } from "node:child_process";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const ORIGEN = process.argv.slice(2).find(a => !a.startsWith("--")) || path.join(os.homedir(), "Documents", "fotos-hitster");
const DESTINO = path.join(RAIZ, "jugadores");
const FF = [path.join(os.homedir(), "hitster-herramientas", "ffmpeg", "bin", "ffmpeg.exe"), "ffmpeg"].find(f => f === "ffmpeg" || fs.existsSync(f));
const ff = (args, opts) => execFileSync(FF, ["-v", "error", "-y", ...args], { maxBuffer: 1 << 28, ...opts });

// igual que Ranking.clave en el juego
const clave = n => String(n).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const archivo = n => clave(n).replace(/ /g, "-");

// --solo=Fede: rehace solo lo de ese jugador
const SOLO = (process.argv.find(a => a.startsWith("--solo=")) || "").slice(7);
const toca = n => !SOLO || clave(n) === clave(SOLO);
// los videos más anchos que 4:5 se recortan a 4:5, como los demás. Acá, desde dónde (0 a 1 del ancho) si no va centrado
const DESDE = { "fede-robo": .16, "fede-canje": .16 };

const LADO = 384, VLADO = 360;
fs.mkdirSync(DESTINO, { recursive: true });
const indice = {};
const de = n => (indice[clave(n)] = indice[clave(n)] || { nombre: n });

// fotos
const dirFotos = path.join(ORIGEN, "sin-fondo");
for (const f of fs.existsSync(dirFotos) ? fs.readdirSync(dirFotos) : []) {
  if (!/\.png$/i.test(f)) continue;
  const n = f.replace(/\.png$/i, ""), src = path.join(dirFotos, f);
  if (!toca(n)) continue;
  // tamaño y primera fila con algo opaco (lo de arriba de la cabeza)
  const raw = ff(["-i", src, "-vf", "alphaextract", "-f", "rawvideo", "-pix_fmt", "gray", "-"]);
  const dims = (() => { try { execFileSync(FF, ["-hide_banner", "-i", src], { stdio: "pipe" }); } catch (e) { const m = String(e.stderr).match(/, (\d+)x(\d+)/); if (m) return [+m[1], +m[2]]; } return null; })();
  if (!dims) { console.log("no pude leer", f); continue; }
  const [w, h] = dims;
  let arriba = 0;
  fila: for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (raw[y * w + x] > 128) { arriba = y; break fila; }
  const lado = Math.min(w, h), y0 = Math.max(0, Math.min(h - lado, Math.round(arriba - lado * 0.03))), x0 = Math.round((w - lado) / 2);
  const sal = archivo(n) + ".webp";
  ff(["-i", src, "-vf", `crop=${lado}:${lado}:${x0}:${y0},scale=${LADO}:${LADO}:flags=lanczos`, "-c:v", "libwebp", "-quality", "86", "-frames:v", "1", path.join(DESTINO, sal)]);
  de(n).foto = sal;
  console.log("foto", n, `(${Math.round(fs.statSync(path.join(DESTINO, sal)).size / 1024)} KB)`);
}

// videos
const dirsV = [ORIGEN, path.join(ORIGEN, "videos")].filter(d => fs.existsSync(d));
for (const d of dirsV) for (const f of fs.readdirSync(d)) {
  const m = f.match(/^(.+?)[ _-](robo|festejo|canje|duelo|zafo)\.(mp4|mov|webm|m4v)$/i);
  if (!m) continue;
  const n = m[1], tipo = m[2].toLowerCase(), sal = `${archivo(n)}-${tipo}.mp4`;
  if (!toca(n)) continue;
  const x = DESDE[`${archivo(n)}-${tipo}`];
  ff(["-i", path.join(d, f), "-vf", `crop=min(iw\\,ih*4/5):ih:${x == null ? "(iw-ow)/2" : `min(iw*${x}\\,iw-ow)`}:0,scale=${VLADO}:-2,fps=24,format=yuv420p`,
    "-c:v", "libopenh264", "-b:v", "800k", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", path.join(DESTINO, sal)]);
  de(n)[tipo] = sal;
  // medida del video, para que el juego arme la carta con su forma antes de que cargue
  const tam = spawnSync(FF, ["-i", path.join(DESTINO, sal)], { encoding: "utf8" }).stderr;
  de(n)[tipo + "Tam"] = (String(tam).match(/Video:.*?(\d{2,4})x(\d{2,4})/) || []).slice(1).join("x") || undefined;
  console.log("video", n, tipo, `(${Math.round(fs.statSync(path.join(DESTINO, sal)).size / 1024)} KB)`);
}

// lo que ya estaba en jugadores/ y no vino esta vez se conserva
const viejo = (() => { try { return JSON.parse(fs.readFileSync(path.join(DESTINO, "jugadores.json"), "utf8")); } catch (e) { return {}; } })();
for (const [k, v] of Object.entries(viejo)) indice[k] = { ...v, ...(indice[k] || {}) };
const orden = Object.fromEntries(Object.entries(indice).sort(([a], [b]) => a.localeCompare(b, "es")));
fs.writeFileSync(path.join(DESTINO, "jugadores.json"), JSON.stringify(orden, null, 1) + "\n");
console.log(`Listo: ${Object.keys(orden).length} jugadores en jugadores/jugadores.json`);
