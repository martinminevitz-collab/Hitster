/* Reproductor de YouTube escondido, para los temas que no están en Spotify y para las frases.
   Suena en la tablet misma (y por el parlante bluetooth si está conectado).
   En las frases, al dar vuelta la carta el mismo reproductor se muestra encima de un hueco de la pantalla. */
const YouTube = (() => {
  let player = null, listo = null, error = null, caja = null;
  let corte = null, alCortar = null; // segundo en el que se pausa solo (para las frases) y qué avisar

  function cargar() {
    if (listo) return listo;
    listo = new Promise((ok, mal) => {
      caja = document.createElement("div");
      caja.id = "yt-caja";
      caja.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;bottom:0;opacity:0;pointer-events:none;z-index:12;border-radius:10px;overflow:hidden;background:#000";
      const div = document.createElement("div");
      div.id = "yt-player";
      caja.appendChild(div);
      document.body.appendChild(caja);
      const css = document.createElement("style");
      css.textContent = "#yt-caja iframe{width:100%;height:100%;display:block}";
      document.head.appendChild(css);
      window.onYouTubeIframeAPIReady = () => {
        player = new YT.Player("yt-player", { width: 1, height: 1, playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, iv_load_policy: 3, fs: 0 },
          events: { onReady: () => ok(), onError: e => { error = e.data; } } });
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { listo = null; mal(new Error("No pude cargar YouTube. Revisá la conexión.")); };
      document.head.appendChild(s);
    });
    return listo;
  }

  /* corta sola la frase en el segundo marcado */
  setInterval(() => {
    if (corte === null || !player || !player.getCurrentTime) return;
    if (player.getCurrentTime() >= corte) { corte = null; try { player.pauseVideo(); } catch (e) {} const f = alCortar; alCortar = null; if (f) f(); }
  }, 80);

  /* Espera a que el video tenga duración (ya cargó) */
  const esperarDuracion = () => new Promise((ok, mal) => {
    let n = 0;
    const t = setInterval(() => {
      const d = player.getDuration && player.getDuration();
      if (d > 0) { clearInterval(t); ok(d * 1000); }
      else if (error !== null || ++n > 50) { clearInterval(t); mal(new Error("YouTube no pudo reproducir este video.")); }
    }, 200);
  });

  /* mode: "begin" (desde el principio) o "random" (punto al azar), igual que Spotify */
  async function play(videoId, mode) {
    await cargar();
    error = null; corte = null; alCortar = null;
    player.loadVideoById(videoId, 0);
    const dur = await esperarDuracion();
    let pos = 0;
    if (mode === "random") {
      const from = 20000, to = Math.max(from, dur - 40000);
      pos = Math.floor(from + Math.random() * (to - from));
      player.seekTo(pos / 1000, true);
    }
    player.playVideo();
    return { pos, dur };
  }

  /* Un pedazo del video: de "desde" a "hasta" (en segundos). Al llegar a "hasta" se pausa y llama a fin(). */
  async function clip(videoId, desde, hasta, fin) {
    await cargar();
    error = null; corte = null; alCortar = null;
    player.loadVideoById({ videoId, startSeconds: desde });
    const dur = await esperarDuracion();
    player.seekTo(desde, true);
    player.playVideo();
    corte = hasta || null; alCortar = fin || null;
    return { pos: 0, dur: ((hasta || dur / 1000) - desde) * 1000 };
  }

  /* adelanta o atrasa desde donde está sonando (en segundos) */
  function mover(s) { if (player && player.getCurrentTime) player.seekTo(Math.max(0, player.getCurrentTime() + s), true); }
  function seek(ms) { if (player) player.seekTo(Math.max(0, ms) / 1000, true); }
  function pause() { corte = null; alCortar = null; try { if (player) player.pauseVideo(); } catch (e) {} }

  /* Muestra el video encima de un elemento de la página (girado igual que la mesa), o lo vuelve a esconder */
  // pausa corta (por una animación) sin perder dónde se corta la frase
  function pausar() { try { if (player) player.pauseVideo(); } catch (e) {} }
  function seguir() { try { if (player) player.playVideo(); } catch (e) {} }
  function mostrar(el, rot) {
    if (!caja) return;
    const r = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    Object.assign(caja.style, { left: (r.left + r.width / 2 - w / 2) + "px", top: (r.top + r.height / 2 - h / 2) + "px", bottom: "", width: w + "px", height: h + "px", opacity: "1", transform: `rotate(${rot || 0}deg)` });
  }
  function ocultar() {
    if (!caja || caja.style.opacity === "0") return;
    Object.assign(caja.style, { left: "-10px", top: "", bottom: "0", width: "1px", height: "1px", opacity: "0", transform: "" });
  }

  return { play, clip, seek, mover, pause, pausar, seguir, mostrar, ocultar };
})();
