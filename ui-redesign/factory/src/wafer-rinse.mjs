// Top-down post-polish rinse. All distances, residue and speeds are game units.
// The wafer rotates underneath a nozzle controlled in stationary screen space.
const tau=2*Math.PI, jetRadius=.19;
export function createRinse(level={},wafer=1,assisted=false,seed=0){
  const n=level?.rinseSpots??5, difficulty=n-5;
  const phase=seed*tau+wafer*1.37;
  const spots=Array.from({length:n},(_,i)=>{
    const a=phase+i*2.4, radius=i===0?.12:i%2?.76:.46;
    const thick=i===1||i===3||i===6;
    const strength=(thick?.68:.34)+.035*difficulty;
    return {x:radius*Math.cos(a),y:radius*Math.sin(a),strength,left:strength,thick};
  });
  return {phase:'ready',assisted,spots,elapsed:0,angle:0,progress:0,left:n,
    sprayingTime:0,onTarget:0,speed:assisted?.31:.52+difficulty*.105,
    timeLimit:assisted?Infinity:level?.rinseTime??16};
}
export function advanceRinse(r,dt,jet){
  if(r.phase!=='active'||!(dt>0)||!Number.isFinite(dt))return;
  // Fixed upper bound per step keeps spray contact independent of refresh rate.
  let rest=Math.min(dt,r.timeLimit-r.elapsed);
  while(rest>1e-9&&r.left){
    const step=Math.min(1/120,rest);
    rest-=step;
    r.angle+=step*r.speed;
    r.elapsed+=step;
    if(!jet.down)continue;
    r.sprayingTime+=step;
    const c=Math.cos(r.angle),s=Math.sin(r.angle);
    const u=jet.x*c+jet.y*s,v=jet.y*c-jet.x*s;
    let contact=false;
    for(const spot of r.spots){
      if(spot.left<=0||Math.hypot(spot.x-u,spot.y-v)>jetRadius)continue;
      contact=true;
      spot.left=Math.max(0,spot.left-step);
      if(!spot.left)r.left--;
    }
    if(contact)r.onTarget+=step;
  }
  r.progress=r.left?1-r.spots.reduce((sum,p)=>sum+p.left/p.strength,0)/r.spots.length:1;
  if(!r.left)r.phase='success';
  else if(r.elapsed+1e-8>=r.timeLimit)r.phase='timeout';
}

