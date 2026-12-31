/* Dos maneras más de jugar, que se eligen al armar la partida:
   - Supervivencia (state.sup): una sola línea para todos y tres vidas cada uno. La línea la "tiene" en su timeline quien juega, y al pasar el turno se la pasa al que sigue;
     así todo lo demás (ubicar, animar, guardar y retomar) funciona igual que en la partida común.
   - Relámpago (state.rel): 20 segundos para ubicar la carta. Se puede combinar con cualquiera. */
const Modos=(()=>{
  const VIDAS=3,SEG=20,ARRANCA=3;
  const TOPE=()=>innerWidth<560?7:10; // en el celular parado no entran más
  const vivos=()=>state.players.filter(p=>!p.fuera);
  const CORA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5.5 15.6 2.5 12.300 2.500 8.500A5 5 0 0 1 12 6.200a5 5 0 0 1 9.500 2.300c0 3.800-3 7.100-9.500 12.500z"/></svg>';
  function arrancar(){
    state.sup=!!setup.sup;state.rel=!!setup.rel;if(!state.sup)return;
    state.especiales=false;state.tope=TOPE();state.caidos=[];state.orden=[];state.players.forEach(p=>{p.vidas=VIDAS});
    for(let i=0;i<ARRANCA;i++){const c=draw();if(c!==null){insertSorted(cur().timeline,c);state.orden.push(c)}}
  }
  /* la vida que se pierde se apaga recién cuando la carta ya mostró su lugar, para no adelantar el resultado */
  const espera=()=>state.phase==="reveal"&&!state.result.tiempo&&!corrio();
  const vidasDe=p=>p.vidas+(espera()&&state.result.vida===p.id?1:0);
  const fichasDe=p=>p.tokens-(espera()&&state.result.gan&&state.result.gan[p.id]||0);
  const vidasHTML=p=>{const v=vidasDe(p),cae=state.phase==="reveal"&&state.result.vida===p.id&&!espera();return `<span class="vidas" aria-label="${v} ${v===1?"vida":"vidas"}">${Array.from({length:VIDAS},(_,i)=>`<i class="${i<v?"f":cae&&i===v?"cae":""}">${CORA}</i>`).join("")}</span>`};
  const afuera=p=>p.fuera&&!(espera()&&state.result.vida===p.id);
  function pierde(p){p.vidas--;state.result.vida=p.id;if(p.vidas<=0){p.vidas=0;p.fuera=true;state.caidos.push(p.id)}}
  function avisaCaida(p,ms){if(!p.fuera)return;const c=state.card,esta=state;setTimeout(()=>{if(state===esta&&state.phase==="reveal"&&state.card===c)cartel(p,"Se quedó sin vidas","",2200)},ms)}
  /* acierte o no, la carta se queda en la línea, en el lugar que le corresponde */
  function revelar(a,tl,y){
    const ok=fits(tl,state.placement,y),bien=ok?[]:state.challenges.filter(c=>fits(tl,c.slot,y)).map(c=>c.pid);
    insertSorted(a.timeline,state.card);state.orden.push(state.card);
    state.result=ok?{type:"active",pid:a.id}:{type:"none",ganaron:bien,gan:{}};
    if(ok)anota(a,"ok");else pierde(a);
    for(const i of bien){const p=P(i),antes=p.tokens;p.tokens=Math.min(maxTok(),p.tokens+2);state.result.gan[i]=p.tokens-antes;anota(p,"robos")}
    state.phase="reveal";ui.flipDone=false;ui.stealDone=true;render();playReveal();if(!ok)avisaCaida(a,3200);
  }
  function siguiente(){
    const n=state.players.length;if(vivos().length<2)return {fin:true};
    let i=state.current;do i=(i+1)%n;while(state.players[i].fuera);return {idx:i};
  }
  function sigue(){
    const a=cur(),s=siguiente();
    if(s.fin){const v=vivos()[0];state.linea=a.timeline;state.players.forEach(p=>{p.timeline=[]});state.phase="win";state.winner=v?v.id:null;state.empate=null;stopMusic();render();return}
    while(a.timeline.length>state.tope){const c=state.orden.shift(),i=a.timeline.indexOf(c);if(i<0&&state.orden.length)continue;state.discard.push(...a.timeline.splice(Math.max(0,i),1));
      if(!state.avisoTope){state.avisoTope=true;toast(`La línea se llenó: desde ahora, con cada carta que entra sale la que hace más que está`)}}
    const l=a.timeline;a.timeline=[];state.current=s.idx;cur().timeline=l;startTurn();
  }
  const puedeVida=a=>a.vidas<VIDAS&&a.tokens>=costoCanje()&&state.placement===null;
  function comprarVida(){const a=cur();if(!puedeVida(a))return;a.tokens-=costoCanje();a.vidas++;ui.recta=null;toast(`${a.name} canjeó ${costoCanje()} fichas y recuperó una vida`);render()}
  const nv=n=>n===1?"1 vida":n+" vidas";
  function titulo(a){
    const r=state.result,que=a.fuera?"se queda sin vidas":`pierde una vida. Le ${a.vidas===1?"queda":"quedan"} ${a.vidas}`,t=r.tiempo?"¡Se acabó el tiempo!":"Le erró:";
    const g=(r.ganaron||[]).map(i=>esc(P(i).name));
    return `${t} ${esc(a.name)} ${que}.${g.length?` ¡Bien ese Hitster, ${g.join(" y ")}!`:""}`;
  }
  /* cómo quedaron: primero quien sigue en pie y después del último que cayó al primero */
  const tabla=()=>state.players.slice().sort((x,y)=>{const k=p=>p.fuera?state.caidos.indexOf(p.id):1000+p.vidas;return k(y)-k(x)});
  const linea=()=>state.linea||(state.players.find(p=>p.timeline.length)||{timeline:[]}).timeline;

  /* ---------- relámpago ---------- */
  let k=null,on=false,t0=0,ult=0,dicho=0;
  const clave=()=>[state.inicio,state.players.map(p=>st(p).turnos||0).join("."),state.dos?state.dos.c.join("."):state.card,state.seg?"s":""].join("|");
  const corre=()=>!!state&&state.rel&&!ui.screen&&state.phase==="turn"&&state.card!==null&&state.placement===null&&espActual()!=="todos";
  // empieza a contar recién cuando ya se escuchó de qué se trata: suena el tema, se cortó la frase o la voz terminó de leer
  const listo=()=>{const s=song(state.card);if(s.he)return Date.now()-t0>1000&&!(vozAudio&&!vozAudio.paused&&!vozAudio.ended)&&!(window.speechSynthesis&&speechSynthesis.speaking);return ui.audio.st===(s.fr?"cortada":"playing")};
  const frenado=()=>document.hidden||ui.modal||state.pending!==null||duelo()&&duelo().riv===null||!!document.querySelector(".anx,.cartel");
  const relojHTML=()=>corre()?`<div class="reloj" id="reloj" role="timer" aria-label="Tiempo para ubicar la carta"><b>${SEG}</b></div>`:"";
  function pinta(){const e=document.getElementById("reloj");if(!e)return;const r=Math.max(0,state.resta),n=Math.ceil(r/1000);e.style.setProperty("--p",(r/(SEG*1000)).toFixed(3));e.classList.toggle("ya",n<=5);e.classList.toggle("quieto",!on);const b=e.firstChild;if(b.textContent!==String(n))b.textContent=n}
  function toc(){const x=amb.ctx;if(!x||x.state!=="running"||!ambOn())return;const o=x.createOscillator(),g=x.createGain(),t=x.currentTime;o.frequency.value=1150;g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0005,t+.05);o.connect(g);g.connect(x.destination);o.start(t);o.stop(t+.06)}
  function tic(){
    const ahora=Date.now(),dt=Math.min(300,ahora-ult);ult=ahora;if(!corre())return;
    const c=clave();if(c!==k){k=c;on=false;t0=ahora;dicho=0;state.resta=SEG*1000}
    if(!frenado()){if(!on&&listo())on=true;else if(on)state.resta-=dt}
    pinta();const n=Math.ceil(state.resta/1000);if(on&&n<=5&&n>0&&n!==dicho){dicho=n;toc()}
    if(state.resta<=0)vence();
  }
  /* se acabó el tiempo sin ubicarla: se pierde la carta (y en Supervivencia, una vida) */
  function vence(){
    const a=cur();callar();ui.extraEspera=null;state.snap=a.timeline.slice();devolverOtra();st(a).turnos=(st(a).turnos||0)+1;
    state.challenges=[];state.discard.push(state.card);state.result={type:"none",tiempo:true};
    if(espActual()==="duelo"){state.duelo=null;state.esp=null}
    if(state.sup)pierde(a);else efectoEsp(a,false);
    state.phase="reveal";ui.vista=state.card;ui.flipDone=true;ui.stealDone=true;render();playReveal();if(!reduce)errada();if(state.sup)avisaCaida(a,1300);
  }
  addEventListener("load",()=>setInterval(()=>{try{tic()}catch(e){console.error(e)}},100));

  /* ---------- al armar la partida ---------- */
  const op=(act,v,sel,t)=>`<button class="btn small ${sel?"sel":""}" role="radio" aria-checked="${sel}" data-act="${act}" data-v="${v}">${t}</button>`;
  const opciones=()=>`<div class="opt"><label>Tipo de partida</label><div class="stepper" role="radiogroup" aria-label="Tipo de partida">${op("sup",0,!setup.sup,"Clásica")}${op("sup",1,!!setup.sup,"Supervivencia")}</div><small class="soft" style="font-size:12px;max-width:300px">${setup.sup?`Una sola línea para todos y ${VIDAS} vidas cada uno. Gana el último en pie. No suma al ranking ni a las medallas.`:"Cada uno con su línea: gana quien junta las cartas primero"}</small></div>
      <div class="opt"><label>Partida relámpago</label><div class="stepper" role="radiogroup" aria-label="Partida relámpago">${op("rel",0,!setup.rel,"No")}${op("rel",1,!!setup.rel,"Sí")}</div><small class="soft" style="font-size:12px;max-width:300px">${SEG} segundos para ubicar cada carta. Si se acaba el tiempo, ${setup.sup?"perdés una vida":"perdés la carta"}.</small></div>`;
  const reglas=()=>`<div class="panel"><h3>Reglas de Supervivencia</h3><ul class="rules">
      <li>Hay <b>una sola línea</b>, la misma para todos. Arranca con ${ARRANCA} cartas.</li>
      <li>En tu turno tocás <b>dónde va</b> la carta. Si le errás, perdés una de tus <b>${VIDAS} vidas</b>. Acertada o no, la carta queda en la línea, en el lugar que le corresponde.</li>
      <li>Quien se queda sin vidas sale de la partida. Gana <b>el último en pie</b>.</li>
      <li>Si alguien no está de acuerdo, toca <b>Hitster</b>, apuesta 1 ficha y elige otro lugar. Si el que jugaba le erró y el del Hitster acertó, recupera la ficha y gana otra. Si no, la pierde.</li>
      <li>Las fichas se ganan como siempre: ${HE()?"por decir el año exacto":FR()?"por completar la frase y por decir de quién es":MZ()?"por el tema y artista, por completar la frase o por el año exacto del hecho":"por decir tema y artista"}. Sirven para <b>saltear una carta</b> (1) o <b>recuperar una vida</b> (${costoCanje()}).</li>
      <li>La línea llega hasta ${TOPE()} cartas: después, con cada una que entra sale la que hace más que está.</li>
    </ul></div>`;
  return{arrancar,revelar,siguiente,sigue,puedeVida,comprarVida,titulo,tabla,linea,vidasHTML,vidasDe,fichasDe,afuera,vivos,nv,relojHTML,opciones,reglas,vence,VIDAS};
})();
