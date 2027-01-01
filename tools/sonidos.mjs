#!/usr/bin/env node
/* Sonidos de fondo de la mesa: sonidos/<fondo>.mp3 (fogon, halloween, bar, tren, cancha, mar, autocine, navidad, anio-nuevo, recital, boliche, jazz, guirnaldas, superbowl, subte, parque, desfile, ciber, farmacia, biblioteca, olivos).
 * Algunos parten de una grabación (tools/sonidos-base): real y de uso libre, o generada. El resto se fabrica acá: ruido filtrado y tonos. "fx" son los efectos sueltos de las animaciones.
 * Cada uno da la vuelta justo: lo que se pasa del final cae al principio. El mp3 lleva un segundo de más (repite el comienzo)
 * para que el juego pueda hacer el empalme lejos de los bordes del archivo (AMB_VUELTA en index.html = segundos de cada vuelta).
 *
 * Uso: node tools/sonidos.mjs [fogon|halloween|bar|tren|cancha|mar|autocine|navidad|anio-nuevo|fx|recital|boliche|jazz|guirnaldas|superbowl|subte|parque|desfile|ciber|farmacia|biblioteca|olivos …]     sin nada, todos
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(ROOT, "sonidos");
const HERR = path.join(os.homedir(), "hitster-herramientas"), FF = path.join(HERR, "ffmpeg", "bin", "ffmpeg.exe");
const SR = 32000, PI2 = Math.PI * 2;
let semilla = 7; const R = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const entre = (a, b) => a + R() * (b - a);
const vacio = s => new Float32Array(Math.round(s * SR));
const ruido = s => vacio(s).map(() => R() * 2 - 1);
// filtro de segundo orden que da dos vueltas al bucle, así el final empalma con el principio. f puede cambiar en el tiempo (función de 0 a 1)
function filtro(x, tipo, f, q = .707) {
  const n = x.length, y = new Float32Array(n); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  const coef = fr => { const w = PI2 * fr / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (tipo === "bajo") { b0 = b2 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; } else if (tipo === "alto") { b0 = b2 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; } else { b0 = al / a0; b1 = 0; b2 = -al / a0; }
    a1 = -2 * c / a0; a2 = (1 - al) / a0; };
  const movil = typeof f === "function"; if (!movil) coef(f);
  for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { if (movil && i % 64 === 0) coef(f(i / n)); const e = x[i], s = b0 * e + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = e; y2 = y1; y1 = s; y[i] = s; }
  return y;
}
// ondulación lenta y suave que también da la vuelta justa (suma de senos con un número entero de ciclos)
function onda(ciclos) { const p = ciclos.map(c => [c, R() * PI2, 1 / Math.sqrt(c)]), t = p.reduce((a, x) => a + x[2], 0); return u => .5 + .5 * p.reduce((a, [c, f, k]) => a + k * Math.sin(PI2 * c * u + f), 0) / t; }
function sumar(dst, x, t, vol = 1, pan = 0) { const n = dst.L.length, d = Math.round(t * SR), l = vol * Math.cos((pan + 1) * Math.PI / 4), r = vol * Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < x.length; i++) { const k = ((d + i) % n + n) % n; dst.L[k] += x[i] * l; dst.R[k] += x[i] * r; } }
const pista = s => ({ L: vacio(s), R: vacio(s) });
const modular = (x, f) => { const n = x.length; for (let i = 0; i < n; i++) x[i] *= f(i / n); return x; };
// eco de ambiente, también en vuelta
function sala(p, seg, vol, agudo = 2600) {
  for (const [c, corr] of [["L", 0], ["R", 23]]) { const x = p[c], n = x.length, sum = new Float32Array(n);
    for (const ms of [29.7, 37.1, 41.1, 43.7]) { const d = Math.round((ms / 1000) * SR) + corr, g = Math.pow(.001, ms / 1000 / seg), b = new Float32Array(d); let k = 0, lp = 0; const a = 1 - Math.exp(-PI2 * agudo / SR);
      for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { const o = b[k]; lp += a * (o - lp); b[k] = x[i] + lp * g; k = (k + 1) % d; if (v) sum[i] += o / 4; } }
    for (let i = 0; i < n; i++) x[i] += sum[i] * vol; }
}

// grabación de tools/sonidos-base; con dos canales devuelve [izquierda, derecha]
function base(id, canales = 1) { const r = spawnSync(FF, ["-v", "error", "-i", path.join(ROOT, "tools", "sonidos-base", id + ".mp3"), "-ac", String(canales), "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); const x = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.byteLength)); return canales === 1 ? x : [0, 1].map(c => x.filter((_, i) => i % 2 === c)); }
// un pedazo de una grabación (desde ini, dura segundos) que da la vuelta: el final se funde con lo que venía antes del principio. empareja (0 a 1): cuánto se suavizan los cambios de volumen
function enBucle(id, { ini, dura, cruce, alto, veces = 1, empareja = 0 }) {
  const x = base(id, 2), n = Math.round(dura * SR), o = Math.round(ini * SR), c = Math.round(cruce * SR), p = pista(n / SR), m = x[0].length;
  if (empareja) { const w = Math.round(.9 * SR), ac = new Float64Array(m + 1); for (let i = 0; i < m; i++) ac[i + 1] = ac[i] + x[0][i] ** 2 + x[1][i] ** 2;
    const niv = i => { const d = Math.max(0, i - w), h = Math.min(m, i + w); return Math.sqrt((ac[h] - ac[d]) / (h - d)); }, med = Math.sqrt(ac[m] / m), k = new Float32Array(m).map((_, i) => Math.pow(med / Math.max(1e-3, niv(i)), empareja)); for (const y of x) for (let i = 0; i < m; i++) y[i] *= k[i]; }
  ["L", "R"].forEach((ch, j) => { let z = new Float32Array(n); for (let i = 0; i < n; i++) { z[i] = x[j][o + i] || 0; if (i < c) { const a = i / c * Math.PI / 2; z[i] = z[i] * Math.sin(a) + (x[j][o + n + i] || 0) * Math.cos(a); } } for (let v = 0; v < veces; v++) z = filtro(z, "alto", alto); p[ch] = z; });
  return p;
}
// varias grabaciones una atrás de la otra, fundidas entre sí y con la misma fuerza; la última se funde con la primera
function cadena(L, cr, alto) {
  const s = L.reduce((a, [, , d]) => a + d - cr, 0), p = pista(s); let t = 0;
  for (const [id, ini, dura] of L) { const x = base(id, 2), n = Math.round(dura * SR), o = Math.round(ini * SR), c = Math.round(cr * SR), y = x.map(z => filtro(z.slice(o, o + n), "alto", alto)); if (y[0].length < n) throw new Error(id + ": corto");
    const w = Math.round(1.2 * SR), ac = new Float64Array(n + 1); for (let i = 0; i < n; i++) ac[i + 1] = ac[i] + y[0][i] ** 2 + y[1][i] ** 2;
    y.forEach((z, k) => { const q = z.map((v, i) => { const d = Math.max(0, i - w), h = Math.min(n, i + w), niv = Math.sqrt((ac[h] - ac[d]) / (h - d)), b = Math.min(1, i / c, (n - 1 - i) / c); return v * .1 / Math.pow(Math.max(1e-3, niv), .75) / Math.pow(.1, .25) * Math.sin(b * Math.PI / 2); }); sumar({ L: p[k ? "R" : "L"], R: vacio(s) }, q, t, 1, -1); });
    t += dura - cr; }
  return p;
}
// junta varias pistas del mismo largo, cada una con su fuerza (se iguala antes lo que se oye de cada una)
function mezcla(...L) {
  const p = pista(L[0][0].L.length / SR), n = p.L.length;
  for (const [q, vol] of L) { let e = 0; for (const c of ["L", "R"]) for (const v of filtro(q[c], "alto", 220)) e += v * v; const k = vol * .1 / Math.sqrt(e / n / 2); for (const c of ["L", "R"]) for (let i = 0; i < n; i++) p[c][i] += q[c][i] * k; }
  return p;
}
const lejos = (p, f) => { for (const c of ["L", "R"]) p[c] = filtro(p[c], "bajo", f); return p; };
/* Efectos sueltos de las animaciones: sonidos/fx/<nombre>.mp3. [grabación, desde, dura, entrada, salida, graves que se sacan, fuerza]
 * cámara (Heigh-hoo 16071), frascos (spanrucker 272235), hojas (SoundsForHim 399671), jo jo jo (Bollenator 325180), cascabeles (soundstack 255104), ronquidos (khenshom 678573), rezongo (Belizarius 680092), pasos en la nieve (Nox_Sound 613849), susurros (Litruv 175944), risita (IENBA 652992): CC0. Gruñido (reinsamba 48406), puerta (Iceofdoom 427665), pisada (Vilkas_Sound 753178): CC BY 4.0 */