const cx=320,cy=280,radius=220;
function circle(g,x,y,r,fill,line,width=2){
  g.beginPath();g.arc(x,y,r,0,tau);
  if(fill){g.fillStyle=fill;g.fill();}
  if(line){g.lineWidth=width;g.strokeStyle=line;g.stroke();}
}
function pipe(g,x,y,u,v,width,ink){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=ink;g.stroke();
}
// Static layers are cached once per visit. Paint only the spinning face,
// shrinking pools and water trail on each frame.
function layer(paint){
  const c=document.createElement('canvas');c.width=1280;c.height=1120;
  const g=c.getContext('2d');g.scale(2,2);g.translate(cx,cy);
  paint(g);return c;
}
// Shared handbook palette. The active face stays in the original normalized
// wafer coordinates. View changes scale the entire canvas, including hit testing.
const edge='#284b47', muted='#55746a', liquid='#15768d';
function lineGradient(g,x0,y0,x1,y1,colors){
  const fill=g.createLinearGradient(x0,y0,x1,y1);
  colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c));return fill;
}
const steel=['#90aaa9','#d8e4df','#f3f7ee','#b8ccc9','#9db6b6','#d5e3dc','#7e9c9e'];
function rect(g,x,y,w,h,r,fill,stroke=edge,weight=2){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=weight;g.stroke()}
}
function basin(g){
  // Slim, sectioned metal collar like the other top-down study diagrams.
  const s=g.createRadialGradient(0,6,222,0,6,268);
  s.addColorStop(0,'#203c3940');s.addColorStop(1,'#203c3900');
  circle(g,0,6,268,s);
  circle(g,0,3,248,lineGradient(g,-245,0,240,0,steel),'#637e7d',1.7);
  circle(g,0,0,244,lineGradient(g,-240,0,244,0,steel),edge,2);
  circle(g,0,0,237,'#779594',edge,1.5);
  circle(g,0,0,233,'#345858','#f8fff4',2);
  circle(g,0,0,225,'#1d4448');
  for(let i=0;i<12;i++){
    g.save();g.rotate(i*tau/12);
    if(i%3===0){
      circle(g,241,0,3.6,'#759493',edge,1.1);
      pipe(g,239,2,243,-2,1.2,'#eef4eb');
    }else pipe(g,238,0,243,0,1.4,'#668782');
    g.restore();
  }
}
function rack(g){
  rect(g,-301,-256,602,519,24,'#7a9595',edge,2);
  rect(g,-301,-263,602,518,24,lineGradient(g,0,-260,0,260,['#e4efe4','#b0cdba']),edge,2.4);
  for(const x of [-274,274])for(const y of [-233,225]){
    circle(g,x,y,6,'#8aa9a5',edge,1.5);pipe(g,x-3,y+3,x+3,y-3,1.8,'#effbf3');
  }
  for(const x of [-274,274])for(let j=-2;j<=2;j++)rect(g,x-6,j*18,12,5,2,'#8ca6a3',muted,1.5);
}
function silicon(g){
  g.save();
  circle(g,0,0,radius,lineGradient(g,-180,-175,145,225,
    ['#aed3c9','#bedbdb','#94c1c6','#89aeb6','#a1b9cb','#c0ced4']),'#bfdad4',2.5);
  g.clip();
  // Muted die lanes keep the two amber grades in clear contrast while moving.
  g.rotate(-.15);
  const d=29;
  for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){
    const x=i*d,y=j*d;
    if(Math.hypot(x+14,y+14)>218)continue;
    g.fillStyle='#315d6f18';g.fillRect(x+1,y+1,d-2,d-2);
    g.lineWidth=1;g.strokeStyle='#385e672e';g.strokeRect(x+1,y+1,d-2,d-2);
    g.fillStyle='#f1fff92d';g.fillRect(x+4,y+4,15,2);g.fillRect(x+4,y+6,2,9);
    g.fillStyle='#557d861d';g.fillRect(x+16,y+16,8,8);
  }
  g.rotate(-.38);
  g.fillStyle='#f7fff72b';g.fillRect(-230,-122,460,46);g.fillRect(-230,-67,460,10);
  g.rotate(.53);
  circle(g,0,0,216,null,'#ddf5e5',1.6);
  g.restore();
  g.beginPath();g.arc(0,220,7,Math.PI,tau);g.fillStyle='#244848';g.fill();g.lineWidth=1.5;g.strokeStyle='#e0f5ed';g.stroke();
}
function residue(g,p,i,contact){
  const f=p.left/p.strength,thick=p.thick&&p.left>.26;
  g.save();g.translate(p.x*radius,p.y*radius);g.rotate(Math.atan2(p.y,p.x)+Math.PI/2);
  const scale=.28+.72*Math.sqrt(f);
  g.scale(scale,scale);
  const stain=new Path2D(i%2?'M-43 7Q-38 -8 -24 -13Q-7 -20 14 -17Q34 -14 42 4Q45 14 30 16Q8 11 -12 16Q-52 29 -43 7Z':
    'M-39 6Q-29 -10 -12 -15Q10 -22 27 -5Q45 11 29 18Q7 12 -10 18Q-44 25 -39 6Z');
  g.fillStyle=thick?'#e59340':'#ffda7e';g.fill(stain);
  g.save();g.clip(stain);
  if(thick)for(let x=-75;x<60;x+=9)pipe(g,x,30,x+55,-30,3.7,'#ae561f');
  g.restore();
  g.strokeStyle=thick?'#944b1d':'#ab7126';g.lineWidth=2;g.stroke(stain);
  for(const [x,y,k] of [[-46,1,3],[-38,-8,2],[40,20,3.2],[47,14,1.7]])
    circle(g,x,y,k,thick?'#dd8536':'#ffdc85','#a7631d',1);
  g.restore();
  if(f<.99||contact){
    g.beginPath();g.arc(p.x*radius,p.y*radius,36,-Math.PI/2,tau*f-Math.PI/2);g.strokeStyle='#255e4a';g.lineWidth=4;g.stroke();
  }
}
function tick(g,x,y){
  circle(g,x,y,12.5,'#236953','#e7f6de',1.6);
  pipe(g,x-6,y,x-1.6,y+4,2.9,'white');pipe(g,x-1.6,y+4,x+6.5,y-5,2.9,'white');
}
function sprayer(g,jet,r,mode){
  const active=r.phase==='active';
  const parked=!active||(!r.sprayingTime&&!jet.down&&jet.x===.2&&jet.y===.07);
  const dx=jet.x*radius,dy=jet.y*radius;
  const pivotX=274,pivotY=-208;
  const a=parked?2.49:Math.atan2(dy-pivotY,dx-pivotX);
  const length=parked?100:Math.hypot(dy-pivotY,dx-pivotX)-51;
  const on=active&&jet.down,t=r.elapsed;
  if(!parked){
    const rad=jetRadius*radius;
    circle(g,dx,dy,rad,on?'#86e0eb59':'#eafcfd26','#215565',3);
    circle(g,dx,dy,rad-2,null,'#f7fffe',2);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2,x=Math.cos(a),y=Math.sin(a);
      pipe(g,dx+(rad-6)*x,dy+(rad-6)*y,dx+(rad+3)*x,dy+(rad+3)*y,3,edge);
    }
    if(on){
      for(let k=0;k<2;k++){
        const f=(t*2.5+k*.5)%1;
        circle(g,dx,dy,rad*f,null,'rgba(239,255,255,'+(1-f)+')',3);
      }
      for(let k=0;k<15;k++){
        const a=k*2.4,f=(t*1.8+k*.34)%1,dist=14+38*f;
        const x=dx+Math.cos(a)*dist,y=dy+Math.sin(a)*dist;
        circle(g,x,y,1+2*(1-f),'#e5ffff','#4195a6',.9);
      }
    }else circle(g,dx,dy,4,'white',edge,2);
  }
  g.save();g.translate(pivotX,pivotY);g.rotate(a);
  const pipeFill=lineGradient(g,0,-10,0,10,steel);
  g.save();if(length>150)g.globalAlpha=.8;
  rect(g,0,-10,length-6,20,3,pipeFill,edge,2.3);
  g.restore();
  circle(g,0,0,21,pipeFill,edge,2.4);
  circle(g,0,0,12,'#739597',edge);
  pipe(g,-5,5,5,-5,2,'#dcefde');
  g.translate(length,0);
  if(on){
    g.beginPath();g.moveTo(0,-5);g.lineTo(51,-20);g.quadraticCurveTo(60,0,51,20);g.lineTo(0,5);g.closePath();
    g.fillStyle='#48b2c898';g.fill();
    for(let j=-2;j<3;j++)pipe(g,0,j*2,49+3*Math.sin(t*29+j),j*10,3,j%2?'#237e9ead':'#f3ffffc2');
  }else if(parked&&r.phase==='ready'&&mode!=='detail'){
    const p=new Path2D('M8 0Q24 -14 28 0Q24 14 8 0Z');
    g.fillStyle='#51b6c9';g.fill(p);g.strokeStyle=liquid;g.lineWidth=1.3;g.stroke(p);
    pipe(g,16,2,21,3,2,'#ddfaf7');
  }
  rect(g,-34,-15,24,30,4,lineGradient(g,0,-16,0,16,['#96b2b0','#4b7272']),edge,2);
  rect(g,-16,-17,10,34,3,'#4c706e');
  rect(g,-6,-8,10,16,1,pipeFill,edge,1.6);
  g.restore();
}
function painter(canvas){
  const base=layer(basin),face=layer(silicon),shell=layer(rack),g=canvas.getContext('2d');
  const dialog=canvas.closest('dialog');
  return (r,jet)=>{
    const mode=dialog.dataset.view;
    g.setTransform(2,0,0,2,640,560);g.clearRect(-cx,-cy,640,560);
    g.lineJoin=g.lineCap='round';
    if(mode==='overview')g.drawImage(shell,-cx,-cy,640,560);
    g.drawImage(base,-cx,-cy,640,560);
    g.save();g.rotate(r.angle);g.drawImage(face,-cx,-cy,640,560);
    const u=jet.x*Math.cos(r.angle)+jet.y*Math.sin(r.angle),v=jet.y*Math.cos(r.angle)-jet.x*Math.sin(r.angle);
    for(const [i,p] of r.spots.entries())if(p.left)residue(g,p,i,jet.down&&Math.hypot(p.x-u,p.y-v)<=jetRadius);
    g.restore();
    for(const p of r.spots)if(!p.left)tick(g,(p.x*Math.cos(r.angle)-p.y*Math.sin(r.angle))*radius,(p.x*Math.sin(r.angle)+p.y*Math.cos(r.angle))*radius);
    sprayer(g,jet,r,mode);
  };
}

