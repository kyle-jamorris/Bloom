/* Knit the secret: a small gender reveal game.
   revealGame(el, {who:'mom'|'dad'|'friend', answer: async guess=>'girl'|'boy', tally, onDone, onClose})
   The answer is only asked for once the blanket is finished.
   Friends get the undercover version: no guess, neutral yarn, and nothing about a boy or a girl until the blanket shows it. */
function revealGame(el,opt){
  const COLS=27,ROWS=20,EACH=ROWS/2,TAU=Math.PI*2;
  const PINK=['#FF9DBB','#E8779A'],BLUE=['#86C3F3','#5C9FDB'],CREAM=['#FFF6E6','#E9D7BC'],GOLD=['#FFDB8E','#E5B24F'];
  const YARN={girl:PINK,boy:BLUE},MIX=[GOLD,['#8FD3BC','#62B79B'],['#CDB8F0','#A48BD0'],['#FFC59E','#E89B6C']],quiet=opt.who==='friend',LATE=quiet?1.5:0;
  const still=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
  const ease=t=>1-(1-t)**3,back=t=>1+2.7*(t-1)**3+1.7*(t-1)**2;

  /* ---------- page parts ---------- */
  el.innerHTML='<div class="rv"><canvas aria-hidden="true"></canvas><div class="ui"></div><button class="snd" type="button" aria-label="Sound on or off"></button><button class="cls" type="button" aria-label="Close the game"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  const root=el.firstChild,cv=root.querySelector('canvas'),ui=root.querySelector('.ui'),snd=root.querySelector('.snd'),x=cv.getContext('2d');
  let W=0,H=0,D=1,sprites={};
  function size(){W=root.clientWidth;H=root.clientHeight;D=Math.min(window.devicePixelRatio||1,2);cv.width=W*D;cv.height=H*D;sprites={};place()}

  /* ---------- sound: a music box playing Brahms' lullaby, one note per catch ---------- */
  const T1=[64,64,67,64,64,67,64,67,72,71,69,69,67,62,64,65,62,62,64,65],T2=[62,65,71,69,67,71,72];
  const T3=[[60,.5],[60,.5],[72,2],[69,.5],[65,.5],[67,2],[64,.5],[60,.5],[65,1],[67,1],[69,1],[67,2],[60,.5],[60,.5],[72,2],[69,.5],[65,.5],[67,2],[64,.5],[60,.5],[65,1],[64,1],[62,1],[60,3]];
  const BASS=[[1,53],[4,48],[7,55],[10,48],[13,53],[16,48],[19,55],[22,48]];
  let ac=null,mute=false,bus=null;
  const wake=()=>{if(ac)return;try{ac=new (window.AudioContext||window.webkitAudioContext)();bus=ac.createGain();bus.gain.value=.5;bus.connect(ac.destination)}catch(e){}};
  function note(m,when=0,vol=.5,len=1.6){
    if(!ac||mute)return;const t=ac.currentTime+when,f=440*2**((m+12-69)/12);
    [[1,1],[2,.22],[4.1,.1]].forEach(([k,a])=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*a,t+.006);g.gain.exponentialRampToValueAtTime(.0008,t+len/k**.5);o.connect(g);g.connect(bus);o.start(t);o.stop(t+len+.05)});
  }
  const lullaby=()=>{const b=.46;let t=.1;T3.forEach(([m,l])=>{note(m,t*b,.5,1.9);t+=l});BASS.forEach(([at,m])=>{[0,7,12].forEach((k,i)=>note(m+k-12,(at+.1+i)*b,.2,1.8))})};
  const icon=()=>{snd.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>'+(mute?'<path d="M16 9.5l5 5M21 9.5l-5 5"/>':'<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>')+'</svg>';snd.setAttribute('aria-pressed',String(!mute))};
  const cls=root.querySelector('.cls');if(opt.onClose)cls.onclick=opt.onClose;else cls.remove();
  snd.onclick=()=>{mute=!mute;if(bus)bus.gain.value=mute?0:.5;icon()};icon();

  /* ---------- the knitted picture: IT'S A / GIRL or BOY ---------- */
  const F={I:['111','010','010','010','111'],T:['111','010','010','010','010'],"'":['1','1','0','0','0'],S:['111','100','111','001','111'],A:['010','101','111','101','101'],
    G5:['01110','10001','10000','10111','10001','10001','01110'],I5:['111','010','010','010','010','010','111'],R5:['11110','10001','10001','11110','10100','10010','10001'],L5:['10000','10000','10000','10000','10000','10000','11111'],
    B5:['11110','10001','10001','11110','10001','10001','11110'],O5:['01110','10001','10001','10001','10001','10001','01110'],Y5:['10001','10001','01010','00100','00100','00100','00100']};
  function picture(w){
    const m=Array.from({length:ROWS},()=>Array(COLS).fill(0));
    const put=(k,cx,ry)=>{F[k].forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='1')m[ry+j][cx+i]=1}));return cx+F[k][0].length+1};
    let c=4;['I','T',"'",'S'].forEach(k=>{c=put(k,c,3)});put('A',c+2,3);
    c=w==='girl'?3:5;(w==='girl'?['G5','I5','R5','L5']:['B5','O5','Y5']).forEach(k=>{c=put(k,c,10)});
    for(let i=1;i<COLS;i+=3){m[1][i]=1;m[18][i]=1}
    return m;
  }

  /* ---------- game state ---------- */
  let mode='intro',guess='',ans=null,pic=null,rows=[],slide=0,balls=[],bits=[],conf=[],wait=0,lastX=0,held=0,holding=false,t0=0,now=0,phaseT=0,prog=0,played=0,hint=true,strand=CREAM,dead=false,began=0,took=0,last=-1;
  const cnt={girl:0,boy:0},fly={girl:0,boy:0};
  const lamb={x:0,to:0,dir:1,step:0,hop:0};
  let G={};
  function place(){
    const c=Math.min((Math.min(W,420)-56)/COLS,H*.33/ROWS/.84),rh=c*.84;
    G={c,rh,bw:c*COLS,bh:rh*ROWS,needle:H-rh*ROWS-26};
    G.ground=G.needle-14;
    const words=(opt.tally?236:196)+(W<370?22:0);G.top2=clamp(H*.2,74,190);G.c2=Math.max(5.5,Math.min((Math.min(W,440)-28)/COLS,(H-G.top2-words-26)/ROWS/.84));
    lamb.x=lamb.x?clamp(lamb.x,40,W-40):W/2;lamb.to=clamp(lamb.to||W/2,40,W-40);
    const hb=ui.querySelector('.hb');if(hb)setHold(hb);
  }

  /* ---------- drawing ---------- */
  function stitch(col,w,h){
    const k=col[0]+w.toFixed(1);if(sprites[k])return sprites[k];
    const s=document.createElement('canvas');s.width=Math.ceil(w*D)+2;s.height=Math.ceil(h*1.35*D)+2;const c=s.getContext('2d');c.scale(D,D);
    [[.27,-.46],[.73,.46]].forEach(([p,r])=>{c.fillStyle=col[1];c.beginPath();c.ellipse(w*p,h*.7,w*.235,h*.63,r,0,TAU);c.fill();c.fillStyle=col[0];c.beginPath();c.ellipse(w*p-w*.02,h*.64,w*.19,h*.56,r,0,TAU);c.fill()});
    return sprites[k]=s;
  }
  const put=(col,px,py,w,h,sx=1)=>{const s=stitch(col,w,h);if(sx===1)x.drawImage(s,px,py,w+2/D,h*1.35+2/D);else x.drawImage(s,px+w*(1-sx)/2,py,w*sx,h*1.35)};
  const dot=(px,py,r,c)=>{x.fillStyle=c;x.beginPath();x.arc(px,py,r,0,TAU);x.fill()};
  function yarn(px,py,r,col,rot){
    x.save();x.translate(px,py);x.rotate(rot);dot(0,0,r,col[0]);
    x.beginPath();x.arc(0,0,r,0,TAU);x.clip();x.strokeStyle=col[1];x.lineWidth=r*.11;x.lineCap='round';
    for(let i=-2;i<3;i++){x.beginPath();x.arc(-r*1.15,i*r*.42,r*1.35,-.72,.72);x.stroke()}
    x.strokeStyle='rgba(255,255,255,.55)';for(let i=-1;i<2;i++){x.beginPath();x.arc(i*r*.45,r*1.5,r*1.4,-2.2,-.95);x.stroke()}
    x.restore();
  }
  const STARS=Array.from({length:46},()=>[Math.random(),Math.random()*.62,rnd(.6,1.7),rnd(0,6)]);
  function sky(dim){
    const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#3B326F');g.addColorStop(.55,'#7562B0');g.addColorStop(1,'#C9AEE4');x.fillStyle=g;x.fillRect(0,0,W,H);
    STARS.forEach(s=>{x.globalAlpha=still?.8:.55+.4*Math.sin(now*1.6+s[3]);dot(s[0]*W,s[1]*H,s[2],'#fff')});x.globalAlpha=1;
    const mx=W*.84,my=mode==='intro'?H*.45:mode==='reveal'?52:Math.max(118,H*.2);x.globalAlpha=.14;dot(mx,my,44,'#FFF3C4');x.globalAlpha=1;
    x.fillStyle='#FFF3C4';x.beginPath();x.arc(mx,my,23,.62,4.86);x.arc(mx+10.5,my-7.4,19.6,4.1,1.38,true);x.closePath();x.fill();
    if(dim){x.fillStyle='rgba(42,33,66,'+dim+')';x.fillRect(0,0,W,H)}
    const y=mode==='reveal'?G.top2+G.c2*.84*ROWS*.62:mode==='intro'?(ui.querySelector('.pick')||{offsetTop:H*.7}).offsetTop-34:G.ground+6;
    x.fillStyle='#E3D6F6';for(let i=-1;i<7;i++)cloud(i*W/5+(still?0:Math.sin(now*.2+i)*6),y+4,W*.13);
    x.fillStyle='#FBF8FF';for(let i=-1;i<6;i++)cloud(i*W/4+W*.09,y+26,W*.17);x.fillRect(0,y+30,W,H);
  }
  function cloud(px,py,r){x.beginPath();x.arc(px,py,r,0,TAU);x.fill()}
  function drawLamb(px,py,s,dir,step,hop,asleep){
    x.save();x.translate(px,py-hop);x.scale(s*dir,s);
    x.fillStyle='rgba(74,63,134,.18)';x.beginPath();x.ellipse(0,hop/s+1,30,5,0,0,TAU);x.fill();
    x.strokeStyle='#6B5A86';x.lineWidth=6;x.lineCap='round';[-14,-6,8,16].forEach((lx,i)=>{const k=Math.sin(step+i*1.7)*5;x.beginPath();x.moveTo(lx,-14);x.lineTo(lx+k,-3);x.stroke()});
    x.fillStyle='#E9E0F5';[[-18,-24,13],[0,-20,15],[16,-24,13],[-6,-34,13],[10,-34,12]].forEach(c=>cloud(...c));
    x.fillStyle='#fff';[[-18,-27,12],[-2,-24,14],[14,-27,12],[-8,-36,12],[8,-36,12],[-26,-30,6]].forEach(c=>cloud(...c));
    x.fillStyle='#FFD9C7';x.beginPath();x.ellipse(29,-35,11,12.5,.25,0,TAU);x.fill();
    x.fillStyle='#F3BFA9';x.beginPath();x.ellipse(17,-37,4,8,1.1,0,TAU);x.fill();
    x.fillStyle='#fff';[[23,-46,6],[30,-48,6.5],[36,-44,5]].forEach(c=>cloud(...c));
    x.strokeStyle='#4B3B5E';x.lineWidth=2;if(asleep){x.beginPath();x.arc(32,-37,3,.2,Math.PI-.2);x.stroke()}else{dot(32,-37,2.3,'#4B3B5E');dot(32.8,-37.8,.8,'#fff')}
    x.beginPath();x.arc(36,-29.5,2.6,.3,Math.PI-.5);x.stroke();x.globalAlpha=.6;dot(28,-31,3,'#FF9DB5');x.globalAlpha=1;
    x.restore();
  }
  function basket(px,py,s){
    x.save();x.translate(px,py);x.scale(s,s);
    x.fillStyle='#B97F45';x.beginPath();x.moveTo(-31,-21);x.lineTo(31,-21);x.quadraticCurveTo(28,2,20,2);x.lineTo(-20,2);x.quadraticCurveTo(-28,2,-31,-21);x.fill();
    x.fillStyle='#DBA562';for(let r=0;r<3;r++)for(let i=0;i<7;i++){if((i+r)%2)continue;const w=62-r*6;x.fillRect(-w/2+i*w/7,-18+r*6.4,w/7-.6,5.2)}
    x.fillStyle='#EBBE80';x.beginPath();x.roundRect(-34,-25,68,7,3.5);x.fill();x.restore();
  }
  function needles(y,a){
    x.save();x.globalAlpha=a;x.strokeStyle='#C98F4E';x.lineWidth=9;x.lineCap='round';const l=W/2-G.bw/2-14,r=W/2+G.bw/2+14;x.beginPath();x.moveTo(l,y);x.lineTo(r,y);x.stroke();x.strokeStyle='#F0C68B';x.lineWidth=3;x.beginPath();x.moveTo(l,y-2);x.lineTo(r,y-2);x.stroke();dot(l-2,y,8,'#E5628A');dot(l-4,y-2,2.5,'rgba(255,255,255,.6)');x.restore();
  }
  function fabric(){
    const {c,rh,bw,needle}=G,l=W/2-bw/2;x.save();x.beginPath();x.rect(0,needle,W,H);x.clip();
    if(rows.length){x.fillStyle='rgba(74,63,134,.16)';x.fillRect(l+3,needle,bw,(rows.length-slide)*rh+6)}
    rows.forEach((r,i)=>{const j=rows.length-1-i,y=needle+(j-slide)*rh;const col=mode==='hold'&&holding&&!still&&Math.sin(now*(5+prog*16)+i*.9)>0?(r===PINK?BLUE:PINK):r;for(let k=0;k<COLS;k++)put(col,l+k*c,y,c,rh)});
    x.restore();needles(needle,1);
  }
  function finished(t){
    const k=ease(clamp(t/1,0,1)),c=lerp(G.c,G.c2,k),rh=c*.84,top=lerp(G.needle,G.top2,k),l=W/2-c*COLS/2,win=YARN[ans];
    needles(G.needle+t*260,clamp(1-t*1.6,0,1));
    const up=still?1:back(clamp((t-LATE-2.7)/.7,0,1));if(t>LATE+2.7||still)baby(W/2-c*2,top+6-30*up,c*2.7);
    x.fillStyle='rgba(74,63,134,.2)';x.beginPath();x.roundRect(l+4,top+6,c*COLS,rh*ROWS+8,8);x.fill();
    const edge=t>LATE+1.2?win[0]:CREAM[0];for(let i=0;i<=COLS;i++)dot(l+i*c,top+rh*ROWS+rh*.2,c*.52,edge);for(let j=0;j<=ROWS;j++){dot(l,top+j*rh+2,c*.42,edge);dot(l+c*COLS,top+j*rh+2,c*.42,edge)}
    x.fillStyle=t>LATE+1.6||still?win[1]:CREAM[1];x.fillRect(l,top,c*COLS,rh*ROWS+rh*.3);
    for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
      const d=Math.hypot(i-COLS/2,(j-ROWS/2)*1.1),first=rows[ROWS-1-j]||CREAM,a=still?9:(t-LATE-.15-d*.018)/.3,b=still?9:(t-LATE-1.05-d*.075)/.36;
      const fin=pic[j][i]?CREAM:win;let col=first,s=1;
      if(b>0){s=Math.abs(Math.cos(clamp(b,0,1)*Math.PI));col=b<.5?CREAM:fin}else if(a>0){s=Math.abs(Math.cos(clamp(a,0,1)*Math.PI));col=a<.5?first:CREAM}
      put(col,l+i*c,top+j*rh,c,rh,Math.max(s,.08)>.98?1:Math.max(s,.08));
    }
    if(t>LATE+2.7||still){const s=c*2.7;[-1,1].forEach(q=>dot(W/2-c*2+q*s*1.02,top+4,s*.26,'#FFC7AE'));const p=still?1:ease(clamp((t-LATE-3.1)/.8,0,1));drawLamb(lerp(W+50,W/2+c*8.2,p),top+4,c/14.5,-1,p<1?t*16:0,0,p===1)}
  }
  function baby(px,py,r){
    dot(px,py,r,'#FFC7AE');x.fillStyle=YARN[ans][0];x.beginPath();x.arc(px,py-r*.12,r*1.04,Math.PI*1.04,-Math.PI*.04);x.quadraticCurveTo(px,py-r*.62,px-r*1.03,py-r*.24);x.fill();dot(px,py-r*1.18,r*.24,CREAM[0]);
    x.strokeStyle='#6B4A58';x.lineWidth=r*.075;x.lineCap='round';[-.38,.38].forEach(q=>{x.beginPath();x.arc(px+q*r,py-r*.02,r*.16,.15,Math.PI-.15);x.stroke()});
    x.beginPath();x.arc(px,py+r*.2,r*.15,.2,Math.PI-.2);x.stroke();x.globalAlpha=.6;dot(px-r*.6,py+r*.22,r*.15,'#FF9DB5');dot(px+r*.6,py+r*.22,r*.15,'#FF9DB5');x.globalAlpha=1;
  }
  const heart=(px,py,s,c,r=0)=>{x.save();x.translate(px,py);x.rotate(r);x.scale(s,s);x.fillStyle=c;x.beginPath();x.moveTo(0,.9);x.bezierCurveTo(-1.5,-.1,-.8,-1.1,0,-.4);x.bezierCurveTo(.8,-1.1,1.5,-.1,0,.9);x.fill();x.restore()};

  /* ---------- playing ---------- */
  function spawn(){
    const open=quiet?['girl']:['girl','boy'].filter(k=>cnt[k]+fly[k]<EACH);if(!open.length||balls.length>3||rows.length+balls.length>=ROWS+(quiet?1:0))return;
    let k=open[0];if(open.length===2){const d=cnt.girl+fly.girl-cnt.boy-fly.boy;k=Math.abs(d)>=2?(d>0?'boy':'girl'):Math.random()<.5?'girl':'boy'}
    const m=46,far=Math.min(W*.55,230);let nx=clamp(lastX+rnd(-far,far),m,W-m);if(Math.abs(nx-lastX)<50)nx=nx<W/2?Math.min(W-m,nx+90):Math.max(m,nx-90);
    lastX=nx;fly[k]++;let c=YARN[k];if(quiet){last=(last+1+Math.floor(Math.random()*3))%4;c=MIX[last]}balls.push({k,c,x0:nx,x:nx,y:58,v:(G.ground-60)/(still?3.4:lerp(2.7,1.9,rows.length/ROWS)),r:18,rot:rnd(0,6),s:rnd(0,6),to:0});
  }
  function take(b){
    balls.splice(balls.indexOf(b),1);fly[b.k]--;cnt[b.k]++;rows.push(b.c);slide=1;strand=b.c;lamb.hop=9;note(T1[rows.length-1]);
    if(navigator.vibrate)try{navigator.vibrate(12)}catch(e){}
    for(let i=0;i<7;i++)bits.push({x:b.x,y:b.y,vx:rnd(-80,80),vy:rnd(-150,-40),l:.8,c:b.c[0]});
    hud();if(rows.length===ROWS){took=now-began;setTimeout(()=>{if(mode==='play')quiet?toDone():toHold()},700)}
  }
  function step(dt){
    lamb.to=clamp(lamb.to,40,W-40);const dx=lamb.to-lamb.x,mv=clamp(dx,-820*dt,820*dt);lamb.x+=mv;if(Math.abs(mv)>.5){lamb.dir=mv>0?1:-1;lamb.step+=Math.abs(mv)*.16}lamb.hop=Math.max(0,lamb.hop-60*dt);slide=Math.max(0,slide-dt*5);
    if(mode==='play'){
      if(keys)lamb.to=clamp(lamb.x+keys*70,40,W-40);
      wait-=dt;if(wait<=0&&!hint&&rows.length<ROWS){spawn();wait=lerp(.95,.72,rows.length/ROWS)}
      const by=G.ground-52;
      balls.slice().forEach(b=>{
        if(b.to){const k=1-Math.exp(-dt*13);b.x=lerp(b.x,lamb.x,k);b.y=lerp(b.y,by,k);if(Math.hypot(b.x-lamb.x,b.y-by)<20)take(b);return}
        b.y+=b.v*dt;b.x=b.x0+Math.sin(now*1.7+b.s)*9;b.rot+=dt*1.4;
        if(b.y>by-14&&b.y<by+26&&Math.abs(b.x-lamb.x)<48)take(b);
        else if(b.y>G.ground+4){balls.splice(balls.indexOf(b),1);fly[b.k]--;for(let i=0;i<5;i++)bits.push({x:b.x,y:G.ground,vx:rnd(-50,50),vy:rnd(-90,-30),l:.6,c:'#fff'})}
      });
    }
    bits=bits.filter(b=>{b.l-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=260*dt;return b.l>0});
  }
  function draw(){
    x.setTransform(D,0,0,D,0,0);
    if(mode==='reveal'){
      const t=(now-phaseT);sky(quiet?0:Math.max(0,.34-t*.5));finished(t);
      conf=conf.filter(c=>{c.y+=c.v/60;c.r+=c.w;c.x+=Math.sin(now*2+c.p)*.6;if(c.h)heart(c.x,c.y,c.s,c.c,Math.sin(c.r)*.6);else{x.save();x.translate(c.x,c.y);x.rotate(c.r);x.fillStyle=c.c;x.fillRect(-c.s*.4,-c.s*.8,c.s*.8,c.s*1.6);x.restore()}return c.y<H+20});
      if(t<.5&&!still&&!quiet){x.fillStyle='rgba(255,246,222,'+(1-t*2)+')';x.fillRect(0,0,W,H)}return;
    }
    sky(mode==='hold'&&!quiet?.34:0);const big=mode==='intro';
    if(big){
      const a=ui.querySelector('.in'),z=ui.querySelector('.pick'),top=a?a.offsetHeight:H*.3,end=z?z.offsetTop:H*.72,s=clamp((end-top-22)/104,.8,2.3),y=Math.min(end-14,(top+end)/2+58*s);lamb.x=W/2;drawLamb(W/2,y,s,1,0,still?0:Math.abs(Math.sin(now*1.6))*3,false);
      const b=still?0:Math.abs(Math.sin(now*1.6))*3;yarn(W/2-22*s,y-76*s-b,13*s,quiet?MIX[1]:PINK,.3);yarn(W/2+10*s,y-77*s-b,13*s,quiet?MIX[2]:BLUE,-.4);yarn(W/2-6*s,y-84*s-b,13*s,CREAM,1);basket(W/2-5*s,y-46*s-b,s*.95);return;
    }
    fabric();
    if(mode==='play'||mode==='hold'){
      x.strokeStyle=strand[1];x.lineWidth=3;x.beginPath();x.moveTo(lamb.x,G.ground-44);x.quadraticCurveTo(lamb.x+lamb.dir*-46,G.ground-8,W/2+G.bw/2-6,G.needle-2);x.stroke();
      drawLamb(lamb.x,G.ground,1,lamb.dir,lamb.step,lamb.hop,false);
      if(rows.length)yarn(lamb.x-10,G.ground-68-lamb.hop,12,rows[rows.length-1],.4);if(rows.length>1)yarn(lamb.x+10,G.ground-69-lamb.hop,12,rows[rows.length-2],-.5);
      basket(lamb.x,G.ground-47-lamb.hop,1.05);
    }
    balls.forEach(b=>{x.strokeStyle=b.c[0];x.lineWidth=2.6;x.lineCap='round';x.beginPath();for(let i=0;i<=8;i++){const yy=b.y-14-i*5,xx=b.x+Math.sin(now*5+i*.8+b.s)*(2+i*.7);i?x.lineTo(xx,yy):x.moveTo(xx,yy)}x.stroke();yarn(b.x,b.y,b.r,b.c,b.rot)});
    bits.forEach(b=>{x.globalAlpha=clamp(b.l*1.6,0,1);heart(b.x,b.y,6,b.c)});x.globalAlpha=1;
    if(mode==='hold'&&!quiet){
      const q=G.hold,pul=still?0:Math.sin(now*(3+prog*9))*(2+prog*4);x.globalAlpha=.25;dot(q.x,q.y,q.r+16+pul,'#FFDB8E');x.globalAlpha=1;yarn(q.x,q.y,q.r+pul*.5,GOLD,now*(.2+prog*1.6));
      x.lineWidth=9;x.strokeStyle='rgba(255,255,255,.3)';x.beginPath();x.arc(q.x,q.y,q.r+14,0,TAU);x.stroke();x.strokeStyle='#fff';x.lineCap='round';x.beginPath();x.arc(q.x,q.y,q.r+14,-Math.PI/2,-Math.PI/2+TAU*prog);x.stroke();
      dot(q.x,q.y,q.r*.66,'rgba(255,246,222,.93)');
    }
  }

  /* ---------- screens ---------- */
  const LINE={mom:'Help the little lamb finish the blanket. When the last row is knit, you’ll know who’s been keeping you company.',dad:'Help the little lamb finish the blanket. When the last row is knit, you’ll know who you’re about to meet.',friend:'Baby needs a blanket, and the little lamb can’t carry all this yarn alone. Catch enough to knit twenty rows.'};
  function intro(){
    mode='intro';
    ui.innerHTML='<div class="in"><h1>'+(quiet?'Help the lamb knit a blanket':'There’s a secret in this yarn')+'</h1><p>'+(LINE[opt.who]||LINE.friend)+'</p></div><div class="pick">'+(quiet?'<button class="again go" data-g="">Start knitting</button><p class="tip">Drag to move the lamb</p>':'<h2>First, what’s your guess?</h2><div class="two"><button class="g" data-g="girl">Girl</button><button class="b" data-g="boy">Boy</button></div><button class="txt" data-g="">I’m not guessing</button>')+'</div>';
    snd.style.display='none';
    ui.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{guess=b.dataset.g;wake();play()});
  }
  const mmss=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  function hud(){
    const h=ui.querySelector('.hud');if(!h)return;const d=cnt.girl-cnt.boy,n=rows.length;
    if(quiet){h.children[0].textContent=n+' of '+ROWS;h.children[1].textContent=n===0?'Drag to move the lamb':n<6?'Catch the yarn':n<11?'It’s coming along':n<16?'Over halfway':n<ROWS?'Nearly there':'All done!';h.children[2].textContent=mmss(now-began);return}
    h.children[0].textContent=cnt.girl;h.children[2].textContent=cnt.boy;
    h.children[1].textContent=n===0?'Drag to move the lamb':n===ROWS?'It’s a tie!':n<5?'Catch the yarn':d===0?'All even':d>0?'Pink is ahead':'Blue is ahead';
  }
  function play(){mode='play';snd.style.display='';lastX=W/2;lamb.x=lamb.to=W/2;wait=.4;hint=false;began=now;ui.innerHTML='<div class="hud'+(quiet?' q':'')+'"><span class="g">0</span><b></b><span class="b">0</span></div>';hud()}
  function setHold(b){const top=(ui.querySelector('.hold')||{}).offsetHeight||110,r=clamp((G.ground-88-top)/2-16,30,74);G.hold={x:W/2,y:(top+G.ground-88)/2+2,r};b.style.fontSize=r<48?'13px':'';b.style.left=G.hold.x+'px';b.style.top=G.hold.y+'px';b.style.width=b.style.height=(r+14)*2+'px'}
  function toHold(){
    mode='hold';balls=[];lamb.to=W/2;
    ui.innerHTML='<div class="hold fade"><h2>Ten pink. Ten blue.</h2><p>The last row decides it.</p></div><button class="hb" type="button">Press<br>and hold</button>';
    const b=ui.querySelector('.hb');setHold(b);
    const on=e=>{if(e)e.preventDefault();wake();if(ac&&ac.state==='suspended')ac.resume();holding=true;if(!ans)ask();b.innerHTML='Keep<br>holding'},off=()=>{if(!holding)return;holding=false;if(mode==='hold')b.innerHTML='Hold<br>again'};
    b.onpointerdown=e=>{try{b.setPointerCapture(e.pointerId)}catch(z){}on(e)};b.onpointerup=b.onpointercancel=off;b.oncontextmenu=e=>e.preventDefault();
    b.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat)on(e)};b.onkeyup=off;b.onclick=e=>{if(e.detail===0&&!holding&&prog<.02)on()};
  }
  // Friends: an ordinary "you won" screen. Tapping the button is what turns the blanket over.
  function toDone(){
    mode='hold';balls=[];lamb.to=W/2;
    ui.innerHTML='<div class="hold fade"><h2>You finished the blanket!</h2><p>Twenty rows in '+mmss(took)+'. The lamb is impressed.</p></div><div class="won fade"><button class="again" type="button">See your blanket</button></div>';
    const b=ui.querySelector('.won button'),p=ui.querySelector('.hold p');b.onclick=async()=>{wake();if(ac&&ac.state==='suspended')ac.resume();b.disabled=true;b.textContent='One moment';await ask();if(dead)return;if(ans){T2.forEach((m,i)=>note(m,.15+i*.21,.5));reveal()}else{b.disabled=false;b.textContent='Try again';p.textContent='We couldn’t load it. Check your connection and try again.'}};
  }
  let asking=false;async function ask(){if(asking)return;asking=true;try{ans=await opt.answer(guess)}catch(e){holding=false;const b=quiet?null:ui.querySelector('.hb'),q=ui.querySelector('.hold p');if(b)b.innerHTML='Try<br>again';if(q&&!quiet)q.textContent='We couldn’t reach the server. Check your connection, then hold again.'}asking=false}
  function reveal(){
    mode='reveal';phaseT=now;pic=picture(ans);while(rows.length<ROWS)rows.push(rows.length%2?PINK:BLUE);ui.innerHTML='<p class="sr" role="status">It’s a '+ans+'!</p>';
    if(!quiet)note(60,0,.3,2.4);setTimeout(()=>{if(!dead&&mode==='reveal')lullaby()},still?200:LATE*1000+1500);
    if(!still)for(let i=0;i<110;i++)setTimeout(()=>{if(!dead&&mode==='reveal')conf.push({x:rnd(0,W),y:-14,v:rnd(95,190),r:rnd(0,6),w:rnd(-.08,.08),p:rnd(0,6),s:rnd(5,9),h:i%2,c:[YARN[ans][0],YARN[ans][0],'#FFDB8E','#fff','#CDB8F0'][i%5]})},LATE*1000+1500+i*45);
    setTimeout(()=>{
      if(dead||mode!=='reveal')return;const T=typeof opt.tally==='function'?opt.tally():opt.tally,right=guess===ans;
      const g=guess?(right?'You guessed '+guess+', and you were right.':'You guessed '+guess+'. Surprise!'):'';
      ui.insertAdjacentHTML('beforeend','<div class="end fade"><h2>'+(quiet?'Yes, really!':'Hello, little '+ans)+'</h2>'+(quiet?'<p>It’s a '+ans+'. Mom and dad wanted you to find out like this.</p>':g?'<p>'+g+'</p>':'')+(T?'<p>So far, '+T.girl+' guessed girl and '+T.boy+' guessed boy.'+(T.note?' ('+T.note+')':'')+'</p>':'')+'<p class="q">“You knitted me together in my mother’s womb.”<br>Psalm 139:13 (ESV)</p><button class="again" type="button">Play it again</button></div>');
      ui.querySelector('.again').onclick=reset;if(opt.onDone)opt.onDone(ans,guess);
    },still?300:LATE*1000+3900);
  }
  function reset(){rows=[];balls=[];bits=[];conf=[];cnt.girl=cnt.boy=fly.girl=fly.boy=0;prog=0;played=0;holding=false;slide=0;last=-1;intro()}

  /* ---------- input ---------- */
  let keys=0,drag=false;const at=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  cv.onpointerdown=e=>{if(mode!=='play')return;drag=true;try{cv.setPointerCapture(e.pointerId)}catch(z){}const[px,py]=at(e),b=balls.filter(b=>!b.to&&Math.hypot(b.x-px,b.y-py)<44)[0];if(b){b.to=1;lamb.to=lerp(lamb.x,px,.5)}else lamb.to=px};
  cv.onpointermove=e=>{if(mode==='play'&&(drag||e.pointerType==='mouse'))lamb.to=at(e)[0]};cv.onpointerup=cv.onpointercancel=()=>{drag=false};
  const kd=e=>{if(mode==='play'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){keys=e.key==='ArrowLeft'?-1:1;e.preventDefault()}},ku=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')keys=0};
  addEventListener('keydown',kd);addEventListener('keyup',ku);

  /* ---------- clock ---------- */
  let raf=0;
  function tick(dt){
    now+=dt;step(dt);if(quiet&&mode==='play'&&rows.length<ROWS){const c=ui.querySelector('.hud .b');if(c)c.textContent=mmss(now-began)}
    if(mode==='hold'&&holding){
      prog=Math.min(ans?1:.97,prog+dt/4.6);const n=Math.min(T2.length,Math.floor(prog*T2.length*1.02)+1);while(played<n){note(T2[played],0,.55);played++}
      if(prog>=1&&ans){holding=false;reveal()}
    }
  }
  function loop(ms){if(dead)return;const dt=Math.min(.05,(ms-(t0||ms))/1000);t0=ms;tick(dt);draw();raf=requestAnimationFrame(loop)}
  const ro=new ResizeObserver(size);ro.observe(root);size();intro();raf=requestAnimationFrame(loop);
  return{
    stop(){dead=true;cancelAnimationFrame(raf);ro.disconnect();removeEventListener('keydown',kd);removeEventListener('keyup',ku);if(ac)ac.close().catch(()=>{});el.innerHTML=''},
    skip(){if(mode==='intro'){wake();play()}if(mode==='play'){rows=[];for(let i=0;i<ROWS;i++)rows.push(quiet?MIX[i%4]:i%2?BLUE:PINK);cnt.girl=cnt.boy=EACH;balls=[];took=34;quiet?toDone():toHold()}},
    state:()=>({mode,n:rows.length,cnt:{...cnt},lamb:lamb.x,prog,ans,balls:balls.map(b=>({x:b.x,y:b.y,k:b.k}))})
  };
}