const nv = [0, 1, 1.9, 2.65, 3.6, 4.45];
const EFECTOS = { chin: [chin, 0, 1.9, .0005, .3, 300, .07],  jojojo: ["fx-jojojo", 0, 1.38, .005, .06, 90, .14], cascabeles: ["fx-cascabeles", 0, 13, 1.5, 3, 300, .07], ronquido1: ["fx-ronquido", 1.2, 1.4, .08, .15, 80, .1], ronquido2: ["fx-ronquido", 4.4, 1.9, .08, .2, 80, .1], ronquido3: ["fx-ronquido", 12.9, 1.3, .08, .2, 80, .1],
  rezongo1: ["fx-rezongo", .15, 2.4, .02, .1, 110, .11], rezongo2: ["fx-rezongo", 4.3, 2.0, .03, .1, 110, .11], rezongo3: ["fx-rezongo", 6.2, 2.0, .03, .12, 110, .11], ...Object.fromEntries(nv.map((t, i) => ["nieve" + (i + 1), ["fx-nieve", t, .5, .01, .08, 120, .08]])),
  "subte-pasa": ["subte", 117, 13, 4, 4.5, 190, .09], camara1: ["fx-camara", 16.53, .42, .004, .08, 200, .08], camara2: ["fx-camara", 19.55, .42, .004, .08, 200, .08], camara3: ["fx-camara", 21.27, .42, .004, .08, 200, .08],
  frasco1: ["farmacia-frascos", 10.9, .4, .01, .1, 180, .07], frasco2: ["farmacia-frascos", 17.99, .36, .01, .08, 180, .07], frasco3: ["farmacia-frascos", 20.99, .62, .01, .1, 180, .07], hoja1: ["biblioteca-hojas", 3, 1.05, .05, .12, 180, .07], hoja2: ["biblioteca-hojas", 6.53, .8, .04, .1, 180, .07], hoja3: ["biblioteca-hojas", 27.7, .9, .05, .12, 180, .07],
  puerta: ["fx-puerta", .15, .5, .01, .1, 100, .08], susurro1: ["fx-susurro", 0, 5.4, .8, 1.4, 160, .09], susurro2: ["fx-susurro", 13.3, 4.6, .6, 1.2, 160, .09], susurro3: ["fx-susurro", 17, 5.6, .7, 1.4, 160, .09], risita: ["fx-risita", 5, 3.4, .02, .9, 140, .09], risita2: ["fx-risita", 10.2, 3.4, .02, .9, 140, .09], grunido: ["fx-grunido", .05, 2.5, .06, 1.1, 70, .12], paso: ["fx-paso", 2.05, 1.5, .004, .6, 45, .13], tanto: ["superbowl", 38.6, 7, .12, 3.6, 190, .12] }; // tanto: la tribuna estalla (timmyg62 328623, CC0)