function bindViews(dialog,live,wafer,draw){
  const buttons=dialog.querySelectorAll('[data-rinse-view]');
  dialog.dataset.view='face';
  // Starting from a pointer on the wafer must not shift its position when
  // the two actions disappear and the native dialog recentres itself.
  const reserveControls=()=>{
    if(dialog.dataset.phase!=='ready')return;
    const height=dialog.querySelector('.mini-instrument-controls').offsetHeight;
    dialog.style.setProperty('--rinse-control-height',height+'px');
  };
  for(const type of ['pointerdown','keydown','click'])dialog.addEventListener(type,reserveControls,true);
  if(live){
    dialog.querySelector('#rinse-title').textContent=wafer+'번 웨이퍼 세정';
    dialog.querySelector('#rinse-wafer').textContent='';
  }
  for(const button of buttons)button.onclick=()=>{
    dialog.dataset.view=button.dataset.rinseView;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
    draw();
    if(dialog.dataset.phase==='active')dialog.querySelector('canvas').focus({preventScroll:true});
  };
}
function refreshDiagram(dialog,r){
  const particles=dialog.querySelector('#rinse-grains').children;
  const visible=Math.ceil((1-r.progress)*particles.length);
  for(let i=0;i<particles.length;i++){
    const opacity=i<visible?'1':'0';
    if(particles[i].style.opacity!==opacity)particles[i].style.opacity=opacity;
  }
}

