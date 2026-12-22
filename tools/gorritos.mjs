// Arma las fotos con gorrito de Navidad: jugadores/navidad/<nombre>.webp a partir de jugadores/<nombre>.webp.
// Uso: node tools/gorritos.mjs     (el dibujo del gorro está en tools/gorro.png; lo regenera con --gorro)
// Para alguien nuevo: sumarlo a CABEZAS con [centro de la cabeza, altura donde apoya el gorro, ancho de la cabeza], de 0 a 200.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const J = path.join(RAIZ, "jugadores"), SAL = path.join(J, "navidad"), GORRO = path.join(RAIZ, "tools", "gorro.png");
const FF = [path.join(os.homedir(), "hitster-herramientas", "ffmpeg", "bin", "ffmpeg.exe"), "ffmpeg"].find(f => f === "ffmpeg" || fs.existsSync(f));
const CABEZAS = { ana: [101, 38, 86], dora: [103, 40, 112], fede: [100, 36, 88], fer: [100, 40, 96], fran: [100, 32, 84], gabi: [103, 52, 80], gerto: [100, 34, 96],
  giuly: [102, 38, 72], gla: [101, 38, 92], huevo: [97, 56, 118], judith: [100, 40, 106], juli: [102, 38, 78], maggie: [98, 36, 72], majo: [98, 34, 74],
  marcos: [100, 36, 110], marto: [105, 36, 90], mati: [100, 38, 94], milo: [104, 42, 110], nahue: [100, 36, 78], raquel: [107, 40, 98], roxana: [103, 42, 118],
  sofi: [100, 34, 82], tano: [100, 40, 104], tomi: [98, 38, 102], vane: [98, 38, 92] };

if (process.argv.includes("--gorro") || !fs.existsSync(GORRO)) {
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const piel = (n, f) => Array.from({ length: n }, (_, i) => { const [x, y, r] = f(i / (n - 1)); return `<circle cx="${(x + (R() - .5) * 8).toFixed(1)}" cy="${(y + (R() - .5) * 8).toFixed(1)}" r="${(r * (.85 + R() * .3)).toFixed(1)}"/>`; }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 400 300"><defs>
   <linearGradient id="r" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#8E0F16"/><stop offset=".32" stop-color="#DA2A30"/><stop offset=".62" stop-color="#C01C24"/><stop offset="1" stop-color="#7C0B12"/></linearGradient>
   <radialGradient id="b" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#EFEBE4"/><stop offset="1" stop-color="#B9B2A8"/></radialGradient>
   <linearGradient id="bv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#F1EDE6"/><stop offset="1" stop-color="#BDB6AB"/></linearGradient>
   <filter id="pelo" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="13"/></filter>
   <filter id="tela" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter>
   <filter id="so"><feGaussianBlur stdDeviation="7"/></filter></defs>
   <g filter="url(#tela)"><path d="M280 112 L330 150 L352 152 L338 236 L260 230 Z" fill="#8A0E15"/><path d="M62 236 C66 150 112 62 196 42 C262 28 322 70 350 150 C338 158 326 158 316 152 C312 132 300 122 290 122 C318 160 334 200 338 236 Z" fill="url(#r)"/></g>
   <path d="M290 122 C262 96 236 92 206 98" fill="none" stroke="#5E070C" stroke-width="7" stroke-linecap="round" opacity=".45" filter="url(#so)"/><path d="M110 190 C122 130 154 88 196 72" fill="none" stroke="#FF7B7B" stroke-width="12" stroke-linecap="round" opacity=".35" filter="url(#so)"/>
   <path d="M66 226 Q200 192 336 226" fill="none" stroke="#4A0508" stroke-width="16" opacity=".5" filter="url(#so)"/>
   <g filter="url(#pelo)"><g fill="url(#b)">${piel(9, t => { const a = t * 6.28; return [334 + Math.cos(a) * 13, 166 + Math.sin(a) * 13, 17]; })}<circle cx="334" cy="166" r="25"/></g>
   <path d="M44 250 Q200 206 356 250" fill="none" stroke="url(#bv)" stroke-width="46" stroke-linecap="round"/><g fill="url(#bv)">${piel(24, t => [44 + 312 * t, 250 - Math.sin(t * 3.1416) * 22, 24])}</g></g></svg>`;
  const h = path.join(os.tmpdir(), "gorro.html"); fs.writeFileSync(h, `<body style="margin:0">${svg}`);
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const args = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000", `--user-data-dir=${path.join(os.tmpdir(), "gorro-edge")}`, "--window-size=800,600", `--screenshot=${GORRO}`, "file:///" + h.replace(/\\/g, "/")];
  // Edge se despega de la consola: hay que esperarlo con Start-Process -Wait
  execFileSync("powershell", ["-NoProfile", "-Command", `Start-Process -FilePath '${edge}' -ArgumentList ${args.map(x => `'${x}'`).join(",")} -Wait`], { stdio: "ignore" });
}
fs.mkdirSync(SAL, { recursive: true });
const L = 384, E = .82, k = L / 200; // la persona se achica un poco para que entre el gorro
for (const [n, [cx, y, w]] of Object.entries(CABEZAS)) {
  const W = Math.round(w * E * 1.24 * k), H = Math.round(W * .75), X = Math.round(L / 2 + (cx - 100) * E * k - W / 2), Y = Math.round(L - (200 - y) * E * k - H * .79);
  execFileSync(FF, ["-v", "error", "-y", "-i", path.join(J, n + ".webp"), "-i", GORRO, "-filter_complex",
    `[0]format=rgba,scale=${Math.round(L * E)}:-1:flags=lanczos,pad=${L}:${L}:(ow-iw)/2:oh-ih:color=black@0[p];[1]format=rgba,scale=${W}:${H}:flags=lanczos[g];[p][g]overlay=${X}:${Y}:format=auto,format=rgba`,
    "-c:v", "libwebp", "-quality", "86", "-frames:v", "1", path.join(SAL, n + ".webp")]);
}
// el juego usa estas fotos del 1 de diciembre al 6 de enero (ranking.js)
const JS = path.join(J, "jugadores.json"), idx = JSON.parse(fs.readFileSync(JS, "utf8"));
for (const n of Object.keys(CABEZAS)) if (idx[n]) idx[n].gorro = true;
fs.writeFileSync(JS, JSON.stringify(idx, null, 1) + "\n");
console.log("Listo:", Object.keys(CABEZAS).length, "fotos con gorrito");