function efectos() {
  const dir = path.join(OUT, "fx"); fs.mkdirSync(dir, { recursive: true });
  for (const [id, [b, ini, dura, en, sal, alto, fza]] of Object.entries(EFECTOS)) {
    const x = typeof b === "function" ? b() : base(b), n = Math.round(dura * SR), o = Math.round(ini * SR), y = filtroSuelto(x.slice(o, o + n), alto), m = y.length; let act = 0, e = 0, pico = 0;
    for (let i = 0; i < m; i++) y[i] *= Math.min(1, i / (en * SR), (m - 1 - i) / (sal * SR)); for (const v of y) pico = Math.max(pico, Math.abs(v)); for (const v of y) if (Math.abs(v) > pico * .05) { e += v * v; act++; }
    const k = fza / Math.sqrt(e / act), z = y.map(v => Math.tanh(v * k));
    const f = path.join(dir, id + ".mp3"), r = spawnSync(FF, ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "64k", f], { input: Buffer.from(z.buffer) }); if (r.status) throw new Error(String(r.stderr));
    console.log(`fx/${id}: ${(m / SR).toFixed(2)} s, pico ${Math.min(1, pico * k).toFixed(2)}, ${(fs.statSync(f).size / 1024).toFixed(0)} KB`); }
}
/* dos copas que se chocan: cada una vibra con los tonos de una copa de verdad (el borde se dobla en 2, 3, 4... partes) y se apaga de a poco */
function chin() {
  const n = Math.round(1.9 * SR), y = new Float32Array(n);
  for (const [f0, t0, v] of [[1490, 0, 1], [1712, .0016, .85], [1490, .052, .16], [1712, .054, .12]]) for (const [r, a, d] of [[1, .5, .62], [1.006, .32, .55], [2.32, .62, .36], [2.335, .3, .3], [4.05, .5, .2], [6.1, .34, .11], [8.4, .2, .06]]) {
    const f = f0 * r, o = Math.round(t0 * SR), ph = R() * 6.28; if (f > SR * .45) continue; for (let i = 0; i + o < n; i++) y[i + o] += v * a * Math.sin(PI2 * f * i / SR + ph) * Math.exp(-i / SR / d * 2.6) * Math.min(1, i / 20); }
  for (let i = 0; i < 260; i++) y[i] += (R() * 2 - 1) * Math.exp(-i / 45) * 1.1;
  for (let i = 0; i < n; i++) y[i] *= Math.min(1, (n - 1 - i) / (.3 * SR)); return y;
}