let opened;
function close(){
  opened?.();
}
function open(options={}){
  close();
  const dialog=document.createElement('dialog');
  dialog.id='rinse-dialog';dialog.setAttribute('aria-labelledby','rinse-title');
  dialog.innerHTML=`
<div class="pm-head">
  <p id="rinse-wafer">작업대 연습</p>
  <button id="rinse-close" type="button" aria-label="세정대 닫기">×</button>
  <h2 id="rinse-title">웨이퍼 세정</h2>
</div>
<div class="mini-console-body">
  <div class="mini-scene-well">
    <div class="rinse-stage">
      <canvas tabindex="0" width="1280" height="1120" aria-label="웨이퍼 세정면 · 노란 자국을 누르고 따라가세요. 방향키로 이동하고 스페이스 키로 물을 쏠 수 있어요." aria-describedby="rinse-guide"></canvas>
    </div>
    <div class="rinse-key">
      <span><i></i>옅은 자국</span>
      <span><i></i>짙은 자국</span>
      <span><i></i>세정 완료</span>
    </div>
  </div>
  <section class="mini-instrument-controls">
    <div class="mini3d-controls">
      <div class="mini3d-views" role="group" aria-label="세정대 보기">
        <button type="button" data-rinse-view="face" aria-pressed="true">세정면</button>
        <button type="button" data-rinse-view="detail" aria-pressed="false">부위 확대</button>
        <button type="button" data-rinse-view="overview" aria-pressed="false">장비 전체</button>
      </div>
      <div class="study-plate">
        <svg class="hb-plate" viewBox="0 0 320 134" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="노즐에서 나온 물이 웨이퍼 위의 슬러리 잔여물을 씻어 내는 단면도">
          <defs>
            <linearGradient id="r-steel"><stop stop-color="#90aaa9"/><stop offset=".18" stop-color="#d8e4df"/><stop offset=".36" stop-color="#f3f7ee"/><stop offset=".65" stop-color="#b8ccc9"/><stop offset=".83" stop-color="#9db6b6"/><stop offset="1" stop-color="#7e9c9e"/></linearGradient>
            <linearGradient id="r-gold" x2="0" y2="1"><stop stop-color="#ffdc96"/><stop offset=".5" stop-color="#edaa5f"/><stop offset="1" stop-color="#c7783b"/></linearGradient>
            <linearGradient id="r-slate" x2="0" y2="1"><stop stop-color="#779397"/><stop offset="1" stop-color="#425e64"/></linearGradient>
            <linearGradient id="r-liquid" x2="0" y2="1"><stop stop-color="#adf0f5"/><stop offset=".57" stop-color="#5ebbd0"/><stop offset="1" stop-color="#2985a2"/></linearGradient>
            <pattern id="r-hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 1 1-1M0 5 5 0M4 6 6 4" fill="none" stroke="#274940" opacity=".22" stroke-width=".9"/></pattern>
          </defs>
          <g stroke="#284b47" stroke-width="1.4">
            <path fill="url(#r-steel)" d="M137 9H207V19H147Q143 19 143 23V35H130V18Q130 9 137 9Z"/>
            <path fill="none" stroke="#fffdf4" d="M134 26V19Q134 13 140 13H206"/>
            <rect x="125" y="30" width="23" height="9" rx="2" fill="url(#r-slate)"/>
            <rect x="130" y="39" width="13" height="5" fill="url(#r-steel)"/>
            <rect x="137" y="103" width="46" height="16" fill="url(#r-steel)"/>
            <rect x="109" y="97" width="102" height="11" rx="2" fill="url(#r-slate)"/>
            <rect x="74" y="90" width="172" height="12" rx="3" fill="url(#r-steel)"/>
            <path d="M78 94H243" stroke="#f5f8ed"/>
            <rect x="51" y="80" width="218" height="10" rx="1.5" fill="url(#r-gold)"/>
            <rect x="51" y="80" width="218" height="10" fill="url(#r-hatch)" stroke="none"/>
          </g>
          <g fill="url(#r-liquid)" stroke="#15768d" stroke-width="1.1">
            <path d="M134 45H139Q140 67 150 72Q160 74 185 78H73Q98 77 117 72Q133 69 134 45Z"/>
            <path d="M128 68 117 56M145 67 156 57M112 64 106 62M155 66 165 64" stroke-width="2"/>
            <path d="M142 69Q136 61 137 48" stroke="#eefffc" stroke-width="2"/>
            <path d="M97 71H74l5-4m-5 4 5 4M166 71H185l-5-4m5 4-5 4" fill="none" stroke-width="1.6"/>
          </g>
          <g fill="#f4c968" stroke="#a75e20" stroke-width=".95" id="rinse-grains">
            <circle cx="202" cy="77" r="2.5"/><circle cx="209" cy="75" r="4"/><circle cx="217" cy="76" r="3"/><circle cx="224" cy="77" r="2"/><circle cx="234" cy="77" r="2.5"/>
          </g>
          <g stroke="#55746a" stroke-width="1.1" fill="none">
            <path d="M129 34 109 20H59M212 71 226 52H289M237 85 251 111H293"/>
            <g fill="#fffdf2"><circle cx="129" cy="34" r="2.2"/><circle cx="212" cy="71" r="2.2"/><circle cx="237" cy="85" r="2.2"/></g>
          </g>
          <g font-size="12" font-weight="700" fill="#284b47">
            <text x="64" y="16">세정 노즐</text><text x="230" y="48" fill="#a75e20">잔여물</text><text x="254" y="107">웨이퍼</text>
            <text x="86" y="56" fill="#15768d">물</text>
          </g>
        </svg>
      </div>
    </div>
    <p id="rinse-guide">노란 자국을 꾹 누르고 회전에 맞춰 따라가세요. 짙은 자국은 더 오래 씻어야 해요.</p>
    <div class="pm-readings">
      <b id="rinse-readout">남은 자국 <span id="rinse-left"></span> · 세정률 <span id="rinse-percent"></span></b>
      <span id="rinse-clock">남은 시간 <span id="rinse-time"></span></span>
    </div>
    <progress class="pm-progress" id="rinse-coverage" max="1" value="0" aria-label="세정률"></progress>
    <div class="pm-feedback">
      <p id="rinse-status" role="status"></p>
      <button id="rinse-assist" type="button">시간 제한 없이 연습</button>
    </div>
    <div class="pm-buttons rinse-actions">
      <button id="rinse-start" type="button">세정 시작</button>
      <button id="rinse-continue" hidden type="button"></button>
    </div>
  </section>
</div>`;
  document.body.append(dialog);
  const el=name=>dialog.querySelector('#rinse-'+name),canvas=dialog.querySelector('canvas');
  const paint=painter(canvas),results=globalThis.CMPMiniResults;
  const live=!!options.onContinue,wafer=options.waferNumber||1;
  const seed=Math.random(),level=options.challenge;
  const jet={x:.2,y:.07,down:false},keys=new Set();
  let r=createRinse(level,wafer,false,seed),id=null,frame=null,last=0;
  const context=()=>({live,wafer:live?wafer:null,assisted:r.assisted,challenge:level});
  function release(){
    if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    id=null;keys.clear();jet.down=false;
  }
  function dispose(){
    if(opened!==dispose)return;
    opened=null;release();cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',pause);
    if(dialog.open)dialog.close();
    dialog.remove();
    if(options.opener?.isConnected)options.opener.focus({preventScroll:true});
  }
  function draw(){
    paint(r,jet);refreshDiagram(dialog,r);
    const remaining=Math.max(0,r.timeLimit-r.elapsed);
    el('time').textContent=r.assisted?'제한 없음':remaining.toFixed(1)+'초';
    el('left').textContent=r.left+'곳';
    el('percent').textContent=Math.min(r.left?99:100,Math.floor(r.progress*100+1e-9))+'%';
    el('coverage').value=r.progress;
    dialog.dataset.low=String(remaining<=3&&r.phase==='active');
  }
  function finish(){
    release();dialog.dataset.phase=r.phase;
    const pass=r.phase==='success',locked=!!options.operation;
    el('continue').hidden=!pass;
    el('continue').textContent=live?options.continueLabel||'세정 완료':options.practiceLabel||'종목 선택으로';
    el('start').hidden=locked;el('assist').hidden=locked;
    el('start').textContent=pass?'다시 연습':'다시 세정';
    results.complete(dialog,'rinse',r);
    (pass?el('continue'):el('start')).focus({preventScroll:true});
  }
  function move(x,y){
    const k=Math.max(1,Math.hypot(x,y));jet.x=x/k;jet.y=y/k;
  }
  function loop(now){
    if(!dialog.open||r.phase!=='active')return;
    const dt=Math.max(0,(now-last)/1000);last=now;
    if(keys.size){
      const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
      const dy=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
      move(jet.x+dx*dt*1.38,jet.y+dy*dt*1.38);
    }
    advanceRinse(r,dt,jet);
    results.watch(dialog,r);
    draw();
    if(r.phase!=='active'){finish();return;}
    frame=requestAnimationFrame(loop);
  }
  function pause(){
    if(r.phase!=='active')return;
    release();cancelAnimationFrame(frame);
    if(!document.hidden){last=performance.now();frame=requestAnimationFrame(loop);}
  }
  function start(assisted){
    if(r.phase==='active'||dialog.dataset.lockedResult)return;
    release();r=createRinse(level,wafer,assisted,seed);r.phase='active';
    jet.x=.2;jet.y=.07;
    el('start').hidden=el('assist').hidden=el('continue').hidden=true;
    el('status').textContent='다른 곳으로 옮길 땐 손을 떼세요.';
    results.begin(dialog,'rinse',context());
    dialog.dataset.phase='active';
    canvas.focus({preventScroll:true});draw();
    last=performance.now();frame=requestAnimationFrame(loop);
  }
  function point(e){
    const b=canvas.getBoundingClientRect();
    return [((e.clientX-b.left)*640/b.width-cx)/radius,((e.clientY-b.top)*560/b.height-cy)/radius];
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||id!=null)return;
    const xy=point(e);if(Math.hypot(...xy)>1.08)return;
    e.preventDefault();
    if(r.phase==='ready')start(false);
    if(r.phase!=='active')return;
    id=e.pointerId;canvas.setPointerCapture(id);move(...xy);jet.down=true;
  };
  canvas.onpointermove=e=>{
    if(r.phase==='active'&&(id===e.pointerId||id==null&&e.pointerType==='mouse'))move(...point(e));
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    if(id===e.pointerId)release();
  };
  canvas.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;
    e.preventDefault();if(r.phase==='ready')start(false);
    if(r.phase!=='active')return;
    keys.add(e.key);if(e.key===' ')jet.down=true;
  };
  canvas.onkeyup=e=>{keys.delete(e.key);if(e.key===' '&&id==null)jet.down=false;};
  canvas.onblur=release;
  canvas.oncontextmenu=e=>e.preventDefault();
  el('close').onclick=dispose;
  el('start').onclick=()=>start(false);
  el('assist').onclick=()=>start(true);
  el('continue').onclick=()=>{
    if(r.phase!=='success'||!dialog.open)return;
    dispose();options.onContinue?.();
  };
  opened=dispose;dialog.onclose=dispose;
  document.addEventListener('visibilitychange',pause);
  dialog.dataset.phase='ready';dialog.dataset.kind='rinse';
  el('status').textContent='연마 후 남은 슬러리를 씻어 내세요.';
  if(live)el('assist').textContent='도움 모드 · 시간 제한 없음';
  results.prepare(dialog,'rinse',context());
  bindViews(dialog,live,wafer,draw);
  dialog.showModal();draw();el('start').focus({preventScroll:true});
}
if(typeof window!=='undefined')window.CMPWaferRinse={open,close};
