/* Menú para elegir mazos y ranking, con estilo de app de música.
   Lo dibuja el juego (index.html) cuando ui.screen es "menu" o "ranking": Menu.view() da el HTML y Menu.montar() lo prepara.
   Para hablar con el juego: Menu.alJugar(idDelMazo) (lo define el juego) y data-act "resume", "discard" y "rkback" (los atiende el click del juego).
   Usa del juego: LIBS, mazosDe, buildDeck, loadSaved, TODOS, TODOS_F; y Ranking (ranking.js). */
const Menu = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="#04140A" stroke-width="3.2"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4"><path d="m15 5-7 7 7 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="18" height="18"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m15 5-7 7 7 7"/></svg>',
    der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m9 5 7 7-7 7"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 4 7.5 6H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2.5L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z"/></svg>',
    trofeo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    logo: '<img src="icons/marca.svg" alt="">'
  };
  const CORTO = { "nombre-propio": "Nombre propio", "rock-nacional": "Rock Nacional", "rock-en-ingles": "Rock en inglés", "pop-internacional": "Pop", "pop-y-rock-latino": "Latino", "cumbia-y-cuarteto": "Cumbia y cuarteto", "canciones-de-peliculas": "Películas", "fiesta-y-casamiento": "Fiesta", "one-hit-wonders": "One hit wonders", "hip-hop-rap-y-trap": "Hip hop", "series-y-tv": "Series y TV", "dibujitos-e-infantiles": "Dibujitos", "videojuegos": "Videojuegos", "lentos-y-baladas": "Lentos", "rock-pesado-y-metal": "Metal", "electronica": "Electrónica", "folklore-y-tango": "Folklore y tango", "soul-jazz-y-clasicos": "Soul y jazz", "nuevo-milenio": "Nuevo Milenio", "boy-y-girl-bands": "Boy bands", "himnos-del-orgullo": "Orgullo", "frases-historia-argentina": "Argentina", "frases-historia-mundo": "Mundo", "frases-tele": "Tele", "frases-musicos": "Músicos" };
  const COLORES = ["#E13300", "#1E3264", "#8D67AB", "#E8115B", "#148A08", "#BA5D07", "#509BF5", "#AF2896", "#27856A", "#D84000", "#7358FF", "#477D95"];
  const COLS = [
    { id: "ganadas", n: "Partidas ganadas", d: "partidas ganadas sobre partidas jugadas", v: f => f.jugadas ? f.ganadas / f.jugadas : null, x: f => f.ganadas + "/" + f.jugadas },
    { id: "acierto", n: "Aciertos en su turno", d: "cartas bien ubicadas sobre turnos jugados", v: f => f.turnos ? f.enTurno / f.turnos : null, x: f => f.enTurno + "/" + f.turnos },
    { id: "robos", n: "Hitster con robo", d: "veces que cantó Hitster y se llevó la carta", v: f => f.hitsters ? f.robosH / f.hitsters : null, x: f => f.robosH + "/" + f.hitsters },
    { id: "temas", n: "Temas adivinados", nf: "Frases completadas", nh: "Años exactos", d: "turnos en que dijo tema y artista", df: "turnos en que completó la frase", dh: "turnos en que dijo el año exacto", v: f => f.turnos ? f.temasT / f.turnos : null, x: f => f.temasT + "/" + f.turnos }];

  let MAZOS = [], filtro = "todo", q = "", elegidos = [], abierto = null, introHecha = false, conIntro = false;
  let RK = { abierto: false, desde: "menu", juego: "musica", orden: "ganadas", mazo: null }, fotoDe = null;
  const $ = s => document.querySelector(s);
  const esFr = id => String(id).replace(/^mix:/, "").startsWith("frases-");
  const juegoId = id => { if (juegoDe(String(id)) === "mezcla" || String(id).startsWith("mezcla-")) return "mezcla"; const s = String(id).replace(/^mix:/, ""); return s.startsWith("frases-") ? "frases" : s.startsWith("hechos-") ? "hechos" : s.startsWith("cuanto-") ? "cuanto" : "musica"; }; // "cuanto": un juego que se sacó; sus partidas viejas no van en ninguna pestaña del ranking
  const todoMezclado = () => elegidos.length === MAZOS.length && MAZOS.every(z => elegidos.includes(z.id));
  const JN = { musica: "Música", frases: "Frases", hechos: "¿Cuándo pasó?", mezcla: "Todo mezclado" };

  function cargar() {
    const arma = j => mazosDe(j).map(m => { const it = buildDeck(m.id); const ys = it.map(x => x.y).filter(Boolean); return { ...m, j, items: it, desde: ys.length ? Math.min(...ys) : null, hasta: ys.length ? Math.max(...ys) : null }; });
    MAZOS = [...arma("musica"), ...arma("frases"), ...arma("hechos")].sort((a, b) => b.n - a.n);
  }
  const nombre = z => CORTO[z.id] || z.nombre;
  const unidad = z => z.j === "frases" ? "frases" : z.j === "hechos" ? "hechos" : "canciones";
  const cover = (z, cls = "") => `<span class="m-cv ${cls}" data-th="${esc(z.id)}"><span class="m-t">${esc(nombre(z))}</span></span>`;
  const lista = () => MAZOS.filter(z => (filtro === "todo" || z.j === filtro) && (!q || (z.nombre + " " + nombre(z)).toLowerCase().includes(q)));
  function nombreId(id) {
    if (id === TODOS) return "Todos mezclados"; if (id === TODOS_F) return "Mix de frases"; if (id === TODOS_H) return "Mix de hechos"; if (id === "hechos-mix") return "Mix"; if (id === TODOS_X) return "Todo mezclado"; if (id === "mix" || id === "frases-mix") return "Mix";
    if (String(id).startsWith("mix:")) return id.slice(4).split("+").map(nombreId).join(" + ");
    const z = MAZOS.find(x => x.id === id); if (z) return nombre(z);
    const s = String(id).replace(/^(frases|hechos)-/, "").replace(/-/g, " "); return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /* ---------- lo que pide el juego ---------- */
  // abrir el menú con lo que está elegido ahora (un mazo, una mezcla o "todos")
  function abrir(mazoActual) {
    cargar(); abierto = null; RK.abierto = false;
    const ids = mazoActual === TODOS_X ? MAZOS.map(z => z.id) : mazoActual === TODOS ? MAZOS.filter(z => z.j === "musica").map(z => z.id) : mazoActual === TODOS_F ? MAZOS.filter(z => z.j === "frases").map(z => z.id) : mazoActual === TODOS_H ? MAZOS.filter(z => z.j === "hechos").map(z => z.id) : String(mazoActual || "").replace(/^mix:/, "").split("+");
    elegidos = ids.filter(id => MAZOS.some(z => z.id === id));
  }
  function abrirRanking(juego, desde) { cargar(); RK = { ...RK, abierto: true, desde: desde || "menu", juego: juego || "musica", mazo: null }; }
  // lo elegido, como id de mazo del juego
  function eleccion() {
    if (!elegidos.length) return null;
    if (todoMezclado()) return TODOS_X;
    if (new Set(elegidos.map(juegoId)).size > 1) return "mix:" + elegidos.slice().sort().join("+");
    const j = juegoId(elegidos[0]), todos = MAZOS.filter(z => z.j === j).map(z => z.id);
    if (elegidos.length === todos.length && todos.every(id => elegidos.includes(id))) return j === "frases" ? TODOS_F : j === "hechos" ? TODOS_H : TODOS;
    return elegidos.length > 1 ? "mix:" + elegidos.slice().sort().join("+") : elegidos[0];
  }

  function view() {
    if (!MAZOS.length) cargar();
    conIntro = !introHecha && !RK.abierto && !matchMedia("(prefers-reduced-motion:reduce)").matches; introHecha = true;
    return `<div class="m-fondo"></div><div class="m-stage ${conIntro ? "m-con-intro" : ""}" id="mn">
      ${conIntro ? `<div class="m-intro" aria-hidden="true"><div class="m-logo">${IC.logo}</div><div class="m-lines"><span class="m-ln"><span>Elegí</span></span><span class="m-ln"><span>qué jugar</span></span></div></div>` : ""}
      <div class="m-app">
        <div class="m-head">
          <div class="m-brand" aria-hidden="true">${IC.logo}</div>
          <label class="m-search">${IC.lupa}<input id="m-q" placeholder="¿Qué querés jugar?" autocomplete="off" value="${esc(q)}" aria-label="Buscar mazo"></label>
          <button class="m-rkbtn" data-m="rk" aria-label="Ver el ranking">${IC.trofeo}<span>Ranking</span></button>
        </div>
        <div class="m-chips" role="group" aria-label="Juego">${[["todo", "Todo"], ["musica", "Música"], ["frases", "Frases"], ["hechos", "¿Cuándo pasó?"]].map(([v, n]) => `<button class="m-chip" data-m="filtro" data-v="${v}" aria-pressed="${filtro === v}">${n}</button>`).join("")}</div>
        <div class="m-main" id="m-main">${principal()}</div>
      </div>
      <div class="m-detail" id="m-detail" aria-hidden="true"></div>
      <div class="m-rkview ${RK.abierto ? "m-open m-quieto" : ""}" id="m-rk" aria-hidden="${!RK.abierto}">${RK.abierto ? ranking() : ""}</div>
      <div class="m-bar" id="m-bar"></div>
      <div class="m-hoja" id="m-hoja" aria-hidden="true"></div>
      <input type="file" id="m-archivo" accept="image/*" hidden>
      <div class="m-toast" id="m-toast" role="status"></div>
    </div>`;
  }
  function montar() { barra(); flechas(); const r = $("#m-rk"); if (r) requestAnimationFrame(() => r.classList.remove("m-quieto")); }

  /* ---------- inicio: todos los mazos ---------- */
  function principal() {
    const L = lista(); let i = 0, saved = null; try { saved = loadSaved(); } catch (e) {}
    const medias = saved && !RK.abierto ? `<div class="m-medias"><b>Hay una partida a medias</b><button class="m-si" data-act="resume">Seguir partida</button><button class="m-no" data-act="discard">Descartarla</button></div>` : "";
    if (!L.length) return medias + `<h2 class="m-h2">Nada por acá</h2><p class="m-sub">Probá con otra palabra.</p>`;
    const pick = z => `<div class="m-pick ${elegidos.includes(z.id) ? "m-on" : ""}" style="animation-delay:${conIntro ? 1.9 + Math.min(.03 * i, .5) : Math.min(.03 * i, .5)}s" data-m="pick" data-id="${esc(z.id)}" role="checkbox" tabindex="0" aria-checked="${elegidos.includes(z.id)}" aria-label="${esc(nombre(z))}, ${z.n} ${unidad(z)}">${(i++, "")}<span class="m-cvw">${cover(z)}<span class="m-check" aria-hidden="true">${IC.check}</span><button class="m-ver" data-m="ver" data-id="${esc(z.id)}" aria-label="Ver ${esc(nombre(z))}">${IC.info}</button></span><b>${esc(nombre(z))}</b><small>${z.n} ${unidad(z)}</small></div>`;
    const idioma = `<div class="m-idioma" role="group" aria-label="Idioma de las frases">${[["es", "Solo en castellano"], ["todos", "Todos los idiomas"]].map(([v, n]) => `<button class="m-chip m-sm" data-m="idioma" data-v="${v}" aria-pressed="${soloEs() === (v === "es")}">${n}</button>`).join("")}</div>`;
    const sec = (t, s, zs, j) => zs.length ? `<div class="m-sec"><h2 class="m-h2">${t}</h2><button class="m-all" data-m="todos" data-v="${j}">${zs.every(z => elegidos.includes(z.id)) ? "Sacar todos" : "Elegir todos"}</button></div><p class="m-sub">${s}</p>${j === "frases" ? idioma : ""}<div class="m-grid">${zs.map(pick).join("")}</div>` : "";
    return medias + `<h2 class="m-h2" style="margin-top:14px">¿Qué jugamos?</h2><p class="m-sub">Tocá los mazos que quieras: podés elegir uno o varios, y hasta mezclar canciones con frases y hechos.</p>` +
      (filtro === "todo" && !q ? `<button class="m-mezcla" data-m="mezcla" aria-pressed="${todoMezclado()}"><span class="m-mz3" aria-hidden="true"><i></i><i></i><i></i></span><span><b>Todo mezclado</b><small>Canciones, frases y hechos en la misma partida</small></span><em>${todoMezclado() ? "✓ Elegido" : "Elegir"}</em></button>` : "") +
      sec("Música", "Adiviná el año de cada canción", L.filter(z => z.j === "musica"), "musica") +
      sec("Frases", "Completá la frase y decí quién la dijo", L.filter(z => z.j === "frases"), "frases") +
      sec("¿Cuándo pasó?", "Leé qué pasó y adiviná el año", L.filter(z => z.j === "hechos"), "hechos");
  }
  function repintar() { const m = $("#m-main"); if (m) { conIntro = false; m.innerHTML = principal(); } }
  function barra() {
    const b = $("#m-bar"); if (!b) return;
    const zs = elegidos.map(id => MAZOS.find(z => z.id === id)).filter(Boolean);
    b.classList.toggle("m-show", zs.length > 0 && !RK.abierto);
    if (!zs.length) { b.innerHTML = ""; return; }
    const n = zs.reduce((s, z) => s + z.n, 0);
    b.innerHTML = `<span class="m-stack">${zs.slice(0, 4).map(z => cover(z)).join("")}</span><span class="m-btxt"><b>${zs.length === 1 ? esc(nombre(zs[0])) : todoMezclado() ? "Todo mezclado" : zs.length + " mazos elegidos"}</b><small>${n} cartas${zs.length > 1 ? " · " + zs.map(z => esc(nombre(z))).join(", ") : ""}</small></span><button class="m-x" data-m="vaciar" aria-label="Sacar todos los elegidos">${IC.x}</button><button class="m-go" data-m="jugar">${IC.play} Jugar</button>`;
  }
  function toast(t) { const e = $("#m-toast"); if (!e) return; e.textContent = t; e.classList.add("m-show"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("m-show"), 1900); }
  /* se pueden elegir mazos de distintos juegos: ahí la partida es "todo mezclado" */
  function elegir(ids, on) {
    const z0 = MAZOS.find(x => x.id === ids[0]); if (!z0) return;
    if (on && elegidos.length && ids.length < MAZOS.length && !elegidos.some(x => juegoId(x) === z0.j)) toast("Partida mezclada: " + [...new Set([...elegidos.map(juegoId), z0.j])].map(j => JN[j]).join(" + "));
    elegidos = on ? [...elegidos, ...ids.filter(x => !elegidos.includes(x))] : elegidos.filter(x => !ids.includes(x));
    document.querySelectorAll(".m-pick").forEach(p => { const s = elegidos.includes(p.dataset.id); p.classList.toggle("m-on", s); p.setAttribute("aria-checked", s); });
    document.querySelectorAll(".m-all").forEach(b => { const zs = lista().filter(z => z.j === b.dataset.v); b.textContent = zs.every(z => elegidos.includes(z.id)) ? "Sacar todos" : "Elegir todos"; });
    const bz = $(".m-mezcla"); if (bz) { const s = todoMezclado(); bz.setAttribute("aria-pressed", s); bz.querySelector("em").textContent = s ? "✓ Elegido" : "Elegir"; }
    const g = $("#m-detail .m-ghost"); if (g) { const s = elegidos.includes(g.dataset.id); g.classList.toggle("m-on", s); g.textContent = s ? "✓ Elegido" : "+ Elegir"; }
    barra();
  }

  /* ---------- un mazo por dentro: la tapa vuela desde la grilla hasta la tapa grande ---------- */
  function tinte(id) { const e = document.createElement("span"); e.dataset.th = id; e.style.display = "none"; document.body.appendChild(e); const c = getComputedStyle(e).getPropertyValue("--back").trim() || "#333"; e.remove(); return c; }
  function verMazo(id, desde) {
    const z = MAZOS.find(x => x.id === id); if (!z) return; abierto = id;
    const d = $("#m-detail");
    d.style.setProperty("--m-tint", tinte(id));
    d.innerHTML = `<div class="m-dbg"></div><button class="m-back" data-m="cerrar" aria-label="Volver">${IC.back}</button>
      <div class="m-dtop">${cover(z, "m-big")}<div class="m-info"><div class="m-kind">${z.j === "frases" ? "Mazo de frases" : z.j === "hechos" ? "Mazo de hechos" : "Mazo de música"}</div><h1>${esc(nombre(z))}</h1><div class="m-meta"><b>${z.n} ${unidad(z)}</b>${z.desde ? " · " + z.desde + "–" + z.hasta : ""}${z.nombre !== nombre(z) ? " · " + esc(z.nombre) : ""}</div></div></div>
      <div class="m-acts"><button class="m-play" data-m="jugaruno" data-id="${esc(id)}" aria-label="Jugar con ${esc(nombre(z))}">${IC.play}</button><button class="m-ghost ${elegidos.includes(id) ? "m-on" : ""}" data-m="elegir1" data-id="${esc(id)}">${elegidos.includes(id) ? "✓ Elegido" : "+ Elegir"}</button></div>
      ${mejores(id)}`;
    d.setAttribute("aria-hidden", "false");
    const big = d.querySelector(".m-big"); big.style.visibility = "hidden";
    requestAnimationFrame(() => {
      d.classList.add("m-open");
      const src = desde && desde.getBoundingClientRect(), dst = big.getBoundingClientRect();
      if (!src || matchMedia("(prefers-reduced-motion:reduce)").matches) { big.style.visibility = ""; return; }
      const f = desde.cloneNode(true); f.className = "m-cv m-fly";
      Object.assign(f.style, { left: src.left + "px", top: src.top + "px", width: src.width + "px", height: src.height + "px" }); document.body.appendChild(f);
      f.animate([{ transform: "none" }, { transform: `translate(${dst.left - src.left}px,${dst.top - src.top}px) scale(${dst.width / src.width})` }], { duration: 520, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }).onfinish = () => { big.style.visibility = ""; f.remove(); };
    });
  }
  function cerrarMazo() { const d = $("#m-detail"); if (!d) return; d.classList.remove("m-open"); d.setAttribute("aria-hidden", "true"); setTimeout(() => { if (!d.classList.contains("m-open")) d.innerHTML = ""; }, 450); abierto = null; }

  /* ---------- ranking (mismas cuentas que antes, de ranking.js) ---------- */
  function filas(juego, mazo, orden) {
    const col = COLS.find(c => c.id === orden) || COLS[0];
    return Ranking.tabla(mazo, id => juegoId(id) === juego).map(f => ({ ...f, v: col.v(f), x: col.x(f) }))
      .sort((a, b) => { if (a.v === null || b.v === null) return (a.v === null) - (b.v === null); return b.v - a.v || b.jugadas - a.jugadas || a.nombre.localeCompare(b.nombre, "es"); });
  }
  function avatar(n, pos, edit) {
    let s = 0; for (const c of n) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const ini = n.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase(), f = Ranking.foto(n);
    return `<span class="m-av ${f ? "m-foto" : ""} ${edit ? "m-edit" : ""}" ${edit ? `data-m="foto" data-v="${esc(n)}" role="button" tabindex="0" aria-label="Foto de ${esc(n)}"` : ""} style="--c:${COLORES[s % COLORES.length]}${f ? `;background-image:url(${f})` : ""}">${esc(ini)}${edit && !f ? `<span class="m-cam">${IC.cam}</span>` : ""}</span>`;
  }
  const pct = v => v === null ? "–" : Math.round(100 * v) + "%";
  /* medallas: el resumen va en la fila del ranking y al tocarlo se abren todas */
  const NIV = ["", "Bronce", "Plata", "Oro"];
  let medallas = new Map();
  const JMED = ["musica", "frases", "hechos"]; let medJ = "musica", medN = null; // las medallas van por formato de juego
  const medDe = (n, j) => (medallas.get(Ranking.clave(n)) || []).filter(l => l.juego === j);
  function chipMed(n) {
    const L = medDe(n, medJ), g = [4, 3, 2, 1].map(v => [v, L.filter(l => l.nivel === v).length]).filter(x => x[1]);
    return g.length ? `<button class="m-meds" data-m="medallas" data-v="${esc(n)}" aria-label="Medallas de ${esc(n)}">${g.map(([v, c]) => `<i class="m-md m-l${v}"></i>${c}`).join("")}<span>Ver</span></button>` : `<button class="m-meds" data-m="medallas" data-v="${esc(n)}">Ver medallas</button>`;
  }
  function hojaMedallas(n, j) {
    if (!JMED.includes(j)) j = JMED.includes(medJ) ? medJ : "musica";
    ED = null; medN = n; const s = $("#m-hoja"), T = medDe(n, j).length ? medDe(n, j) : [], L = T.filter(l => !l.secreta).sort((a, b) => b.nivel - a.nivel), S = T.filter(l => l.secreta), G = S.filter(l => l.nivel), q = S.length - G.length, c = L.filter(l => l.nivel).length;
    s.innerHTML = `<div class="m-hbox m-hmed" role="dialog" aria-label="Medallas de ${esc(n)}"><div class="m-quien">${avatar(n)}<span><b>${Ranking.corona(n)}${esc(n)}</b><small>${c} de ${L.length} medallas${G.length ? ` y ${G.length} ${G.length === 1 ? "secreta" : "secretas"}` : ""} en ${JN[j]}</small></span></div>
      <div class="m-mj"><div>${JMED.map(x => `<button class="m-chip m-sm" data-m="medj" data-v="${x}" aria-pressed="${x === j}">${JN[x]}</button>`).join("")}</div><small>Cada juego tiene las suyas. En las partidas mezcladas, cada carta suma en su juego.</small></div>
      <div class="m-mlist">${G.map(l => `<div class="m-med m-f4"><i class="m-md m-gr2 m-l4">${l.ico}</i><span><b>${esc(l.titulo)}<em>Secreta</em></b><small>${esc(l.que)}</small><small class="m-cta">${l.valor === 1 ? "Una vez" : l.valor + " veces"}</small></span></div>`).join("")}${q ? `<div class="m-med m-off m-inc"><i class="m-md m-gr2">?</i><span><b>${q === 1 ? "Queda 1 medalla secreta" : `Quedan ${q} medallas secretas`}</b><small>Se descubren recién cuando las ganás.</small></span></div>` : ""}${L.map(l => `<div class="m-med ${l.nivel ? "m-f" + l.nivel : "m-off"}"><i class="m-md m-gr2 m-l${l.nivel}">${l.ico}</i><span><b>${esc(l.titulo)}${l.nivel ? `<em class="m-t${l.nivel}">${NIV[l.nivel]}</em>` : ""}</b><small>${esc(l.que)}</small><u class="m-b${Math.min(3, l.nivel + 1)}" style="--p:${l.nivel === 3 ? 100 : Math.min(100, Math.round(100 * l.valor / l.meta))}%"></u><small class="m-cta">${l.nivel === 3 ? `${l.valor} · ¡nivel máximo!` : `${l.valor} de ${l.meta} · ${l.meta - l.valor === 1 ? "falta" : "faltan"} ${l.meta - l.valor} para ${NIV[l.nivel + 1].toLowerCase()}`}</small></span></div>`).join("")}</div>
      <button class="m-op" data-m="cerrarhoja">Cerrar</button></div>`;
    s.classList.add("m-open"); s.setAttribute("aria-hidden", "false");
  }
  const filaR = (f, i) => `<div class="m-rr ${i < 3 ? "m-p" + (i + 1) : ""} ${f.v === null ? "m-sin" : ""}" style="animation-delay:${Math.min(.04 * i, .6)}s"><span class="m-n">${i + 1}</span>${avatar(f.nombre, 0, true)}<span class="m-rnm"><b>${Ranking.corona(f.nombre)}${esc(f.nombre)}</b><small>${f.ganadas} ${f.ganadas === 1 ? "ganada" : "ganadas"} · ${f.empatadas} ${f.empatadas === 1 ? "empatada" : "empatadas"} · ${f.jugadas - f.ganadas - f.empatadas} ${f.jugadas - f.ganadas - f.empatadas === 1 ? "perdida" : "perdidas"}</small>${chipMed(f.nombre)}</span><span class="m-pc"><b>${pct(f.v)}</b><small>${f.v === null ? "sin datos" : f.x}</small></span></div>`;
  function mejores(id) {
    medallas = Ranking.logros(); medJ = juegoId(id);
    const j = juegoId(id); let o = "acierto", F = filas(j, id, o).filter(f => f.v !== null);
    if (!F.length) { o = "ganadas"; F = filas(j, id, o).filter(f => f.v !== null); }
    F = F.slice(0, 10);
    return F.length ? `<div class="m-mejores"><h3>Los que más saben de este mazo</h3><p class="m-sub">${o === "ganadas" ? "Partidas ganadas" : "Aciertos en su turno"}</p><div class="m-rl">${F.map(filaR).join("")}</div></div>` : `<div class="m-mejores"><p class="m-sub" style="margin:0">Todavía nadie terminó una partida con este mazo.</p></div>`;
  }
  function recordsHTML() {
    const R = Ranking.records(RK.mazo, id => juegoId(id) === RK.juego, RK.juego === "musica" || RK.juego === "mezcla" ? false : RK.juego);
    return R.length ? `<div class="m-lbl">Récords curiosos</div><div class="m-hsw"><button class="m-hsa m-izq" data-m="flecha" data-v="-1" aria-label="Ver los anteriores">${IC.izq}</button><div class="m-fila">${R.map(r => `<div class="m-rec">${avatar(r.nombre, 0, false)}<span><small>${esc(r.titulo)}</small><b>${esc(r.nombre)}</b><em>${esc(r.texto)}</em></span></div>`).join("")}</div><button class="m-hsa m-der" data-m="flecha" data-v="1" aria-label="Ver más">${IC.der}</button></div>` : "";
  }
  /* historial de campeonatos: quién ganó cada uno, y cuántos lleva cada persona */
  function campeonesHTML() {
    const L = Ranking.campeonatos(), y = a => a.join(", ").replace(/, (?=[^,]*$)/, " y "), quienes = x => x.miembros || [x.nombre], T = new Map();
    const f = faltaAnio(horaAnio()), hoy = f.ms ? f.anio - 1 : f.anio; let anios = "";
    for (let a = hoy; a >= 2027; a--) { const c = Ranking.coronasAnio(a), it = (n, t) => n ? `<div class="m-rec m-ctit">${avatar(n)}<span><b>${esc(n)}</b><em>👑 ${t}</em></span></div>` : ""; anios += it(c.primero, "Primer campeón de " + a) + it(c.ultimo, "Último campeón de " + (a - 1)); }
    if (anios) anios = `<div class="m-lbl">Coronas de Año Nuevo</div><div class="m-fila">${anios}</div>`;
    if (!L.length) return anios + '<p class="m-vacio">Todavía no hay campeones. Cuando terminen un campeonato, aparece acá con la fecha y la tabla.</p>';
    L.forEach(c => c.tabla.filter(x => x.puesto === 1).flatMap(quienes).forEach(n => { const k = Ranking.clave(n), t = T.get(k) || { n, v: 0 }; t.v++; T.set(k, t); }));
    const top = [...T.values()].sort((a, b) => b.v - a.v || a.n.localeCompare(b.n, "es"));
    return anios + `<div class="m-lbl">Campeonatos ganados</div><div class="m-hsw"><button class="m-hsa m-izq" data-m="flecha" data-v="-1" aria-label="Ver los anteriores">${IC.izq}</button><div class="m-fila">${top.map(t => `<div class="m-rec m-ctit">${avatar(t.n)}<span><b>${esc(t.n)}</b><em>🏆 ${t.v} ${t.v === 1 ? "campeonato" : "campeonatos"}</em></span></div>`).join("")}</div><button class="m-hsa m-der" data-m="flecha" data-v="1" aria-label="Ver más">${IC.der}</button></div>
     <div class="m-lbl">Uno por uno</div><div class="m-camps">${L.map(c => {
      const g = c.tabla.filter(x => x.puesto === 1), mz = [...new Set((c.mazos || []).map(nombreId))], f = new Date(c.fecha);
      return `<div class="m-camp"><div class="m-cav">${g.flatMap(quienes).slice(0, 4).map(n => avatar(n)).join("")}</div><div class="m-cin"><small>${f.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</small>
       <b>${esc(y(g.map(x => x.nombre)))}${g.length > 1 ? " compartieron el título" : ""}</b>${g.some(x => x.miembros) ? `<em>${esc(y(g.flatMap(quienes)))}</em>` : ""}
       <em>${c.partidas} ${c.partidas === 1 ? "partida" : "partidas"} · ${esc(y(mz.slice(0, 3)))}${mz.length > 3 ? " y más" : ""}</em>
       <p>${c.tabla.map(x => `<span class="${x.puesto === 1 ? "m-1" : ""}"><i>${x.puesto}º</i> ${esc(x.nombre)} <u>${x.pts} ${x.pts === 1 ? "punto" : "puntos"}</u></span>`).join("")}</p></div></div>`; }).join("")}</div>`;
  }
  function ranking() {
    const campeones = RK.juego === "campeones";
    medallas = Ranking.logros(); if (!campeones) medJ = RK.juego;
    const col = COLS.find(c => c.id === RK.orden) || COLS[0], F = filas(RK.juego, RK.mazo, RK.orden), e = Ranking.estado();
    const colN = c => RK.juego === "frases" && c.nf || RK.juego === "hechos" && c.nh || c.n, colD = c => RK.juego === "frases" && c.df || RK.juego === "hechos" && c.dh || c.d;
    const mz = Ranking.mazosJugados().filter(id => id && juegoId(id) === RK.juego).sort((a, b) => nombreId(a).localeCompare(nombreId(b), "es"));
    const chip = (k, v, act, txt, cls = "") => `<button class="m-chip ${cls}" data-m="${k}" data-v="${esc(v)}" aria-pressed="${act}">${esc(txt)}</button>`;
    const fila = x => `<div class="m-hsw"><button class="m-hsa m-izq" data-m="flecha" data-v="-1" aria-label="Ver los anteriores">${IC.izq}</button><div class="m-fila">${x}</div><button class="m-hsa m-der" data-m="flecha" data-v="1" aria-label="Ver más">${IC.der}</button></div>`;
    return `<button class="m-back" ${RK.desde === "menu" ? 'data-m="rkcerrar"' : 'data-act="rkback"'} aria-label="Volver">${IC.back}</button>
     <div class="m-rkhd"><h1>Ranking</h1><p>${campeones ? "Quién ganó cada campeonato, y cuándo." : "Todo en porcentaje: jugar más no te sube solo."}</p></div>
     <div class="m-rkbody">
      ${fila(Object.entries(JN).map(([v, n]) => chip("rkj", v, RK.juego === v, n)).join("") + chip("rkj", "campeones", campeones, "🏆 Campeones"))}
      ${campeones ? campeonesHTML() : `      <div class="m-lbl">Ordenar por</div>${fila(COLS.map(c => chip("rko", c.id, c === col, colN(c), "m-sm")).join(""))}
      ${mz.length ? `<div class="m-lbl">Mazo</div>${fila(chip("rkm", "", !RK.mazo, "General", "m-sm") + mz.map(id => chip("rkm", id, RK.mazo === id, nombreId(id), "m-sm")).join(""))}` : ""}
      <p class="m-why"><b>${esc(colN(col))}</b>: ${esc(colD(col))}. Con pocas partidas los números saltan mucho. Tocá la foto de un jugador para cambiarla.</p>
      ${recordsHTML()}
      ${F.length ? `<div class="m-rl">${F.map(filaR).join("")}</div>` : `<p class="m-vacio">Todavía no hay partidas terminadas${RK.mazo ? " con este mazo" : ""}. Cuando alguien gane una, aparece acá.</p>`}
      `}<p class="m-sync">${e.sync === "error" ? esc(e.error) : e.sync === "sincronizando" ? "Actualizando el ranking online…" : Ranking.online() ? "Ranking online: el mismo en la tablet y en la compu." : "Por ahora el ranking se guarda solo en este dispositivo."}</p>
     </div>`;
  }
  function repintarRanking() { const v = $("#m-rk"); if (v && RK.abierto) { const b = v.querySelector(".m-rkbody"), y = b ? b.scrollTop : 0; v.innerHTML = ranking(); const b2 = v.querySelector(".m-rkbody"); if (b2) b2.scrollTop = y; flechas(); } }
  function abrirRk() { RK.abierto = true; RK.desde = "menu"; const v = $("#m-rk"); v.innerHTML = ranking(); v.classList.add("m-open"); v.setAttribute("aria-hidden", "false"); barra(); flechas(); Ranking.sincronizar(); }
  function cerrarRk() { RK.abierto = false; const v = $("#m-rk"); v.classList.remove("m-open"); v.setAttribute("aria-hidden", "true"); repintar(); barra(); }
  // lo llama el juego cuando cambia el ranking (llegó lo online o una foto nueva)
  function alCambiarRanking() { repintarRanking(); }

  /* flechitas: aparecen solo si la fila no entra entera, y del lado donde queda algo por ver */
  function flechas() {
    document.querySelectorAll(".m-hsw").forEach(w => {
      const s = w.querySelector(".m-fila"); if (!s) return;
      const act = () => { const l = s.scrollLeft > 4, r = s.scrollLeft + s.clientWidth < s.scrollWidth - 4; w.querySelector(".m-izq").classList.toggle("m-vis", l); w.querySelector(".m-der").classList.toggle("m-vis", r); w.classList.toggle("m-hay-izq", l); w.classList.toggle("m-hay-der", r); };
      if (!s.dataset.f) { s.dataset.f = 1; s.addEventListener("scroll", act, { passive: true }); }
      const sel = s.querySelector(".m-chip[aria-pressed=true]"); if (sel && !s.dataset.c) { s.dataset.c = 1; const x = sel.offsetLeft - s.clientWidth / 2 + sel.offsetWidth / 2; if (x > 0) s.scrollLeft = x; }
      act();
    });
  }
  addEventListener("resize", () => { if ($("#mn")) flechas(); });

  /* fotos de los jugadores (solo en este dispositivo): se recortan cuadradas y chiquitas */
  function hoja(n) {
    fotoDe = n; ED = null; const s = $("#m-hoja"), f = Ranking.foto(n);
    s.innerHTML = `<div class="m-hbox" role="dialog" aria-label="Foto de ${esc(n)}"><div class="m-quien">${avatar(n)}<b>${esc(n)}</b></div><button class="m-op m-gr" data-m="elegirfoto">${f ? "Cambiar la foto" : "Elegir una foto"}</button>${f ? '<button class="m-op" data-m="reacomodar">Reacomodar la foto</button>' : ""}${Ranking.fotoLocal(n) ? `<button class="m-op m-del" data-m="sacarfoto">${Ranking.fotoDelJuego(n) ? "Volver a la foto del juego" : "Sacar la foto"}</button>` : ""}<button class="m-op" data-m="cerrarhoja">Cancelar</button><small>${Ranking.fotoDelJuego(n) && !Ranking.fotoLocal(n) ? "Esta foto viene con el juego y se ve en todos los dispositivos. Si la cambiás, el cambio queda solo en este." : "La foto que elijas queda guardada solo en este dispositivo."}</small></div>`;
    s.classList.add("m-open"); s.setAttribute("aria-hidden", "false");
  }
  function cerrarHoja() { const s = $("#m-hoja"); if (s) { s.classList.remove("m-open"); s.setAttribute("aria-hidden", "true"); } soltarEd(); }

  /* editor: arrastrar para mover, pellizcar / rueda / barrita para el zoom */
  let ED = null;
  const V = 260, ZMAX = 4;
  function soltarEd() { if (ED && ED.u) URL.revokeObjectURL(ED.u); ED = null; }
  function leerImg(src) {
    return new Promise((ok, mal) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => mal(new Error("No pude leer esa imagen")); img.src = src; });
  }
  async function editar(src, u) {
    let img; try { img = await leerImg(src); } catch (err) { if (u) URL.revokeObjectURL(u); toast(err.message); return; }
    soltarEd(); ED = { img, u, z: 1, x: 0, y: 0, base: V / Math.min(img.width, img.height), p: new Map() };
    const s = $("#m-hoja");
    s.innerHTML = `<div class="m-hbox" role="dialog" aria-label="Acomodar la foto de ${esc(fotoDe)}"><b class="m-edt">Acomodá la foto</b><div class="m-ed" id="m-ed"><img id="m-edi" alt="" draggable="false"><span class="m-edr"></span></div><label class="m-edz"><span>−</span><input type="range" id="m-edz" min="1" max="${ZMAX}" step="0.01" value="1" aria-label="Zoom"><span>+</span></label><small class="m-edh">Arrastrá para moverla y usá la barrita (o pellizcá) para acercar.</small><button class="m-op m-gr" data-m="guardarfoto">Listo</button><button class="m-op" data-m="cerrarhoja">Cancelar</button></div>`;
    $("#m-edi").src = src; s.classList.add("m-open"); s.setAttribute("aria-hidden", "false");
    const ed = $("#m-ed");
    ed.addEventListener("pointerdown", e => { ed.setPointerCapture(e.pointerId); ED.p.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    ed.addEventListener("pointermove", e => {
      if (!ED || !ED.p.has(e.pointerId)) return;
      const antes = [...ED.p.values()].map(q => ({ ...q })), q = ED.p.get(e.pointerId);
      const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
      if (ED.p.size === 1) { ED.x += dx; ED.y += dy; }
      else { const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), ahora = [...ED.p.values()], d0 = d(antes[0], antes[1]); if (d0 > 0) zoom(ED.z * d(ahora[0], ahora[1]) / d0); }
      pintarEd();
    });
    const fin = e => ED && ED.p.delete(e.pointerId);
    ed.addEventListener("pointerup", fin); ed.addEventListener("pointercancel", fin);
    ed.addEventListener("wheel", e => { e.preventDefault(); zoom(ED.z * Math.exp(-e.deltaY / 400)); pintarEd(); }, { passive: false });
    $("#m-edz").addEventListener("input", e => { zoom(+e.target.value); pintarEd(); });
    pintarEd();
  }
  function zoom(z) { const v = Math.min(ZMAX, Math.max(1, z)), r = v / ED.z; ED.x *= r; ED.y *= r; ED.z = v; const b = $("#m-edz"); if (b) b.value = v; }
  function pintarEd() {
    const { img } = ED, k = ED.base * ED.z, w = img.width * k, h = img.height * k;
    ED.x = Math.max(-(w - V) / 2, Math.min((w - V) / 2, ED.x)); ED.y = Math.max(-(h - V) / 2, Math.min((h - V) / 2, ED.y));
    const el = $("#m-edi"); el.style.width = w + "px"; el.style.height = h + "px";
    el.style.transform = `translate(${(V - w) / 2 + ED.x}px,${(V - h) / 2 + ED.y}px)`;
  }
  function recortar() {
    const { img } = ED, k = ED.base * ED.z, L = 192, c = document.createElement("canvas"); c.width = c.height = L;
    const sx = ((img.width * k - V) / 2 - ED.x) / k, sy = ((img.height * k - V) / 2 - ED.y) / k;
    const g = c.getContext("2d"); g.drawImage(img, sx, sy, V / k, V / k, 0, 0, L, L);
    // si la foto no tiene fondo (PNG transparente) se guarda así, para que en grande la cabeza salga del círculo como un sticker
    const px = g.getImageData(0, 0, L, L).data; let trans = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 200) trans++;
    return trans > L * L * .04 ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .85);
  }

  /* ---------- clicks, teclas y buscador ---------- */
  document.addEventListener("change", async e => {
    if (e.target.id !== "m-archivo") return;
    const f = e.target.files[0]; e.target.value = ""; if (!f || !fotoDe) return;
    const u = URL.createObjectURL(f); editar(u, u);
  });
  document.addEventListener("input", e => { if (e.target.id === "m-q") { q = e.target.value.trim().toLowerCase(); repintar(); } });
  document.addEventListener("click", e => {
    if (!e.target.closest || !e.target.closest("#mn")) return;
    if (e.target.id === "m-hoja") { cerrarHoja(); return; }
    const t = e.target.closest("[data-m]"); if (!t) return;
    const m = t.dataset.m, id = t.dataset.id, v = t.dataset.v;
    switch (m) {
      case "filtro": filtro = v; document.querySelectorAll('.m-chips .m-chip').forEach(c => c.setAttribute("aria-pressed", c === t)); repintar(); break;
      case "pick": elegir([id], !elegidos.includes(id)); break;
      case "ver": e.stopPropagation(); verMazo(id, t.closest(".m-pick").querySelector(".m-cv")); break;
      case "idioma": ponerIdioma(v); cargar(); elegidos = elegidos.filter(id => MAZOS.some(z => z.id === id)); repintar(); barra(); break;
      case "todos": { const ids = lista().filter(z => z.j === v).map(z => z.id); elegir(ids, !ids.every(x => elegidos.includes(x))); break; }
      case "mezcla": { const s = todoMezclado(); elegir(MAZOS.map(z => z.id), !s); break; }
      case "vaciar": elegir([...elegidos], false); break;
      case "elegir1": elegir([id], !elegidos.includes(id)); break;
      case "jugaruno": elegidos = [id]; api.alJugar(eleccion()); break;
      case "jugar": api.alJugar(eleccion()); break;
      case "cerrar": cerrarMazo(); break;
      case "rk": abrirRk(); break;
      case "rkcerrar": cerrarRk(); break;
      case "rkj": RK.juego = v; RK.mazo = null; repintarRanking(); break;
      case "rko": RK.orden = v; repintarRanking(); break;
      case "rkm": RK.mazo = v || null; repintarRanking(); break;
      case "flecha": { const s = t.parentElement.querySelector(".m-fila"); s.scrollBy({ left: +v * s.clientWidth * .7, behavior: "smooth" }); break; }
      case "foto": hoja(v); break;
      case "elegirfoto": $("#m-archivo").click(); break;
      case "medallas": hojaMedallas(v); break;
      case "medj": hojaMedallas(medN, v); break;
      case "reacomodar": editar(Ranking.foto(fotoDe)); break;
      case "guardarfoto": if (ED) { Ranking.ponerFoto(fotoDe, recortar()); cerrarHoja(); toast("¡Foto lista!"); } break;
      case "sacarfoto": Ranking.ponerFoto(fotoDe, null); cerrarHoja(); toast(Ranking.fotoDelJuego(fotoDe) ? "Volvió la foto del juego" : "Foto sacada"); break;
      case "cerrarhoja": cerrarHoja(); break;
    }
  });
  document.addEventListener("keydown", e => {
    if (!$("#mn")) return;
    if (e.key === "Escape") { if ($("#m-hoja.m-open")) cerrarHoja(); else if (abierto) cerrarMazo(); else if (RK.abierto && RK.desde === "menu") cerrarRk(); return; }
    const t = e.target.closest && e.target.closest('[data-m="pick"],[data-m="foto"]');
    if (t && e.target === t && (e.key === " " || e.key === "Enter")) { e.preventDefault(); t.click(); }
  });

  const api = { view, montar, abrir, abrirRanking, eleccion, alCambiarRanking, toast, rankingAbierto: () => RK.abierto, alJugar: () => {} };
  return api;
})();
