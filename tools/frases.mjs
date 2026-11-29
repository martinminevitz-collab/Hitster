#!/usr/bin/env node
/* Biblioteca de frases del modo Frases.
 *
 * Lee tools/frases/*.txt (un mazo por archivo) y arma frases.json.
 * Formato de cada línea:
 *   quién | frase completa | año | opciones | contexto | traducción
 * Opciones (separadas por comas):
 *   youtube:ID   el video
 *   desde:S      segundo en que arranca el pedazo (acepta 83 o 1:23 o 1:23.5)
 *   corta:S      segundo en que se corta durante el turno (justo antes del final de la frase)
 *   hasta:S      segundo en que termina el pedazo completo, que se ve al dar vuelta la carta
 *   fuera        no sale en el juego
 *   pendiente    todavía falta marcar los cortes (en cortes.html); no sale en el juego
 * Contexto: dónde o cuándo la dijo (se muestra al dar vuelta). Traducción: solo si la frase no está en castellano.
 * En la cabecera del archivo: "# nombre: ..." y opcionalmente "# pregunta: dónde o cuándo lo dijo"
 * (qué hay que decir para la segunda ficha; si no está, es "quién lo dijo").
 *
 * Uso:
 *   node tools/frases.mjs              arma frases.json y revisa en YouTube los videos nuevos (que existan y se puedan ver dentro del juego)
 *   node tools/frases.mjs --sin-buscar arma frases.json sin usar internet
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "tools", "frases");
const SALIDA = path.join(ROOT, "frases.json");
const SIN_BUSCAR = process.argv.includes("--sin-buscar");

const seg = v => { if (v == null || v === "") return null; const p = String(v).split(":").map(Number); return p.some(isNaN) ? null : p.reduce((a, x) => a * 60 + x, 0); };

const previo = (() => { try { return JSON.parse(fs.readFileSync(SALIDA, "utf8")); } catch (e) { return { frases: [] }; } })();
const verifPrevia = new Map((previo.frases || []).filter(f => f.verificacion).map(f => [f.youtube, f.verificacion]));

const mazos = [], frases = [], problemas = [];
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".txt")).sort()) {
  const id = "frases-" + f.replace(/\.txt$/, "");
  let nombre = id, pregunta = null, n = 0;
  for (const linea of fs.readFileSync(path.join(DIR, f), "utf8").split(/\r?\n/)) {
    const l = linea.trim();
    if (!l) continue;
    if (l.startsWith("#")) {
      const m = l.match(/^#\s*(nombre|pregunta):\s*(.+)$/i);
      if (m) m[1].toLowerCase() === "nombre" ? (nombre = m[2].trim()) : (pregunta = m[2].trim());
      continue;
    }
    const [quien, frase, a, opc = "", contexto = "", traduccion = ""] = l.split("|").map(x => x.trim());
    if (!quien || !frase) { problemas.push(`${f}: línea ignorada: ${l}`); continue; }
    n++;
    const o = opc.split(",").map(x => x.trim()).filter(Boolean);
    const val = k => { const x = o.find(y => y.toLowerCase().startsWith(k + ":")); return x ? x.slice(k.length + 1).trim() : null; };
    const yt = val("youtube");
    const fr = { id: `${id}-${String(n).padStart(3, "0")}`, mazo: id, quien, frase, anio: parseInt(a, 10) || null,
      youtube: yt ? (yt.match(/([\w-]{11})/) || [])[1] || null : null, desde: seg(val("desde")) ?? 0, corta: seg(val("corta")), hasta: seg(val("hasta")),
      contexto: contexto || null, traduccion: traduccion || null, pregunta, fuera: o.includes("fuera"), pendiente: o.includes("pendiente") };
    if (!fr.fuera && !fr.pendiente) {
      if (!fr.anio) problemas.push(`${fr.id} (${frase}): falta el año`);
      if (!fr.youtube) problemas.push(`${fr.id} (${frase}): falta el video (youtube:ID)`);
      if (fr.corta == null || fr.corta <= fr.desde) problemas.push(`${fr.id} (${frase}): "corta" tiene que ser después de "desde"`);
      if (fr.hasta != null && fr.corta != null && fr.hasta <= fr.corta) problemas.push(`${fr.id} (${frase}): "hasta" tiene que ser después de "corta"`);
    }
    frases.push(fr);
  }
  mazos.push({ id, nombre });
}

/* ¿el video existe y se puede ver dentro de otra página? (oEmbed responde 401 si el dueño no lo deja, 404 si no existe) */
async function verificar(fr) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + fr.youtube));
    if (r.ok) { const j = await r.json(); return { ok: true, titulo: j.title, canal: j.author_name }; }
    return { ok: false, motivo: r.status === 401 || r.status === 403 ? "no se puede ver dentro del juego" : r.status === 404 ? "el video no existe" : "YouTube respondió " + r.status };
  } catch (e) { return null; }
}
for (const fr of frases) {
  if (!fr.youtube) continue;
  fr.verificacion = verifPrevia.get(fr.youtube) || null;
  if (!SIN_BUSCAR && !fr.verificacion) fr.verificacion = await verificar(fr);
  if (fr.verificacion && !fr.verificacion.ok && !fr.fuera) problemas.push(`${fr.id} (${fr.frase}): ${fr.verificacion.motivo}`);
}

fs.writeFileSync(SALIDA, JSON.stringify({ mazos, frases }, null, 2) + "\n");
const activas = frases.filter(f => !f.fuera && !f.pendiente);
const pend = frases.filter(f => f.pendiente && !f.fuera).length;
console.log(`${activas.length} frases en ${mazos.length} mazo(s): ` + mazos.map(m => `${m.nombre} ${activas.filter(f => f.mazo === m.id).length}`).join(", ") + "." + (pend ? ` Pendientes de marcar: ${pend}.` : ""));
if (problemas.length) console.log("\nPara revisar:\n- " + problemas.join("\n- "));
