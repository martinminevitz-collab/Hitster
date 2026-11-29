#!/usr/bin/env node
/* Aplica a tools/frases/*.txt los cambios hechos en cortes.html.
 * Uso: node tools/aplicar-cortes.mjs archivo.txt   (el texto copiado con el botón «Copiar»)
 * Después correr: node tools/frases.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "tools", "frases");
const texto = fs.readFileSync(process.argv[2], "utf8");
const cambios = JSON.parse(texto.slice(texto.indexOf("{")));
const num = s => String(Math.round(s * 10) / 10);
let editadas = 0, nuevas = 0;

/* cada id es frases-<archivo>-NNN: la NNN-ésima línea de frase del archivo (igual que en frases.mjs) */
const porArchivo = {};
for (const [id, c] of Object.entries(cambios.editadas || {})) {
  const m = id.match(/^frases-(.+)-(\d{3})$/);
  if (!m) { console.log("No entiendo el id " + id); continue; }
  (porArchivo[m[1]] ||= {})[Number(m[2])] = c;
}
for (const [arch, cs] of Object.entries(porArchivo)) {
  const f = path.join(DIR, arch + ".txt");
  let n = 0;
  const lineas = fs.readFileSync(f, "utf8").split(/\r?\n/).map(l => {
    const t = l.trim();
    if (!t || t.startsWith("#")) return l;
    const p = t.split("|").map(x => x.trim());
    if (!p[0] || !p[1]) return l;
    const c = cs[++n];
    if (!c) return l;
    let o = (p[3] || "").split(",").map(x => x.trim()).filter(Boolean).filter(x => !/^(desde|corta|hasta):/i.test(x) && x !== "fuera" && !(x === "pendiente" && c.corta != null));
    const yt = o.find(x => x.startsWith("youtube:"));
    o = o.filter(x => !x.startsWith("youtube:"));
    const viejo = Object.fromEntries((p[3] || "").split(",").map(x => x.trim().split(":")).filter(x => x.length === 2));
    const campo = k => (c[k] ?? viejo[k]) != null ? k + ":" + num(Number(c[k] ?? viejo[k])) : null;
    const nuevo = [yt, campo("desde"), campo("corta"), campo("hasta"), ...o];
    const estabaFuera = (p[3] || "").split(",").map(x => x.trim()).includes("fuera");
    if (c.fuera ?? estabaFuera) nuevo.push("fuera");
    p[3] = nuevo.filter(Boolean).join(", ");
    editadas++;
    return p.join(" | ");
  });
  fs.writeFileSync(f, lineas.join("\n"));
}

for (const n of cambios.nuevas || []) {
  const arch = n.mazo.replace(/^frases-/, "");
  const f = path.join(DIR, arch + ".txt");
  const linea = [n.quien, n.frase, n.anio, `youtube:${n.youtube}, desde:${num(n.desde)}, corta:${num(n.corta)}, hasta:${num(n.hasta)}`, n.contexto || "", n.traduccion || ""]
    .join(" | ").replace(/( \| )+$/, "");
  let t = fs.readFileSync(f, "utf8");
  if (!t.endsWith("\n")) t += "\n";
  fs.writeFileSync(f, t + linea + "\n");
  nuevas++;
}
console.log(`${editadas} frases corregidas y ${nuevas} nuevas. Ahora corré: node tools/frases.mjs`);
