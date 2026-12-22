#!/usr/bin/env node
/* Biblioteca de los modos «¿Cuándo pasó?» (hechos) y «¿Cuánto?» (cantidades).
 *
 * ¿Cuánto?: lee tools/cuanto/*.txt y arma cuanto.json. Mismo formato, con un número en vez del año:
 *   título corto | número (sin puntos de miles, coma para decimales) | pregunta | dato
 * y arriba "# unidad: metros". Con "# unidad: tiempo" el número va con su unidad (3 h 14 min, 22 meses…). El resto (ids por línea, "fuera |", voz) es igual.
 *
 * Lee tools/hechos/*.txt (un mazo por archivo) y arma hechos.json.
 * Formato de cada línea:
 *   título corto | año | titular | dato
 *   - título corto: lo que queda escrito en la carta de la línea (que entre en dos renglones)
 *   - titular: lo que se lee en voz alta en el turno (sin el año ni pistas obvias)
 *   - dato: aparece al darla vuelta (opcional)
 * Agregar líneas SIEMPRE al final: el número de línea es el id de la carta.
 * Una línea que empieza con "fuera |" no sale en el juego (para sacar una sin correr los ids).
 *
 * Voz: si está Piper (C:\Users\100po\hitster-herramientas\piper, con la voz argentina es_AR-daniela-high),
 * graba un audio por carta en voz/<id>.mp3. Solo graba las nuevas o las que cambiaron de texto (voz/indice.json).
 *
 * Uso: node tools/hechos.mjs              arma hechos.json y graba las voces que falten
 *      node tools/hechos.mjs --sin-voz    solo arma hechos.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import os from "node:os";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "tools", "hechos");
const mazos = [], hechos = [], problemas = [];
// ¿Cuánto dura?: "3 h 14 min", "9,58 s", "22 meses"… pasado a minutos, para poder ordenarlo
const MINUTOS = { s: 1 / 60, min: 1, h: 60, "día": 1440, "días": 1440, semanas: 10080, meses: 43830, "año": 525960, "años": 525960 };
const enMinutos = t => { let m = 0; const resto = t.replace(/(\d+(?:,\d+)?) (\S+)/g, (x, n, u) => { m += Number(n.replace(",", ".")) * (MINUTOS[u] || NaN); return ""; }); return resto.trim() ? NaN : m; };
const DIRC = path.join(ROOT, "tools", "cuanto"), mazosC = [], cantidades = [];
for (const f of fs.readdirSync(DIRC).filter(f => f.endsWith(".txt")).sort()) {
  const id = "cuanto-" + f.replace(/\.txt$/, "");
  let nombre = id, unidad = "", n = 0;
  for (const linea of fs.readFileSync(path.join(DIRC, f), "utf8").split(/\r?\n/)) {
    const l = linea.trim(); if (!l) continue;
    if (l.startsWith("#")) { const m = l.match(/^#\s*(nombre|unidad):\s*(.*)$/i); if (m) m[1].toLowerCase() === "nombre" ? nombre = m[2].trim() : unidad = m[2].trim(); continue; }
    n++;
    const p = l.split("|").map(x => x.trim()), fuera = p[0].toLowerCase() === "fuera"; if (fuera) p.shift();
    const [titulo, v, titular, dato = ""] = p, tiempo = unidad === "tiempo", valor = tiempo ? +enMinutos(v || "").toFixed(4) : /^\d+(,\d+)?$/.test(v || "") ? Number(v.replace(",", ".")) : NaN;
    if (!titulo || !titular || !(valor > 0)) { problemas.push(`${f} línea ${n}: falta el título, el número o la pregunta`); continue; }
    if (tiempo ? titular.includes(v) : titular.replace(/(\d)\.(?=\d{3})/g, "$1").split(/[^\d,]+/).includes(v)) problemas.push(`${f} línea ${n}: la pregunta dice el número (${v})`);
    cantidades.push({ id: `${id}-${String(n).padStart(3, "0")}`, mazo: id, titulo, valor, ...(tiempo ? { texto: v } : {}), unidad, titular, dato: dato || null, fuera });
  }
  mazosC.push({ id, nombre });
}
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".txt")).sort()) {
  const id = "hechos-" + f.replace(/\.txt$/, "");
  let nombre = id, n = 0;
  for (const linea of fs.readFileSync(path.join(DIR, f), "utf8").split(/\r?\n/)) {
    const l = linea.trim();
    if (!l) continue;
    if (l.startsWith("#")) { const m = l.match(/^#\s*nombre:\s*(.+)$/i); if (m) nombre = m[1].trim(); continue; }
    n++;
    let [titulo, a, titular, dato = ""] = l.split("|").map(x => x.trim()), fuera = false;
    if (titulo.toLowerCase() === "fuera") { fuera = true; [titulo, a, titular, dato = ""] = l.split("|").slice(1).map(x => x.trim()); }
    const anio = parseInt(a, 10) || null;
    if (!titulo || !titular || !anio) { problemas.push(`${f} línea ${n}: falta el título, el año o el titular`); continue; }
    if (titular.includes(String(anio))) problemas.push(`${f} línea ${n}: el titular dice el año (${anio})`);
    hechos.push({ id: `${id}-${String(n).padStart(3, "0")}`, mazo: id, titulo, anio, titular, dato: dato || null, fuera });
  }
  mazos.push({ id, nombre });
}
/* ---------- voz grabada ---------- */
const HERR = path.join(os.homedir(), "hitster-herramientas");
const PIPER = path.join(HERR, "piper", "piper", "piper.exe"), MODELO = path.join(HERR, "piper", "voces", "es_AR-daniela-high.onnx");
const FF = path.join(HERR, "ffmpeg", "bin", "ffmpeg.exe");
const VOZ = path.join(ROOT, "voz"), IDX = path.join(VOZ, "indice.json");
const hash = t => createHash("sha1").update(t).digest("hex").slice(0, 8);
// lo que lee la voz: el titular, con algunas cosas escritas como se dicen
// palabras en inglés escritas como se dicen (tools/pronunciacion.json), así la voz en castellano no las lee "a la española"
const PRON = Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "pronunciacion.json"), "utf8")).palabras).sort((a, b) => b[0].length - a[0].length)
  .map(([de, a]) => [new RegExp("(?<![\\p{L}\\d])" + de.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "(?![\\p{L}\\d])", "gu"), a]);