// cuerda de guitarra (Karplus-Strong): un ruidito que da vueltas y se va apagando, pulsado cerca de la boca, con la resonancia de la caja
const GUITARRA = 1; // fuerza de la guitarra al lado del fuego (1 = igual que el fuego)
function cuerda(f, dur, brillo) {
  const n = Math.round(dur * SR), y = new Float32Array(n), per = SR / f - .5, N = Math.floor(per), fr = per - N, c = (1 - fr) / (1 + fr), b = new Float32Array(N), perdida = Math.pow(.001, 1 / (f * (dur * 1.25)));
  let lp = 0; for (let i = 0; i < N; i++) { lp += (R() * 2 - 1 - lp) * (.22 + .4 * brillo); b[i] = lp; }
  const pu = Math.round(N * .18), e = b.map((v, i) => v - b[(i + N - pu) % N]); let med = 0; for (const v of e) med += v / N; for (let i = 0; i < N; i++) b[i] = e[i] - med;
  let k = 0, ant = 0, ax = 0, ay = 0; for (let i = 0; i < n; i++) { const o = b[k], m = (o + ant) * .5 * perdida; ant = o; const a = c * m + ax - c * ay; ax = m; ay = a; b[k] = a; k = (k + 1) % N; y[i] = o * Math.min(1, i / 40, (n - 1 - i) / (.25 * SR)); }
  const c1 = filtroCorto(y, 210, 1.1), c2 = filtroCorto(y, 430, 1.4); let p = 0; for (let i = 0; i < n; i++) { y[i] = y[i] * .8 + c1[i] * .35 + c2[i] * .3; p = Math.max(p, Math.abs(y[i])); } for (let i = 0; i < n; i++) y[i] /= p || 1; return y;
}

