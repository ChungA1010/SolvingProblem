/* Synthetic optical endpoint exercise. The campaign owns any incident response. */
(function(root,make){const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.CMPEndpoint=api;})(globalThis,function(){
  'use strict';
  const tick=1/120,limit=14;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{const p=clamp(n);return p*p*(3-2*p);};
  function createRound(seed=1,assisted=false,level=null){
    const s=(Number.isFinite(seed)?Math.floor(Math.abs(seed)):1)>>>0;
    let bits=s;
    const random=()=>{bits=(bits+0x6D2B79F5)>>>0;let t=bits;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
    const endpoint=5+random()*8,transitionDuration=1.05+random()*.65;
    const baseline=.73+random()*.12,low=.24+random()*.10,dips=[];
    const minDips=assisted?0:level?.dips??0;
    const count=minDips+Math.floor(random()*(4-minDips)),slot=(endpoint-transitionDuration-.95)/Math.max(1,count);
    for(let i=0;i<count;i++){
      // Separate disturbances so overlapping dips cannot imitate a sustained transition.
      const width=Math.min(.25+random()*.4,slot*.65);
      const start=.6+i*slot+random()*(slot-width);
      dips.push({start,width,depth:baseline-low+.02+random()*.05});
    }
    const round={seed:s,endpoint,transitionDuration,baseline,low,dips,elapsed:0,remainder:0,phase:'active',assisted,tolerance:assisted?.85:level?.stop??.5};
    // Score the sustained signal that the player can see, not the hidden end of the synthetic ramp.
    let start=null;
    for(let i=0;i<=limit/tick;i++){
      if(signalAt(round,i*tick)>=.4){start=null;continue;}
      if(start===null)start=i;
      if((i-start)*tick>=.6-1e-9)return {...round,decisionAt:i*tick};
    }
    throw new Error('종점 연습 신호에 유효한 구간이 없습니다.');

  }
  function observationAt(r,t){
    // Only the observed signal is public; no live answer/film-confirmation cue.
    return {signal:signalAt(r,t)};
  }
  function signalAt(r,t){
    const phase=r.seed*.03,noise=.012*Math.sin(t*19+phase)+.008*Math.sin(t*31-phase);
    const progress=smooth((t-(r.endpoint-r.transitionDuration))/r.transitionDuration);
    let signal=r.baseline-(r.baseline-r.low)*progress+noise;
    // Short disturbances recover. The sustained transition is recognized from signal history.
    for(const dip of r.dips){const p=(t-dip.start)/dip.width;if(p>0&&p<1)signal-=dip.depth*smooth(p/.15)*smooth((1-p)/.15);}
    return Math.max(.08,Math.min(.95,signal));
  }
  function advanceRound(previous,seconds){
    if(previous.phase!=='active'||!Number.isFinite(seconds)||seconds<=0)return previous;
    const r={...previous},budget=r.remainder+Math.min(seconds,limit),count=Math.floor((budget+1e-10)/tick);
    r.remainder=Math.max(0,budget-count*tick);
    for(let i=0;i<count;i++){r.elapsed+=tick;if(r.elapsed+1e-8>=limit){r.elapsed=limit;r.phase='timeout';break;}}
    return r;
  }
  function stopRound(r){if(r.phase!=='active')return r;return {...r,phase:r.elapsed>=r.decisionAt-1e-9&&r.elapsed<=r.decisionAt+r.tolerance+1e-9?'success':'failed'};}
  let dialog,round,options,frame=0,last=null,paused=false;
  const q=id=>dialog.querySelector('#ep-'+id);
  function halt(){cancelAnimationFrame(frame);frame=0;last=null;}
  function paint(){
    globalThis.CMPMini3D?.sync('endpoint',dialog,round);
    const observed=observationAt(round,round.elapsed);
    q('time').textContent=round.elapsed.toFixed(1)+'초';q('value').textContent=observed.signal.toFixed(3);
    const {g,w,h}=globalThis.CMPStudyPlot(q('graph'));
    const x=t=>37+(w-59)*t/limit,y=n=>h-24-n*(h-36);
    g.clearRect(0,0,w,h);g.fillStyle='#fffdf5';g.fillRect(0,0,w,h);g.font='600 '+(w<460?11:13)+'px Pretendard, sans-serif';g.lineWidth=1;
    for(let n=0;n<=1.001;n+=.2){if(h<138&&n>.01&&n<.99&&Math.abs(n-.4)>.01)continue;g.strokeStyle='#c8cebd';g.beginPath();g.moveTo(37,y(n));g.lineTo(w-22,y(n));g.stroke();g.fillStyle=Math.abs(n-.4)<.001?'#ad531d':'#47685e';g.fillText(n.toFixed(2),4,y(n)+4);}
    for(let t=0;t<=limit;t+=2){g.fillStyle='#63705e';g.fillText(t+'초',x(t)-6,h-5);}
    g.fillStyle='#d5ddc033';g.fillRect(37,y(.4),w-59,y(0)-y(.4));g.setLineDash([4,4]);g.strokeStyle='#b66821';g.beginPath();g.moveTo(37,y(.4));g.lineTo(w-22,y(.4));g.stroke();g.setLineDash([]);
    if(['success','failed','timeout'].includes(round.phase)){
      g.fillStyle='#5dab8199';g.fillRect(x(round.decisionAt),12,x(Math.min(limit,round.decisionAt+round.tolerance))-x(round.decisionAt),h-36);
      g.strokeStyle='#6c8f56';g.beginPath();g.moveTo(x(round.decisionAt),12);g.lineTo(x(round.decisionAt),h-24);g.stroke();
    }
    g.strokeStyle='#17675d';g.lineWidth=w<460?2:3;g.beginPath();
    for(let t=0;t<=round.elapsed+1e-9;t+=1/60){const px=x(t),py=y(signalAt(round,t));if(t===0)g.moveTo(px,py);else g.lineTo(px,py);}g.stroke();
    g.fillStyle='#bd7a3b';g.beginPath();g.arc(x(round.elapsed),y(signalAt(round,round.elapsed)),4,0,Math.PI*2);g.fill();
    paintRecent();
  }
  function paintRecent(){
    const {g,w,h}=globalThis.CMPStudyPlot(q('recent')),span=2,start=round.elapsed-span;
    const x=t=>38+(w-52)*(t-start)/span,y=n=>h-20-n*(h-50);
    g.clearRect(0,0,w,h);g.fillStyle='#fffdf5';g.fillRect(0,0,w,h);g.font='600 '+(w<460?11:13)+'px Pretendard, sans-serif';g.lineWidth=1;
    g.fillStyle='#d5ddc055';g.fillRect(38,y(.4),w-52,y(0)-y(.4));
    g.strokeStyle='#b66821';g.setLineDash([4,4]);g.beginPath();g.moveTo(38,y(.4));g.lineTo(w-14,y(.4));g.stroke();g.setLineDash([]);g.fillStyle='#725b3b';g.fillText('0.40',3,y(.4)+4);
    // Static 0.6 s ruler, not a computed readiness light or countdown.
    g.strokeStyle='#356e70';g.lineWidth=2;g.beginPath();g.moveTo(x(round.elapsed-.6),24);g.lineTo(x(round.elapsed),24);g.stroke();
    for(const t of [round.elapsed-.6,round.elapsed]){g.beginPath();g.moveTo(x(t),20);g.lineTo(x(t),28);g.stroke();}
    g.fillStyle='#52624c';g.fillText('0.6초',x(round.elapsed-.6)+10,16);g.fillText('2초 전',38,h-6);g.fillText('현재',w-39,h-6);
    g.strokeStyle='#17675d';g.lineWidth=3;g.beginPath();let first=true;
    for(let t=Math.max(0,start);t<=round.elapsed+1e-9;t+=1/120){if(first){g.moveTo(x(t),y(signalAt(round,t)));first=false;}else g.lineTo(x(t),y(signalAt(round,t)));}
    g.lineTo(x(round.elapsed),y(signalAt(round,round.elapsed)));g.stroke();
    g.fillStyle='#b96221';g.beginPath();g.arc(x(round.elapsed),y(signalAt(round,round.elapsed)),3.5,0,Math.PI*2);g.fill();
  }
  function present(){
    dialog.dataset.phase=round.phase;
    const active=round.phase==='active',won=round.phase==='success';
    q('stop').disabled=!active;q('start').hidden=active;q('assist').hidden=active||round.assisted||won;
    q('start').textContent=round.phase==='ready'?'신호 관찰 시작':'다시 관찰';
    q('continue').disabled=!!options.onContinue&&!won;
    q('status').textContent=paused?'잠시 멈춤 · 화면으로 돌아오면 이어집니다.':active?'확대 그래프 오른쪽의 0.6초 눈금과 비교해요.':won?'종점 구간에서 정지했어요.':round.phase==='ready'?'신호가 잠깐 내려갔다가 다시 오를 수 있어요.':round.phase==='timeout'?'정지가 늦었어요. 낮은 구간이 충분히 이어졌는지 그래프를 확인하세요.':round.elapsed<round.decisionAt?'조금 일렀어요. 신호가 0.40 아래에서 0.6초 이어져야 해요.':'조금 늦었어요. 초록 구간에서 멈춰 보세요.';
    globalThis.CMPMiniResults?.complete(dialog,'endpoint',round);paint();
  }
  function schedule(){if(!frame&&!paused&&!document.hidden&&dialog.open&&round.phase==='active')frame=requestAnimationFrame(animate);}
  function sync(now){
    if(last!==null)round=advanceRound(round,Math.min(.15,Math.max(0,(now-last)/1000))*(round.assisted?.65:1));
    last=now;
    if(round.phase==='active'&&globalThis.CMPMiniResults?.watch(dialog,round))round.phase='failed';
  }
  function animate(now){frame=0;if(paused||document.hidden||!dialog.open||round.phase!=='active')return;sync(now);if(round.phase!=='active'){halt();present();}else{paint();schedule();}}
  function start(assisted=false){
    halt();globalThis.CMPFeedback?.unlock();round=createRound(Math.floor(Math.random()*4294967296),assisted,options.challenge);paused=document.hidden;
    globalThis.CMPMiniResults?.begin(dialog,'endpoint',{live:!!options.onContinue,wafer:options.waferNumber,assisted,challenge:options.challenge});
    present();q('stop').focus({preventScroll:true});schedule();
  }
  function stop(){if(!dialog.open||paused||document.hidden||round.phase!=='active')return;sync(performance.now());round=stopRound(round);halt();globalThis.CMPFeedback?.play(round.phase==='success'?'landing-good':'landing-miss');present();}
  function finish(submit=false){
    if(!dialog?.open||(submit&&options.onContinue&&round.phase!=='success'))return;
    const old=options;options=null;halt();dialog.close();
    if(submit&&old.onContinue)old.onContinue();else old.opener?.focus({preventScroll:true});
  }
  function mount(){
    dialog=document.createElement('dialog');dialog.id='endpoint-dialog';dialog.dataset.previewSkin='instrument';dialog.setAttribute('aria-labelledby','ep-title');
    dialog.innerHTML=`<header class="ep-heading"><h2 id="ep-title">종점 검출</h2><button id="ep-close" type="button" aria-label="종점 검출 닫기">×</button></header>
      <div class="mini-console-body"><div class="ep-observation"><div class="mini-scene-well ep-machine" aria-label="작업대 연마기 접촉부"></div><figure class="ep-chart"><figcaption>학습용 광학 신호 · 정규화 <span id="ep-value">0.79</span></figcaption><canvas id="ep-graph" width="680" height="240" role="img" aria-label="현재까지의 광학 신호 그래프"></canvas></figure><section class="ep-trend-cue" aria-label="최근 광학 신호 확대"><strong>최근 2초 확대</strong><canvas id="ep-recent" width="360" height="150" role="img" aria-label="최근 2초의 신호와 0.6초 길이 눈금"></canvas></section></div>
      <div class="mini-instrument-controls"><p>신호가 <b>0.40 아래에서 0.6초</b> 이어지면 정지하세요.</p><strong id="ep-time">0.0초</strong><p id="ep-status" role="status"></p><button id="ep-start" type="button" class="mini3d-brake">신호 관찰 시작</button><button id="ep-stop" type="button" class="mini3d-brake" aria-keyshortcuts="Space Enter" disabled>지금 정지 · Space</button><button id="ep-assist" type="button">천천히 관찰</button><button id="ep-continue" type="button">종목 선택으로</button></div></div><p class="pc-note">0.40과 0.6초는 학습용 기준이에요. 실제 장비는 막과 레시피별 보정이 필요해요.</p>`;
    document.body.append(dialog);q('close').onclick=()=>finish();q('start').onclick=()=>start();q('assist').onclick=()=>start(true);q('stop').onclick=stop;q('continue').onclick=()=>finish(true);
    const redraw=new ResizeObserver(()=>{if(dialog.open&&round&&round.phase!=='active')paint();});
    redraw.observe(q('graph'));redraw.observe(q('recent'));
    // Stop at first contact. The click handler remains for assistive activation.
    q('stop').addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)stop();});
    q('stop').addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)stop();}});
    q('stop').addEventListener('keyup',e=>{if([' ','Enter'].includes(e.key))e.preventDefault();});
    dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
    function suspend(){if(dialog.open&&round.phase==='active'){paused=true;halt();present();}}
    function resume(){if(dialog.open&&round.phase==='active'&&!document.hidden&&document.hasFocus()){paused=false;last=null;present();schedule();}}
    window.addEventListener('blur',suspend);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
  }
  function open(o={}){
    if(dialog?.open)return;
    if(!dialog)mount();
    options={...o,opener:o.opener||document.activeElement};
    round={...createRound(1,false,o.challenge),phase:'ready'};paused=false;
    globalThis.CMPMiniResults?.prepare(dialog,'endpoint',{live:!!o.onContinue,challenge:o.challenge});
    q('continue').textContent=o.onContinue?o.continueLabel||'연마 시작':o.practiceLabel||'종목 선택으로';
    dialog.showModal();present();q('start').focus({preventScroll:true});
  }
  return {createRound,signalAt,observationAt,advanceRound,stopRound,open,close:()=>finish()};
});
