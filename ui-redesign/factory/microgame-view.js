/* Instrument layout: original modules own input and judging. */
(() => {
  // Plot in CSS pixels to keep text, circles and ruler spacing crisp at every width.
  window.CMPStudyPlot=(canvas)=>{
    const w=canvas.clientWidth||360,h=canvas.clientHeight||150;
    const scale=Math.max(1.5,Math.min(3,window.devicePixelRatio||1));
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const g=canvas.getContext('2d');
    g.setTransform(width/w,0,0,height/h,0,0);
    return {g,w,h};
  };
  const selectors='#head-landing-dialog,#polish-control-dialog,#polish-micro-dialog,#surface-round,#endpoint-dialog';
  function wrap(host,selector,className){
    const box=document.createElement('div');box.className=className;
    for(const node of host.querySelectorAll(selector))box.append(node);
    return box;
  }
  function skin(dialog){
    if(dialog.id!=='surface-round')dialog.classList.add('study-game');
    if(dialog.dataset.previewSkin)return;
    dialog.dataset.previewSkin='instrument';
    // The rinse module already renders the instrument columns around its canvas.
    if(dialog.id==='rinse-dialog')return;
    let main,side;
    if(dialog.id==='head-landing-dialog'){
      main=wrap(dialog,'#hl-trigger','mini-scene-well');
      side=wrap(dialog,'#hl-rule,.hl-read,.hl-actions','mini-instrument-controls');
      side.querySelector('#hl-rule').textContent='바늘이 초록 띠에 들어오면 한 번 눌러요. 빗금에 맞추면 정밀 안착이에요.';
    }else if(dialog.id==='polish-control-dialog'){
      main=wrap(dialog,'.pc-console,.pc-preview','mini-scene-well');
      side=wrap(dialog,'#pc-instructions,.pc-readout,.pc-status-row,.pc-keys','mini-instrument-controls');
    }else if(dialog.id==='polish-micro-dialog'){
      main=wrap(dialog,'#pm-stage,#pm-condition-zones','mini-scene-well');
      side=wrap(dialog,'#pm-instructions,#pm-gesture,.pm-readings,.pm-progress,.pm-feedback,.pm-buttons','mini-instrument-controls');
    }else{
      dialog.querySelector('.surface-practice-nav strong').classList.add('mini-surface-title');
      return;
    }
    const body=document.createElement('div');body.className='mini-console-body';body.append(main,side);
    const note=dialog.querySelector('.pc-note');dialog.insertBefore(body,note);
  }
  const observer=new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes){
      if(node.nodeType!==1)continue;
      if(node.matches(selectors))skin(node);
      else for(const dialog of node.querySelectorAll(selectors))skin(dialog);
    }
  });
  observer.observe(document.body,{childList:true,subtree:true});
  for(const dialog of document.querySelectorAll(selectors))skin(dialog);

  // The same level is shown before and during the round.
  const cues={
    pressure:['#pc-instructions','압력 버튼을 꾹 눌렀다 떼기','안정 4초 · 따라가기 100%','고정된 띠에서 연습'],
    landing:['#hl-rule','감속 버튼 또는 Space','초록 띠에서 감속','느린 바늘로 연습'],
    slurry:['#pm-instructions','밸브를 좌우로 밀기 · ← → 키','두 눈금 모두 1.15초 유지','시간 제한 없이 연습'],
    rinse:['#rinse-guide','꾹 누르고 드래그 · 방향키 + Space','노란 잔여물 모두 씻기','시간 제한 없이 연습'],
    condition:['#pm-instructions','안팎으로 드래그 · Space와 ← → 키','세 구간 복구','시간 제한 없이 연습'],
    endpoint:['.mini-instrument-controls > p:first-of-type','최근 2초 그래프를 보고 정지 누르기','0.40 아래에서 0.6초','느린 신호로 연습'],
    surface:['#wp-hint','','','']
  };
  function suggest(dialog,kind,recommend){
    const button=dialog.querySelector('#rinse-assist,#hl-slow,#polish-control-assist,#pm-assist,#ep-assist');
    if(!button)return;
    if(!button.dataset.label)button.dataset.label=button.textContent;
    button.classList.toggle('mg-recommend',recommend);
    button.textContent=recommend?'추천 · '+cues[kind][3]:button.dataset.label;
  }
  function prepare(dialog,kind,stats,starting,assisted,level){
    skin(dialog);
    // The surface round opens directly on the pad, without a start screen.
    dialog.dataset.instrumentStep=starting?'operate':'ready';
    const [selector,gesture,goal]=cues[kind];
    const instruction=dialog.querySelector(selector);
    if(!instruction)return;
    if(!instruction.id)instruction.id='ep-rule';
    let bar=dialog.querySelector('.mg-guide');
    const fromReady=starting&&dialog.dataset.phase==='ready'&&bar?.dataset.kind===kind;
    if(!bar){
      bar=document.createElement('div');
      bar.className='mg-guide';
      bar.innerHTML='<button type="button" class="mg-toggle">조작법</button><span></span>';
      instruction.before(bar);
      bar.querySelector('button').addEventListener('click',()=>expand(dialog,dialog.dataset.guide!=='open'));
    }
    bar.hidden=false;
    bar.dataset.kind=kind;
    if(level)bar.dataset.level=level.name;
    else delete bar.dataset.level;
    bar.querySelector('button').setAttribute('aria-controls',instruction.id);
    const windowLabel=kind==='endpoint'&&level?' · 정지 '+(assisted ? .85 : level.stop)+'초 이내':'';
    bar.dataset.gesture=gesture+windowLabel;
    bar.dataset.goal=kind==='pressure'&&assisted?'고정 띠에서 합계 1.5초':goal+windowLabel;
    bar.dataset.best=stats.passes>=2?'최고 '+stats.best+'점':'';
    bar.dataset.help=assisted?'도움':'';
    expand(dialog,assisted|| (fromReady?dialog.dataset.guide==='open':stats.expanded));
    suggest(dialog,kind,!starting&&stats.recommend);
  }
  function expand(dialog,open){
    const bar=dialog.querySelector('.mg-guide');
    const {gesture,goal,best,help}=bar.dataset;
    dialog.dataset.guide=open?'open':'closed';
    bar.querySelector('button').setAttribute('aria-expanded',String(open));
    bar.querySelector('span').textContent=[help,open?gesture:goal,open?'':best].filter(Boolean).join(' · ');
  }
  function finish(dialog,kind,recommend,passed){
    dialog.dataset.instrumentStep=passed?'pass':'retry';
    const bar=dialog.querySelector('.mg-guide');
    if(bar)bar.hidden=true;
    delete dialog.dataset.guide;
    suggest(dialog,kind,recommend);
  }
  window.CMPMiniGuide={prepare,finish};
})();
