/* La noche de Año Nuevo, en cualquier fondo: el último minuto en el cartel del lugar, los últimos 10 segundos en grande, fuegos, una ficha de regalo,
   la primera carta del año (vale doble), las coronas de fin de año y las predicciones. La hora sale de horaAnio() y faltaAnio(): siempre Buenos Aires. */
const Fiesta=(()=>{
  const PRED="hitster-predicciones",PRIM="hitster-primera-carta",lee=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}},pone=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
  const medianoche=a=>Date.UTC(a,0,1,3);let ultimo=null,hasta=0;
  function grande(x,chico){document.querySelectorAll(".cuenta10").forEach(e=>e.remove());const d=document.createElement("div");d.className="cuenta10"+(chico!=null?" fin":"");d.setAttribute("aria-hidden","true");d.innerHTML=`<div><b>${x}</b>${chico?`<small>${chico}</small>`:""}</div>`;document.body.append(d);setTimeout(()=>d.remove(),chico!=null?9000:990)}
  const jugando=()=>!!state&&state.phase!=="win"&&!ui.screen;
  /* una ficha para cada uno, una sola vez por partida. Si hay una animación en el medio no se redibuja toda la mesa: solo las fichas */
  function regalar(anio){
    if(!state||state.phase==="win"||state.regalo===anio)return false;state.regalo=anio;
    for(const p of state.players)p.tokens=Math.min(maxTok(),p.tokens+1);save();
    if(state.phase==="turn"&&jugando()&&!document.querySelector(".anx,.cartel,.modal"))render();
    else for(const p of state.players){const e=document.querySelector(`.rail[data-pid="${p.id}"] .tokens`);if(e)e.outerHTML=tokensHTML(p.tokens)}
    return true}
  function festejar(anio){
    const r=regalar(anio),u=Ranking.coronasAnio(anio).ultimo;hasta=performance.now()+45000;
    grande(`¡Feliz<br>${anio}!`,[r?"1 ficha de regalo para cada uno":"",u?`Último campeón de ${anio-1}: ${esc(u)}`:""].filter(Boolean).join("<br>"));
    efecto("chin",.9,280,1);
    if(!reduce&&!document.querySelector("#mesa-fx .fuegos")){const c=document.createElement("canvas");c.className="fuegos-todo";c.setAttribute("aria-hidden","true");document.body.append(c);const fin=performance.now()+45000;fuegos(c,()=>c.isConnected,()=>performance.now()<fin-3000);setTimeout(()=>{c.style.opacity=0},43000);setTimeout(()=>c.remove(),45000)}
  }
  function tic(){
    try{const f=faltaAnio(horaAnio()),s=Math.ceil(f.ms/1000);
      if(ultimo!==null&&s!==ultimo){
        if(s>0&&s<=10)grande(s);
        else if(s===0&&ultimo>0)festejar(f.anio);
        if(s<=60||ultimo<=60)Letrero.poner();
      }
      // una partida que quedó a medias antes de las 12 y se retoma después también tiene su regalo
      if(s===0&&jugando()&&state.inicio&&state.inicio<medianoche(f.anio)&&state.regalo!==f.anio&&regalar(f.anio))toast(`¡Feliz ${f.anio}! 1 ficha de regalo para cada uno`);
      ultimo=s}catch(e){console.error(e)}
    setTimeout(tic,200)}
  /* lo que dice el cartel del fondo en el último minuto, en lugar del nombre */
  const aviso=()=>{const f=faltaAnio(horaAnio()),s=Math.ceil(f.ms/1000);return s>0&&s<=60?{n:`FALTAN ${s}`,arriba:`PARA ${f.anio}`}:null};
  /* la primera carta que alguien acierta en su turno después de las 12 vale doble. No sale sobre una carta especial ni si a alguien le faltan dos o menos para ganar */
  function primera(a,r){
    const f=faltaAnio(horaAnio());if(f.ms||r.type!=="active"||espActual()||r.extra!=null)return;
    if((lee(PRIM)||{}).anio===f.anio||state.players.some(p=>state.target-p.timeline.length<=2))return;
    const c=draw();if(c===null)return;insertSorted(a.timeline,c);r.extra=c;r.primera=f.anio;ui.extraEspera=reduce?null:c;pone(PRIM,{anio:f.anio,nombre:a.name});
  }
  const primeraHTML=(a,r)=>{const t=ui.extraEspera===r.extra?"Vale doble: sale otra carta del mazo…":`Vale doble: también suma ${nomCarta(r.extra)}.`,h=`<div class="esprev primera"><i class="prim" aria-hidden="true">${r.primera}</i><div><b>¡Primera carta de ${r.primera}!</b> Es de ${esc(a.name)}. ${t}</div></div>`;return ui.extraEspera===r.extra?h:h.replace(/<\/div>$/,cardUp(r.extra,"","--w:56px")+"</div>")};
  /* predicciones: quedan cerradas en este dispositivo hasta el 31 de diciembre de ese año */
  const todas=()=>lee(PRED)||{},abre=(a,ahora)=>ahora>=Date.UTC(a,11,31,3);
  let bor={n:"",t:""},abiertas=null;
  function panel(){
    const ahora=+horaAnio(),f=faltaAnio(horaAnio()),D=todas(),listos=Object.keys(D).map(Number).filter(a=>D[a].length&&abre(a,ahora)).sort((a,b)=>b-a);let h="";
    if(listos.length){const a=listos[0];h+=`<div class="panel pred"><h3>Las predicciones para ${a}</h3>${abiertas===a?`<div class="predl">${D[a].map(x=>`<div><b>${esc(x.n)}</b><p>${esc(x.t)}</p></div>`).join("")}</div>`:`<p class="hint">Ya pasó un año. Hay ${D[a].length} ${D[a].length===1?"predicción guardada":"predicciones guardadas"}: júntense todos antes de abrirlas.</p><div class="btnrow"><button class="btn start" data-fiesta="abrir" data-a="${a}">Abrir las predicciones</button></div>`}</div>`}
    if(f.ms===0||f.ms<12*864e5){const L=D[f.anio]||[];h+=`<div class="panel pred"><h3>Predicciones para ${f.anio}</h3>
      <p class="hint">Cada uno escribe una: algo que va a pasar, algo que va a lograr o quién va a ganar más partidas. Quedan cerradas en este dispositivo y se abren acá el 31 de diciembre de ${f.anio}.</p>
      <input type="text" data-pred="n" maxlength="20" placeholder="Nombre" aria-label="Quién la escribe" value="${esc(bor.n)}">
      <textarea data-pred="t" maxlength="300" rows="3" placeholder="En ${f.anio}…" aria-label="Tu predicción">${esc(bor.t)}</textarea>
      <div class="btnrow"><button class="btn dark" data-fiesta="guardar">Guardar y cerrar</button>${L.length?'<button class="btn small" data-fiesta="copia">Bajar una copia</button>':""}</div>
      ${L.length?`<div class="preds">${L.map(x=>`<span>🔒 ${esc(x.n)}</span>`).join("")}</div>`:""}</div>`}
    return h}
  function pintar(){const e=document.getElementById("predicciones");if(e)e.innerHTML=panel()}
  document.addEventListener("input",e=>{const k=e.target.dataset&&e.target.dataset.pred;if(k)bor[k]=e.target.value});
  document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-fiesta]");if(!b)return;const q=b.dataset.fiesta,f=faltaAnio(horaAnio()),D=todas();
    if(q==="abrir"){abiertas=+b.dataset.a;pintar()}
    if(q==="guardar"){const n=bor.n.trim(),t=bor.t.trim();if(!n||!t){toast(n?"Falta escribir la predicción":"Falta el nombre");return}
      const L=D[f.anio]||(D[f.anio]=[]),i=L.findIndex(x=>Ranking.clave(x.n)===Ranking.clave(n));
      if(i>=0&&!confirm(`${L[i].n} ya guardó una predicción. ¿La cambiamos por esta?`))return;
      if(i>=0)L[i]={n,t};else L.push({n,t});if(!pone(PRED,D)){toast("No se pudo guardar en este dispositivo");return}bor={n:"",t:""};pintar();toast(`Guardada: se abre el 31 de diciembre de ${f.anio}`)}
    if(q==="copia"){const L=D[f.anio]||[],u=URL.createObjectURL(new Blob([`Predicciones para ${f.anio} (no abrir hasta el 31 de diciembre de ${f.anio})\r\n${"\r\n".repeat(30)}${L.map(x=>`${x.n}: ${x.t}`).join("\r\n\r\n")}\r\n`],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download=`predicciones-${f.anio}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}});
  setTimeout(tic);
  return{aviso,primera,primeraHTML,panel,enFiesta:()=>performance.now()<hasta};
})();
