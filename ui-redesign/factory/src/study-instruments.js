// The game modules own round state. These diagrams only read it.
const book = {landing:'head', pressure:'force', slurry:'liquid', rotation:'spin', condition:'dress'};
const pct = x => 100*x+'%';
const setText = (node, text) => { if(node.textContent!==text)node.textContent=text; };
function part(parent, cls, html){
  const node=document.createElement('div');
  node.className=cls;
  node.innerHTML=html;
  parent.append(node);
  return node;
}
function installDial(v){
  const ticks=Array.from({length:24},(_,i)=>
    '<path transform="rotate('+i*15+')" d="M0 -45v'+(i%3===0?11:5)+'" stroke-width="'+(i%3===0?3:1.5)+'"/>').join('');
  const dial=part(v.plate,'study-dial',
    '<span>기준 박자로 본 무늬</span>'+
    '<svg viewBox="-60 -60 120 120" aria-hidden="true">'+
    '<circle r="51" fill="#cae4cc" stroke="#244d44" stroke-width="2"/>'+
    '<circle r="31" stroke="#85b69a" fill="#e2efdb"/><circle r="9" fill="#305a50"/>'+
    '<g stroke="#477864">'+ticks+'<path d="M0 -45V-15" stroke="#b96125" stroke-width="6" stroke-linecap="round"/></g>'+
    '<path d="M-6 -60H6L0 -49Z" fill="#244d44"/></svg><strong></strong>');
  v.dial=dial.querySelector('g');
  v.direction=dial.querySelector('strong');
}
function installSlider(v,panel){
  const flow=v.kind==='slurry';
  v.gauge=part(panel,'study-slider',
    '<div><b>'+(flow?'밸브 설정':'회전 속도')+'</b><output></output></div>'+
    '<div class="study-track"><i class="study-range"></i><i class="study-actual"></i>'+
    '<input type="range" min="0" max="100" step="0.5" aria-label="'+(flow?'슬러리 공급 설정':'플래튼 회전 설정')+'"></div>'+
    '<div class="study-scale"><span>'+(flow?'적게':'느리게')+'</span><b>◆ 실제</b><span>'+(flow?'많이':'빠르게')+'</span></div>');
  v.slider=v.gauge.querySelector('input');v.range=v.gauge.querySelector('.study-range');
  v.actual=v.gauge.querySelector('.study-actual');v.command=v.gauge.querySelector('output');
  v.slider.addEventListener('input',()=>{
    v.record.input?.('begin',Number(v.slider.value)/100);
    v.record.input?.('release');
  });
  const hold=part(v.dialog.querySelector('.pm-readings'),'study-hold','<span>연속 유지</span><b></b>');
  v.hold=hold.querySelector('b');v.holdRow=hold;
  if(!flow){
    installDial(v);
    v.lamps=part(panel,'mini3d-lamps','<span><i></i>기준 박자</span><span><i></i>내 회전</span>').querySelectorAll('i');
  }
}
export function installStudy(v,panel){
  const kind=v.kind;
  v.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  if(kind==='endpoint')return;
  v.plate=part(kind==='condition'?panel:v.viewport,'study-plate',window.CMPHandbookArt.diagram(book[kind]));
  v.moving=v.plate.querySelector('[data-carrier],[data-contact],[data-spokes]');
  if(kind==='pressure')return;
  if(kind==='landing'){
    v.meter=part(v.host.parentElement,'mini3d-timing',
      '<div><b>감속 타이밍</b><span></span></div><div class="mini3d-timing-track">'+
      '<i class="mini3d-band"></i><i class="mini3d-precise"></i><b class="mini3d-needle"></b></div>');
    return;
  }
  const [instruction,gesture]={
    slurry:['밸브를 초록 띠에 맞춰요. 실제 유량도 띠에 들어오면 1.15초 동안 유지하세요.','슬라이더를 좌우로 밀거나 ← → 키로 조절해요.'],
    rotation:['기준과 같은 빠르기로 두 바퀴를 유지해요. 램프는 깜박이는 간격만 같으면 돼요.','무늬가 흐르면 슬라이더나 ← → 키로 조절해요.'],
    condition:['색이 남은 고리를 꾹 누르세요. 짙은 자국일수록 디스크가 여러 번 지나가야 해요.','안팎으로 드래그 · Space 접촉 전환 · ← → 이동']
  }[kind];
  v.dialog.querySelector('#pm-instructions').textContent=instruction;
  v.dialog.querySelector('#pm-gesture').textContent=gesture;
  if(kind==='condition')return;
  if(kind==='slurry'){
    v.drops=v.plate.querySelectorAll('[data-drop]');
    v.flowLine=v.plate.querySelector('.hb-flow');
    v.flowPhase=0;v.lastTime=0;
  }
  installSlider(v,panel);
}
function landing(v,r){
  const meter=v.meter;
  const band=meter.querySelector('.mini3d-band'),fine=meter.querySelector('.mini3d-precise');
  band.style.left=pct(r.center-r.band);band.style.width=pct(r.band*2);
  fine.style.left=pct(r.center-r.precise);fine.style.width=pct(r.precise*2);
  meter.querySelector('.mini3d-needle').style.left=pct(r.fraction);
  setText(meter.querySelector('span'),r.result?'내 입력 '+(100*r.fraction).toFixed(1)+' / 100':
    r.phase==='sweeping'?(r.direction>0?'오른쪽으로 →':'← 왼쪽으로'):'신호 대기');
  const gap=r.phase==='success'?0:v.reducedMotion.matches?12:16-14*r.fraction;
  v.moving.setAttribute('transform','translate(0 -'+gap+')');
}
function slider(v,r){
  const {tolerance,periodFor,rotationFeedback}=window.CMPPolishMicrogames;
  const flow=v.kind==='slurry', active=v.dialog.dataset.phase==='active';
  const span=periodFor(0)-periodFor(1);
  const center=flow?r.target:(periodFor(0)-r.target)/span;
  const half=tolerance(r)/(flow?1:span);
  const command=flow?(20+160*r.control).toFixed(1)+'%':periodFor(r.control).toFixed(2)+'초/회';
  v.slider.value=r.control*100;v.slider.disabled=!active;
  v.slider.setAttribute('aria-valuetext',command);
  setText(v.command,command);
  v.range.style.left=pct(center-half);v.range.style.width=pct(2*half);
  v.actual.style.left=pct(r.actual);
  const goal=flow?1.15:2;
  const done=r.phase==='success'?goal:Math.floor(100*r.stable)/100;
  setText(v.hold,done.toFixed(2)+' / '+goal+(flow?'초':'바퀴'));
  if(flow){
    const dt=Math.max(0,r.elapsed-v.lastTime);v.lastTime=r.elapsed;
    if(v.reducedMotion.matches)return;
    v.flowPhase=(v.flowPhase+dt*(.55+r.actual*2.3))%1;
    v.drops.forEach((drop,i)=>{
      const t=(v.flowPhase+.5*i)%1;
      drop.setAttribute('transform','translate(0 '+(t*34-9-18*i)+')');
      drop.style.opacity=Math.min(1,t*8,(1-t)*8);
    });
    v.flowLine.style.strokeDashoffset=-44*v.flowPhase;
  }else{
    const f=rotationFeedback(r),moving=active&&!v.reducedMotion.matches;
    v.lamps[0].classList.toggle('lit',moving&&f.referenceLit);
    v.lamps[1].classList.toggle('lit',moving&&f.actualLit);
    setText(v.direction,{slow:'조금 더 빠르게 →',fast:'← 조금 더 느리게',matched:'기준과 같은 빠르기'}[f.direction]);
    if(!v.reducedMotion.matches){
      v.dial.setAttribute('transform','rotate('+360*f.drift+')');
      v.moving.setAttribute('transform','rotate('+360*r.revolutions+' 154 84)');
    }
  }
}
export function drawStudy(v,r){
  if(v.meter)landing(v,r);
  if(v.slider)slider(v,r);
  if(v.kind==='pressure')v.moving.style.opacity=.24+.76*r.pressure;
}
