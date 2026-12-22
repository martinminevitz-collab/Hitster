/* Usuarios y ranking del Hitster.
   Cada partida terminada se guarda acá (en el dispositivo) y, si hay base online configurada,
   también se sube ahí para que el ranking sea el mismo en la tablet y en la compu.
   Sin conexión no se pierde nada: lo que falta subir queda en cola y se manda la próxima vez. */
const Ranking = (() => {
  // Base online (Firebase Realtime Database). Vacío = solo en este dispositivo.
  const DB_URL = "https://hitster-f2b08-default-rtdb.firebaseio.com";
  const LOCAL = "hitster-ranking", PEND = "hitster-ranking-pend";

  const clave = n => String(n).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
  const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || "null") || def; } catch (e) { return def; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const datos = () => { const d = leer(LOCAL, {}); d.usuarios = d.usuarios || {}; d.partidas = d.partidas || {}; return d; };
  const idDe = k => k.replace(/[.#$/\[\]]/g, "_"); // las claves de Firebase no admiten esos caracteres
  const porDefecto = n => /^jugador ?\d+$/.test(clave(n)) || /^(equipo|team)\b/.test(clave(n)); // "Jugador 3" o cualquier "Equipo …" no es nadie: no entra al ranking

  /* En el ranking, todas las mezclas de mazos (y "todos mezclados") van juntas en una sola categoría: Mix. */
  const grupo = id => {
    id = String(id || "");
    if (id === "mezcla-todos" || (id.startsWith("mix:") && new Set(id.slice(4).split("+").map(x => (x.match(/^(frases|hechos)-/) || ["", "m"])[1])).size > 1)) return "mezcla-todos";
    const g = (id.replace(/^mix:/, "").match(/^(frases|hechos)-/) || [])[1];
    if (id === "todos" || id === "frases-todos" || id === "hechos-todos" || id.startsWith("mix:")) return g ? g + "-mix" : "mix";
    return id;
  };

  let estado = { sync: DB_URL ? "pendiente" : "local", error: null };
  const avisos = new Set();
  const avisar = () => avisos.forEach(f => { try { f(); } catch (e) {} });

  function registrar(nombres) {
    const d = datos();
    for (const n of nombres) {
      const k = clave(n);
      if (!k || porDefecto(n)) continue;
      const id = idDe(k);
      if (!d.usuarios[id]) d.usuarios[id] = { nombre: n.trim(), alta: new Date().toISOString() };
      encolar("usuarios/" + id, d.usuarios[id]);
    }
    escribir(LOCAL, d);
    sincronizar();
  }

  function guardarPartida(p) {
    const d = datos(), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    d.partidas[id] = p;
    escribir(LOCAL, d);
    encolar("partidas/" + id, p);
    sincronizar();
  }

  function encolar(ruta, valor) { const q = leer(PEND, {}); q[ruta] = valor; escribir(PEND, q); }

  let enCurso = null, otraVez = false;
  function sincronizar() {
    if (!DB_URL) return Promise.resolve();
    if (enCurso) { otraVez = true; return enCurso; } // llegó algo nuevo mientras subía: se vuelve a subir al terminar
    estado = { sync: "sincronizando", error: null }; avisar();
    enCurso = (async () => {
      try {
        const q = leer(PEND, {});
        const rutas = Object.keys(q);
        if (rutas.length) {
          // un solo PATCH con todo lo que falta subir
          const r = await fetch(`${DB_URL}/hitster.json`, { method: "PATCH", body: JSON.stringify(q) });
          if (!r.ok) throw new Error("La base respondió " + r.status);
          const ahora = leer(PEND, {});
          for (const k of rutas) if (JSON.stringify(ahora[k]) === JSON.stringify(q[k])) delete ahora[k];
          escribir(PEND, ahora);
        }
        const r = await fetch(`${DB_URL}/hitster.json`);
        if (!r.ok) throw new Error("La base respondió " + r.status);
        const remoto = (await r.json()) || {};
        const d = datos();
        // lo de online manda (así lo que se borra online se borra también acá), más lo que todavía falta subir
        const falta = leer(PEND, {}), deCola = t => Object.fromEntries(Object.entries(falta).filter(([k]) => k.startsWith(t + "/")).map(([k, v]) => [k.slice(t.length + 1), v]));
        d.usuarios = { ...(remoto.usuarios || {}), ...deCola("usuarios") };
        d.partidas = { ...(remoto.partidas || {}), ...deCola("partidas") };
        escribir(LOCAL, d);
        estado = { sync: "ok", error: null };
      } catch (e) {
        estado = { sync: "error", error: "No se pudo conectar con el ranking online. Lo nuevo queda guardado y se sube después." };
      } finally {
        enCurso = null; avisar();
        if (otraVez) { otraVez = false; setTimeout(sincronizar, 0); }
      }
    })();
    return enCurso;
  }

  function usuarios() {
    const d = datos(), vistos = new Map();
    for (const u of Object.values(d.usuarios)) if (!porDefecto(u.nombre)) vistos.set(clave(u.nombre), u.nombre);
    for (const p of Object.values(d.partidas)) for (const j of p.jugadores || []) if (!porDefecto(j.nombre) && !vistos.has(clave(j.nombre))) vistos.set(clave(j.nombre), j.nombre);
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
  }

  /* quiénes empataron en una partida. Desde dic 2026 se guarda "empato"; en las viejas se deduce:
     nadie ganó y dos o más llegaron a la meta con las mismas cartas */
  function empatados(p) {
    const js = p.jugadores || [];
    if (js.some(j => j.gano)) return new Set();
    if (js.some(j => j.empato != null)) return new Set(js.filter(j => j.empato).map(j => clave(j.nombre)));
    const max = Math.max(0, ...js.map(j => j.cartas || 0)), top = js.filter(j => (j.cartas || 0) === max);
    return top.length > 1 && p.objetivo && max >= p.objetivo ? new Set(top.map(j => clave(j.nombre))) : new Set();
  }

  // mazo: null = todas las partidas (las que pasen el filtro, si hay: así música y frases van separados)
  function tabla(mazo, filtro) {
    const filas = new Map();
    for (const p of Object.values(datos().partidas)) {
      if (mazo && grupo(p.mazo) !== mazo) continue;
      if (filtro && !filtro(p.mazo || "")) continue;
      const emp = empatados(p);
      for (const j of p.jugadores || []) {
        const k = clave(j.nombre);
        if (porDefecto(j.nombre)) continue; // "Jugador 3" no es nadie: no entra al ranking
        const f = filas.get(k) || { nombre: j.nombre, acertadas: 0, jugadas: 0, ganadas: 0, empatadas: 0, robos: 0, temas: 0,
          turnos: 0, enTurno: 0, temasT: 0, hitsters: 0, robosH: 0 };
        f.acertadas += j.acertadas || 0; f.jugadas++; f.ganadas += j.gano ? 1 : 0; f.empatadas += emp.has(k) ? 1 : 0; f.robos += j.robos || 0; f.temas += j.temas || 0;
        // para los porcentajes solo sirven las partidas que guardaron turnos y Hitsters cantados (desde nov 2026)
        if (j.turnos != null) { f.turnos += j.turnos; f.enTurno += (j.acertadas || 0) - (j.robos || 0); f.temasT += j.temas || 0; }
        if (j.hitsters != null) { f.hitsters += j.hitsters; f.robosH += j.robos || 0; }
        filas.set(k, f);
      }
    }
    return [...filas.values()].sort((a, b) => b.acertadas - a.acertadas || b.ganadas - a.ganadas || a.nombre.localeCompare(b.nombre, "es"));
  }

  /* fotos de los jugadores. Las que vienen con el juego (carpeta jugadores/, las arma tools/jugadores.mjs)
     se ven en todos los dispositivos, con sus animaciones de robo y festejo.
     Si en un dispositivo se elige otra foto, esa queda solo ahí y tiene prioridad. */
  const FOTOS = "hitster-fotos", COMP = "hitster-jugadores", BASE = "jugadores/";
  let comp = leer(COMP, {});
  fetch(BASE + "jugadores.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null)
    .then(j => { if (j && JSON.stringify(j) !== JSON.stringify(comp)) { comp = j; escribir(COMP, j); avisar(); } }).catch(() => {});
  const local = n => leer(FOTOS, {})[clave(n)] || null;
  // en las fiestas (1 de diciembre al 6 de enero) las fotos del juego llevan gorrito (las arma tools/gorritos.mjs)
  const navidad = () => { const h = new Date(); return h.getMonth() === 11 || (h.getMonth() === 0 && h.getDate() <= 6); };
  const deJuego = n => { const c = comp[clave(n)]; return c && c.foto ? BASE + (c.gorro && navidad() ? "navidad/" : "") + c.foto : null; };
  const foto = n => local(n) || deJuego(n);
  // sin fondo: la cabeza sale del círculo como un sticker (las del juego vienen todas sin fondo)
  const sticker = n => { const l = local(n); return l ? l.startsWith("data:image/png") : !!deJuego(n); };
  const video = (n, tipo) => { const c = comp[clave(n)]; return c && c[tipo] ? BASE + c[tipo] + "?s=1" : null; }; // ?s=1: los videos con sonido (que no use los viejos mudos guardados)
  const videoTam = (n, tipo) => { const c = comp[clave(n)], t = c && c[tipo + "Tam"]; return t ? t.split("x") : null; };
  // los que no juegan pero aparecen con alguien (Pipe con Marto y Sofi): "acompana" en jugadores.json
  const acompanantes = n => Object.values(comp).filter(c => (c.acompana || []).some(x => clave(x) === clave(n))).map(c => c.nombre);
  function ponerFoto(n, dataUrl) { const f = leer(FOTOS, {}); if (dataUrl) f[clave(n)] = dataUrl; else delete f[clave(n)]; escribir(FOTOS, f); avisar(); }

  /* Récords curiosos: lo mejor que alguien hizo alguna vez (con los mismos filtros que la tabla).
     Si hay empate, se queda el que lo logró primero. */
  function records(mazo, filtro, frases) {
    const ps = Object.values(datos().partidas)
      .filter(p => (!mazo || grupo(p.mazo) === mazo) && (!filtro || filtro(p.mazo || "")))
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    const mejor = {}, poner = (id, j, valor) => { if (valor > 0 && (!mejor[id] || valor > mejor[id].valor)) mejor[id] = { nombre: j.nombre, valor }; };
    const racha = new Map(), jugadas = new Map();
    for (const p of ps) for (const j of p.jugadores || []) {
      if (porDefecto(j.nombre)) continue;
      const k = clave(j.nombre);
      poner("cartas", j, j.acertadas || 0);
      poner("robos", j, j.robos || 0);
      poner("temas", j, j.temas || 0);
      poner("hitsters", j, j.hitsters || 0);
      const r = j.gano ? (racha.get(k) || 0) + 1 : 0; racha.set(k, r); poner("racha", j, r);
      jugadas.set(k, { nombre: j.nombre, n: (jugadas.get(k) || { n: 0 }).n + 1 });
    }
    for (const j of jugadas.values()) poner("jugadas", { nombre: j.nombre }, j.n);
    const s = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
    const R = [
      ["racha", "Racha ganadora", v => s(v, "partida ganada seguida", "partidas ganadas seguidas")],
      ["cartas", "Mejor partida", v => s(v, "carta acertada", "cartas acertadas")],
      ["temas", frases === "hechos" ? "Memoria de elefante" : frases ? "Completa frases" : "Sabelotodo", v => (frases === "hechos" ? s(v, "año exacto", "años exactos") : frases ? s(v, "frase completada", "frases completadas") : s(v, "tema y artista", "temas y artistas")) + " en una partida"],
      ["robos", "Ladrón de cartas", v => s(v, "carta robada", "cartas robadas") + " con Hitster en una partida"],
      ["hitsters", "Gritón", v => s(v, "Hitster cantado", "Hitsters cantados") + " en una partida"],
      ["jugadas", "No se pierde una", v => s(v, "partida jugada", "partidas jugadas")],
    ];
    return R.filter(([id]) => mejor[id]).map(([id, titulo, txt]) => ({ id, titulo, nombre: mejor[id].nombre, texto: txt(mejor[id].valor) }));
  }

  function mazosJugados() { return [...new Set(Object.values(datos().partidas).map(p => grupo(p.mazo)))]; }
  function partidas() { return Object.keys(datos().partidas).length; }

  return { registrar, guardarPartida, sincronizar, usuarios, tabla, records, mazosJugados, partidas, clave, foto, ponerFoto, sticker, video, videoTam, acompanantes, fotoLocal: n => !!local(n), fotoDelJuego: n => !!deJuego(n), delJuego: () => Object.values(comp).filter(c => c.foto).map(c => c.nombre),
    online: () => !!DB_URL, estado: () => estado, alCambiar: f => avisos.add(f) };
})();
