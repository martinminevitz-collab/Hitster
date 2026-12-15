#!/usr/bin/env node
/* Propone los cortes de las frases «pendientes» escuchando el video con Whisper.
 *
 * Para cada frase pendiente: baja el audio de los primeros minutos del video (yt-dlp),
 * lo transcribe con Whisper (con el segundo de cada palabra), busca la frase en lo que se dijo
 * y propone desde / corta / hasta:
 *   desde  unos segundos antes de que empiece la frase
 *   corta  justo antes de las últimas palabras (lo que hay que completar)
 *   hasta  un poco después de que termina
 * Con --guardar los escribe en tools/frases/*.txt pero deja la frase como «pendiente»,
 * así se revisa en cortes.html (ya aparece marcada: se escucha y se guarda).
 *
 * Herramientas (fuera del repo): C:\Users\100po\hitster-herramientas
 *   yt-dlp.exe, ffmpeg\bin, whisper\Release\whisper-cli.exe, ggml-large-v3-turbo-q5_0.bin
 *
 * Uso:
 *   node tools/transcribir.mjs [--mazo chimentos] [--max 5] [--minutos 5] [--guardar]
 *   --activar   con --guardar: además les saca «pendiente», así entran directo al juego
 *   --comparar  en vez de las pendientes, prueba con las que ya están marcadas a mano y muestra las dos cosas
 *   --buscar    si la frase no aparece en su video (o el video no se puede ver en el juego), busca otros videos
 *               cortos en YouTube con la frase y prueba hasta encontrarla; si la encuentra, cambia el video
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "tools", "frases");
const H = process.env.HITSTER_HERRAMIENTAS || "C:\\Users\\100po\\hitster-herramientas";
const AUDIO = path.join(H, "audio");
const arg = (k, def) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : def; };
const MAZO = arg("mazo", null), MAX = Number(arg("max", 1e9)), MIN = Number(arg("minutos", 5)), GUARDAR = process.argv.includes("--guardar"), COMPARAR = process.argv.includes("--comparar"), ACTIVAR = process.argv.includes("--activar"), BUSCAR = process.argv.includes("--buscar");
fs.mkdirSync(AUDIO, { recursive: true });

const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ' ]+/g, " ").replace(/'/g, "").trim();
const palabras = s => norm(s).split(/\s+/).filter(Boolean);
function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
const igual = (a, b) => a === b || (a.length > 3 && b.length > 3 && lev(a, b) <= (Math.max(a.length, b.length) > 7 ? 2 : 1)) || (a.length > 4 && b.length > 4 && (a.startsWith(b) || b.startsWith(a)));

/* alinea la frase con un pedazo de la transcripción (LCS) y devuelve qué palabra de la transcripción corresponde a cada palabra de la frase */
function alinear(fr, tr) {
  const n = fr.length, m = tr.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = igual(fr[i], tr[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const par = new Array(n).fill(-1); let i = 0, j = 0;
  while (i < n && j < m) { if (igual(fr[i], tr[j]) && L[i][j] === L[i + 1][j + 1] + 1) { par[i] = j; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  return { n: L[0][0], par };
}
function buscar(frase, ws) {
  const fr = palabras(frase), toks = ws.map(w => w.w);
  let mejor = null;
  for (let s = 0; s < toks.length; s++) {
    if (!fr.slice(0, 3).some(p => igual(p, toks[s]))) continue; // la ventana arranca en alguna de las primeras palabras
    const a = alinear(fr, toks.slice(s, s + fr.length + 6));
    const ok = a.n / fr.length;
    if (!mejor || ok > mejor.ok) mejor = { ok, s, par: a.par.map(x => x < 0 ? -1 : x + s) };
  }
  if (!mejor || mejor.ok < .6) return null;
  const idx = mejor.par.filter(x => x >= 0), ini = ws[idx[0]].a, fin = ws[idx[idx.length - 1]].b;
  const k = fr.length <= 2 ? 1 : Math.min(3, Math.max(1, Math.round(fr.length * .3))); // cuántas palabras quedan para completar
  let c = mejor.par.slice(fr.length - k).find(x => x >= 0);
  const corta = c != null ? ws[c].a - .15 : fin - .6;
  return { ok: mejor.ok, desde: Math.max(0, Math.floor(ini - 8)), corta: Math.round(corta * 10) / 10, hasta: Math.ceil(fin + 2.5), oido: ws.slice(idx[0], idx[idx.length - 1] + 1).map(w => w.t).join(" "), falta: fr.slice(-k).join(" ") };
}

/* videos de YouTube con la frase: cortos y que se puedan ver dentro del juego */
async function candidatos(frase, quien, sacar) {
  let out = "";
  try { out = execFileSync(path.join(H, "yt-dlp.exe"), ["-q", "--no-warnings", "--flat-playlist", "--print", "%(id)s|%(duration)s",
    "ytsearch8:" + frase + " " + quien.replace(/[()]/g, " ")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch { return []; }
  const ids = [];
  for (const l of out.split(/\r?\n/)) {
    const [id, d] = l.split("|");
    if (!/^[\w-]{11}$/.test(id) || sacar.includes(id) || !(Number(d) > 0 && Number(d) <= 480)) continue;
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id)).catch(() => null);
    if (r && r.ok) ids.push(id);
    if (ids.length >= 4) break;
  }
  return ids;
}

function transcribir(yt) {
  const wav = path.join(AUDIO, yt + ".wav"), json = path.join(AUDIO, yt + ".json");
  if (!fs.existsSync(json)) {
    if (!fs.existsSync(wav)) execFileSync(path.join(H, "yt-dlp.exe"), ["-q", "--no-warnings", "--ffmpeg-location", path.join(H, "ffmpeg", "bin"),
      "-f", "bestaudio", "--download-sections", `*0-${MIN * 60}`, "-x", "--audio-format", "wav", "--postprocessor-args", "ffmpeg:-ar 16000 -ac 1",
      "-o", path.join(AUDIO, "%(id)s.%(ext)s"), "https://www.youtube.com/watch?v=" + yt], { stdio: "pipe" });
    execFileSync(path.join(H, "whisper", "Release", "whisper-cli.exe"), ["-m", path.join(H, "ggml-large-v3-turbo-q5_0.bin"), "-l", "auto",
      "-ml", "1", "-sow", "-oj", "-of", path.join(AUDIO, yt), "-np", wav], { stdio: "pipe", maxBuffer: 1 << 26 });
  }
  const j = JSON.parse(fs.readFileSync(json, "utf8"));
  const ws = [];
  for (const seg of j.transcription) for (const w of palabras(seg.text)) ws.push({ w, t: seg.text.trim(), a: seg.offsets.from / 1000, b: seg.offsets.to / 1000 });
  return ws;
}

const res = [];
let hechas = 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".txt")).sort()) {
  const mazo = f.replace(/\.txt$/, "");
  if (MAZO && mazo !== MAZO) continue;
  const lineas = fs.readFileSync(path.join(DIR, f), "utf8").split(/\r?\n/);
  let cambio = false;
  for (let i = 0; i < lineas.length && hechas < MAX; i++) {
    const t = lineas[i].trim();
    if (!t || t.startsWith("#")) continue;
    const p = t.split("|").map(x => x.trim());
    const o = (p[3] || "").split(",").map(x => x.trim()).filter(Boolean);
    const tiene = o.some(x => x.startsWith("corta:"));
    if (COMPARAR ? (!tiene || o.includes("pendiente") || o.includes("fuera")) : (!o.includes("pendiente") || (o.includes("fuera") && !BUSCAR) || tiene)) continue;
    const yt = ((o.find(x => x.startsWith("youtube:")) || "").match(/([\w-]{11})/) || [])[1];
    if (!yt && !BUSCAR) continue; // sin video: con --buscar se le busca uno
    hechas++;
    process.stdout.write(`${mazo}: ${p[0]} — «${p[1]}» … `);
    let r = null, error = null, video = yt;
    const sirve = x => x && x.corta - x.desde >= 1.5; // tiene que quedar algo para escuchar antes del corte
    const probar = id => { try { const x = buscar(p[1], transcribir(id)); return sirve(x) ? x : null; } catch (e) { error = String(e.stderr || e.message).split("\n").find(Boolean); return null; } };
    if (yt && !o.includes("fuera")) r = probar(yt);
    if (!r && BUSCAR) for (const id of await candidatos(p[1], p[0], [yt])) { if ((r = probar(id))) { video = id; error = null; break; } }
    if (!r) { console.log(error ? "no se pudo: " + error : `no la encontré en los primeros ${MIN} minutos`); res.push({ mazo, quien: p[0], frase: p[1], yt, error: error || "no encontrada" }); continue; }
    if (video !== yt) process.stdout.write(`(video nuevo ${video}) `);
    console.log(`desde ${r.desde} · corta ${r.corta} (falta «${r.falta}») · hasta ${r.hasta} · coincide ${Math.round(r.ok * 100)}%`);
    console.log(`    se oye: ${r.oido}`);
    if (COMPARAR) console.log(`    marcado a mano: ${o.filter(x => /^(desde|corta|hasta):/.test(x)).join(", ")}`);
    res.push({ mazo, quien: p[0], frase: p[1], yt: video, ...r });
    if (GUARDAR && !COMPARAR) {
      const yo = "youtube:" + video, resto = o.filter(x => !x.startsWith("youtube:") && !/^(desde|corta|hasta):/.test(x) && !(ACTIVAR && x === "pendiente") && !(video !== yt && x === "fuera"));
      p[3] = [yo, "desde:" + r.desde, "corta:" + r.corta, "hasta:" + r.hasta, ...resto].join(", ");
      lineas[i] = p.join(" | ");
      cambio = true; fs.writeFileSync(path.join(DIR, f), lineas.join("\n")); // se guarda enseguida, por si se corta
    }
  }
  if (cambio) fs.writeFileSync(path.join(DIR, f), lineas.join("\n"));
}
fs.writeFileSync(path.join(AUDIO, "propuestas.json"), JSON.stringify(res, null, 1));
const ok = res.filter(r => !r.error).length;
console.log(`\n${ok} de ${res.length} con cortes propuestos.` + (GUARDAR ? " Quedaron guardados (siguen «pendientes» hasta revisarlas en cortes.html)." : " (sin --guardar no se tocó nada)"));
