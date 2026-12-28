#!/usr/bin/env node
/* Sonidos de fondo de la mesa: sonidos/<fondo>.mp3 (fogon, halloween, bar, tren, cancha, luna, mar, autocine, carnaval, recital, boliche, jazz, guirnaldas).
 * cancha y carnaval parten de una grabación generada (tools/sonidos-base). El resto se fabrica acá: ruido filtrado, tonos y, para el murmullo del bar, muchas voces de Piper superpuestas.
 * Cada uno da la vuelta justo: lo que se pasa del final cae al principio. El mp3 lleva un segundo de más (repite el comienzo)
 * para que el juego pueda hacer el empalme lejos de los bordes del archivo (AMB_VUELTA en index.html = segundos de cada vuelta).
 *
 * Uso: node tools/sonidos.mjs [fogon|halloween|bar|tren|cancha|luna|mar|autocine|carnaval|recital|boliche|jazz|guirnaldas …]     sin nada, todos
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(ROOT, "sonidos");
const HERR = path.join(os.homedir(), "hitster-herramientas"), FF = path.join(HERR, "ffmpeg", "bin", "ffmpeg.exe");
const PIPER = path.join(HERR, "piper", "piper", "piper.exe"), MODELO = path.join(HERR, "piper", "voces", "es_AR-daniela-high.onnx");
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
const MURGA = { ini: .3, dura: 43.2, pito: [[12.88, 14.6], [41.68, 43.45]] };

const HACER = {
  /* fuego: un soplido grave que respira, chispitas todo el tiempo y cada tanto un leño que cruje */
  fogon(s = 40) {
    const p = pista(s);
    for (const c of ["L", "R"]) { const o = onda([3, 7, 11, 17]), h = onda([5, 13, 29]), g = modular(filtro(filtro(ruido(s), "bajo", 420), "alto", 90), u => .55 + .9 * o(u)), a = modular(filtro(ruido(s), "banda", 900, .5), u => .02 + .09 * h(u)); for (let i = 0; i < g.length; i++) p[c][i] = g[i] * .3 + a[i] * .8; }
    const chispa = (dur, f, q) => { const x = new Float32Array(Math.round(dur * SR * 5)); for (let i = 0; i < x.length; i++) x[i] = (R() * 2 - 1) * Math.exp(-i / (dur * SR)) * Math.min(1, i / 8); return filtroCorto(x, f, q); };
    for (let t = 0; t < s; t += -Math.log(1 - R()) / 11) sumar(p, chispa(entre(.0015, .006), entre(1400, 5200), 1.2), t, .12 + 1.1 * Math.pow(R(), 4), entre(-.7, .7));
    for (let t = entre(0, 2); t < s; t += entre(1.2, 4)) { const pan = entre(-.5, .5), n = 1 + Math.floor(R() * 4); let k = t; for (let i = 0; i < n; i++) { sumar(p, chispa(entre(.006, .018), entre(500, 1500), 1), k, entre(.8, 1.9), pan); k += entre(.02, .13); } }
    sala(p, .5, .18); return p;
  },
  /* viento que silba entre las ventanas y dos búhos que se contestan de lejos */
  halloween(s = 56) {
    const p = pista(s);
    for (const [c, corr] of [["L", 0], ["R", .35]]) { const f = onda([2, 3, 5, 9]), v = onda([2, 4, 7, 11]), v2 = onda([3, 5, 8]), n1 = ruido(s), n2 = ruido(s);
      const a = modular(filtro(n1, "banda", u => 240 + 420 * f(u), 3.2), u => .1 + 1.5 * Math.pow(v(u), 2)), b = modular(filtro(n2, "banda", u => 640 + 520 * f((u + corr * .02) % 1), 9), u => .9 * Math.pow(v2(u), 3)), gr = filtro(ruido(s), "bajo", 150);
      for (let i = 0; i < a.length; i++) p[c][i] = a[i] + b[i] + gr[i] * .5; }
    const buho = (f0, vol, pan, t) => { for (const [d, l, k] of [[0, .34, .8], [.55, .13, .6], [.76, .13, .6], [1.12, .5, 1], [1.95, .44, .85]]) { const n = Math.round(l * SR), x = new Float32Array(n + 1200); let fa = 0; for (let i = 0; i < n; i++) { const u = i / n; fa += PI2 * f0 * (1 + .035 * Math.sin(Math.PI * u) - .03 * u) / SR; const e = Math.min(1, u / .22) * Math.min(1, (1 - u) / .4); x[i] = (Math.sin(fa) + .12 * Math.sin(2 * fa) + .05 * Math.sin(3 * fa) + (R() - .5) * .06) * e * e * (3 - 2 * e) * k; } sumar(b, x, t + d, vol, pan); } };
    const b = pista(s); buho(338, .34, -.55, 9); buho(296, .2, .6, 13.2); buho(338, .28, -.55, 37.5);
    sala(b, 2.6, .9, 1500); for (const c of ["L", "R"]) for (let i = 0; i < b[c].length; i++) p[c][i] += b[c][i];
    return p;
  },
  /* murmullo: trece voces a la vez, apenas más graves o más agudas, sin graves de fondo y con poco eco para que no retumbe; copas y cubiertos cada tanto */
  bar(s = 40) {
    const T = ["Y al final fuimos igual, porque ya habíamos sacado las entradas y nadie quería quedarse en casa. Después comimos algo por ahí y volvimos caminando.", "No sabés lo que me pasó ayer en el colectivo, una cosa de locos, te juro que no lo podía creer. Le conté a mi hermana y se mataba de risa.", "Mirá, yo creo que hay que esperar un poco más y ver qué pasa, porque si no después nos arrepentimos todos y ya no se puede hacer nada.", "Me dijeron que abrieron un lugar nuevo a la vuelta, que se come muy bien y no es caro. Podríamos ir el jueves si querés, yo reservo.", "Pedimos otra ronda y una picada para compartir, que con esto no alcanza. Y decile que traiga más pan, por favor, que se terminó.", "Mi vieja siempre dice lo mismo, que antes era distinto, que la gente se juntaba más seguido. Y algo de razón tiene, no te voy a mentir.", "El partido estuvo tremendo, en el segundo tiempo no se podía ni respirar. Y cuando metieron el gol saltamos todos, se cayó una mesa entera.", "Estoy pensando en cambiar de trabajo, la verdad, pero me da un poco de miedo. Igual este año tengo que decidir algo, así no puedo seguir.", "Fuimos a la costa una semana, llovió cinco días seguidos y jugamos a las cartas todo el tiempo. Al final la pasamos bárbaro igual.", "Te acordás de aquella vez que nos quedamos sin nafta en el medio de la ruta, de noche, y nos ayudó un señor con un tractor. Qué momento.", "La película es buena pero larga, muy larga, en un momento me dormí. Ella dice que el final es lo mejor, yo no me enteré de nada.", "Hay que llamarlo para el cumpleaños, que si no se ofende. El año pasado nos olvidamos y estuvo tres meses sin hablarnos, imaginate.", "Bueno, brindemos entonces, por los que están y por los que no pudieron venir. Salud, salud, y que se repita pronto, eh, que se repita."];
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sonidos-")), p = pista(s), voces = [];
    const r = spawnSync(PIPER, ["-q", "-m", MODELO, "--json-input", "--length_scale", "0.95", "--noise_scale", "0.8", "--noise_w", "0.9", "--sentence_silence", "0.5"], { input: T.map((text, i) => JSON.stringify({ text, output_file: path.join(tmp, i + ".wav") })).join("\n") + "\n" });
    if (r.status) throw new Error("Piper: " + r.stderr);
    T.forEach((_, i) => { const tono = [.88, 1, .91, 1.08, .86, .97, .9, .94, 1.04, .87, .92, 1.1, .96][i], x = spawnSync(FF, ["-v", "error", "-i", path.join(tmp, i + ".wav"), "-af", `asetrate=22050*${tono},atempo=${(1 / Math.sqrt(tono)).toFixed(3)},aresample=${SR}`, "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 1 << 28 }); voces.push(new Float32Array(x.stdout.buffer.slice(x.stdout.byteOffset, x.stdout.byteOffset + x.stdout.byteLength))); });
    fs.rmSync(tmp, { recursive: true, force: true });
    // cada voz entra varias veces en momentos distintos, y a cada una la acompaña otra de otra mesa
    voces.forEach((v, i) => { const pan = entre(-.9, .9), vol = entre(.35, .8), dur = v.length / SR; for (let k = 0, t = entre(0, s); k < 5; k++, t += dur + entre(.6, 3)) if (k * (dur + 1.8) < s * 1.7) sumar(p, v, t, vol, k % 2 ? pan : -pan * .7); });
    for (const c of ["L", "R"]) p[c] = filtro(filtro(filtro(p[c], "bajo", 3000), "alto", 330), "alto", 260);
    sala(p, .55, .4, 3200);
    const vaso = (f, d) => { const x = vacio(d * 5); for (const [m, a] of [[1, 1], [2.32, .5], [4.25, .25], [6.6, .1]]) for (let i = 0; i < x.length; i++) x[i] += a * Math.sin(PI2 * f * m * i / SR) * Math.exp(-i / (d * SR / Math.sqrt(m))); return x; };
    const v = pista(s); for (let t = entre(1, 4); t < s; t += entre(3, 8)) { const pan = entre(-.8, .8), f = entre(1900, 3100), n = 1 + Math.floor(R() * 2.4); for (let i = 0; i < n; i++) sumar(v, vaso(f * entre(.94, 1.07), entre(.03, .09)), t + i * entre(.09, .2), entre(.012, .035), pan); }
    sala(v, .9, .8, 4000); for (const c of ["L", "R"]) for (let i = 0; i < v[c].length; i++) p[c][i] += v[c][i];
    return p;
  },
  /* hinchada: grabación generada con Higgsfield (tools/sonidos-base/cancha.mp3). Se empareja el volumen, que subía y bajaba mucho, y el final se funde con el principio */
  cancha() {
    const x = base("cancha"), s = 20, cr = 1.8, ini = .1, w = Math.round(.75 * SR), ac = new Float64Array(x.length + 1);
    for (let i = 0; i < x.length; i++) ac[i + 1] = ac[i] + x[i] ** 2;
    const niv = i => { const d = Math.max(0, i - w), h = Math.min(x.length, i + w); return Math.sqrt((ac[h] - ac[d]) / (h - d)); };
    const med = Math.sqrt(ac[x.length] / x.length), y = x.map((v, i) => v * Math.pow(med / Math.max(1e-4, niv(i)), .75)), z = vacio(s), c = Math.round(cr * SR), o = Math.round(ini * SR), p = pista(s);
    for (let i = 0; i < z.length; i++) { z[i] = y[o + i]; if (i < c) { const u = i / c * Math.PI / 2; z[i] = z[i] * Math.sin(u) + y[o + z.length + i] * Math.cos(u); } }
    const f = filtro(z, "alto", 95), n = f.length, d = Math.round(.017 * SR); // sin graves que retumben; un pelín distinto de cada lado para que rodee
    for (let i = 0; i < n; i++) { const k = f[(i - d + n) % n]; p.L[i] = f[i] + .35 * k; p.R[i] = f[i] - .35 * k; }
    return p;
  },
  /* carnaval: murga (bombo con platillo, redoblantes y silbato) generada con Higgsfield (tools/sonidos-base/carnaval.mp3). Son 18 compases justos; el silbato, más bajito */
  carnaval() {
    const x = base("carnaval", 2), s = MURGA.dura, o = Math.round(MURGA.ini * SR), n = Math.round(s * SR), p = pista(s), c = Math.round(.006 * SR);
    for (const [k, ch] of [["L", 0], ["R", 1]]) { let z = vacio(s); for (let i = 0; i < n; i++) z[i] = x[ch][o + i] || 0; for (let i = 0; i < c; i++) z[i] = z[i] * i / c + (x[ch][o + n + i] || 0) * (1 - i / c);
      const g = filtro(z, "alto", 90), pito = filtro(g, "banda", 2600, .9); // el silbato se baja solo cuando suena
      for (let i = 0; i < n; i++) { const t = i / SR + MURGA.ini; let e = 0; for (const [d, h] of MURGA.pito) e = Math.max(e, Math.min(1, Math.max(0, (t - d) / .03), Math.max(0, (h - t) / .1))); g[i] = (g[i] - pito[i] * .6 * e) * (1 - .1 * e); }
      p[k] = g; }
    return p;
  },
  /* la Luna: acordes largos y muy suaves que se funden, un soplido apenas, campanitas lejanas y algún bip de radio */
  luna(s = 48) {
    const p = pista(s), n = p.L.length, PASO = s / 4; // cuatro acordes; cada uno entra y sale de a poco, encima del vecino
    const A = [[110, 164.81, 220, 277.18, 329.63], [98, 146.83, 220, 246.94, 293.66], [92.5, 138.59, 220, 277.18, 329.63], [87.31, 130.81, 220, 261.63, 329.63]];
    A.forEach((ac, i) => ac.forEach((f, k) => { for (const des of [-.0016, .0017]) { const m = Math.round(PASO * 1.9 * SR), x = new Float32Array(m), fi = R() * PI2, vib = entre(.05, .12), g = .16 / (1 + k * .35);
      for (let j = 0; j < m; j++) { const u = j / m, t = j / SR, e = Math.sin(Math.PI * u) ** 2, fa = PI2 * f * (1 + des) * t + fi + .5 * Math.sin(PI2 * vib * t); x[j] = (Math.sin(fa) + .22 * Math.sin(2 * fa + 1) + .07 * Math.sin(3 * fa)) * e * g; }
      sumar(p, x, i * PASO, 1, (des < 0 ? -1 : 1) * (.25 + k * .13)); } }));
    for (const c of ["L", "R"]) { const o = onda([1, 2, 3]), z = modular(filtro(filtro(ruido(s), "banda", 520, .7), "bajo", 900), u => .02 + .05 * o(u)); for (let i = 0; i < n; i++) p[c][i] += z[i]; }
    const lejos = pista(s), campana = (f, v, t, pan) => { const x = vacio(3.2); for (let i = 0; i < x.length; i++) { const u = i / SR; x[i] = (Math.sin(PI2 * f * u) + .3 * Math.sin(PI2 * f * 2.01 * u) * Math.exp(-u * 2)) * Math.exp(-u * 1.5) * Math.min(1, u / .03) * v; } sumar(lejos, x, t, 1, pan); };
    const N = [659.26, 880, 987.77, 1108.73, 1318.51]; for (let t = entre(2, 4); t < s - 2; t += entre(3.5, 7)) campana(N[Math.floor(R() * (Math.floor(t / PASO) === 3 ? 2 : 3))], entre(.05, .1), t, entre(-.8, .8));
    for (const t of [15.5, 38]) for (const [d, f] of [[0, 1180], [.42, 1180]]) { const x = vacio(.13); for (let i = 0; i < x.length; i++) x[i] = Math.sin(PI2 * f * i / SR) * Math.min(1, i / 300, (x.length - i) / 300) * .035; sumar(lejos, x, t + d, 1, .5); }
    sala(lejos, 3.4, 1.3, 2400); for (const c of ["L", "R"]) for (let i = 0; i < n; i++) p[c][i] += lejos[c][i];
    return p;
  },
  /* bajo el mar: el agua como se oye con la cabeza sumergida (sin graves que retumben), burbujas sueltas y chorritos que suben */
  mar(s = 48) {
    const p = pista(s);
    for (const c of ["L", "R"]) { const o = onda([3, 5, 8]), h = onda([2, 5, 9]), g = modular(filtro(filtro(filtro(ruido(s), "banda", u => 330 + 240 * h(u), .8), "alto", 210), "bajo", 950), u => .12 + .5 * o(u) ** 1.6), a = modular(filtro(filtro(ruido(s), "banda", 1500, .6), "bajo", 2400), u => .015 + .035 * h(u)); for (let i = 0; i < g.length; i++) p[c][i] = g[i] * .6 + a[i]; }
    // una burbuja: un "blup" cortito que sube de tono
    const blup = f => { const d = 26 / f, x = vacio(d * 5); let fa = 0; for (let i = 0; i < x.length; i++) { const u = i / SR; fa += PI2 * f * (1 + 2.1 * u / (d * 5) * .55) / SR; x[i] = Math.sin(fa) * Math.exp(-u / d) * Math.min(1, u / .004); } return x; };
    const b = pista(s);
    for (let t = entre(1, 3); t < s; t += entre(3.2, 6.5)) { const pan = entre(-.6, .6), n = 6 + Math.floor(R() * 16); let k = t; for (let i = 0; i < n; i++) { const u = i / n; sumar(b, blup(entre(420, 900) * (1 + .5 * u)), k, entre(.05, .2) * (.4 + Math.sin(Math.PI * u)), pan + entre(-.2, .2)); k += entre(.035, .15); } }
    for (let t = 0; t < s; t += -Math.log(1 - R()) / 1.6) sumar(b, blup(entre(600, 1500)), t, entre(.015, .06), entre(-.9, .9));
    sala(b, .8, .3, 1800); for (const c of ["L", "R"]) { const z = filtro(b[c], "bajo", 2600); for (let i = 0; i < z.length; i++) p[c][i] += z[i]; }
    return p;
  },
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
// pasabanda para un golpe suelto (sin vuelta)
function filtroCorto(x, f, q) { const w = PI2 * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const s = b * x[i] - b * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = s; y[i] = s; } return y; }

fs.mkdirSync(OUT, { recursive: true });
const pedidos = process.argv.slice(2).filter(a => HACER[a]);
for (const id of pedidos.length ? pedidos : Object.keys(HACER)) {
  semilla = 7 + id.length * 101; const p = HACER[id](), n = p.L.length, m = n + SR, b = new Float32Array(m * 2);
  let pico = 0, e = 0; { const l = filtro(p.L, "alto", 220), r = filtro(p.R, "alto", 220); for (let i = 0; i < n; i++) e += l[i] ** 2 + r[i] ** 2; } // se mide lo que se oye en un parlante chico, sin los graves
  const rms = Math.sqrt(e / n / 2), k = .08 / rms; // todos con la misma fuerza; los picos se redondean
  for (let i = 0; i < m; i++) { b[2 * i] = Math.tanh(p.L[i % n] * k * 1.1) / 1.1; b[2 * i + 1] = Math.tanh(p.R[i % n] * k * 1.1) / 1.1; pico = Math.max(pico, Math.abs(b[2 * i]), Math.abs(b[2 * i + 1])); }
  const f = path.join(OUT, id + ".mp3"), r = spawnSync(FF, ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", "72k", f], { input: Buffer.from(b.buffer), maxBuffer: 1 << 28 });
  if (r.status) throw new Error(String(r.stderr));
  console.log(`${id}: ${n / SR} s por vuelta, pico ${pico.toFixed(2)}, ${(fs.statSync(f).size / 1024).toFixed(0)} KB`);
}
