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
  const porDefecto = n => /^(jugador|invitado) ?\d+$/.test(clave(n)) || /^(equipo|team)\b/.test(clave(n)); // "Jugador 3" o cualquier "Equipo …" no es nadie: no entra al ranking

  /* En el ranking, todas las mezclas de mazos (y "todos mezclados") van juntas en una sola categoría: Mix. */
  const grupo = id => {
    id = String(id || "");
    if (id === "mezcla-todos" || (id.startsWith("mix:") && new Set(id.slice(4).split("+").map(x => (x.match(/^(frases|hechos|cuanto)-/) || ["", "m"])[1])).size > 1)) return "mezcla-todos";
    const g = (id.replace(/^mix:/, "").match(/^(frases|hechos|cuanto)-/) || [])[1];
    if (id === "todos" || id === "frases-todos" || id === "hechos-todos" || id === "cuanto-todos" || id.startsWith("mix:")) return g ? g + "-mix" : "mix";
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
      if (archivado(n)) { const l = leer(ARCH, {}); l[id] = false; escribir(ARCH, l); } // si vuelve a jugar, deja de estar archivado
      if (d.usuarios[id]) delete d.usuarios[id].archivado;
      if (!d.usuarios[id]) d.usuarios[id] = { nombre: n.trim(), alta: new Date().toISOString() };
      const c = leer(CARAS, {})[k]; if (c) d.usuarios[id].cara = c; // la cara de invitado viaja con el usuario, así se ve en todos los aparatos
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

  /* Archivados: no aparecen para elegir en la mesa, pero no pierden nada del ranking.
     Va aparte de la cola de partidas: si la base no lo aceptara, queda en este dispositivo y lo demás se sube igual. */
  const ARCH = "hitster-archivados";
  const archivado = n => { const id = idDe(clave(n)), l = leer(ARCH, {}); return id in l ? l[id] : !!(datos().usuarios[id] || {}).archivado; };
  function archivar(n, si) { const l = leer(ARCH, {}); l[idDe(clave(n))] = !!si; escribir(ARCH, l); nombres.set(idDe(clave(n)), n); sincronizar(); }
  const nombres = new Map();
  async function subirArchivados() {
    for (const [id, si] of Object.entries(leer(ARCH, {}))) {
      const u = datos().usuarios[id] || { nombre: nombres.get(id) || (Object.values(comp).find(c => idDe(clave(c.nombre)) === id) || {}).nombre, alta: new Date().toISOString() };
      if (!u.nombre) continue;
      try {
        const r = await fetch(`${DB_URL}/hitster/usuarios/${encodeURIComponent(id)}.json`, { method: "PATCH", body: JSON.stringify({ nombre: u.nombre, alta: u.alta, archivado: si || null }) });
        if (!r.ok) continue;
        const l = leer(ARCH, {}); if (l[id] === si) { delete l[id]; escribir(ARCH, l); }
        const d = datos(); d.usuarios[id] = { ...u, ...(si ? { archivado: true } : {}) }; if (!si) delete d.usuarios[id].archivado; escribir(LOCAL, d);
      } catch (e) {}
    }
  }

  /* Campeonatos terminados. Van aparte de la cola de partidas: si la base no los aceptara, quedan en este dispositivo y lo demás se sube igual. */
  const CAMPS = "hitster-campeones-pend";
  function guardarCampeonato(id, c) {
    if (!c.tabla.some(x => (x.miembros || [x.nombre]).some(n => !porDefecto(n)))) return; // todos "Jugador 1", "Jugador 2"…: fue una prueba
    const l = leer(CAMPS, {}); l[id] = c; escribir(CAMPS, l); sincronizar();
  }
  const campeonatos = () => Object.values({ ...(datos().campeonatos || {}), ...leer(CAMPS, {}) }).filter(c => c && c.tabla).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  async function subirCampeonatos() {
    for (const [id, c] of Object.entries(leer(CAMPS, {}))) try {
      const r = await fetch(`${DB_URL}/hitster/campeonatos/${encodeURIComponent(id)}.json`, { method: "PUT", body: JSON.stringify(c) });
      if (!r.ok) continue;
      const d = datos(); d.campeonatos = { ...(d.campeonatos || {}), [id]: c }; escribir(LOCAL, d);
      const l = leer(CAMPS, {}); delete l[id]; escribir(CAMPS, l);
    } catch (e) {}
  }

  function encolar(ruta, valor) { const q = leer(PEND, {}); q[ruta] = valor; escribir(PEND, q); }

  let enCurso = null, otraVez = false;
  function sincronizar() {
    if (!DB_URL) return Promise.resolve();
    if (enCurso) { otraVez = true; return enCurso; } // llegó algo nuevo mientras subía: se vuelve a subir al terminar
    const previo = localStorage.getItem(LOCAL), estabaBien = estado.sync === "ok";
    estado = { sync: "sincronizando", error: null }; if (!estabaBien) avisar();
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
        await subirArchivados(); await subirCampeonatos();
        const r = await fetch(`${DB_URL}/hitster.json`);
        if (!r.ok) throw new Error("La base respondió " + r.status);
        const remoto = (await r.json()) || {};
        const d = datos();
        // lo de online manda (así lo que se borra online se borra también acá), más lo que todavía falta subir
        const falta = leer(PEND, {}), deCola = t => Object.fromEntries(Object.entries(falta).filter(([k]) => k.startsWith(t + "/")).map(([k, v]) => [k.slice(t.length + 1), v]));
        d.usuarios = { ...(remoto.usuarios || {}), ...deCola("usuarios") };
        d.partidas = { ...(remoto.partidas || {}), ...deCola("partidas") };
        d.campeonatos = remoto.campeonatos || {};
        escribir(LOCAL, d);
        estado = { sync: "ok", error: null };
      } catch (e) {
        estado = { sync: "error", error: "No se pudo conectar con el ranking online. Lo nuevo queda guardado y se sube después." };
      } finally {
        enCurso = null; if (!estabaBien || estado.sync !== "ok" || localStorage.getItem(LOCAL) !== previo) avisar();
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
  const deJuego = n => { const c = comp[clave(n)]; return c && c.foto ? BASE + c.foto : null; };
  // invitados para los que no están en el juego: 1 mujer, 2 hombre (jugadores/invitado-N.webp, y sus videos invitado-N-robo.mp4, etc.); la elegida se comparte cuando esa persona juega
  const CARAS = "hitster-caras", NCARAS = 2, caraURL = i => `${BASE}invitado-${i}.webp?v=1`;
  // hubo ocho caras: las que ya no están pasan a la mujer o al hombre
  const nCara = n => { const k = clave(n), i = leer(CARAS, {})[k] || (datos().usuarios[idDe(k)] || {}).cara; return i ? ([2, 4, 6, 7].includes(i) ? 2 : 1) : 0; };
  const cara = n => { const i = nCara(n); return i ? caraURL(i) : null; };
  const videoInv = n => !local(n) && !comp[clave(n)] ? nCara(n) : 0;
  function ponerCara(n, i) { const c = leer(CARAS, {}); if (i) c[clave(n)] = i; else delete c[clave(n)]; escribir(CARAS, c); }
  const foto = n => local(n) || deJuego(n) || cara(n);
  // sin fondo: la cabeza sale del círculo como un sticker (las del juego vienen todas sin fondo)
  const sticker = n => { const l = local(n); return l ? l.startsWith("data:image/png") : !!(deJuego(n) || cara(n)); };
  const video = (n, tipo) => { const c = comp[clave(n)]; if (c) return c[tipo] ? BASE + c[tipo] + "?s=1" : null; const i = videoInv(n); return i && tipo !== "duelo" && tipo !== "zafo" ? `${BASE}invitado-${i}-${tipo}.mp4?v=1` : null; }; // ?s=1: los videos con sonido (que no use los viejos mudos guardados)
  const videoTam = (n, tipo) => { const c = comp[clave(n)], t = c && c[tipo + "Tam"]; return t ? t.split("x") : videoInv(n) ? ["360", "480"] : null; };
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

  /* Medallas por jugador: van separadas por formato (Música, Frases, ¿Cuándo pasó?) y se calculan con todas las partidas guardadas, así que valen también para las viejas.
     En una partida mezclada, lo que se junta carta por carta (aciertos, temas, robos, Hitsters, doble golpe) suma en el formato de cada carta (j.por);
     lo que depende de la partida entera (ganarla, la racha, la hora…) no suma en ninguno. Cada medalla tiene tres niveles: bronce, plata y oro. */
  const FORMATOS = ["musica", "frases", "hechos"];
  const formato = mazo => { const g = grupo(mazo); return g === "mezcla-todos" ? "mezcla" : g.startsWith("cuanto-") ? null : g.startsWith("frases-") ? "frases" : g.startsWith("hechos-") ? "hechos" : "musica"; };
  const LOGROS = [
    ["jugadas", "🎲", "Infaltable", "Partidas jugadas", [5, 20, 100]],
    ["ganadas", "🏆", "La copa", "Partidas ganadas", [1, 5, 30]],
    ["racha", "🔥", "En llamas", "Partidas ganadas al hilo", [2, 3, 6]],
    ["aciertos", "🎯", "Buen ojo", "Cartas acertadas en total", [25, 100, 500]],
    ["impecable", "💎", "Impecable", "Partidas sin errarle a ninguna carta en su turno", [1, 3, 10]],
    ["temas", "🧠", "Enciclopedia", { musica: "Temas que adivinó", frases: "Frases que completó", hechos: "Años exactos que adivinó" }, [10, 40, 200]],
    ["robos", "🧤", "Manos largas", "Cartas robadas con Hitster", [3, 15, 40]],
    ["hitsters", "📣", "A los gritos", "Hitsters cantados", [5, 20, 60]],
    ["mazos", "🃏", "Curiosidad", "Mazos distintos que jugó", [3, 10, 20], { frases: [3, 5, 8] }],
    ["casi", "🤏", "Casi casi", "Partidas que perdió por una sola carta", [1, 3, 10]],
    ["trasnoche", "🦉", "Trasnoche", "Partidas terminadas entre las 0 y las 6", [1, 5, 15]],
    ["maraton", "🏃", "Maratón", "Partidas en una misma noche", [3, 5, 8]],
  ];
  /* Medallas secretas: un solo nivel, dibujadas en fondos/medallas-secretas.webp (4 x 2, en este orden). Mientras no se ganan, el ranking solo muestra que existen, sin decir cuáles son. */
  const SECRETAS = [
    ["remontada", "🚀", "La remontada", "Ganó después de ir 3 cartas abajo"],
    ["doble", "🥷", "Doble golpe", "Robó dos cartas seguidas"],
    ["paliza", "🌪️", "Paliza", "Ganó con 5 cartas de ventaja o más"],
    ["callado", "🤫", "Sin decir una palabra", "Ganó sin cantar ningún Hitster"],
    ["desayuno", "🥐", "Desayuno con Hitster", "Terminó una partida entre las 6 y las 11"],
    ["fiestas", "🥂", "Espíritu de fiesta", "Jugó en Navidad o en Año Nuevo"],
    ["noche", "🌟", "La noche perfecta", "Ganó 3 partidas en la misma noche"],
    ["cero", "🥚", "El huevo", "Terminó una partida sin ubicar bien ninguna carta"],
  ];
  // extra: la partida que se está jugando, para saber en el momento si alguien llegó a una medalla
  function logros(extra) {
    const ps = [...Object.values(datos().partidas), ...(extra ? [extra] : [])].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))), por = new Map();
    for (const p of ps) {
      const t = Date.parse(p.fecha) - 3 * 36e5, fmt = formato(p.mazo), hora = new Date(t).getUTCHours(), noche = Math.floor((t - 6 * 36e5) / 864e5); // hora de Buenos Aires; la noche termina a las 6
      const js = p.jugadores || [], gana = js.find(j => j.gano);
      if (!fmt) continue;
      for (const j of js) {
        if (porDefecto(j.nombre)) continue;
        const k = clave(j.nombre), todo = por.get(k) || Object.fromEntries(FORMATOS.map(x => [x, { v: Object.fromEntries(LOGROS.map(l => [l[0], 0])), mz: new Set(), noches: {}, racha: 0, s: {}, gn: {} }]));
        por.set(k, todo);
        if (fmt === "mezcla") {
          for (const x of FORMATOS) { const c = (j.por || {})[x], f = todo[x]; if (!c) continue;
            f.v.aciertos += (c.ok || 0) + (c.robos || 0); f.v.temas += c.temas || 0; f.v.robos += c.robos || 0; f.v.hitsters += c.hitsters || 0;
            if (c.doble) f.s.doble = (f.s.doble || 0) + 1; }
          continue;
        }
        const f = todo[fmt], v = f.v, sec = (id, si) => { if (si) f.s[id] = (f.s[id] || 0) + 1; };
        v.jugadas++; v.aciertos += j.acertadas || 0; v.temas += j.temas || 0; v.robos += j.robos || 0; v.hitsters += j.hitsters || 0;
        if (j.gano) v.ganadas++;
        f.racha = j.gano ? f.racha + 1 : 0; v.racha = Math.max(v.racha, f.racha);
        if (j.turnos >= 5 && (j.acertadas || 0) - (j.robos || 0) >= j.turnos) v.impecable++;
        if (gana && !j.gano && (gana.cartas || 0) - (j.cartas || 0) === 1) v.casi++;
        if (t && hora < 6) v.trasnoche++;
        if (t) { f.noches[noche] = (f.noches[noche] || 0) + 1; v.maraton = Math.max(v.maraton, f.noches[noche]); }
        const dia = t ? new Date(t).toISOString().slice(5, 10) : "", otros = js.filter(x => x !== j);
        sec("remontada", j.gano && j.atras >= 3);
        sec("doble", j.robosSeg >= 2);
        sec("paliza", j.gano && otros.length && otros.every(x => (j.cartas || 0) - (x.cartas || 0) >= 5));
        sec("callado", j.gano && j.hitsters === 0 && otros.length > 1);
        sec("desayuno", hora >= 6 && hora < 11);
        sec("fiestas", ["12-24", "12-25", "12-31", "01-01"].includes(dia));
        if (j.gano) { f.gn[noche] = (f.gn[noche] || 0) + 1; sec("noche", f.gn[noche] === 3); }
        sec("cero", j.turnos >= 4 && !j.gano && (j.acertadas || 0) - (j.robos || 0) <= 0);
        if (p.mazo) f.mz.add(grupo(p.mazo)); v.mazos = f.mz.size;
      }
    }
    // Map: clave del jugador → sus medallas de los tres formatos (l.juego dice de cuál es), con nivel 0 (nada) a 3 (oro) y cuánto pide el próximo
    return new Map([...por].map(([k, todo]) => [k, FORMATOS.flatMap(juego => { const f = todo[juego]; return LOGROS.map(([id, , titulo, q, m, aparte], n) => { const que = q[juego] || q, metas = (aparte || {})[juego] || m; const ico = `<span class="mico" style="--x:${(n % 4 * 100 / 3).toFixed(2)}%;--y:${(n >> 2) * 50}%"></span>`; // dibujo en fondos/medallas.webp, en el mismo orden que LOGROS
      const valor = f.v[id], nivel = metas.filter(m => valor >= m).length; return { id, juego, ico, titulo, que, valor, nivel, meta: metas[Math.min(nivel, 2)], desde: nivel ? metas[nivel - 1] : 0 }; })
      .concat(SECRETAS.map(([id, , titulo, que], n) => ({ id, juego, ico: `<span class="mico msec" style="--x:${(n % 4 * 100 / 3).toFixed(2)}%;--y:${(n >> 2) * 100}%"></span>`, titulo, que, secreta: true, valor: f.s[id] || 0, nivel: f.s[id] ? 4 : 0, meta: 1, desde: 0 }))); })]));
  }

  /* La corona: la tiene quien ganó la última partida. Un empate o el triunfo de alguien sin nombre no la mueven. */
  let camp = { de: null, n: null };
  function campeon() {
    const crudo = localStorage.getItem(LOCAL);
    if (crudo !== camp.de) {
      let u = null;
      for (const p of Object.values(datos().partidas)) { const g = (p.jugadores || []).find(j => j.gano && !porDefecto(j.nombre)); if (g && (!u || String(p.fecha) > String(u.f))) u = { f: p.fecha, n: g.nombre }; }
      camp = { de: crudo, n: u && u.n };
    }
    return camp.n;
  }
  const corona = n => campeon() && clave(n) === clave(campeon()) ? '<svg class="cor" viewBox="0 0 24 18" role="img" aria-label="Campeón vigente"><path d="M2 4.5 7 9l5-8 5 8 5-4.5-2 9.5H4z" fill="#FFC93C" stroke="#8A5A00" stroke-width="1" stroke-linejoin="round"/><path d="M4 15.2h16v2H4z" fill="#E8A317"/><circle cx="12" cy="10.5" r="1.5" fill="#E23D4B"/></svg>' : "";

  /* las coronas de Año Nuevo: quién ganó la última partida antes de las 12 (hora de Buenos Aires) y quién la primera de después */
  function coronasAnio(a, P = Object.values(datos().partidas)) {
    const c = new Date(Date.UTC(a, 0, 1, 3)).toISOString(), f = new Date(Date.UTC(a + 1, 0, 1, 3)).toISOString(), g = p => ((p.jugadores || []).find(j => j.gano && !porDefecto(j.nombre)) || {}).nombre;
    const L = P.filter(p => p.fecha && g(p)).sort((x, y) => String(x.fecha) < String(y.fecha) ? -1 : 1), antes = L.filter(p => p.fecha < c), desp = L.filter(p => p.fecha >= c && p.fecha < f);
    return { ultimo: antes.length ? g(antes[antes.length - 1]) : null, primero: desp.length ? g(desp[0]) : null, primeras: desp.length };
  }

  function mazosJugados() { return [...new Set(Object.values(datos().partidas).map(p => grupo(p.mazo)))]; }
  function partidas() { return Object.keys(datos().partidas).length; }

  return { campeon, corona, coronasAnio, ponerCara, caraURL, NCARAS, registrar, guardarPartida, guardarCampeonato, campeonatos, archivar, archivado, sincronizar, usuarios, tabla, records, logros, mazosJugados, partidas, clave, foto, ponerFoto, sticker, video, videoTam, acompanantes, fotoLocal: n => !!local(n), fotoDelJuego: n => !!deJuego(n), delJuego: () => Object.values(comp).filter(c => c.foto).map(c => c.nombre),
    online: () => !!DB_URL, estado: () => estado, alCambiar: f => avisos.add(f) };
})();
