#!/usr/bin/env node
/* Biblioteca del modo «¿Cuándo pasó?» (hechos).
 *
 * Lee tools/hechos/*.txt (un mazo por archivo) y arma hechos.json.
 * Formato de cada línea:
 *   título corto | año | titular | dato
 *   - título corto: lo que queda escrito en la carta de la línea (que entre en dos renglones)
 *   - titular: lo que se lee en voz alta en el turno (sin el año ni pistas obvias)
 *   - dato: aparece al darla vuelta (opcional)
 *   - foto: quinta columna, opcional: objetos/<foto>.webp (mazo «¿De qué época es?»)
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
import { spawn } from "node:child_process";
import os from "node:os";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "tools", "hechos");
const mazos = [], hechos = [], problemas = [];
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".txt")).sort()) {
  const id = "hechos-" + f.replace(/\.txt$/, "");
  let nombre = id, n = 0;
  for (const linea of fs.readFileSync(path.join(DIR, f), "utf8").split(/\r?\n/)) {
    const l = linea.trim();
    if (!l) continue;
    if (l.startsWith("#")) { const m = l.match(/^#\s*nombre:\s*(.+)$/i); if (m) nombre = m[1].trim(); continue; }
    n++;
    let [titulo, a, titular, dato = "", foto = ""] = l.split("|").map(x => x.trim()), fuera = false;
    if (titulo.toLowerCase() === "fuera") { fuera = true; [titulo, a, titular, dato = "", foto = ""] = l.split("|").slice(1).map(x => x.trim()); }
    const anio = parseInt(a, 10) || null;
    if (!titulo || !titular || !anio) { problemas.push(`${f} línea ${n}: falta el título, el año o el titular`); continue; }
    if (titular.includes(String(anio))) problemas.push(`${f} línea ${n}: el titular dice el año (${anio})`);
    if (foto && !fs.existsSync(path.join(ROOT, "objetos", foto + ".webp"))) problemas.push(`${f} línea ${n}: falta la foto objetos/${foto}.webp`);
    hechos.push({ id: `${id}-${String(n).padStart(3, "0")}`, mazo: id, titulo, anio, titular, dato: dato || null, fuera, ...(foto && { foto: `objetos/${foto}.webp` }) });
  }
  mazos.push({ id, nombre });
}
/* ---------- voz grabada ---------- */
const HERR = path.join(os.homedir(), "hitster-herramientas");
const PIPER = path.join(HERR, "piper", "piper", "piper.exe"), MODELO = path.join(HERR, "piper", "voces", "es_AR-daniela-high.onnx");
const FF = path.join(HERR, "ffmpeg", "bin", "ffmpeg.exe");
const VOZ = path.join(ROOT, "voz"), IDX = path.join(VOZ, "indice.json");
// Ritmo de la voz: más lento y parejo que lo normal de Piper, si no se come los nombres propios. Si se cambia, se regraban todas.
const RITMO = ["--length_scale", "1.4", "--noise_w", "0.5", "--noise_scale", "0.5", "--sentence_silence", "0.3"];
const hash = t => createHash("sha1").update(RITMO.join(" ") + t).digest("hex").slice(0, 8);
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
  const falta = [PRUEBA, ...hechos].filter(h => !h.fuera).filter(h => indice[h.id] !== hash(paraDecir(h.titular)) || !fs.existsSync(path.join(VOZ, h.id + ".mp3")));
  if (falta.length) {
    console.log(`Grabando ${falta.length} voces…`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hechos-voz-"));
    const correr = (exe, args, entrada) => new Promise(listo => {
      const p = spawn(exe, args); let err = "";
      p.stderr.on("data", d => err = (err + d).slice(-400)); p.on("error", e => listo(String(e))); p.on("close", c => listo(c === 0 ? null : err || "código " + c));
      p.stdin.on("error", () => {}); p.stdin.end(entrada || "");
    });
    // de a cuatro tandas a la vez
    const TANDAS = 4;
    await Promise.all(Array.from({ length: Math.min(TANDAS, falta.length) }, async (_, k) => {
      const mias = falta.filter((h, i) => i % TANDAS === k);
      const mal = await correr(PIPER, ["-q", "-m", MODELO, "--json-input", ...RITMO], mias.map(h => JSON.stringify({ text: paraDecir(h.titular), output_file: path.join(tmp, h.id + ".wav") })).join("\n") + "\n");
      if (mal) console.log("Piper falló:", mal);
      for (const h of mias) {
        const wav = path.join(tmp, h.id + ".wav"); if (!fs.existsSync(wav)) { problemas.push(`${h.id}: no se pudo grabar la voz`); continue; }
        const e = await correr(FF, ["-v", "error", "-y", "-i", wav, "-af", "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "40k", path.join(VOZ, h.id + ".mp3")]);
        if (e) { problemas.push(`${h.id}: no se pudo convertir la voz`); continue; }
        indice[h.id] = hash(paraDecir(h.titular));
      }
    }));
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.writeFileSync(IDX, JSON.stringify(Object.fromEntries(Object.entries(indice).filter(([id]) => fs.existsSync(path.join(VOZ, id + ".mp3"))).sort(([a], [b]) => a < b ? -1 : 1)), null, 1) + "\n");
  }
}
// cada carta lleva su audio (con el hash, así si cambia el texto no queda el viejo guardado)
for (const h of hechos) if (indice[h.id] && fs.existsSync(path.join(VOZ, h.id + ".mp3"))) h.voz = `voz/${h.id}.mp3?h=${indice[h.id]}`;
// si no hay audio grabado lee el navegador: que también diga bien lo que está en inglés
for (const h of hechos) { const d = pronunciar(h.titular); if (d !== h.titular) h.decir = d; }
fs.writeFileSync(path.join(ROOT, "hechos.json"), JSON.stringify({ mazos, hechos, vozPrueba: indice.prueba ? `voz/prueba.mp3?h=${indice.prueba}` : null }, null, 1) + "\n");
for (const m of mazos) console.log(`${m.nombre}: ${hechos.filter(h => h.mazo === m.id && !h.fuera).length} hechos`);
if (problemas.length) { console.log("\nRevisar:"); for (const p of problemas) console.log(" - " + p); }
