#!/usr/bin/env node
/* Biblioteca del modo «¿Cuándo pasó?» (hechos).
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
 * Uso: node tools/hechos.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
    let [titulo, a, titular, dato = ""] = l.split("|").map(x => x.trim()), fuera = false;
    if (titulo.toLowerCase() === "fuera") { fuera = true; [titulo, a, titular, dato = ""] = l.split("|").slice(1).map(x => x.trim()); }
    const anio = parseInt(a, 10) || null;
    if (!titulo || !titular || !anio) { problemas.push(`${f} línea ${n}: falta el título, el año o el titular`); continue; }
    if (titular.includes(String(anio))) problemas.push(`${f} línea ${n}: el titular dice el año (${anio})`);
    hechos.push({ id: `${id}-${String(n).padStart(3, "0")}`, mazo: id, titulo, anio, titular, dato: dato || null, fuera });
  }
  mazos.push({ id, nombre });
}
fs.writeFileSync(path.join(ROOT, "hechos.json"), JSON.stringify({ mazos, hechos }, null, 1) + "\n");
for (const m of mazos) console.log(`${m.nombre}: ${hechos.filter(h => h.mazo === m.id && !h.fuera).length} hechos`);
if (problemas.length) { console.log("\nRevisar:"); for (const p of problemas) console.log(" - " + p); }
