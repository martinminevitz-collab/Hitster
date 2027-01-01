/* El nombre de quien juega, adentro de cada fondo: hecho con algo del lugar (estrellas en la Luna, burbujas en el mar, neón en el jazz…).
   Se dibuja una sola vez por turno en una hoja aparte; después solo respira la luz, así no pesa. La Bombonera y el Super Bowl ya tienen el suyo.
   x, y: centro, en las medidas de los fondos (1600 × 900); w, h: lo que ocupa como mucho */
const Letrero=(()=>{
  // el azar arranca igual en cada dibujo: así la madera o la arena no cambian cuando cambia el texto
  let sem=1;const R=()=>{sem=sem+0x6D2B79F5|0;let t=Math.imul(sem^sem>>>15,1|sem);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},PI=Math.PI,T="Figtree,sans-serif",B='"Bebas Neue",Figtree,sans-serif',S="Bitter,serif";
  let arriba=null;const rot=x=>arriba||x; // en el último minuto del año, el renglón de arriba dice "PARA 2027"
  const claro=(q,c,k)=>{q.fillStyle=c;const h=q.fillStyle,n=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return n.map(v=>Math.round(v+(255-v)*k)).join(",")};
  const entra=(q,x,w,max,f)=>{let s=max+2;do{s-=2;q.font=f(s)}while(s>12&&q.measureText(x).width>w);return s};
  // puntos repartidos adentro de las letras
  function puntos(x,w,h,paso,f,azar=0){const c=document.createElement("canvas");c.width=w;c.height=h;const q=c.getContext("2d",{willReadFrequently:true});entra(q,x,w-paso*2,h,f);q.textAlign="center";q.textBaseline="middle";q.fillText(x,w/2,h/2);const D=q.getImageData(0,0,w,h).data,P=[];
    for(let b=paso/2;b<h;b+=paso)for(let a=paso/2;a<w;a+=paso){const u=a+(R()-.5)*paso*azar,v=b+(R()-.5)*paso*azar,i=(Math.floor(v)*w+Math.floor(u))*4+3;if(D[i]>110)P.push([u,v])}return P}
  const luz=(q,x,y,r,c,a)=>{const l=q.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,`rgba(${c},${a})`);l.addColorStop(.3,`rgba(${c},${a*.35})`);l.addColorStop(1,`rgba(${c},0)`);q.fillStyle=l;q.fillRect(x-r,y-r,r*2,r*2)};
  const chico=(q,x,X,Y,s,c,f=T,p=800)=>{q.font=`${p} ${s}px ${f}`;q.letterSpacing=s*.18+"px";q.textAlign="center";q.textBaseline="middle";q.fillStyle=c;q.fillText(x,X,Y);q.letterSpacing="0px"};
  const neon=(q,x,X,Y,w,max,c,f)=>{entra(q,x,w,max,f);q.textAlign="center";q.textBaseline="middle";q.lineJoin="round";q.save();q.shadowColor=`rgb(${c})`;for(const[b,l,a]of[[38,5,.5],[16,4,.8],[5,3,1]]){q.shadowBlur=b;q.lineWidth=l;q.strokeStyle=`rgba(${c},${a})`;q.strokeText(x,X,Y)}q.restore();q.lineWidth=1.5;q.strokeStyle="rgba(255,250,245,.95)";q.strokeText(x,X,Y)};
  const foquitos=(q,w,h,x,o)=>{for(const[a,b]of puntos(x,w,h,o.paso,o.f,o.azar||0)){const c=o.c(a,b);luz(q,a,b,o.r*(3.6+R()),c,.8);q.fillStyle=`rgba(${c.split(",").map(v=>Math.round(+v+(255-v)*.55)).join()},${.85+R()*.15})`;q.beginPath();q.arc(a,b,o.r*(.6+R()*.4),0,7);q.fill()}};
  // dos cadenas que bajan desde lo oscuro
  const cadenas=(q,xs,y0,y1)=>{for(const x of xs)for(const[c,w,d]of[["18,11,6",3.4,0],["176,138,74",1.6,1]]){const l=q.createLinearGradient(0,y0,0,y0+50);l.addColorStop(0,`rgba(${c},0)`);l.addColorStop(1,`rgba(${c},1)`);q.strokeStyle=l;q.lineWidth=w;q.setLineDash(d?[4,2.4]:[]);q.beginPath();q.moveTo(x,y0);q.lineTo(x,y1);q.stroke()}q.setLineDash([])};
  const M='"Segoe Print","Bradley Hand","Chalkboard SE","Marker Felt",cursive',hoja=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return[c,c.getContext("2d")]};
  // una tabla de madera vieja: contorno desparejo, vetas, nudos y rajaduras
  function tabla(q,x,y,w,h,[a,b,c],roto=1.5){const p=new Path2D(),N=26;for(let i=0;i<=N;i++)p[i?"lineTo":"moveTo"](x+w*i/N,y+(R()-.5)*roto);for(let i=0;i<=8;i++)p.lineTo(x+w-R()*roto*(i%8?2.4:1),y+h*i/8);for(let i=N;i>=0;i--)p.lineTo(x+w*i/N,y+h+(R()-.5)*roto);for(let i=8;i>=0;i--)p.lineTo(x+R()*roto*(i%8?2.4:1),y+h*i/8);p.closePath();
    const l=q.createLinearGradient(0,y,0,y+h);l.addColorStop(0,a);l.addColorStop(.5,b);l.addColorStop(1,c);q.fillStyle=l;q.fill(p);q.shadowColor="transparent";q.save();q.clip(p);
    const nudos=[...Array(Math.round(w/110))].map(()=>[x+R()*w,y+h*(.15+R()*.7),3+R()*4]);
    for(let i=0;i<h*1.1;i++){const Y=y+R()*h,f=R()*9,am=R()*1.6;q.strokeStyle=R()<.68?`rgba(20,10,4,${.06+R()*.2})`:`rgba(255,225,180,${.03+R()*.08})`;q.lineWidth=.4+R()*.9;q.beginPath();for(let X=x+(R()<.4?R()*w*.5:0),e=x+w*(R()<.4?.5+R()*.5:1);X<=e;X+=7){let d=0;for(const[nx,ny,nr]of nudos)d+=(Y>ny?1:-1)*nr*1.3*Math.exp(-(((X-nx)/(nr*3.2))**2+((Y-ny)/(nr*2.2))**2));q.lineTo(X,Y+Math.sin(X*.025+f)*am+d)}q.stroke()}
    for(const[nx,ny,nr]of nudos)for(let i=3;i>0;i--){q.fillStyle="rgba(18,9,4,.24)";q.beginPath();q.ellipse(nx,ny,nr*i*.5,nr*i*.32,0,0,7);q.fill()}
    q.fillStyle="rgba(255,235,200,.22)";q.fillRect(x,y,w,1.4);q.fillStyle="rgba(0,0,0,.4)";q.fillRect(x,y+h-2.4,w,2.4);q.restore();return p}
  // letras talladas: el hueco oscuro y el filo de abajo con luz
  const tallado=(q,x,X,Y,luz="rgba(255,225,175,.4)",hueco="rgba(24,11,4,.9)")=>{q.textAlign="center";q.textBaseline="middle";q.fillStyle=luz;q.fillText(x,X+.8,Y+1.5);q.fillStyle=hueco;q.fillText(x,X,Y)};
  const manchas=(q,w,h,n,c,a,t=2)=>{for(let i=0;i<n;i++){q.fillStyle=`rgba(${c},${R()*a})`;const s=R()*t*1.8;q.fillRect(R()*w,R()*h,s,s*(.6+R()*.6))}};
  // imágenes que usa un cartel: si todavía no llegaron, se vuelve a dibujar cuando están
  const IM={},imagen=u=>{let i=IM[u];if(!i){i=IM[u]=new Image();i.onload=()=>{puesto="";poner()};i.src=u}return i.complete&&i.naturalWidth?i:null};
  const laFoto=()=>{const m=/url\("?([^")]+)/.exec(getComputedStyle(document.getElementById("mesa-fx")).backgroundImage);return m?imagen(m[1]):null};
  // una hoja plana puesta sobre una pared de la foto: las cuatro esquinas (izq. arriba, der. arriba, der. abajo, izq. abajo)
  function pared(q,c,[a,b,d,e]){const N=Math.ceil((b[0]-a[0])*2.5),s=c.width/N;for(let i=0;i<N;i++){const u=i/N,y0=a[1]+(b[1]-a[1])*u,y1=e[1]+(d[1]-e[1])*u,x=a[0]+(b[0]-a[0])*u;q.drawImage(c,i*s,0,s,c.height,x,y0,(b[0]-a[0])/N+.35,y1-y0)}}
  // promedio de los vecinos, tres pasadas: queda como un desenfoque
  function suave(A,W,H,r){r=Math.max(1,Math.round(r));let a=A,b=new Float32Array(W*H);const n=2*r+1;for(let p=0;p<3;p++){for(let y=0;y<H;y++){let s=0;const o=y*W;for(let x=-r;x<=r;x++)s+=a[o+Math.max(0,Math.min(W-1,x))];for(let x=0;x<W;x++){b[o+x]=s/n;s+=a[o+Math.min(W-1,x+r+1)]-a[o+Math.max(0,x-r)]}}const c=new Float32Array(W*H);for(let x=0;x<W;x++){let s=0;for(let y=-r;y<=r;y++)s+=b[Math.max(0,Math.min(H-1,y))*W+x];for(let y=0;y<H;y++){c[y*W+x]=s/n;s+=b[Math.min(H-1,y+r+1)*W+x]-b[Math.max(0,y-r)*W+x]}}a=c}return a}
  /* hunde unas letras en la foto misma: no se pinta nada encima, se oscurece o se aclara cada punto de la arena (o la piedra) según cómo le daría la luz.
     dib = las letras en blanco; donde = [x, y] del centro en el fondo; luz = de dónde viene; o.hondo, o.borde, o.sombra, o.brillo, o.tinte, o.ruido */
  function hundido(q,w,h,dib,donde,o){const f=laFoto();if(!f)return;const s=q.canvas.width/w,W=q.canvas.width,H=q.canvas.height,[m,g]=hoja(W,H);g.scale(s,s);dib(g);
    const A=g.getImageData(0,0,W,H).data,[p,b]=hoja(W,H),e=f.naturalWidth/1600,[X,Y]=donde;b.drawImage(f,(X-w/2)*e,(Y-h/2+300)*e,w*e,h*e,0,0,W,H);const I=b.getImageData(0,0,W,H),D=I.data;
    // grumos: el borde de las letras no queda parejo
    const c=Math.max(2,o.grumo*s),nw=Math.ceil(W/c)+2,N=Array.from({length:nw*(Math.ceil(H/c)+2)},()=>R()-.5),gr=(x,y)=>{const u=x/c,v=y/c,i=u|0,j=v|0,a=u-i,d=v-j,k=j*nw+i;return(N[k]*(1-a)+N[k+1]*a)*(1-d)+(N[k+nw]*(1-a)+N[k+nw+1]*a)*d};
    const M=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const d=gr(x,y)*o.ruido*s*2,u=Math.max(0,Math.min(W-1,Math.round(x+d))),v=Math.max(0,Math.min(H-1,Math.round(y-d*.6)));M[y*W+x]=A[(v*W+u)*4+3]/255}
    const n=suave(M,W,H,o.hondo*s/2),a=suave(M,W,H,o.borde*s/2),Z=new Float32Array(W*H);for(let i=0;i<W*H;i++)Z[i]=a[i]*o.monte-n[i]+gr(i%W,i/W|0)*.16*a[i];
    const[lx,ly]=o.luz,K=o.fuerza*o.hondo*s/2;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,j=i*4,sx=Z[y*W+Math.min(W-1,x+1)]-Z[y*W+Math.max(0,x-1)],sy=Z[Math.min(H-1,y+1)*W+x]-Z[Math.max(0,y-1)*W+x];
      let k=1-(sx*lx+sy*ly)*K-n[i]*o.sombra+(o.claro||0)*M[i];k=Math.max(o.min,Math.min(o.brillo,k));
      if(k<1){D[j]=D[j+1]=D[j+2]=0;D[j+3]=(1-k)*255}else{for(let z=0;z<3;z++)D[j+z]=Math.min(255,D[j+z]*o.brillo*o.tinte[z]+(o.suma||4));D[j+3]=Math.min(1,(k-1)/(o.brillo-1))*255}}
    b.putImageData(I,0,0);q.save();q.setTransform(1,0,0,1,0,0);q.drawImage(p,0,0);q.restore()}
  // un nombre escrito con el dedo en el suelo, acostado en perspectiva
  const enElSuelo=(q,w,h,n,p,o)=>hundido(q,w,h,g=>{const[c,k]=hoja(w*2,h*4);k.scale(2,2);const z=entra(k,n,w-56,88,s=>`700 ${s}px ${M}`);k.textAlign="center";k.textBaseline="middle";k.lineJoin=k.lineCap="round";k.lineWidth=z*.07;const an=[...n].map(l=>k.measureText(l).width);let x=(w-an.reduce((a,b)=>a+b,0))/2;[...n].forEach((l,i)=>{k.save();k.translate(x+an[i]/2,h+(R()-.5)*7);k.rotate((R()-.5)*.1);k.strokeText(l,0,0);k.fillText(l,0,0);k.restore();x+=an[i]});for(let y=0;y<h;y+=.5){const v=y/h,f=.86+.14*v;g.drawImage(c,0,(.18+v*.64)*h*4,w*2,h*4*.64*.5/h,w*(1-f)/2,y,w*f,.8)}},p,o);
  // letras gruesas de piedra que sobresalen, con la luz violeta de arriba a la izquierda
  function relieve(q,w,h,n,ancho,max){const s=entra(q,n,ancho,max,z=>`900 ${z}px "Arial Black",Impact,${T}`),x=w/2,y=h*.52,t=q.getTransform().a;q.textAlign="center";q.textBaseline="middle";q.save();q.shadowColor="rgba(0,0,10,.9)";q.shadowBlur=9*t;q.shadowOffsetX=4*t;q.shadowOffsetY=7*t;q.fillStyle="#120d24";q.fillText(n,x+3,y+5);q.restore();
    for(let i=7;i>0;i--){q.fillStyle=`rgb(${62-i*4},${48-i*3},${104-i*6})`;q.fillText(n,x+i*.55,y+i)}
    const[c,g]=hoja(w*t,h*t);g.scale(t,t);g.font=q.font;g.textAlign="center";g.textBaseline="middle";const l=g.createLinearGradient(0,y-s*.4,0,y+s*.4);l.addColorStop(0,"#eee4ff");l.addColorStop(1,"#a893e6");g.fillStyle=l;g.fillText(n,x,y);g.globalCompositeOperation="source-atop";manchas(g,w,h,1100,"40,28,80",.2,1.3);q.drawImage(c,0,0,w,h)}
  /*BOL*/// la cara del cartel de la boletería; enFoto: la chapa ya está en la foto, solo se pintan las letras
  function boleteria(q,w,h,n,enFoto){if(!enFoto){const l=q.createRadialGradient(w/2,0,4,w/2,h*.3,w*.6);l.addColorStop(0,"#fffdf0");l.addColorStop(1,"#a9b6c4");q.fillStyle=l;q.beginPath();q.moveTo(0,h*.2);q.quadraticCurveTo(w/2,-h*.12,w,h*.2);q.lineTo(w,h);q.lineTo(0,h);q.fill()}
    q.textAlign="center";q.textBaseline="middle";const a=rot("BOLETERÍA"),z=entra(q,a,w*.74,h*.25,s=>`900 ${s}px ${S}`);q.font=`900 ${z}px ${S}`;const L=[...a],an=L.map(x=>q.measureText(x).width),t=an.reduce((x,y)=>x+y,0);let x=(w-t)/2;
    L.forEach((c,i)=>{const X=x+an[i]/2,u=(X-w/2)/(w/2);x+=an[i];q.save();q.translate(X,h*(.25+.07*u*u));q.rotate(u*.13);q.fillStyle="#b5301f";q.fillText(c,0,0);q.restore()});
    const g=q.createLinearGradient(0,h*.44,0,h*.92);g.addColorStop(0,"#2f7fc0");g.addColorStop(1,"#1c4f8c");q.fillStyle=g;q.fillRect(w*.06,h*.45,w*.88,h*.46);q.strokeStyle="rgba(255,255,255,.75)";q.lineWidth=h*.012;q.strokeRect(w*.085,h*.485,w*.83,h*.39);
    entra(q,n,w*.76,h*.33,s=>`800 ${s}px ${T}`);q.fillStyle="#fbf7e6";q.fillText(n,w/2,h*.69);
    // el foco de arriba lava los colores, como en la foto
    q.globalCompositeOperation="source-atop";luz(q,w*.5,h*.02,h*.95,"255,253,235",.62)}/*/BOL*/
  const E={
    recital:{x:800,y:268,w:330,h:112,a:"pantalla",d(q,w,h,n,c){q.fillStyle="#07060d";q.fillRect(0,0,w,h);q.strokeStyle="#1d1a28";q.lineWidth=5;q.strokeRect(2.5,2.5,w-5,h-5);const C=claro(q,c,.45),P=(x,W,H,p,X,Y,k)=>{for(const[a,b]of puntos(x,W,H,p,s=>`800 ${s}px ${T}`)){q.fillStyle=`rgba(${k},${.8+R()*.2})`;q.fillRect(X+a-p*.36,Y+b-p*.36,p*.72,p*.72)}};P(rot("EN VIVO"),120,18,2,w/2-60,12,"255,90,110");P(n,w-24,58,3,12,38,C);q.globalCompositeOperation="lighter";luz(q,w/2,h*.6,w*.5,C,.16)}},
    boliche:{x:800,y:285,w:420,h:120,a:"neon",d(q,w,h,n,c){chico(q,rot("EN LA PISTA"),w/2,20,17,"rgba(255,190,240,.9)");neon(q,n,w/2,h*.6,w-60,72,claro(q,c,.3),s=>`${s}px ${B}`)}},
    jazz:{x:800,y:275,w:420,h:130,a:"neon",d(q,w,h,n){neon(q,rot("ESTA NOCHE"),w/2,22,w-200,22,"90,190,255",s=>`700 ${s}px ${S}`);neon(q,n,w/2,h*.62,w-50,64,"255,110,60",s=>`italic 700 ${s}px ${S}`)}},
    bar:{x:800,y:300,w:400,h:96,a:"quieto",d(q,w,h,n){const l=q.createLinearGradient(0,20,0,h);l.addColorStop(0,"#fbe6a4");l.addColorStop(.45,"#d59d3c");l.addColorStop(.55,"#f6d98a");l.addColorStop(1,"#9c6a20");q.shadowColor="rgba(0,0,0,.85)";q.shadowBlur=6;q.shadowOffsetY=2;chico(q,rot("MESA RESERVADA"),w/2,14,14,"#e9c777",S,700);entra(q,n,w-120,52,s=>`italic 800 ${s}px ${S}`);q.textAlign="center";q.textBaseline="middle";q.fillStyle=l;q.fillText(n,w/2,h*.55);
      q.strokeStyle="#d8a648";q.lineWidth=2;for(const d of[-1,1]){q.save();q.translate(w/2,h*.88);q.scale(d,1);q.beginPath();q.moveTo(6,0);q.bezierCurveTo(50,-12,70,12,118,0);q.bezierCurveTo(132,-5,126,-14,117,-9);q.stroke();q.beginPath();q.arc(0,0,3,0,7);q.fillStyle="#e2b455";q.fill();q.restore()}}},
    tren:{x:800,y:66,w:330,h:74,a:"quieto",d(q,w,h,n){const l=q.createLinearGradient(0,0,w*.4,h);l.addColorStop(0,"#6d4a1c");l.addColorStop(.35,"#d3a45a");l.addColorStop(.5,"#f0cf8b");l.addColorStop(.7,"#b07f38");l.addColorStop(1,"#5f3f17");q.shadowColor="rgba(0,0,0,.8)";q.shadowBlur=8;q.fillStyle=l;q.beginPath();q.roundRect(8,6,w-16,h-14,7);q.fill();q.shadowBlur=0;q.strokeStyle="rgba(50,28,6,.7)";q.lineWidth=1.5;q.strokeRect(15,12,w-30,h-26);for(const x of[21,w-21])for(const y of[18,h-20]){q.fillStyle="#4a2f0e";q.beginPath();q.arc(x,y,2.2,0,7);q.fill()}
      const g=(x,Y,f)=>{q.font=f;q.textAlign="center";q.textBaseline="middle";q.fillStyle="rgba(255,235,185,.6)";q.fillText(x,w/2,Y+1);q.fillStyle="#2c1804";q.fillText(x,w/2,Y)};g(rot("RESERVADO"),21,`800 11px ${S}`);const s=entra(q,n,w-70,30,s=>`800 ${s}px ${S}`);g(n,43,`800 ${s}px ${S}`)}},
    mar:{suelo:598,lado:[[1300,790]],fijo:[[640,660],[640,640],[590,640],[760,642]],zona:[14,18,302,82],w:330,h:140,a:"quieto",d(q,w,h,n){
      // el tablón con el nombre, caído del barco y medio enterrado
      q.save();q.translate(w/2+4,h-46);q.scale(1,.1);const l=q.createRadialGradient(8,0,10,8,0,w*.5);l.addColorStop(0,"rgba(0,8,12,.85)");l.addColorStop(.7,"rgba(0,8,12,.5)");l.addColorStop(1,"rgba(0,8,12,0)");q.fillStyle=l;q.fillRect(-w,-w,w*2,w*2);q.restore();
      const[c,g]=hoja(q.canvas.width,q.canvas.height),z=q.canvas.width/w;g.scale(z,z);g.save();g.translate(w/2,h*.47);g.rotate(-.075);const p=tabla(g,-148,-38,296,80,["#54482f","#3a321f","#17170f"],4);
      g.save();g.clip(p);g.fillStyle="rgba(3,10,10,.8)";g.fillRect(-150,1,300,2.2);entra(g,n,232,60,s=>`800 ${s}px ${S}`);tallado(g,n,0,-1,"rgba(150,190,175,.35)","rgba(5,14,13,.75)");g.globalAlpha=.86;g.fillStyle="#dfe0c4";g.fillText(n,0,-1);g.globalAlpha=1;
      // la pintura saltada, algas y percebes
      g.save();g.translate(-150,-40);manchas(g,300,84,520,"26,38,30",.75,2.1);manchas(g,300,84,150,"12,28,24",.6,3);for(let i=0;i<70;i++){const e=R()<.5?R()*46:300-R()*46;g.fillStyle=`rgba(${60+R()*40|0},${95+R()*40|0},${62+R()*25|0},${.2+R()*.35})`;g.beginPath();g.ellipse(e,R()*84,2+R()*6,1.5+R()*3,R()*3,0,7);g.fill()}g.restore();g.restore();
      for(const[X,Y]of[[-134,-24],[134,-24]]){g.fillStyle="#1b1712";g.beginPath();g.arc(X,Y,3.4,0,7);g.fill();g.fillStyle="rgba(150,95,55,.6)";g.beginPath();g.arc(X-.8,Y-.8,1.9,0,7);g.fill()}
      for(let i=0;i<13;i++){const X=i%3?-146+R()*34:112+R()*30,Y=14+R()*9,r=2+R()*2.6;g.fillStyle="#6f7566";g.beginPath();g.arc(X,Y,r,0,7);g.fill();g.fillStyle="#17211f";g.beginPath();g.arc(X,Y-.4,r*.42,0,7);g.fill()}g.restore();
      // el agua: más azul y apagado, como el barco
      g.globalCompositeOperation="source-atop";g.fillStyle="rgba(3,40,54,.3)";g.fillRect(0,0,w,h);const a=g.createLinearGradient(0,0,0,h);a.addColorStop(0,"rgba(90,170,185,.1)");a.addColorStop(.3,"rgba(60,120,130,0)");a.addColorStop(.75,"rgba(0,8,14,.6)");g.fillStyle=a;g.fillRect(0,0,w,h);
      // la arena tapa el borde de abajo
      g.globalCompositeOperation="destination-out";g.filter="blur(1.5px)";g.beginPath();g.moveTo(-9,h+9);for(let X=-9;X<=w+9;X+=7)g.lineTo(X,h-47+Math.sin(X*.021+2)*5+Math.sin(X*.09)*1.6);g.lineTo(w+9,h+9);g.fill();q.drawImage(c,0,0,w,h)}},
    /*E-NF*/
    // el cartel de la estación: la chapa es la de la foto (subte-cartel.webp, 1000 x 155) y cuelga del techo de dos caños
    subte:{x:800,y:236,w:520,h:216,zona:[10,110,500,86],a:"quieto",d(q,w,h,n){const f=imagen("fondos/subte-cartel.webp?v=1");if(!f)return;const X=14,W=w-28,A=W*.155,Y=h-A-26;
      for(const x of[X+70,w-X-74]){const l=q.createLinearGradient(0,0,0,Y);l.addColorStop(0,"rgba(8,7,16,0)");l.addColorStop(.5,"rgba(9,8,17,.95)");l.addColorStop(1,"#0c0b14");q.fillStyle=l;q.fillRect(x,0,4,Y+3);const m=q.createLinearGradient(0,Y*.3,0,Y);m.addColorStop(0,"rgba(120,115,150,0)");m.addColorStop(1,"rgba(150,145,180,.4)");q.fillStyle=m;q.fillRect(x+3,0,1,Y+2)}
      q.drawImage(f,X,Y,W,A);
      // las letras: vinilo blanco, con el mismo desenfoque y grano que la foto
      const[c,g]=hoja(W*2,A*2);g.scale(2,2);entra(g,n,W-60,A*.6,s=>`700 ${s}px ${T}`);g.textAlign="center";g.textBaseline="middle";const l=g.createLinearGradient(0,A*.2,0,A*.8);l.addColorStop(0,"#efe9f3");l.addColorStop(1,"#cfc6d8");g.fillStyle=l;g.fillText(n,W/2,A*.545);g.globalCompositeOperation="source-atop";manchas(g,W,A,1500,"40,10,50",.14,.7);
      q.save();q.filter="blur(.5px)";q.drawImage(c,X,Y,W,A);q.restore();
      // el tubo del techo le pega de arriba
      q.globalCompositeOperation="source-atop";luz(q,w*.3,Y-4,120,"225,205,255",.42)}},
    // el mismo cartel de la boletería, para cuando la de la foto no se ve (celular)
    parque:{x:800,y:250,w:330,h:124,a:"quieto",d(q,w,h,n){q.save();q.shadowColor="rgba(0,0,0,.8)";q.shadowBlur=10;q.fillStyle="#8d2b24";q.beginPath();q.moveTo(14,30);q.quadraticCurveTo(w/2,-6,w-14,30);q.lineTo(w-14,h-10);q.lineTo(14,h-10);q.fill();q.restore();q.save();q.translate(18,8);boleteria(q,w-36,h-22,n);q.restore()}},/*/E-NF*/
    /*E-ND*/// el nombre proyectado en la pared del fondo de la pasarela
    desfile:{x:800,y:252,w:740,h:150,a:"quieto",d(q,w,h,n){const[c,g]=hoja(w*2,h*2);g.scale(2,2);g.letterSpacing="13px";entra(g,n,w-70,122,s=>`400 ${s}px "Bodoni MT",Didot,"Bodoni 72",Bitter,serif`);g.textAlign="center";g.textBaseline="middle";const l=g.createLinearGradient(0,0,w,0);l.addColorStop(0,"#bfe9dc");l.addColorStop(.5,"#ecfff8");l.addColorStop(1,"#bfe9dc");g.fillStyle=l;g.fillText(n,w/2+6,h/2+3);
      for(const[b,a]of[[20,.5],[8,.4],[.9,.86]]){q.filter=`blur(${b*q.getTransform().a}px)`;q.globalAlpha=a;q.drawImage(c,0,0,w,h)}q.filter="none";q.globalAlpha=1}},
    // la placa entera, para cuando la de la foto no se ve (celular)
    ciber:{x:800,y:252,w:400,h:124,a:"quieto",d(q,w,h,n){const f=imagen("fondos/ciber-foto.jpg?v=1");if(!f)return;const X=12,Y=22,A=w-24,H=h-34;
      for(const x of[X+52,w-X-56]){q.strokeStyle="#0c0a14";q.lineWidth=3;q.beginPath();q.moveTo(x,0);q.lineTo(x,Y+3);q.stroke();q.strokeStyle="rgba(190,175,235,.75)";q.lineWidth=1.2;q.setLineDash([3,2]);q.beginPath();q.moveTo(x-.5,0);q.lineTo(x-.5,Y+2);q.stroke();q.setLineDash([]);q.fillStyle="#cfc3f2";q.fillRect(x-4,Y-3,8,5)}
      q.save();q.shadowColor="rgba(0,0,0,.85)";q.shadowBlur=14;q.shadowOffsetY=6;q.fillStyle="#2c2548";q.fillRect(X+1,Y+1,A-2,H-2);q.restore();
      // la piedra es la de la placa de la foto
      q.drawImage(f,602*1.25,508*1.25,420*1.25,130*1.25,X,Y,A,H);let l=q.createLinearGradient(0,Y,0,Y+H);l.addColorStop(0,"rgba(220,205,255,.5)");l.addColorStop(.03,"rgba(200,180,255,.1)");l.addColorStop(.6,"rgba(0,0,0,0)");l.addColorStop(1,"rgba(0,0,8,.5)");q.fillStyle=l;q.fillRect(X,Y,A,H);
      q.save();q.translate(0,Y-h*.52+H*.5);relieve(q,w,h,n,A-46,56);q.restore()}},/*/E-ND*/
    /*E-TRES*/// vidrio negro con letras doradas, colgado del arco de la farmacia
    farmacia:{x:800,y:252,w:400,h:392,mh:.2,a:"quieto",d(q,w,h,n){const X=10,Y=120,A=w-20,H=152;cadenas(q,[X+50,X+A-50],Y-62,Y+4);q.save();q.shadowColor="rgba(0,0,0,.85)";q.shadowBlur=34;q.shadowOffsetY=14;const m=q.createLinearGradient(0,Y,0,Y+H);m.addColorStop(0,"#7a4522");m.addColorStop(.5,"#4f2913");m.addColorStop(1,"#2c1509");q.fillStyle=m;q.beginPath();q.roundRect(X,Y,A,H,5);q.fill();q.restore();q.strokeStyle="rgba(255,200,130,.35)";q.lineWidth=1;q.strokeRect(X+1.5,Y+1.5,A-3,H-3);
      const v=q.createLinearGradient(X,Y,X+A,Y+H);v.addColorStop(0,"#15211c");v.addColorStop(.5,"#0a120f");v.addColorStop(1,"#121b17");q.fillStyle=v;q.fillRect(X+13,Y+13,A-26,H-26);q.strokeStyle="#c99a4a";q.lineWidth=1.6;q.strokeRect(X+19,Y+19,A-38,H-38);
      const oro=(y,s)=>{const l=q.createLinearGradient(0,y-s/2,0,y+s/2);l.addColorStop(0,"#fff0b8");l.addColorStop(.45,"#e0b050");l.addColorStop(.55,"#a87423");l.addColorStop(1,"#f0cf80");return l};
      q.textAlign="center";q.textBaseline="middle";q.letterSpacing="8px";entra(q,rot("FARMACIA"),A-70,23,s=>`700 ${s}px ${S}`);q.fillStyle=oro(Y+41,20);q.fillText(rot("FARMACIA"),w/2+4,Y+42);q.letterSpacing="1px";const s=entra(q,n,A-64,64,z=>`800 ${z}px ${S}`);q.fillStyle="rgba(0,0,0,.8)";q.fillText(n,w/2+2,Y+96);q.fillStyle=oro(Y+93,s*.8);q.fillText(n,w/2,Y+93);q.letterSpacing="0px";
      q.fillStyle="rgba(255,255,255,.05)";q.beginPath();q.moveTo(X+13,Y+13);q.lineTo(X+150,Y+13);q.lineTo(X+80,Y+H-13);q.lineTo(X+13,Y+H-13);q.fill()}},
    // un cartel de madera hecho con el piso de la misma foto
    biblioteca:{x:800,y:252,w:450,h:392,mh:.19,a:"quieto",d(q,w,h,n){const X=10,Y=126,A=w-20,H=140;cadenas(q,[X+46,X+A-46],Y-124,Y+4);q.save();q.shadowColor="rgba(0,0,0,.9)";q.shadowBlur=34;q.shadowOffsetY=14;const m=q.createLinearGradient(0,Y,0,Y+H);m.addColorStop(0,"#754321");m.addColorStop(.5,"#552d14");m.addColorStop(1,"#331a0a");q.fillStyle=m;q.fillRect(X,Y,A,H);q.restore();
      const f=imagen("fondos/biblioteca-foto.jpg?v=1");if(f){q.save();q.beginPath();q.rect(X,Y,A,H);q.clip();q.globalCompositeOperation="overlay";q.globalAlpha=.8;q.translate(w/2,Y+H/2);q.rotate(PI/2);q.drawImage(f,650*1.25,1080*1.25,300*1.25,110*1.25,-H/2-4,-A/2-4,H+8,A+8);q.restore()}
      q.strokeStyle="rgba(255,215,150,.4)";q.lineWidth=1.4;q.strokeRect(X+.8,Y+.8,A-1.6,H-1.6);q.strokeStyle="rgba(20,8,2,.7)";q.lineWidth=3;q.strokeRect(X+12,Y+12,A-24,H-24);q.strokeStyle="rgba(255,210,140,.3)";q.lineWidth=1;q.strokeRect(X+14,Y+14,A-28,H-28);
      const tal=(t,x,y)=>{q.fillStyle="rgba(255,220,160,.5)";q.fillText(t,x+.9,y+1.3);q.fillStyle="#170a03";q.fillText(t,x-.6,y-.9);q.fillStyle="#e8bd68";q.fillText(t,x,y)};
      q.textAlign="center";q.textBaseline="middle";q.letterSpacing="6px";entra(q,rot("SALA DE LECTURA"),A-70,18,s=>`700 ${s}px ${S}`);tal(rot("SALA DE LECTURA"),w/2+3,Y+37);q.letterSpacing="1px";entra(q,n,A-60,66,s=>`800 ${s}px ${S}`);tal(n,w/2,Y+88);q.letterSpacing="0px"}},
    // el tablero de la cancha, con el nombre en foquitos
    olivos:{x:800,y:253,w:474,h:404,mh:.205,a:"quieto",d(q,w,h,n){const X=12,Y=121,A=450,H=162;q.fillStyle="#0b0c10";for(const x of[X+60,X+A-70]){const l=q.createLinearGradient(x,0,x+10,0);l.addColorStop(0,"#20232b");l.addColorStop(1,"#07080b");q.fillStyle=l;q.fillRect(x,Y+H-4,10,122)}q.save();q.shadowColor="rgba(0,0,0,.8)";q.shadowBlur=24;q.fillStyle="#0c0d11";q.fillRect(X,Y,A,H);q.restore();q.strokeStyle="#30343d";q.lineWidth=5;q.strokeRect(X+2.5,Y+2.5,A-5,H-5);q.fillStyle="#c9431f";q.fillRect(X+8,Y+8,A-16,38);
      q.textAlign="center";q.textBaseline="middle";q.fillStyle="#fff3e2";q.letterSpacing="4px";entra(q,rot("OLIVOS RUGBY CLUB"),A-60,21,s=>`800 ${s}px ${T}`);q.fillText(rot("OLIVOS RUGBY CLUB"),w/2+2,Y+28);q.letterSpacing="0px";
      const[,k]=hoja(A,110);k.textAlign="center";k.textBaseline="middle";entra(k,n,A-50,86,s=>`900 ${s}px ${T}`);k.fillText(n,A/2,56);const M=k.getImageData(0,0,A,110).data;q.shadowColor="#ffb02e";for(let y=6;y<104;y+=4.2)for(let x=12;x<A-10;x+=4.2){const on=M[((y|0)*A+(x|0))*4+3]>120;q.shadowBlur=on?9:0;q.fillStyle=on?"#ffc861":"rgba(255,190,90,.07)";q.beginPath();q.arc(X+x,Y+49+y,1.65,0,7);q.fill()}q.shadowBlur=0}},/*/E-TRES*/
    autocine:{x:800,y:286,w:420,h:80,a:"cine",d(q,w,h,n){q.shadowColor="rgba(0,0,0,.95)";q.shadowBlur=9;chico(q,rot("PROTAGONISTA"),w/2,14,13,"#d9d9d4",S,700);entra(q,n,w-30,46,s=>`italic 700 ${s}px ${S}`);q.textAlign="center";q.textBaseline="middle";q.fillStyle="#f4f3ec";for(let i=0;i<2;i++)q.fillText(n,w/2,h*.62)}},
    guirnaldas:{x:800,y:262,w:300,h:158,a:"quieto",d(q,w,h,n){
      // una pizarra colgada de un clavo en la pared del patio
      q.strokeStyle="rgba(0,0,0,.5)";q.lineWidth=2.4;q.beginPath();q.moveTo(46,44);q.lineTo(w/2+4,10);q.lineTo(w-38,44);q.stroke();q.strokeStyle="#9a7d50";q.lineWidth=1.7;q.beginPath();q.moveTo(42,40);q.lineTo(w/2,6);q.lineTo(w-42,40);q.stroke();q.fillStyle="#2a241d";q.beginPath();q.arc(w/2,6,3.6,0,7);q.fill();q.fillStyle="rgba(255,220,160,.7)";q.beginPath();q.arc(w/2-1,5,1.2,0,7);q.fill();
      const X=14,Y=38,A=w-28,H=106;q.save();q.shadowColor="rgba(0,0,0,.85)";q.shadowBlur=15;q.shadowOffsetX=5*q.getTransform().a;q.shadowOffsetY=7*q.getTransform().a;q.fillStyle="#1a0f07";q.fillRect(X+2,Y+2,A-4,H-4);q.restore();const m=["#8a5a30","#6d4423","#472a14"];tabla(q,X,Y,A,11,m,1);tabla(q,X,Y+H-11,A,11,m,1);for(const x of[X,X+A-11]){q.save();q.translate(x+11,Y);q.rotate(PI/2);tabla(q,0,0,H,11,m,1);q.restore()}
      const l=q.createLinearGradient(X,Y,X+A,Y+H);l.addColorStop(0,"#2b302c");l.addColorStop(1,"#171b19");q.fillStyle=l;q.fillRect(X+11,Y+11,A-22,H-22);q.save();q.beginPath();q.rect(X+11,Y+11,A-22,H-22);q.clip();q.filter="blur(7px)";for(let i=0;i<9;i++){q.strokeStyle=`rgba(215,220,212,${.02+R()*.05})`;q.lineWidth=9+R()*13;q.beginPath();const y=Y+R()*H;q.moveTo(X+R()*70,y);q.quadraticCurveTo(w/2,y+(R()-.5)*50,X+A-R()*70,y+(R()-.5)*20);q.stroke()}q.filter="none";q.shadowColor="rgba(0,0,0,.9)";q.shadowBlur=7;q.lineWidth=2;q.strokeStyle="rgba(0,0,0,.6)";q.strokeRect(X+11,Y+11,A-22,H-22);q.restore();
      // tiza: las letras van con huequitos, como cuando raspa
      const z=2,[c,g]=hoja(w*z,h*z);g.scale(z,z);g.textAlign="center";g.textBaseline="middle";g.fillStyle="#f0b9a0";g.font=`700 15px ${M}`;g.fillText(rot("hoy invita"),w/2,Y+27);g.fillStyle="#f3efe4";entra(g,n,A-54,46,s=>`700 ${s}px ${M}`);g.save();g.translate(w/2,Y+63);g.rotate(-.018);g.fillText(n,0,0);g.restore();g.globalCompositeOperation="destination-out";manchas(g,w,h,2600,"0,0,0",.75,.9);q.globalAlpha=.93;q.drawImage(c,0,0,w,h);q.globalAlpha=1;
      // la luz tibia de las lamparitas
      q.globalCompositeOperation="source-atop";q.fillStyle="rgba(30,14,4,.2)";q.fillRect(0,0,w,h);luz(q,w*.2,30,150,"255,170,80",.3);luz(q,w*.86,40,120,"255,150,90",.2)}},
    fogon:{plano:1,arriba:532,suelo:566,lado:[[1245,835]],fijo:[[770,648],[770,630],[720,655],[900,650]],w:400,h:92,a:"quieto",d(q,w,h,n,c,p){enElSuelo(q,w,h,n,p,{luz:[1,-.3],hondo:1.7,borde:8,monte:.75,fuerza:3.4,sombra:.3,min:.2,brillo:2.7,tinte:[1.06,.95,.8],ruido:.8,grumo:2.6})}},
    halloween:{x:800,y:255,w:450,h:130,a:"fantasma",d(q,w,h,n){entra(q,n,w-70,78,s=>`${s}px ${B}`);q.textAlign="center";q.textBaseline="middle";for(let i=0;i<16;i++){q.filter=`blur(${3+i*.6}px)`;q.fillStyle=`rgba(150,255,190,${.13-i*.006})`;q.fillText(n,w/2+Math.sin(i*.8)*i*1.1,h*.58-i*2.4)}q.filter="blur(1.2px)";q.fillStyle="rgba(205,255,222,.78)";q.fillText(n,w/2,h*.58);q.filter="none"}},
    navidad:{suelo:600,lado:[[300,772]],fijo:[[640,632],[720,632],[960,632],[800,640]],zona:[8,4,284,104],w:300,h:186,a:"quieto",d(q,w,h,n){
      // un cartel de madera clavado en la nieve, con nieve encima
      q.save();q.filter="blur(5px)";q.fillStyle="rgba(18,26,52,.5)";for(const x of[62,w-54]){q.beginPath();q.ellipse(x-14,h-9,46,5,0,0,7);q.fill()}q.restore();
      for(const x of[52,w-66]){q.save();q.translate(x+14,14);q.rotate(PI/2+(x<99?.02:-.015));tabla(q,0,0,h-24,14,["#6a452a","#56361f","#332012"],1.5);q.restore()}
      q.save();q.shadowColor="rgba(0,0,0,.55)";q.shadowBlur=9;q.shadowOffsetY=5;q.translate(w/2,60);q.rotate(-.016);const m=["#94633a","#794c2a","#4d2d17"];tabla(q,-136,-36,272,39,m,3);q.shadowColor="transparent";tabla(q,-133,4,268,37,m,3);
      q.font=`700 14px ${S}`;tallado(q,rot("LE  TOCA  A"),0,-20,"rgba(255,225,175,.45)","rgba(16,7,2,1)");entra(q,n,238,46,s=>`800 ${s}px ${S}`);tallado(q,n,0,11,"rgba(255,220,165,.5)");for(const X of[-91,84])for(const Y of[-18,24]){q.fillStyle="#22170f";q.beginPath();q.arc(X-1,Y,2.6,0,7);q.fill()}
      // la nieve acumulada: con volumen, celeste abajo
      const nieve=(x0,x1,y,al)=>{const p=new Path2D(),N=22;p.moveTo(x0,y+4);for(let i=0;i<=N;i++){const u=i/N;p.lineTo(x0+(x1-x0)*u,y-al*Math.pow(Math.sin(PI*Math.min(1,Math.max(0,u))),.35)*(.75+.25*Math.sin(u*9+x0)))}for(let i=N;i>=0;i--){const u=i/N;p.lineTo(x0+(x1-x0)*u,y+3+2.6*Math.sin(u*23+x0)+1.8*Math.sin(u*41))}p.closePath();const l=q.createLinearGradient(0,y-al,0,y+6);l.addColorStop(0,"#dfe4f1");l.addColorStop(.55,"#b3bdd8");l.addColorStop(1,"#7683ab");q.fillStyle=l;q.fill(p)};
      nieve(-141,140,-33,19);q.restore();
      // montoncitos donde se clava
      for(const[x,a]of[[59,34],[w-59,38]]){const l=q.createLinearGradient(0,h-31,0,h-3);l.addColorStop(0,"#d3d3e2");l.addColorStop(.6,"#a5a6bd");l.addColorStop(1,"rgba(140,140,164,0)");q.save();q.filter="blur(1px)";q.fillStyle=l;q.beginPath();q.moveTo(x-a,h-4);q.bezierCurveTo(x-a*.5,h-8,x-17,h-31,x,h-30);q.bezierCurveTo(x+19,h-31,x+a*.5,h-8,x+a,h-4);q.fill();q.restore()}
      // de noche: azulado, y tibio del lado del arbolito y de la cabaña
      q.globalCompositeOperation="source-atop";q.fillStyle="rgba(14,20,48,.3)";q.fillRect(0,0,w,h);luz(q,w+10,70,190,"255,180,95",.42);luz(q,-10,80,150,"255,180,95",.26)}},
    "anio-nuevo":{suelo:738,lado:[[1148,714]],fijo:[[545,690],[590,690],[1120,690],[800,690]],zona:[4,4,232,92],w:240,h:232,a:"quieto",d(q,w,h,n){
      // un cartelito dorado de pie sobre la mesa, de la misma familia que el de la cuenta regresiva
      const oro=(x0,y0,x1,y1)=>{const l=q.createLinearGradient(x0,y0,x1,y1);[[0,"#7a5718"],[.22,"#e2b95c"],[.4,"#fff0b8"],[.55,"#c9973a"],[.8,"#8a6420"],[1,"#e0b65a"]].forEach(([p,c])=>l.addColorStop(p,c));return l},X=w/2;
      q.save();q.translate(X,h-14);q.scale(1,.2);const s=q.createRadialGradient(6,6,8,6,6,74);s.addColorStop(0,"rgba(0,0,0,.9)");s.addColorStop(1,"rgba(0,0,0,0)");q.fillStyle=s;q.fillRect(-90,-90,180,180);q.restore();
      q.fillStyle=oro(X-36,0,X+36,0);q.beginPath();q.ellipse(X,h-13,36,8,0,0,PI);q.ellipse(X,h-17,36,8,0,PI,0);q.fill();q.fillStyle=oro(X-30,h-26,X+34,h-10);q.beginPath();q.ellipse(X,h-18,35,7.4,0,0,7);q.fill();q.fillStyle=oro(X-4,0,X+4,0);q.fillRect(X-3.2,86,6.4,h-105);q.beginPath();q.ellipse(X,h-20,8,3.4,0,0,7);q.fill();
      q.save();q.shadowColor="rgba(0,0,0,.6)";q.shadowBlur=12;q.shadowOffsetY=5;q.fillStyle=oro(6,4,w-6,96);q.beginPath();q.roundRect(6,6,w-12,88,5);q.fill();q.restore();q.fillStyle="rgba(60,38,6,.8)";q.fillRect(12.5,12.5,w-25,75);const f=q.createLinearGradient(14,14,w-20,86);f.addColorStop(0,"#1b2136");f.addColorStop(.5,"#0c101d");f.addColorStop(1,"#131829");q.fillStyle=f;q.fillRect(14,14,w-28,72);
      q.textAlign="center";q.textBaseline="middle";q.fillStyle="#e9e2cf";q.font=`600 14px ${T}`;q.fillText(rot("Brinda"),X,30);entra(q,n,w-54,38,s=>`800 ${s}px ${T}`);const l=q.createLinearGradient(0,42,0,78);l.addColorStop(0,"#ffe9a6");l.addColorStop(.5,"#f0c050");l.addColorStop(1,"#c98f2a");q.fillStyle=l;q.fillText(n,X,61);
      // el brillo del vidrio
      q.save();q.beginPath();q.rect(14,14,w-28,72);q.clip();q.fillStyle="rgba(255,255,255,.055)";q.beginPath();q.moveTo(20,14);q.lineTo(92,14);q.lineTo(52,86);q.lineTo(-20,86);q.fill();q.restore();
      q.globalCompositeOperation="source-atop";q.fillStyle="rgba(8,8,24,.16)";q.fillRect(0,0,w,h)}}};
  // en computadora y tablet el nombre va en algo que ya está en la foto; si ahí no se ve (celular, cartas encima) se usa el de E
  const DOS=n=>{const p=n.split(" ");return p.length>1&&n.length>8&&p[0].length>2&&p.slice(1).join(" ").length>2?[p[0],p.slice(1).join(" ")]:[n]};
  const F={
    // un cartelito de reservado sobre la mesa de mármol
    bar:{x:326,y:602,w:156,h:87.4,d(q,w,h,n){q.scale(.78,.78);w=200;h=112;const X=14,Y=8,A=w-28,H=88;q.save();q.translate(w/2+4,h-15);q.scale(1,.13);const s=q.createRadialGradient(0,0,20,0,0,96);s.addColorStop(0,"rgba(0,0,0,.85)");s.addColorStop(1,"rgba(0,0,0,0)");q.fillStyle=s;q.fillRect(-100,-100,200,200);q.restore();
      q.fillStyle="#4a3a25";q.beginPath();q.moveTo(X+A-2,Y+3);q.lineTo(X+A+9,Y+H-6);q.lineTo(X+A-1,Y+H);q.fill();const l=q.createLinearGradient(X,Y,X+A*.4,Y+H);l.addColorStop(0,"#d9c39a");l.addColorStop(.6,"#bda477");l.addColorStop(1,"#927a53");q.fillStyle=l;q.fillRect(X,Y,A,H);q.save();q.beginPath();q.rect(X,Y,A,H);q.clip();q.translate(X,Y);manchas(q,A,H,260,"70,45,18",.16,2);q.restore();
      q.strokeStyle="#6b4a1c";q.lineWidth=1.8;q.strokeRect(X+5.5,Y+5.5,A-11,H-11);q.lineWidth=.7;q.strokeRect(X+9,Y+9,A-18,H-18);chico(q,rot("RESERVADO"),w/2,Y+25,13,"#5a2413",S,700);q.fillStyle="#6b4a1c";q.fillRect(w/2-26,Y+36,52,1);entra(q,n,A-30,33,s=>`italic 800 ${s}px ${S}`);q.textAlign="center";q.textBaseline="middle";q.fillStyle="#24140a";q.fillText(n,w/2,Y+58);
      q.globalCompositeOperation="source-atop";q.fillStyle="rgba(38,18,6,.24)";q.fillRect(0,0,w,h);luz(q,w*.3,0,130,"255,205,130",.26)}},
    // el cartel con el nombre del barco, colgado con sogas de la baranda y pegado a la inclinación del casco
    mar:{m:.12,x:1227,y:600,w:256,h:210,d(q,w,h,n){q.translate(w/2-1227,h/2-600);const Q=[[1112,585],[1340,546],[1340,610],[1112,655]],[c,g]=hoja(720,204);g.scale(3,3);
      q.save();q.filter="blur(3px)";q.fillStyle="rgba(0,6,10,.75)";q.beginPath();Q.forEach(([x,y],i)=>q[i?"lineTo":"moveTo"](x+3,y+7));q.fill();q.restore();
      const soga=(x,y,X,Y)=>{q.lineCap="butt";q.strokeStyle="#0c1a1c";q.lineWidth=4.4;q.beginPath();q.moveTo(x,y);q.quadraticCurveTo((x+X)/2-2,(y+Y)/2+3,X,Y);q.stroke();q.strokeStyle="#6f8a80";q.lineWidth=2.6;q.stroke();q.strokeStyle="#33494a";q.setLineDash([1.4,2.2]);q.stroke();q.setLineDash([])};
      soga(1146,559,1137,596);soga(1303,500,1312,566);
      tabla(g,3,3,234,62,["#8d8c70","#74745c","#4c5144"],3);g.save();g.strokeStyle="rgba(10,24,24,.6)";g.lineWidth=1.4;g.strokeRect(10,9.5,220,49);entra(g,n,196,44,s=>`800 ${s}px ${S}`);tallado(g,n,120,35,"rgba(205,215,185,.45)","#0a1717");g.restore();
      g.globalCompositeOperation="source-atop";for(let i=0;i<60;i++){const u=R()<.5?R()*26:240-R()*26;g.fillStyle=`rgba(${50+R()*40|0},${85+R()*35|0},${58+R()*22|0},${.25+R()*.4})`;g.beginPath();g.ellipse(u,R()*68,2+R()*6,1.5+R()*3,R()*3,0,7);g.fill()}manchas(g,240,68,260,"14,30,28",.5,1.7);g.fillStyle="rgba(4,58,70,.3)";g.fillRect(0,0,240,68);const l=g.createLinearGradient(0,0,0,68);l.addColorStop(0,"rgba(130,205,205,.2)");l.addColorStop(.35,"rgba(0,0,0,0)");l.addColorStop(1,"rgba(0,10,16,.5)");g.fillStyle=l;g.fillRect(0,0,240,68);
      pared(q,c,Q);
      for(const[x,y]of[[1137,594],[1312,565]]){q.fillStyle="#081214";q.beginPath();q.arc(x,y,4,0,7);q.fill();q.strokeStyle="#7d968a";q.lineWidth=2;q.beginPath();q.arc(x,y-1,3.4,0,7);q.stroke()}
      for(const[x,y]of[[1118,650],[1124,652],[1129,649],[1330,609],[1336,606]]){const a=1.8+R()*2;q.fillStyle="#7c8374";q.beginPath();q.arc(x,y,a,0,7);q.fill();q.fillStyle="#16211f";q.beginPath();q.arc(x,y-.4,a*.42,0,7);q.fill()}}},
    // una tabla colgada de la mesada de la parrilla, con la luz de las brasas
    /*F-NF*/
    // el cartel de la boletería de la foto: el nombre va donde estaban los precios
    parque:{x:1358,y:578,w:190,h:136,ma:.42,m:.4,d(q,w,h,n){const Q=[[1274,520],[1440,519],[1442,634],[1276,638]],[c,g]=hoja(664,464);g.scale(4,4);boleteria(g,166,116,n,1);q.translate(w/2-1358,h/2-578);q.filter="blur(.4px)";pared(q,c,Q);q.filter="none"}},/*/F-NF*/
    /*F-ND*/// las letras en relieve sobre la placa de piedra que cuelga en el local
    ciber:{x:812,y:264,w:436,h:150,ma:.48,m:.46,d(q,w,h,n){const Q=[[595,171],[1030,197],[1030,345],[595,340]],[c,g]=hoja(1740,640);g.scale(4,4);relieve(g,435,160,n,385,80);q.translate(w/2-812,h/2-264);q.filter="blur(.45px)";pared(q,c,Q);q.filter="none"}},/*/F-ND*/
    guirnaldas:{a:"quieto atras",x:1238,y:588,w:200,h:98,d(q,w,h,n){for(const x of[36,w-36]){q.strokeStyle="#15100c";q.lineWidth=2.6;q.beginPath();q.moveTo(x,4);q.lineTo(x,32);q.stroke();q.strokeStyle="#8b7a66";q.lineWidth=1.1;q.setLineDash([3,2.2]);q.stroke();q.setLineDash([]);q.fillStyle="#1c1511";q.beginPath();q.arc(x,5,3,0,7);q.fill()}
      q.save();q.shadowColor="rgba(0,0,0,.85)";q.shadowBlur=12;q.shadowOffsetY=6;q.shadowOffsetX=3;tabla(q,10,27,w-20,62,["#8a5a33","#6b4224","#432713"],3);q.restore();q.font=`700 13px ${S}`;tallado(q,rot("HOY  ASA"),w/2,43);entra(q,n,w-44,33,s=>`800 ${s}px ${S}`);tallado(q,n,w/2,67,"rgba(255,205,140,.5)","rgba(18,7,2,.95)");for(const x of[36,w-36]){q.fillStyle="#1b130d";q.beginPath();q.arc(x,33,2.6,0,7);q.fill()}
      q.globalCompositeOperation="source-atop";q.fillStyle="rgba(26,12,4,.22)";q.fillRect(0,0,w,h);luz(q,w/2,-6,130,"255,120,50",.45)}},
    // grabado en la lápida de adelante, siguiendo lo torcida que está
    halloween:{x:163,y:686,w:124,h:112,d(q,w,h,n,c,p){const L=DOS(n);hundido(q,w,h,g=>{g.fillStyle=g.strokeStyle="#fff";g.transform(1,-.2,.09,1,w/2,h/2);const x=(x,y,f)=>{g.font=f;g.textAlign="center";g.textBaseline="middle";g.fillText(x,0,y)};let s=40;for(const l of L)s=Math.min(s,entra(g,l,88,L.length>1?24:30,s=>`800 ${s}px ${S}`));
        x(rot("AQUÍ JUEGA"),-25,`700 12.5px ${S}`);L.forEach((l,i)=>x(l,L.length>1?-6+i*s*1.02:1,`800 ${s}px ${S}`));const y=L.length>1?h/2-24+6:22;g.lineWidth=1.3;g.beginPath();g.moveTo(-24,y);g.lineTo(24,y);g.stroke()},p,{luz:[-.5,-1],hondo:1,borde:4,monte:.1,fuerza:2.6,sombra:.1,claro:1.25,min:.12,brillo:2.3,suma:22,tinte:[1,1.04,1],ruido:.12,grumo:1.3})}},
    // una tabla clavada en la pared de la cabaña, con la misma inclinación que las maderas
    navidad:{x:262,y:602,w:128,h:52,d(q,w,h,n){q.translate(w/2-262,h/2-602);const Q=[[207,588.5],[317,583],[317,612.5],[207,620.5]],[c,g]=hoja(570,170);g.scale(5,5);
      q.save();q.filter="blur(1.6px)";q.fillStyle="rgba(0,0,0,.7)";q.beginPath();Q.forEach(([x,y],i)=>q[i?"lineTo":"moveTo"](x-1.5,y+2.6));q.fill();q.restore();q.fillStyle="#1d0f07";q.beginPath();q.moveTo(207.5,589);q.lineTo(204.5,590.6);q.lineTo(204.5,621);q.lineTo(207.5,620);q.fill();
      tabla(g,1,1,112,32,["#86532d","#6d4224","#4a2a14"],1.2);entra(g,n,94,25,s=>`800 ${s}px ${S}`);tallado(g,n,57,17.6,"rgba(0,0,0,.6)","#f0dcb4");for(const x of[5.5,108.5]){g.fillStyle="#1c120a";g.beginPath();g.arc(x,17,1.3,0,7);g.fill()}
      const l=g.createLinearGradient(0,0,0,4);l.addColorStop(0,"#dfe5f2");l.addColorStop(1,"#98a4c6");g.fillStyle=l;g.beginPath();g.moveTo(1,3.4);for(let x=1;x<=113;x+=3)g.lineTo(x,1.1+Math.sin(x*.2)*.6);for(let x=113;x>=1;x-=3)g.lineTo(x,3.4+Math.sin(x*.42)*.9);g.fill();
      g.globalCompositeOperation="source-atop";const s=g.createLinearGradient(0,0,114,0);s.addColorStop(0,"rgba(10,10,30,.42)");s.addColorStop(.6,"rgba(10,10,30,.08)");s.addColorStop(1,"rgba(255,170,80,.16)");g.fillStyle=s;g.fillRect(0,0,114,34);pared(q,c,Q)}},
    // el cartel que ya está en la azotea del edificio, visto de costado como en la foto
    "anio-nuevo":{x:1395,y:488,w:126,h:74,d(q,w,h,n){q.translate(w/2-1395,h/2-488);const Q=[[1340,462],[1451,466.5],[1451,517],[1340,506.5]],[c,g]=hoja(666,288);g.scale(6,6);
      g.fillStyle="#3a3034";g.fillRect(.3,.3,110.4,47.4);const l=g.createLinearGradient(0,48,0,0);l.addColorStop(0,"#f1dccb");l.addColorStop(.45,"#d3b9b0");l.addColorStop(1,"#a78e92");g.fillStyle=l;g.fillRect(1.2,1.2,108.6,45.6);
      // los reflectores de abajo que lo iluminan
      for(let i=0;i<4;i++)luz(g,15+i*27,47,22,"255,240,205",.5);g.fillStyle="#a78e92";g.save();g.globalCompositeOperation="destination-over";g.restore();
      chico(g,rot("BRINDA"),55.5,11.5,7.6,"#7a1f35");entra(g,n,99,25,s=>`900 ${s}px ${T}`);g.textAlign="center";g.textBaseline="middle";g.fillStyle="#1d1a33";g.fillText(n,55.5,29);manchas(g,111,48,300,"60,40,50",.14,.7);
      q.fillStyle="#1b171c";q.beginPath();q.moveTo(1451,466.5);q.lineTo(1454,467.6);q.lineTo(1454,516);q.lineTo(1451,517);q.fill();q.filter="blur(.45px)";pared(q,c,Q);q.filter="none"}}
  };
  let puesto="";
  function poner(){
    const fx=document.getElementById("mesa-fx");if(!fx)return;const f=fondoPuesto,en=state&&state.phase!=="win"&&!ui.screen;let o=E[f],d=fx.querySelector(".letrero");
    if(!o||!en){if(d)d.remove();puesto="";return}
    const p=cur(),k=Math.max(innerWidth/1600,innerHeight/1200),av=Fiesta.aviso(),n=av?av.n:p.name.toUpperCase(),x=(innerWidth-1600*k)*centroX()+o.x*k;let clave=[f,p.id,n,p.color,innerWidth,innerHeight].join();const quieto=c=>c===puesto&&d&&d.isConnected&&state.phase!=="turn"; // mientras se muestra el resultado no se mueve
    // un lugar libre: si las cartas o el cartel del turno lo tapan prueba más arriba, más abajo o más chico; si no entra, no se muestra
    const ocup=[...document.querySelectorAll(".rail .row,.rail .tag,.stage>*,#app button:not(.stage button):not(.rail button)")].map(e=>{const r=e.getBoundingClientRect(),m=e.matches(".rail.on .row")?18:0;return{left:r.left,right:r.right,top:r.top-m,bottom:r.bottom,width:r.width,height:r.height}}).filter(r=>r.width&&r.height),pega=(y,e)=>{const w=o.w*k*e*.46,h=o.h*k*e*(o.mh||.46);return y-h<4||x-w<0||x+w>innerWidth||ocup.some(r=>r.left<x+w&&r.right>x-w&&r.top<y+h&&r.bottom>y-h)};
    const prop=F[f];if(prop){const X=(innerWidth-1600*k)*centroX()+prop.x*k,Y=innerHeight-900*k+prop.y*k,w=prop.w*k*(prop.ma||.45),h=prop.h*k*(prop.m||.38),c=clave+",foto";if(quieto(c)||quieto(clave))return;
      if(prop.w*k>=84&&X-w>0&&X+w<innerWidth&&Y+h<innerHeight&&!ocup.some(r=>r.left<X+w&&r.right>X-w&&r.top<Y+h&&r.bottom>Y-h)){o={a:"quieto",...prop};clave=c;return pone([X,Y,1])}}
    // lo que está apoyado en algo tiene su lugar fijo (y otros de repuesto): solo importa que se vea la parte con el nombre; se achica desde abajo para no despegarse del piso
    if(o.fijo){
      const[zx,zy,zw,zh]=o.zona||[0,0,o.w,o.h],base=innerHeight-900*k,izq=(innerWidth-1600*k)*centroX(),nada=null;let va=nada;
      if(quieto(clave))return;
      const cartas=document.querySelector(".rail.on:not(.riv) .row")?.getBoundingClientRect();
      const entra1=(a,pie,e)=>{const L=izq+(a+(zx-o.w/2)*e)*k,A=base+(pie+(zy-o.h)*e)*k,W=zw*k*e,H=zh*k*e;return!(L<4||L+W>innerWidth-4||A<4||A+H>innerHeight||ocup.some(r=>r.left<L+W&&r.right>L&&r.top<A+H&&r.bottom>A))};
      // cada tamaño: primero su lugar, después más atrás en el piso (o con el pie escondido detrás de las cartas) y al final a un costado
      busca:for(const e of[1,.85,.7,.55]){const va1=(a,pie)=>{if(!entra1(a,pie,e))return false;va=[izq+a*k,base+(pie-o.h/2*e)*k,e];return true};
        for(const[a,b]of o.fijo)if(va1(a,b+o.h/2))break busca;
        for(const[a,b]of o.fijo)for(let pie=b+o.h/2-6;pie>440;pie-=6){const X=izq+a*k,Y=base+pie*k,tapa=!o.plano&&cartas&&X>cartas.left&&X<cartas.right&&Y>cartas.top+20&&Y<cartas.bottom;if((pie>=o.suelo&&pie-o.h*e>=(o.arriba||0)||tapa)&&va1(a,pie))break busca}
        for(const[a,b]of o.lado)if(va1(a,b+o.h/2))break busca}
      return pone(va)}
    // el lugar libre más cercano al que le toca; antes que quedar lejos, se achica
    const y0=innerHeight-900*k+o.y*k;let y=null,e=1;
    for(e of [1,.85,.7,.55]){let mejor=1e9;for(let v=30;v<innerHeight*.8;v+=8){const l=Math.abs(v-y0);if(l<mejor&&!pega(v,e)){mejor=l;y=v}}if(y!==null)break}
    if(y!==null&&!pega(y0,e))y=y0;
    pone(y===null?null:[x,y,e]);
    function pone(va){
    if(clave!==puesto||!d||!d.isConnected){if(d)d.remove();puesto=clave;d=document.createElement("canvas");d.className="letrero l-"+o.a;arriba=av&&av.arriba;if(av)d.style.animation="none";sem=[...f].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7);const z=Math.min(2,Math.max(1,k*(devicePixelRatio||1)*1.15));d.width=o.w*z;d.height=o.h*z;const q=d.getContext("2d");q.scale(z,z);{o.d(q,o.w,o.h,n,p.color,va?[(va[0]-(innerWidth-1600*k)*centroX())/k,(va[1]-innerHeight+900*k)/k]:[800,600])}fx.append(d)}
    d.style.cssText=(av?"animation:none;":"")+(va?`left:${va[0]}px;top:${va[1]}px;width:${o.w*k*va[2]}px;height:${o.h*k*va[2]}px`:"display:none")}
  }
  return{poner,E};
})();
