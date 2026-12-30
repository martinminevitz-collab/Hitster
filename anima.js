/* Animaciones grandes de la partida: arranque, cambio de turno, Hitster, tapa del disco y final.
   Van en una capa aparte (.anx) que no toca la partida: si algo se redibuja abajo, siguen igual. Con «menos movimiento» no se usan. */
const Anima=(()=>{
  const SU="cubic-bezier(.2,.75,.2,1)",IO="cubic-bezier(.62,0,.18,1)",EN="cubic-bezier(.6,0,.9,.4)";
  const cen=r=>[r.left+r.width/2,r.top+r.height/2];
  // pasos: [[segundo,{estilo},suavizado]…]
  const mover=(el,D,pasos)=>{if(!el)return;const f=pasos.map(([t,p,e])=>({offset:Math.min(1,t/D),easing:e||"linear",...p}));
    if(f[0].offset>0)f.unshift({...pasos[0][1],offset:0});if(f[f.length-1].offset<1)f.push({...pasos[pasos.length-1][1],offset:1});return el.animate(f,{duration:D*1000,fill:"both"})};
  const pon=(p,css,html="",cls="")=>{const d=document.createElement("div");d.style.cssText=css;if(cls)d.className=cls;d.innerHTML=html;p.append(d);return d};
  // un renglón que sube desde atrás de una línea invisible y sale para arriba
  const renglon=(p,D,cls,html,en,sale)=>{const m=pon(p,"","","anr "+cls),s=pon(m,"",html);
    mover(s,D,[[en,{transform:"translateY(118%)"},SU],[en+.45,{transform:"none"}],...(sale?[[sale,{transform:"none"},EN],[sale+.22,{transform:"translateY(-118%)"}]]:[])]);return m};
  // capa de D segundos; tocándola se saltea. fin() corre una sola vez, termine sola o la salteen
  function capa(D,fin,cls=""){
    document.querySelectorAll(".anx").forEach(x=>x.cierra?x.cierra(true):x.remove());
    const o=document.createElement("div");o.className="anx "+cls;o.bajo=[];let ya=false; // bajo: lo que se mueve en la pantalla de abajo; al cerrar vuelve a su lugar
    o.cierra=corte=>{if(ya)return;ya=true;clearTimeout(t);o.bajo.forEach(a=>a.cancel());if(corte)o.animate([{opacity:1},{opacity:0}],{duration:180,fill:"forwards"}).onfinish=()=>o.remove();else o.remove();if(fin)fin()};
    const t=setTimeout(()=>o.cierra(),D*1000);
    o.addEventListener("click",e=>{e.stopPropagation();o.cierra(true)});document.body.append(o);return o;
  }
  const imgs={};
  function precarga(u){if(u&&!imgs[u]){const i=new Image();i.src=u;imgs[u]=i}return imgs[u]}

  /* al acertar: la tapa crece, se corre, aparecen tema, artista y año, y vuelve a su carta */
  function tapa(s,p,fin){
    const u=tapaURL(s),im=u&&precarga(u),el=document.querySelector('[data-anchor="reveal"]');
    if(reduce||!im||!im.complete||!im.naturalWidth||!el||document.querySelector(".medpop,.cartel")){fin();return false}
    const D=2.75,W=innerWidth,H=innerHeight,alto=W<H*.95,Z=alto?Math.min(W*.6,H*.36):Math.min(330,H*.58,W*.32),r=el.getBoundingClientRect(),[x,y]=cen(r),k=Math.min(r.width,r.height)/Z;
    const cx=W/2,cy=H/2,qx=alto?cx:cx-Z*.77,qy=alto?cy-Z*.42:cy,o=capa(D,fin,"antapa "+(alto?"alto":"")),bg=`center/cover url("${u}")`;
    const tr=(a,b,e)=>`translate(${a-cx}px,${b-cy}px) scale(${e})`,luz=Z*2.5;
    mover(pon(o,"","","anfondo"),D,[[0,{opacity:0},IO],[.4,{opacity:1}],[2.2,{opacity:1},IO],[2.65,{opacity:0}]]);
    mover(pon(o,`position:absolute;left:${cx-luz/2}px;top:${cy-luz/2}px;width:${luz}px;height:${luz}px;border-radius:50%;background:${bg};filter:blur(70px) saturate(1.5)`),D,[[.1,{opacity:0},SU],[.7,{opacity:.26}],[2.1,{opacity:.26},IO],[2.5,{opacity:0}]]);
    mover(pon(o,`position:absolute;left:${cx-Z/2}px;top:${cy-Z/2}px;width:${Z}px;height:${Z}px;border-radius:14px;background:${bg};box-shadow:0 30px 90px rgba(0,0,0,.65)`),D,
      [[0,{transform:tr(x,y,k),opacity:0},IO],[.08,{transform:tr(x,y,k),opacity:1},IO],[.58,{transform:tr(cx,cy,1.13),opacity:1}],[.76,{transform:tr(cx,cy,1.15),opacity:1},IO],[1.2,{transform:tr(qx,qy,1),opacity:1}],[2.15,{transform:tr(qx-(alto?0:3),qy,1.015),opacity:1},IO],[2.6,{transform:tr(x,y,k),opacity:1}],[2.73,{transform:tr(x,y,k),opacity:0}]]);
    const t=pon(o,alto?`left:6vw;right:6vw;top:${qy+Z/2+22}px`:`left:${qx+Z/2+Z*.13}px;right:5vw;top:50%;transform:translateY(-50%)`,"","antx");
    renglon(t,D,"bien",`¡Bien, ${esc(p.name)}!`,.95,2.05);renglon(t,D,"ti"+(s.t.length>17?" largo":""),esc(s.t),1.01,2.07);renglon(t,D,"ar",esc(s.a),1.07,2.09);renglon(t,D,"an",s.y,1.14,2.11).style.color=dec(s);
    return true;
  }

  /* arranque: pasan los mazos elegidos (hasta seis; el número los cuenta a todos), se juntan y forman la pila de la mesa */
  function arranque(ids,fin){
    const pila=[...document.querySelectorAll(".pile .card")].pop();if(reduce||!pila){if(fin)fin();return}
    const D=3.1,W=innerWidth,H=innerHeight,r=pila.getBoundingClientRect(),[px,py]=cen(r),total=ids.length,uno=total===1,l=ids.slice();
    for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}
    const M=uno?[l[0],l[0],l[0]]:l.slice(0,6),n=M.length,o=capa(D,fin,"anarr"),w=Math.min(164,H*.25,W*.27),h=w*1.4,y0=H*.58,paso=n>1?Math.min(w*(uno?.5:1.18),(W*.9-w)/(n-1)):0,k=r.width/w,dx=px-W/2,dy=py-y0;
    mover(pon(o,"","","anfondo liso"),D,[[1.95,{opacity:1},IO],[2.5,{opacity:0}]]);
    const t=pon(o,`left:4vw;right:4vw;top:${Math.max(16,y0-h/2-Math.min(150,H*.24))}px`,"","antx centro");
    renglon(t,D,"li",uno?"A jugar con":"Se mezclan",.05,1.35);renglon(t,D,"li ve",uno?esc(mazoNombre(l[0])):`${total} mazos`,.14,1.38);
    M.forEach((id,i)=>{const q=i-(n-1)/2,X=q*paso,g=(i%2?1:-1)*(uno?2:4),e=i*.05,c=pon(o,`position:absolute;left:${W/2-w/2}px;top:${y0-h/2}px;z-index:${i+2}`,`<div class="card" style="--w:${w}px">${backOf(id)}</div>`);
      if(i===n-1){const p=pon(c,`position:absolute;inset:0`,`<div class="card" style="--w:${w}px">${pila.innerHTML}</div>`);mover(p,D,[[1.7,{opacity:0}],[2.05,{opacity:1}]])} // la de arriba termina siendo el dorso del mazo
      const f=i-n+1;
      mover(c,D,[[e,{transform:`perspective(1300px) translateX(${X+W}px) rotateY(-42deg) rotateZ(${g}deg)`},SU],[e+.72,{transform:`perspective(1300px) translateX(${X+w*.3}px) rotateY(-5deg) rotateZ(${g}deg)`}],[1.36,{transform:`perspective(1300px) translateX(${X}px) rotateY(0deg) rotateZ(${g*.6}deg)`},IO],[1.74,{transform:`perspective(1300px) translateX(${q*4}px) rotateY(0deg) rotateZ(${q*3}deg)`},IO],[2.28,{transform:`perspective(1300px) translate(${dx+f*1.5}px,${dy}px) rotateY(0deg) rotateZ(${f*1.2}deg) scale(${k})`,opacity:1}],[2.5,{transform:`perspective(1300px) translate(${dx+f}px,${dy}px) rotateY(0deg) rotateZ(${f}deg) scale(${k})`,opacity:1}],[2.62,{transform:`perspective(1300px) translate(${dx+f}px,${dy}px) rotateY(0deg) rotateZ(${f}deg) scale(${k})`,opacity:0}]])});
    document.querySelectorAll(".rail[data-pid]").forEach((e,i)=>{const s=e.getBoundingClientRect().top>H/2?1:-1;o.bajo.push(mover(e,D,[[2+i*.07,{translate:`0 ${s*160}px`,opacity:0},SU],[2.6+i*.07,{translate:"0 0",opacity:1}]]))});
  }

  /* cambio de turno: no tapa los toques; con el primer toque se va */
  function turno(p,arriba,recta){
    document.querySelectorAll(".cartel").forEach(c=>c.remove());
    const c=document.createElement("div");c.className="cartel turno "+(recta?"recta":"");c.style.setProperty("--pc",p.color);document.body.append(c);
    const b=pon(c,"",fotoXL(p),"cbox"),f=b.querySelector(".xl"),D=1.75;
    c.animate([{opacity:0},{opacity:1}],{duration:240,easing:"ease-out"});
    const cara=()=>{const e=document.querySelector(`.rail[data-pid="${p.id}"] .tag`);return e&&e.firstElementChild};
    f.animate([{transform:"scale(.35)",opacity:0},{transform:"none",opacity:1}],{duration:480,easing:SU,fill:"backwards"});
    renglon(b,D,"le",esc(arriba),.12,1.22);renglon(b,D,"no",esc(p.name),.2,1.25);
    let ido=false;const irse=()=>{if(ido)return;ido=true;clearTimeout(t);document.removeEventListener("pointerdown",irse,true);if(!c.isConnected)return;
      const d=cara();if(d){const[x,y]=cen(d.getBoundingClientRect()),r=f.getBoundingClientRect(),[a,g]=cen(r);f.animate([{transform:"none",opacity:1},{transform:`translate(${x-a}px,${y-g}px) scale(${d.offsetWidth/f.offsetWidth})`,opacity:1,offset:.9},{transform:`translate(${x-a}px,${y-g}px) scale(${d.offsetWidth/f.offsetWidth})`,opacity:0}],{duration:460,easing:IO,fill:"forwards"})}
      b.querySelectorAll(".anr").forEach(e=>e.animate([{opacity:1},{opacity:0}],{duration:200,fill:"forwards"}));
      c.animate([{backgroundColor:"rgba(5,5,8,.86)"},{backgroundColor:"rgba(5,5,8,0)"}],{duration:460,easing:IO,fill:"forwards"});c.classList.add("yendo");setTimeout(()=>c.remove(),460)};
    const t=setTimeout(irse,1300);setTimeout(()=>document.addEventListener("pointerdown",irse,{capture:true,once:true}),50);
  }

  /* cantan Hitster: el verde sale del botón, llena la pantalla y se cierra sobre quien lo cantó */
  function hitster(p,r){
    const d=document.querySelector(`.rail[data-pid="${p.id}"] .tag`),ca=d&&d.firstElementChild;if(reduce||!ca)return;
    const D=2.05,W=innerWidth,H=innerHeight,[x,y]=r&&r.width?cen(r):[W/2,H/2],[ax,ay]=cen(ca.getBoundingClientRect()),R=Math.hypot(W,H),o=capa(D,null,"anhit"),cl=(t,a,b)=>({clipPath:`circle(${t}px at ${a}px ${b}px)`});
    mover(o,D,[[0,cl(0,x,y)],[.02,cl(r?r.width/2:10,x,y),IO],[.42,cl(R,x,y)],[1.45,cl(R,ax,ay),IO],[1.88,cl(ca.offsetWidth*.75,ax,ay)],[2.03,cl(0,ax,ay)]]);
    const z=Math.max(W,H)*.8;mover(pon(o,`position:absolute;left:${W/2-z/2}px;top:${H/2-z/2}px;width:${z}px;height:${z}px;border-radius:50%;border:${z*.105}px solid rgba(0,0,0,.07)`),D,[[.1,{transform:"scale(.3)"},SU],[1.6,{transform:"scale(1.25)"}]]);
    const b=pon(o,"",fotoXL(p),"cbox"),f=b.querySelector(".xl");renglon(b,D,"hi","¡Hitster!",.3,1.35);renglon(b,D,"hs",`${esc(p.name)} no está de acuerdo`,.4,1.37);
    const[fx,fy]=cen(f.getBoundingClientRect());mover(f,D,[[.2,{transform:"translateY(30px) scale(0)"},SU],[.6,{transform:"none"}],[1.42,{transform:"none"},IO],[1.88,{transform:`translate(${ax-fx}px,${ay-fy}px) scale(${ca.offsetWidth/f.offsetWidth})`}]]);
  }

  /* final: las cartas de quien ganó, de la más vieja a la más nueva, se juntan y de ahí sale su foto */
  function final(p,fin){
    const av=document.querySelector(".fxl"),n=p.timeline.length;if(reduce||!av||n<2){fin();return}
    const D=3.9,W=innerWidth,H=innerHeight,[ax,ay]=cen(av.getBoundingClientRect()),o=capa(D,fin,"anfin");
    // en una sola fila si se leen; si no entran (celular), en renglones derechos que se leen como un texto
    let filas=1,w=Math.min(124,H*.23,W*.9/(n*1.06));if(w<72){filas=Math.ceil(n/(W<H?4:8));w=Math.min(96,W*.88/(Math.ceil(n/filas)*1.1),H*.6/(filas*1.52))}
    const cols=Math.ceil(n/filas),h=w*1.4,paso=w*(filas>1?1.1:1.06),y0=H*.56;
    // detrás de las cartas se ve la mesa donde jugaron, con luz del color de quien ganó; la pantalla del final aparece después
    o.style.setProperty("--pc",p.color);mover(pon(o,"","","anfondo mesa"),D,[[0,{opacity:0},SU],[.4,{opacity:1}],[2.7,{opacity:1},IO],[3.15,{opacity:0}]]);
    o.bajo.push(mover($app,D,[[0,{opacity:0}],[2.65,{opacity:0},IO],[3.1,{opacity:1}]]));
    const t=pon(o,`left:4vw;right:4vw;top:${Math.max(12,y0-filas*h*1.09/2-Math.min(130,H*.24))}px`,"","antx centro");
    renglon(t,D,"li",`Las ${n} cartas de <span style="color:color-mix(in srgb,${p.color} 55%,#fff)">${esc(p.name)}</span>`,.1,2);renglon(t,D,"sub",`de ${song(p.timeline[0]).y} a ${song(p.timeline[n-1]).y}`,.2,2.02);
    p.timeline.forEach((id,i)=>{
      const f=Math.floor(i/cols),en=Math.min(cols,n-f*cols),q=i%cols-(en-1)/2,u=filas>1?0:q/((cols-1)/2||1),X=q*paso,Y=(f-(filas-1)/2)*h*1.09+u*u*h*.2,g=u*7,e=.1+i*Math.min(.075,.8/n),m=(i-(n-1)/2)/((n-1)/2);
      const c=pon(o,`position:absolute;left:${W/2-w/2}px;top:${y0-h/2}px;z-index:${i+2}`,`<div class="card" style="--w:${w}px">${front(id)}</div>`),dx=ax-W/2,dy=ay-y0;
      mover(c,D,[[e,{transform:`translate(${X}px,${H*.7}px) rotate(${g+8}deg) scale(1.15)`},SU],[e+.62,{transform:`translate(${X}px,${Y}px) rotate(${g}deg) scale(1)`}],[2.02,{transform:`translate(${X}px,${Y-6}px) rotate(${g}deg) scale(1)`},IO],[2.5,{transform:`translate(${m*w*.45}px,${m*m*8}px) rotate(${m*16}deg) scale(1)`},IO],[2.95,{transform:`translate(${dx}px,${dy}px) rotate(${m*30}deg) scale(.45)`,opacity:1}],[3.03,{transform:`translate(${dx}px,${dy}px) rotate(${m*30}deg) scale(.4)`,opacity:0}]])});
    o.bajo.push(mover(av,D,[[2.8,{scale:.15,opacity:0},SU],[2.88,{scale:.3,opacity:1},SU],[3.5,{scale:1,opacity:1}]]));
    document.querySelectorAll(".fhero>:not(.fxl)").forEach((e,i)=>o.bajo.push(mover(e,D,[[3.05+i*.07,{translate:"0 30px",opacity:0},SU],[3.5+i*.07,{translate:"0 0",opacity:1}]])));
  }
  return{precarga,tapa,arranque,turno,hitster,final};
})();
