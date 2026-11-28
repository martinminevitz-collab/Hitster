/* Reproductor de YouTube escondido, para los temas que no están en Spotify.
   Suena en la tablet misma (y por el parlante bluetooth si está conectado). */
const YouTube = (() => {
  let player = null, listo = null, error = null;

  function cargar() {
    if (listo) return listo;
    listo = new Promise((ok, mal) => {
      const div = document.createElement("div");
      div.id = "yt-player";
      div.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;bottom:0;opacity:0;pointer-events:none";
      document.body.appendChild(div);
      window.onYouTubeIframeAPIReady = () => {
        player = new YT.Player("yt-player", { width: 1, height: 1, playerVars: { playsinline: 1, controls: 0, disablekb: 1 },
          events: { onReady: () => ok(), onError: e => { error = e.data; } } });
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { listo = null; mal(new Error("No pude cargar YouTube. Revisá la conexión.")); };
      document.head.appendChild(s);
    });
    return listo;
  }

  /* Espera a que el video tenga duración (ya cargó) */
  const esperarDuracion = () => new Promise((ok, mal) => {
    let n = 0;
    const t = setInterval(() => {
      const d = player.getDuration && player.getDuration();
      if (d > 0) { clearInterval(t); ok(d * 1000); }
      else if (error !== null || ++n > 50) { clearInterval(t); mal(new Error("YouTube no pudo reproducir este tema.")); }
    }, 200);
  });

  /* mode: "begin" (desde el principio) o "random" (punto al azar), igual que Spotify */
  async function play(videoId, mode) {
    await cargar();
    error = null;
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

  function seek(ms) { if (player) player.seekTo(Math.max(0, ms) / 1000, true); }
  function pause() { try { if (player) player.pauseVideo(); } catch (e) {} }

  return { play, seek, pause };
})();