const HACER = {
  /* fuego: un soplido grave que respira, chispitas todo el tiempo, cada tanto un leño que cruje y una guitarra suave */
  fogon(s = 40) {
    const p = pista(s);
    for (const c of ["L", "R"]) { const o = onda([3, 7, 11, 17]), h = onda([5, 13, 29]), g = modular(filtro(filtro(ruido(s), "bajo", 420), "alto", 90), u => .55 + .9 * o(u)), a = modular(filtro(ruido(s), "banda", 900, .5), u => .02 + .09 * h(u)); for (let i = 0; i < g.length; i++) p[c][i] = g[i] * .3 + a[i] * .8; }
    const chispa = (dur, f, q) => { const x = new Float32Array(Math.round(dur * SR * 5)); for (let i = 0; i < x.length; i++) x[i] = (R() * 2 - 1) * Math.exp(-i / (dur * SR)) * Math.min(1, i / 8); return filtroCorto(x, f, q); };
    for (let t = 0; t < s; t += -Math.log(1 - R()) / 11) sumar(p, chispa(entre(.0015, .006), entre(1400, 5200), 1.2), t, .12 + 1.1 * Math.pow(R(), 4), entre(-.7, .7));
    for (let t = entre(0, 2); t < s; t += entre(1.2, 4)) { const pan = entre(-.5, .5), n = 1 + Math.floor(R() * 4); let k = t; for (let i = 0; i < n; i++) { sumar(p, chispa(entre(.006, .018), entre(500, 1500), 1), k, entre(.8, 1.9), pan); k += entre(.02, .13); } }
    sala(p, .5, .18);
    // y de a poco, la guitarra de quien está al lado del fuego: 16 compases tranquilos de seis notas, melodía propia
    const g = pista(s), nota = n => 440 * Math.pow(2, (n - 69) / 12), T = s / 96;
    const AC = { Am: [45, 57, 60, 64], F: [41, 57, 60, 65], C: [48, 55, 60, 64], G: [43, 55, 59, 62], Dm: [50, 57, 62, 65], E: [40, 56, 59, 64] };
    const TEMA = [["Am", 69, 72], ["F", 72, 69], ["C", 67, 64], ["G", 67, 0], ["Am", 69, 72], ["Dm", 74, 72], ["E", 71, 68], ["Am", 69, 0], ["F", 69, 72], ["G", 74, 71], ["C", 72, 67], ["Am", 64, 0], ["Dm", 65, 69], ["Am", 72, 69], ["E", 68, 71], ["Am", 69, 0]];
    TEMA.forEach(([ac, m1, m2], c) => { const [b, x, y, z] = AC[ac]; [[b, .62, -.15], [x, .4, .05], [y, .42, .12], [m1 || z, m1 ? .78 : .4, .2], [z, .4, .15], [m2 || y, m2 ? .6 : .36, .2]].forEach(([n, v, pan], i) => sumar(g, cuerda(nota(n), i ? 2.4 : 3.2, .5 + .5 * v), (c * 6 + i) * T + entre(0, .016), v * entre(.88, 1.06), .3 + pan * .5)); });
    const rms = q => { let e = 0; for (const c of ["L", "R"]) { const f = filtro(q[c], "alto", 220); for (const v of f) e += v * v; } return Math.sqrt(e); }, nivel = rms(p) / rms(g) * GUITARRA;
    for (const c of ["L", "R"]) { const f = filtro(g[c], "alto", 95); for (let i = 0; i < f.length; i++) p[c][i] += f[i] * nivel; }
    return p;
  },
  /* viento que silba entre las ventanas y, cada tanto, un búho de lejos */
  halloween(s = 56) {
    const p = pista(s);
    for (const [c, corr] of [["L", 0], ["R", .35]]) { const f = onda([2, 3, 5, 9]), v = onda([2, 4, 7, 11]), v2 = onda([3, 5, 8]), n1 = ruido(s), n2 = ruido(s);
      const a = modular(filtro(n1, "banda", u => 240 + 420 * f(u), 3.2), u => .1 + 1.5 * Math.pow(v(u), 2)), b = modular(filtro(n2, "banda", u => 640 + 520 * f((u + corr * .02) % 1), 9), u => .9 * Math.pow(v2(u), 3)), gr = filtro(ruido(s), "bajo", 150);
      for (let i = 0; i < a.length; i++) p[c][i] = a[i] + b[i] + gr[i] * .5; }
    // búho real, lejano y con eco (TheKingOfGeeks360, freesound 863463, CC0): sin el ruido de alrededor, siempre desde el árbol
    let u = base("buho").slice(0, Math.round(1.3 * SR)); u = filtro(filtro(filtroSuelto(u, 170), "bajo", 900), "bajo", 1100); let pu = 0; u.forEach((v, i) => { u[i] = v * Math.min(1, i / 900, (u.length - i) / (.45 * SR)); pu = Math.max(pu, Math.abs(u[i])); });
    const b = pista(s), buho = (t, vol, pan) => sumar(b, u, t, vol / pu, pan); buho(8, .5, .55); buho(10.6, .36, .6); buho(29, .3, -.6); buho(44, .5, .55);
    sala(b, 2.2, .4, 1500); for (const c of ["L", "R"]) for (let i = 0; i < b[c].length; i++) p[c][i] += b[c][i];
    return p;
  },
  /* bar: grabación real en un bar de Buenos Aires (Uchebass, freesound 735806, CC0) */
  bar() { return enBucle("bar", { ini: 1, dura: 56, cruce: 4, alto: 170, empareja: .5 }); },
  /* hinchada de Boca cantando en la calle, el día del hincha (bienvenido69, freesound 537585, CC0): los pedazos sin explosiones de pirotecnia (hay en 14,9, 24,3, 28 y 68,3) */
  cancha() { return cadena([["cancha-boca", 48.5, 19.5], ["cancha-boca", .3, 14.2], ["cancha-boca", 15.4, 8.4]], 2.5, 170); },
  /* Super Bowl: partido universitario en Iowa (timmyg62, freesound 328623, CC0); a mitad de la vuelta se oye de lejos la banda de otro partido (cpark12, freesound 648448, CC0), sin el bombo, que retumba */
  superbowl() {
    const p = enBucle("superbowl", { ini: 3.2, dura: 58, cruce: 4.5, alto: 190, veces: 2, empareja: .85 }), b = base("superbowl-banda", 2);
    const niv = x => { let e = 0; for (const v of x) e += v * v; return Math.sqrt(e / x.length); }, z = b.map(x => filtroSuelto(x, 200)), k = niv(p.L) * .8 / niv(z[0]);
    ["L", "R"].forEach((c, j) => { const n = z[j].length, x = z[j].map((v, i) => v * k * Math.min(1, i / (4 * SR), (n - 1 - i) / (5 * SR))), o = Math.round(24 * SR); for (let i = 0; i < n; i++) p[c][o + i] += x[i]; });
    return p;
  },
  /* bajo el mar: agua tranquila con burbujas (Xemptful, freesound 406623, CC0) */
  mar() { return enBucle("mar", { ini: 1, dura: 56, cruce: 4, alto: 230, veces: 2, empareja: .8 }); },
  /* Navidad: viento de invierno, suavecito y sin silbido (Trashcan_Studios, freesound 783602, CC BY 4.0) */
  navidad() { const p = enBucle("navidad", { ini: .2, dura: 16, cruce: 3, alto: 150, empareja: .9 }); for (const c of ["L", "R"]) p[c] = filtro(p[c], "bajo", 900); return p; },
  /* Año Nuevo: la medianoche en Bruselas, gente y fuegos artificiales (HerbertBoland, freesound 111617, CC BY 4.0) */
  "anio-nuevo"() { return enBucle("anio-nuevo", { ini: 1, dura: 58, cruce: 3.5, alto: 100, empareja: .5 }); },
  /* subte de Buenos Aires (Wakerone, freesound 419730, CC0): un tramo sin pitidos de puertas ni golpes, y sin el grave, que retumba */
  subte() { return enBucle("subte", { ini: 60.5, dura: 36, cruce: 4, alto: 210, veces: 2, empareja: .8 }); },
  /* parque de diversiones: juegos, chicos y gente (imagefilm.berlin, freesound 747490, CC BY 4.0) */
  parque() { return enBucle("parque", { ini: 1.5, dura: 43, cruce: 4, alto: 230, veces: 2, empareja: .8 }); },
  /* desfile: música house (Johnnie_Holiday, freesound 586848, CC0), 16 compases justos a 120, y el murmullo de una semana de la moda (brigitte.perchiste, 529141, CC BY 4.0) */
  desfile() { return mezcla([lejos(enBucle("desfile-musica", { ini: .0036, dura: 32, cruce: .004, alto: 180, veces: 2 }), 4200), .8], [enBucle("desfile-gente", { ini: 20, dura: 32, cruce: 4, alto: 230, empareja: .7 }), .55]); },
  /* ciber: teclado y mouse (beansqueso31, freesound 223099, CC0) y, más lejos, un salón de juegos (maxstcroix, 343150, CC0) */
  ciber() { return mezcla([enBucle("ciber-teclas", { ini: 1, dura: 32, cruce: 2, alto: 200, empareja: .4 }), .7], [lejos(enBucle("ciber-juegos", { ini: 90, dura: 32, cruce: 4, alto: 260, veces: 2, empareja: .8 }), 2800), .6]); },
  /* farmacia: los tics de un reloj de mesa viejo (jacobsteel, freesound 243611, CC BY 4.0), pero uno por segundo, como un reloj de pared */
  farmacia() {
    const s = 24, p = pista(s), x = base("farmacia-reloj"), n = Math.round(.2 * SR);
    for (let k = 0; k < s; k++) { const o = Math.round((4.34 + k % 7 * 2 / 3 + k % 2 / 3) * SR), y = filtroSuelto(x.slice(o, o + n), 220); let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) y[i] *= Math.min(1, i / 60, (n - 1 - i) / (.08 * SR)) / m; sumar(p, y, k + .1, k % 2 ? .8 : 1, .15); }
    lejos(p, 3800); sala(p, .5, .22, 3000); p.fuerza = .32; return p;
  },
  /* biblioteca: gente que camina en una biblioteca tranquila (TyroneBarr, freesound 594048, CC BY 3.0) */
  biblioteca() { const p = enBucle("biblioteca", { ini: 62, dura: 48, cruce: 4, alto: 220, veces: 2, empareja: .6 }); p.fuerza = .6; return p; },
  /* Olivos: práctica de un equipo de rugby (odilonmarcenaro, freesound 118775, CC0), a lo lejos, y grillos (hargissssound, 319370, CC0) */
  olivos() { return mezcla([lejos(enBucle("olivos", { ini: 14, dura: 42, cruce: 4, alto: 260, veces: 2, empareja: .6 }), 2400), .8], [enBucle("olivos-grillos", { ini: 2, dura: 42, cruce: 4, alto: 1800, veces: 2, empareja: .6 }), .35]); },
  /* autocine: música de película vieja (Higgsfield), 20 compases justos de vals a 90, como si saliera de los parlantitos de los autos; alrededor, grillos */
  autocine() {
    const s = 40, m = enBucle("autocine", { ini: .84, dura: s, cruce: .1, alto: 210, empareja: .6 }), p = pista(s), n = p.L.length;
    // parlante chico: casi en el centro, sin graves ni brillo
    for (const [c, o] of [["L", "R"], ["R", "L"]]) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = m[c][i] * .68 + m[o][i] * .32; p[c] = filtro(filtro(x, "bajo", 3600, .6), "alto", 190); }
    let e = 0; for (let i = 0; i < n; i++) e += p.L[i] ** 2; const nivel = Math.sqrt(e / n);
    // cada grillo canta en grupitos: "cri-cri-cri", con su tono, su ritmo y su lugar; de a ratos se calla
    const cri = (f, pulsos) => { const paso = Math.round(.034 * SR), l = Math.round(.021 * SR), x = new Float32Array(paso * pulsos); for (let k = 0; k < pulsos; k++) for (let i = 0; i < l; i++) { const u = i / l; x[k * paso + i] = Math.sin(PI2 * f * i / SR) * Math.sin(Math.PI * u) ** 1.4 * (.65 + .35 * (k + 1) / pulsos); } return x; };
    const g = pista(s);
    for (const [f, cada, vol, pan, pulsos, ciclo] of [[3950, 58, .5, -.75, 3, 3], [4260, 47, .34, .7, 4, 2], [3720, 66, .2, .25, 3, 5], [4480, 53, .15, -.3, 3, 4]]) { const calla = onda([ciclo, ciclo + 3]); for (let k = 0; k < cada; k++) { const t = k * s / cada, q = Math.min(1, Math.max(0, (calla(t / s) - .3) * 5)); if (q > .02) sumar(g, cri(f * entre(.996, 1.004), pulsos), t + entre(-.02, .02), vol * q * entre(.8, 1), pan); } }
    sala(g, .7, .25, 5000);
    for (const c of ["L", "R"]) for (let i = 0; i < n; i++) p[c][i] += g[c][i] * nivel * 2;
    return p;
  },
  /* recital: la gente antes de que arranque el show, generado con Higgsfield (tools/sonidos-base/recital.mp3) */
  recital() { return enBucle("recital", { ini: .1, dura: 19.4, cruce: 2, alto: 160, empareja: .6 }); },
  /* boliche: música electrónica suave (Higgsfield), 20 compases justos a 120. Se le saca el grave, que retumba */
  boliche() { return enBucle("boliche", { ini: 1.68, dura: 39.95, cruce: .02, alto: 190, veces: 2 }); },
  /* club de jazz: piano, contrabajo y batería (Higgsfield), 12 compases justos a 90 */
  jazz() { return enBucle("jazz", { ini: 10.08, dura: 32.036, cruce: .05, alto: 140, empareja: .35 }); },
  /* guirnaldas: guitarra de patio (Higgsfield), 10 compases justos a 80 */
  guirnaldas() { return enBucle("guirnaldas", { ini: 3.68, dura: 29.963, cruce: .09, alto: 100, empareja: .45 }); },
  /* vagón: el ronroneo grave, las juntas de las vías (ta-tán… ta-tán) y la lluvia en la ventanilla */
  tren(s = 40) {
    const p = pista(s);
    for (const c of ["L", "R"]) { const o = onda([3, 8, 13]), l = onda([2, 5, 9]), g = modular(filtro(filtro(ruido(s), "bajo", 130), "alto", 32), u => .8 + .5 * o(u)), m = filtro(ruido(s), "banda", 330, .8), ll = modular(filtro(filtro(ruido(s), "alto", 1500), "bajo", 6500), u => .06 + .07 * l(u)); for (let i = 0; i < g.length; i++) p[c][i] = g[i] * .55 + m[i] * .09 + ll[i] * 1.1; }
    const golpe = (f, d) => { const x = vacio(d * 6), y = vacio(d * 6); for (let i = 0; i < x.length; i++) { const t = i / SR, e = Math.exp(-t / d) * Math.min(1, i / 60); x[i] = Math.sin(PI2 * f * t * (1 - .5 * t)) * e; y[i] = (R() * 2 - 1) * Math.exp(-t / .012) * Math.min(1, i / 20); } const z = filtroCorto(y, 700, .9); for (let i = 0; i < x.length; i++) x[i] = x[i] * .7 + z[i] * 2.4; return x; };
    const vias = pista(s), paso = s / 27; // cada 1,48 s, exacto para dar la vuelta
    for (let k = 0; k < 27; k++) { const t = k * paso, j = entre(.85, 1.1); sumar(vias, golpe(78, .05), t, .42 * j, -.3); sumar(vias, golpe(92, .045), t + .17, .5 * j, -.25); sumar(vias, golpe(74, .05), t + .62, .24 * j, .35); sumar(vias, golpe(86, .045), t + .78, .29 * j, .4); }
    sala(vias, .45, .5, 1400); for (const c of ["L", "R"]) for (let i = 0; i < p[c].length; i++) p[c][i] += vias[c][i];
    for (let t = 0; t < s; t += -Math.log(1 - R()) / 16) { const n = Math.round(entre(.004, .012) * SR), x = new Float32Array(n * 3), f = entre(1300, 3600); for (let i = 0; i < x.length; i++) x[i] = Math.sin(PI2 * f * i / SR * (1 + .15 * i / x.length)) * Math.exp(-i / n * 2.2) * Math.min(1, i / 12); sumar(p, x, t, .008 + .06 * Math.pow(R(), 3), entre(-.9, .9)); }
    return p;
  },
};
// saca los graves de un sonido suelto (sin vuelta)
function filtroSuelto(x, f) { const y = new Float32Array(x.length), a = 1 / (1 + PI2 * f / SR); for (let v = 0; v < 2; v++) { let px = 0, py = 0; const e = v ? y.slice() : x; for (let i = 0; i < x.length; i++) { py = a * (py + e[i] - px); px = e[i]; y[i] = py; } } return y; }
// pasabanda para un golpe suelto (sin vuelta)
function filtroCorto(x, f, q) { const w = PI2 * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const s = b * x[i] - b * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = s; y[i] = s; } return y; }