const pronunciar = t => PRON.reduce((s, [re, a]) => s.replace(re, a), t);
const paraDecir = t => pronunciar(t).replace(/«|»|“|”/g, "").replace(/(\d)\s?%/g, "$1 por ciento").replace(/N\.º/g, "número").replace(/(\d)\.º/g, "$1°");
const indice = (() => { try { return JSON.parse(fs.readFileSync(IDX, "utf8")); } catch (e) { return {}; } })();
const PRUEBA = { id: "prueba", titular: "Hola. Así suena la voz que lee las cartas." };
if (!process.argv.includes("--sin-voz") && fs.existsSync(PIPER) && fs.existsSync(MODELO)) {
  fs.mkdirSync(VOZ, { recursive: true });
  const falta = [PRUEBA, ...hechos, ...cantidades].filter(h => !h.fuera).filter(h => indice[h.id] !== hash(paraDecir(h.titular)) || !fs.existsSync(path.join(VOZ, h.id + ".mp3")));
  if (falta.length) {
    console.log(`Grabando ${falta.length} voces…`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hechos-voz-"));
    const entrada = falta.map(h => JSON.stringify({ text: paraDecir(h.titular), output_file: path.join(tmp, h.id + ".wav") })).join("\n") + "\n";
    const p = spawnSync(PIPER, ["-m", MODELO, "--json-input", "--length_scale", "1.05", "--sentence_silence", "0.2"], { input: entrada, encoding: "utf8", maxBuffer: 1 << 26 });
    if (p.status !== 0) console.log("Piper falló:", (p.stderr || "").slice(-400));
    for (const h of falta) {
      const wav = path.join(tmp, h.id + ".wav"); if (!fs.existsSync(wav)) { problemas.push(`${h.id}: no se pudo grabar la voz`); continue; }
      spawnSync(FF, ["-v", "error", "-y", "-i", wav, "-af", "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "40k", path.join(VOZ, h.id + ".mp3")]);
      indice[h.id] = hash(paraDecir(h.titular));
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.writeFileSync(IDX, JSON.stringify(indice, null, 1) + "\n");
  }
}
// cada carta lleva su audio (con el hash, así si cambia el texto no queda el viejo guardado)
for (const h of [...hechos, ...cantidades]) if (indice[h.id] && fs.existsSync(path.join(VOZ, h.id + ".mp3"))) h.voz = `voz/${h.id}.mp3?h=${indice[h.id]}`;
// si no hay audio grabado lee el navegador: que también diga bien lo que está en inglés
for (const h of [...hechos, ...cantidades]) { const d = pronunciar(h.titular); if (d !== h.titular) h.decir = d; }
fs.writeFileSync(path.join(ROOT, "hechos.json"), JSON.stringify({ mazos, hechos, vozPrueba: indice.prueba ? `voz/prueba.mp3?h=${indice.prueba}` : null }, null, 1) + "\n");
fs.writeFileSync(path.join(ROOT, "cuanto.json"), JSON.stringify({ mazos: mazosC, cartas: cantidades }, null, 1) + "\n");
for (const m of mazosC) console.log(`${m.nombre}: ${cantidades.filter(h => h.mazo === m.id && !h.fuera).length} preguntas`);
for (const m of mazos) console.log(`${m.nombre}: ${hechos.filter(h => h.mazo === m.id && !h.fuera).length} hechos`);
if (problemas.length) { console.log("\nRevisar:"); for (const p of problemas) console.log(" - " + p); }
