/* Keep score history independent. A live order may also receive a finished attempt. */
(function(root,make){const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.CMPMiniResults=api;})(globalThis,function(){
  'use strict';
  const key='cmp-factory-microgame-results-v1',limit=100;
  const names={pressure:'접촉 압력',surface:'표면 가공',slurry:'슬러리 공급',condition:'패드 컨디셔닝',rotation:'회전 조절',rinse:'웨이퍼 세정',landing:'헤드 안착',endpoint:'종점 검출'};
  const clamp=n=>Math.max(0,Math.min(100,Number.isFinite(n)?n:0));
  const grade=(score,success)=>!success?'재도전':score>=95?'S':score>=85?'A':score>=70?'B':'C';
  function summarize(kind,r){
    const success=r.phase==='success', assisted=!!(r.assisted||r.slow);
    let score=success?100:0,metric='',explanation='',next='';
    if(kind==='pressure'){
      score=100*(r.insideTime||0)/Math.max(r.elapsed,.001);
      metric=`목표 범위 유지 ${score.toFixed(1)}% · 높은 쪽 ${(r.aboveTime||0).toFixed(1)}초 · 낮은 쪽 ${(r.belowTime||0).toFixed(1)}초`;
      explanation=assisted?'고정된 넓은 띠로 압력 응답을 연습했어요. 도움 모드에서는 범위 안에 머문 시간이 누적돼요.':'누르고 떼는 조작에 압력이 늦게 따라옵니다. 움직이는 띠를 따라가야 하고, 띠 밖에 머무르면 안정 진행량이 줄어요.';
      next=(r.aboveTime||0)>(r.belowTime||0)?'다음 목표 예고가 내려가면, 압력이 띠를 넘기 전에 손을 떼 보세요.':'다음 목표 예고가 올라가면, 압력이 뒤처지기 전에 누르기 시작하세요.';
      if(assisted)next='목표는 고정돼 있어요. 띠의 위쪽에 닿기 전에 떼고, 아래쪽에 닿기 전에 다시 눌러보세요.';
    }else if(kind==='landing'){
      const delta=Math.abs(r.fraction-r.center);score=r.result==='before'?0:100*(1-delta/Math.max(r.band*2,.001));
      metric=`누른 위치 ${(r.fraction*100).toFixed(1)} · 목표 중심 ${(r.center*100).toFixed(1)} / 100`;
      explanation='클릭한 순간의 바늘 위치를 기록했어요. 실제 헤드는 웨이퍼 뒷면을 받치고 연마면을 패드 쪽으로 내립니다.';
      next=r.result==='before'?'접근 신호가 나온 뒤 눌러보세요.':success?'가운데 빗금 구간까지 맞추면 더 정밀한 안착이에요.':'주황색 멈춤 바늘과 초록 띠 사이의 거리를 확인해 보세요.';
    }else if(kind==='slurry'){
      const actual=20+160*r.actual,delta=Math.abs(actual-r.recipePct);score=100-delta*2;
      metric=`최종 유량 ${actual.toFixed(1)}% · 목표 ${r.recipePct}%`;
      explanation='밸브 설정과 실제 유량 사이에는 응답 지연이 있어요. 유량을 두 배로 해도 제거율이 두 배가 되지는 않습니다.';
      next='설정을 바꾼 뒤 실제 유량이 따라오는 시간을 기다려 보세요.';
    }else if(kind==='rinse'){
      const aim=r.sprayingTime>0?r.onTarget/r.sprayingTime:0;
      score=50*(r.progress+aim);
      metric=`세정 ${Math.floor(r.progress*100)}% · 잔여물 ${r.left}곳 · 유효 분사 ${Math.round(aim*100)}%`;
      explanation='연마 뒤에는 표면에 남은 슬러리를 씻어 내요. 노란색은 잔여물을 알아보기 쉽게 그린 표시예요. 세정 점수는 세정률과 잔여물에 물을 맞힌 시간 비율을 반씩 반영해요.';
      next=success?'세정이 끝나도 얼마나 깎였는지는 측정해야 알 수 있어요.':'노란 자국이 다가오면 물을 쏘고, 짙은 곳은 사라질 때까지 따라가 보세요.';
    }else if(kind==='rotation'){
      const period=2.95-2.25*r.actual;score=100-100*Math.abs(period-r.target)/r.target;
      metric=`내 회전 ${period.toFixed(2)}초/회 · 기준 ${r.target.toFixed(2)}초/회`;
      explanation='한 바퀴 걸리는 시간을 맞춘 연습이에요. 웨이퍼와 패드의 회전 중심은 다르며, 실제 상대속도를 같게 맞췄다는 뜻은 아니에요.';
      next='무늬가 머무는지, 두 램프의 간격이 같은지 함께 보세요. 두 램프가 동시에 켜져야 하는 것은 아니에요.';
    }else if(kind==='condition'){
      const total=r.zones.reduce((s,z)=>s+z.remaining.length*z.passes,0),left=r.zones.reduce((s,z)=>s+z.remaining.reduce((a,b)=>a+b,0),0);
      score=total?100*(total-left)/total:0;metric=`구간 복구 ${clamp(score).toFixed(1)}%`;
      explanation='손질한 대상은 웨이퍼가 아니라 연마 패드예요. 색이 짙은 구간은 여러 번 통과해야 합니다.';
      next='색이 사라진 고리에서 손을 떼고 아직 남은 고리로 옮기세요.';
    }else if(kind==='surface'){
      const maxOver=r.overLimit??5;
      score=r.good-Math.max(0,r.over-maxOver)*3;metric=`마감 ${r.good.toFixed(1)}% · 과연마 ${r.over.toFixed(1)}% · 남은 돌출부 ${r.ridgesLeft}`;
      explanation='굵은 패드는 돌출부를 줄이고 마감 패드는 표면을 다듬어요. 이미 낮아진 곳을 계속 누르면 과연마가 생겨요.';
      next=r.over>maxOver?'과연마 한도 '+maxOver+'%를 넘었어요. 평평한 면에서는 굵은 패드를 떼고 마감 패드로 바꿔보세요.':r.ridgesLeft?'남아 있는 돌출부부터 줄여보세요.':!success&&r.finishGoal?'마감 목표 '+r.finishGoal+'%까지 가장자리를 확인해 보세요.':'중심부터 가장자리까지 마감 면적을 확인해 보세요.';
    }else if(kind==='endpoint'){
      const reference=r.decisionAt??r.endpoint,error=r.elapsed-reference;score=100-Math.abs(error)*35;
      metric=`정지 ${r.elapsed.toFixed(2)}초 · 기준 ${reference.toFixed(2)}초 · 오차 ${error>=0?'+':''}${error.toFixed(2)}초`;
      explanation='이번 학습 레시피는 광학 신호가 0.40 아래에서 약 0.6초 유지되는지 관찰해요. 짧은 하강은 다시 돌아오며, 종점 시각과 잡음은 매번 달라집니다.';
      const allowed=r.tolerance??.5;
      next=error<(r.decisionAt==null?-allowed:-1e-9)?'첫 하강에서 바로 멈추지 말고, 최근 신호 확대창에서 낮은 구간이 0.6초 눈금만큼 이어지는지 보세요.':error>allowed+1e-9||r.phase==='timeout'?'낮은 신호가 약 0.6초 유지되면 정지하세요. 늦은 정지는 과연마 위험을 키울 수 있어요.':'실제 종점 판정은 막·장비별 보정이 필요하며 최종 두께 검사도 해야 해요.';
    }
    score=Math.round(clamp(score));
    return {kind,success,assisted,score,grade:grade(score,success),metric,explanation,next};
  }
  function restore(raw){return {version:1,items:raw?.version===1&&Array.isArray(raw.items)?raw.items.filter(r=>r&&names[r.kind]&&typeof r.id==='string'&&Number.isFinite(r.score)&&r.score>=0&&r.score<=100&&Number.isFinite(r.at)&&typeof r.metric==='string'&&typeof r.success==='boolean').slice(-limit):[]};}
  function append(state,record){const s=restore(state);if(s.items.some(r=>r.id===record.id))return s;return restore({version:1,items:[...s.items,record]});}
  const sessions=new WeakMap();let memory,serial=0,storageOK=true;
  function read(){
    // Refresh before each append so another tab's completed attempt is not overwritten.
    try{
      const saved=restore(JSON.parse(localStorage.getItem(key)));
      const combined=new Map([...(memory?.items||[]),...saved.items].map(r=>[r.id,r]));
      memory=restore({version:1,items:[...combined.values()].sort((a,b)=>a.at-b.at)});
      storageOK=true;
    }catch{memory=memory||restore(null);storageOK=false;}
    return memory;
  }
  // Derive familiarity from the existing, bounded history. Only passed attempts
  // can set a best, and an assisted score never competes with a standard score.
  function experience(items,kind,mode,assisted=false){
    const sameGame=items.filter(r=>r.kind===kind&&r.mode===mode);
    const attempts=sameGame.filter(r=>!!r.assisted===assisted);
    const passes=attempts.filter(r=>r.success);
    const recent=sameGame.slice(sameGame.findLastIndex(r=>r.success)+1);
    const misses=recent.filter(r=>!!r.assisted===assisted).length;
    return {
      passes:passes.length,
      best:passes.length?Math.max(...passes.map(r=>r.score)):null,
      previous:attempts.at(-1)?.score??null,
      recommend:!assisted&&misses>=2,
      expanded:!passes.length||misses>=2
    };
  }
  let operation,orderNote;
  function setOperation(handler,note){operation=handler;orderNote=note;}
  function watch(dialog,state){return sessions.get(dialog)?.operation?.watch(dialog,state);}
  function prepare(dialog,kind,context={},starting=false){
    dialog.querySelector('.mg-result')?.remove();
    const stats=experience(read().items,kind,context.live?'주문':'연습',!!context.assisted);
    globalThis.CMPMiniGuide?.prepare(dialog,kind,stats,starting,!!context.assisted,context.challenge);
    dialog.querySelector('.mg-order-note')?.remove();
    if(context.live&&orderNote&&(!starting||kind==='surface')){
      const link=document.createElement('div');
      link.className='mg-order-note';link.textContent=orderNote;
      const anchor=dialog.querySelector('.mg-guide')||dialog.querySelector('.surface-practice-nav');
      if(anchor)anchor.before(link);
    }
    if(!starting)sessions.delete(dialog);
    dialog.querySelector('.op-strip')?.remove();
    if(dialog.dataset){delete dialog.dataset.risk;delete dialog.dataset.lockedResult;}
    if(context.live)operation?.prepare(dialog,starting);
  }
  function begin(dialog,kind,context={}){
    sessions.set(dialog,{kind,context,operation:context.live?operation:null,id:Date.now()+'-'+(++serial)+'-'+Math.random().toString(36).slice(2),done:false});
    prepare(dialog,kind,context,true);
    globalThis.CMPMini3D?.focus?.(dialog);
  }
  // Display-only reading of the finished round. The saved summary stays version 1.
  function feedback(kind,r){
    const won=r.phase==='success';
    const floor2=n=>(Math.floor(n*100+1e-8)/100).toFixed(2);
    if(kind==='landing'){
      const timing=r.result==='before'?'접근 신호 전 입력':`목표 중심 ${(r.center*100).toFixed(1)} · 내 입력 ${(r.fraction*100).toFixed(1)}`;
      return ['중심 근접도',timing,won?'헤드는 웨이퍼 뒷면을 받쳐 연마면을 패드 쪽으로 내려요.':
        r.result==='before'?'바늘이 움직이기 시작하면 초록 띠를 기다리세요.':'바늘이 돌아올 때도 같은 초록 띠에서 감속할 수 있어요.'];
    }
    if(kind==='pressure'){
      const follow=Math.max(0,Math.min(100,Math.floor((r.highSeen-r.lowSeen)/.32*100)));
      const status=`안정 ${floor2(r.stable)} / ${r.required}초`+(r.assisted?'':` · 따라가기 ${follow}%`);
      return ['압력 유지 점수',status,won?`전체 시간의 ${Math.round(100*r.insideTime/r.elapsed)}%를 띠 안에서 보냈어요. 누르거나 뗀 뒤 압력이 바뀌기까지 시차가 있어요.`:
        r.stable>=r.required?'안정 시간은 채웠지만 따라간 폭이 좁았어요. 띠가 오르내릴 때 함께 움직여 보세요.':
        r.aboveTime>r.belowTime?'띠 위에 더 오래 있었어요. 위쪽 경계에 닿기 전에 손을 떼 보세요.':
        r.aboveTime<r.belowTime?'띠 아래에 더 오래 있었어요. 목표가 오르기 전에 눌러 보세요.':'띠 밖에서는 안정 시간이 줄어요. 목표 예고를 보고 조금 일찍 조절하세요.'];
    }
    if(kind==='rinse'){
      return ['세정 점수',`잔여물 ${r.spots.length-r.left} / ${r.spots.length}곳 제거 · ${r.elapsed.toFixed(1)}초`,
        !r.sprayingTime?'웨이퍼 위를 누른 채 노란 자국을 따라가세요.':
        r.left?'짙은 자국에는 물을 더 오래 쏘세요. 다른 곳으로 옮길 땐 손을 떼도 돼요.':
        r.onTarget/r.sprayingTime<.7?'잔여물이 없는 곳에서도 물이 나갔어요. 이동할 때 손을 떼면 점수가 올라가요.':'물이 닿은 자리에서 슬러리가 씻겨 나갔어요. 세정과 제거량 측정은 별개의 작업이에요.'];
    }
    if(kind==='slurry'||kind==='rotation'){
      const flow=kind==='slurry',goal=flow?1.15:2;
      const duration=`연속 유지 ${floor2(won?goal:r.stable)} / ${goal}${flow?'초':'바퀴'}`;
      const tip=flow?'밸브를 움직인 뒤 실제 유량이 따라오는 데 시간이 걸려요.':'깜박이는 순간이 달라도 두 램프의 간격이 같으면 돼요.';
      const why=won?tip:r.needsCorrection?'처음에는 맞았지만 눈금이 밀렸어요. 한 번 더 맞춘 뒤 유지하세요.':r.stable>0?'마지막 값은 맞았지만 유지가 짧았어요. 조금 더 일찍 맞추고 그대로 두세요.':
        !r.interacted?'조작 입력이 없었어요. 시작 후 슬라이더를 초록 띠 안으로 옮겨 보세요.':
        '종료 시점에 연속 유지가 끊겨 있었어요. 설정과 실제값을 모두 띠 안에 두세요.';
      return [flow?'최종 유량 정확도':'최종 주기 정확도',duration,why];
    }
    if(kind==='condition'){
      const names=['중심부','안쪽','중간','바깥쪽','가장자리'];
      const left=r.zones.filter(z=>z.remaining.some(Boolean));
      const where=left.map(z=>names[z.ring]+' '+Math.max(...z.remaining)+'회').join(' · ');
      return ['구간 복구율',won?`패드 ${r.zones.length}곳 복구 완료`:'남은 통과 횟수',won?'컨디셔너가 연마 패드의 결을 손질했어요. 짙은 구간은 여러 번 지나갔어요.':
        where+'. 색이 사라질 때까지 같은 고리를 누르고 있어요.'];
    }
    const delta=r.elapsed-r.decisionAt;
    const offset=Math.abs(delta)<.005&&delta!==0?'0.01초 미만':Math.abs(delta).toFixed(2)+'초';
    return ['정지 시점 정확도',r.phase==='timeout'?'정지 입력 없이 관찰 종료':won?'허용 구간에서 정지했어요':offset+(delta<0?' 일찍 정지했어요':' 늦게 정지했어요'),
      won?'일시적인 하강과 구분하려고 신호가 0.40 아래에 머문 시간을 봐요.':
      delta<0?'신호가 잠깐 내려갈 수도 있어요. 0.40 아래에 머문 길이를 0.6초 눈금과 비교해 보세요.':
      '신호가 0.40 아래에서 0.6초 이어진 뒤, 초록 구간 안에서 멈춰야 해요.'];
  }
  function showOrderNote(panel){
    const note=document.createElement('p');
    note.className='mg-order-note';
    note.textContent='조작 점수는 제거량을 바꾸지 않아요.\n규격은 연마 후 측정이나 최종 검사로 확인해요.';
    panel.append(note);
  }
  function showBest(panel,result,stats){
    if(!result.success||stats.best===null)return;
    const diff=result.score-stats.best;
    const comparison=document.createElement('p');
    comparison.className='mg-best'+(diff>0?' mg-new-best':'');
    comparison.title='최근 100건 중 같은 종목·모드로 통과한 기록 기준';
    comparison.textContent=`이전 최고 ${stats.best}점 → 이번 ${result.score}점`;
    const delta=document.createElement('b');
    delta.textContent=diff>0?`신기록 +${diff}점`:diff===0?'최고와 동점':`${diff}점`;
    comparison.append(delta);panel.append(comparison);
  }
  function showFeedback(side,panel,kind,state,result,stats,orderPassed){
    const [label,metric,reason]=feedback(kind,state);
    const line=(host,tag,text)=>{const el=document.createElement(tag);el.textContent=text;host.append(el);return el;};
    const title=result.success?(orderPassed?'조작 통과 · ':'통과 · ')+result.grade:'재도전';
    const heading=line(panel,'h3',(result.assisted?'도움 · ':'')+title);
    line(heading,'span',label+' '+result.score+'점');
    showBest(panel,result,stats);
    line(panel,'strong',metric);
    line(panel,'p',reason);
    if(orderPassed)showOrderNote(panel);
    const detail=document.createElement('details');
    line(detail,'summary','공정 해설과 점수 기준'+(result.assisted?' · 도움 모드':''));
    line(detail,'p',result.metric);
    line(detail,'p',result.explanation);
    line(detail,'p','통과 조건을 달성하면 점수에 따라 S 95점 이상 · A 85점 이상 · B 70점 이상 · C 70점 미만으로 나뉘어요.');
    line(detail,'p',(stats.previous===null?'첫 조작 기록':`직전 ${stats.previous}점`)+' · 최고점은 최근 100건 중 같은 종목·모드의 통과 기록으로 비교해요.');
    line(detail,'p','점수는 제거량을 바꾸지 않아요. 성장 캠페인 2일차부터 주문 조작에만 비용·폐기 규칙이 적용돼요.');
    panel.append(detail);
    if(!storageOK)line(panel,'p','브라우저에 저장하지 못해 이 탭에서만 기록을 볼 수 있어요.');
    const actions=side.querySelector('.rinse-actions,.pm-feedback,.hl-actions,.pc-status-row,#ep-start');
    side.insertBefore(panel,actions);
  }
  function complete(dialog,kind,state){
    const s=sessions.get(dialog);if(!s||s.done||!['success','failed','timeout'].includes(state.phase))return;
    s.done=true;const result=summarize(kind,state),records=read();
    const mode=s.context.live?'주문':'연습',stats=experience(records.items,kind,mode,result.assisted);
    const record={...result,id:s.id,at:Date.now(),mode,wafer:s.context.wafer||null};
    memory=append(records,record);try{localStorage.setItem(key,JSON.stringify(memory));}catch{storageOK=false;}
    const panel=document.createElement('section');panel.className='mg-result';panel.setAttribute('aria-label','조작 결과 해설');
    const side=kind!=='surface'&&dialog.querySelector('.mini-instrument-controls');
    const orderPassed=s.context.live&&result.success;
    const recommend=!result.success&&experience(memory.items,kind,mode,result.assisted).recommend;
    globalThis.CMPMiniGuide?.finish(dialog,kind,recommend,result.success);
    panel.setAttribute('data-pass',String(result.success));
    panel.setAttribute('role','status');
    if(side){
      showFeedback(side,panel,kind,state,result,stats,orderPassed);
      s.operation?.complete(dialog,state,result);
      return;
    }
    const heading=document.createElement('h3');
    heading.textContent=(result.assisted?'도움 · ':'')+(result.success?(orderPassed?'조작 통과 · ':'통과 · ')+result.grade:'재도전');
    const points=document.createElement('span');
    points.textContent=names[kind]+' '+result.score+'점';heading.append(points);
    panel.append(heading);
    showBest(panel,result,stats);
    const lines=[result.metric,result.explanation,result.next];
    if(!result.success&&(recommend||result.assisted)&&kind==='surface'&&s.context.retryWithHelp){
      const help=document.createElement('button');
      help.type='button';help.className='mg-recommend';
      help.textContent=recommend?'추천 · 패드 도움을 켜고 다시 도전':'패드 도움으로 다시 도전';
      help.addEventListener('click',s.context.retryWithHelp,{once:true});panel.append(help);
    }
    if(!storageOK)lines.push('브라우저 저장 불가 · 이 탭에서만 기록 유지');
    else if(!orderPassed&&!s.operation)lines.push('최근 100건 저장 · 수율·제거량·가공비와 별도');
    for(const text of lines){const p=document.createElement('p');p.textContent=text;panel.append(p);}
    if(orderPassed)showOrderNote(panel);
    const criteria=document.createElement('details'),label=document.createElement('summary'),rule=document.createElement('p');label.textContent='점수 기준';rule.textContent='S 95점 이상 · A 85점 이상 · B 70점 이상 · C 그 미만. 목표 조건 미달은 점수와 별개로 재도전입니다. '+({pressure:'목표 범위 안에 머문 시간의 비율.',landing:'목표 중심과 누른 위치의 거리.',slurry:'마지막 유량과 설정값의 차이.',rotation:'마지막 회전 주기와 기준 주기의 차이.',condition:'필요한 통과 횟수 중 복구한 비율.',surface:'마감 면적에서 과연마 기준 초과분을 감점.',endpoint:'기준 종점과 정지 시각의 차이.'}[kind]);criteria.append(label,rule);panel.append(criteria);
    dialog.append(panel);panel.scrollIntoView({block:'nearest',behavior:'instant'});
    s.operation?.complete(dialog,state,result);
  }
  function showHistory(opener){
    const dialog=document.createElement('dialog');dialog.className='mg-records';dialog.setAttribute('aria-label','미니게임 조작 기록');
    const title=document.createElement('h2');title.textContent='공정 조작 기록';dialog.append(title);
    const note=document.createElement('p');note.textContent='최근 100건 · 연습은 무료예요. 성장 캠페인 2일차부터 주문 조작 결과에 따라 비용이나 납품 장수가 달라져요. 제거량 계산은 같아요.';dialog.append(note);
    const list=document.createElement('ol');
    for(const r of [...read().items].reverse()){const li=document.createElement('li');li.textContent=`${names[r.kind]} · ${r.mode||'연습'}${r.assisted?' · 도움 모드':''} · ${r.success?r.grade:'재도전'} ${r.score}점 — ${r.metric} (${new Date(r.at).toLocaleString('ko-KR')})`;list.append(li);}
    if(!list.children.length){const li=document.createElement('li');li.textContent='아직 완료한 조작이 없어요.';list.append(li);}dialog.append(list);
    const close=document.createElement('button');close.type='button';close.textContent='닫기';close.onclick=()=>dialog.close();dialog.append(close);dialog.addEventListener('close',()=>{dialog.remove();opener?.focus({preventScroll:true});},{once:true});document.body.append(dialog);dialog.showModal();close.focus();
  }
  return {names,summarize,feedback,restore,append,experience,prepare,begin,complete,showHistory,setOperation,watch};
});