fs.mkdirSync(OUT, { recursive: true });
const pedidos = process.argv.slice(2).filter(a => HACER[a]);
if (!pedidos.length || process.argv.includes("fx")) efectos();
for (const id of pedidos.length || process.argv.includes("fx") ? pedidos : Object.keys(HACER)) {
  semilla = 7 + id.length * 101; const p = HACER[id](), n = p.L.length, m = n + SR, b = new Float32Array(m * 2);
  let pico = 0, e = 0; { const l = filtro(p.L, "alto", 220), r = filtro(p.R, "alto", 220); for (let i = 0; i < n; i++) e += l[i] ** 2 + r[i] ** 2; } // se mide lo que se oye en un parlante chico, sin los graves
  const rms = Math.sqrt(e / n / 2), k = .08 / rms * (p.fuerza || 1); // todos con la misma fuerza; los picos se redondean
  for (let i = 0; i < m; i++) { b[2 * i] = Math.tanh(p.L[i % n] * k * 1.1) / 1.1; b[2 * i + 1] = Math.tanh(p.R[i % n] * k * 1.1) / 1.1; pico = Math.max(pico, Math.abs(b[2 * i]), Math.abs(b[2 * i + 1])); }
  const f = path.join(OUT, id + ".mp3"), r = spawnSync(FF, ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", "72k", f], { input: Buffer.from(b.buffer), maxBuffer: 1 << 28 });
  if (r.status) throw new Error(String(r.stderr));
  console.log(`${id}: ${n / SR} s por vuelta, pico ${pico.toFixed(2)}, ${(fs.statSync(f).size / 1024).toFixed(0)} KB`);
}
