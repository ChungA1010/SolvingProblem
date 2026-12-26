(function(){
  'use strict';
  const campaign=window.CMPCampaign;
  const game=window.CMPFactory,story=window.CMPCustomers,dialogue=window.CMPDialogue,engine=window.CMPDemo,$=id=>document.getElementById(id);
  // In the single-file edition the shell owns the address and reloads the game iframe.
  const bundledWorkshop = typeof window.__cmpAsset === 'function' && window.location.protocol === 'about:';
  const workshopLocation = bundledWorkshop ? window.parent.location : window.location;
  if (location.hash === '#surface-practice') {
    // A direct visit to the original practice board must not open or save a campaign underneath it.
    $('surface-practice').addEventListener('close', () => {
      const inner = location.hash === '#surface-practice' ? '' : location.hash.slice(1);
      if (bundledWorkshop) window.parent.CMPLabBundle.go('game', inner);
      else location.reload();
    }, {once:true});
    return;
  }
  if (CMPArcade.isRoute(location.hash)) {
    // Direct practice links run independently, even if this workshop is already open in another tab.
    CMPArcade.practicePage(() => {
      const inner = CMPArcade.isRoute(location.hash) ? '' : location.hash;
      if (bundledWorkshop) window.parent.CMPLabBundle.go('game', inner.slice(1));
      else {
        if (location.hash !== inner) location.hash = inner;
        else location.reload();
      }
    });
    return;
  }
  window.addEventListener('hashchange', () => {
    if (!CMPArcade.isRoute(location.hash)) return;
    if (bundledWorkshop) window.parent.CMPLabBundle.go('game', location.hash.slice(1));
    else location.reload();
  });
  const workshopUrl = new URL(workshopLocation.href);
  const workshopId = workshopUrl.searchParams.get('workshop');
  function newWorkshopUrl() {
    const url = new URL(workshopLocation.href);
    url.searchParams.set('workshop', crypto.randomUUID());
    url.hash = bundledWorkshop ? 'game' : '';
    return url.href;
  }
  if (workshopId === 'new' || window.location.hash === '#new-workshop') {
    workshopLocation.replace(newWorkshopUrl());
    return;
  }
  $('start-new-workshop').addEventListener('click', () => workshopLocation.assign(newWorkshopUrl()));
  const isSeparateWorkshop = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(workshopId || '');
  const saveKey = isSeparateWorkshop ? 'cmp-factory-campaign-v1:' + workshopId : 'cmp-factory-campaign-v1';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const format=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'—';
  const counters=CMPCounter.attachDocument(document,format),count=(id,n,d=0)=>counters.set($(id),n,{digits:d,immediate:['revenue','spent'].includes(id)});
  let best=story.restoreBest(),state=game.create(),view='brief',input=game.settings(),scene=null,sceneTried=false,busy=false,activeProfile=null,readyNotice='',stale=false;
  let growth=CMPUpgrades.create(),upgradeUI=null;
  const customersPerDay=3;
  let closedRunId=null,exitTimer=null;
  let completed=[],runId=crypto.randomUUID(),inspectionTimer=null,accepted=false;
  let learning=CMPConcepts.restore();
  let savedMicrogames,savedCourse,controlDraft=null,isNewSave=true;
  let pendingOperation=null;
  let recentTasks=[],normalPlayback=false,practiceHelp=false;
  let legacyFiveGameDeck=false, legacySixGameDeck=false;
  let speechText='',speechLast=false,lastPresentation=null,observedPhase=null;
  let openingRead=false;
  // Grouped speech bubbles for the current visit, and settled sessions a returning customer remembers.
  let speechLines=null,recallCache={key:null,sessions:[]};
  // A page index resumes the first visit. A null index leaves the guide available on demand.
  let firstLessonStep=0;
  let prologueRead=false;
  const prologue=$('workshop-prologue');
  const comicPages=Array.from(prologue.querySelectorAll('.comic-sheet'));
  const comicFrames=Array.from(prologue.querySelectorAll('.comic-frame'));
  const comicEdition='custom-polisher-interview-result';
  let firstComicRevealed=1;
  let handlingLearned=false,rackResume='feed';
  let guidePreference=null;
  const displayedRow=()=>state.rows[(state.recalled||state.rows.length)-1];
  let tutorial={dismissed:false,completed:false,applied:false};
  let preRinse=null;
  const playbackRow=()=>preRinse?.row??state.rows.at(-1);
  let replaying=false,focusMode=true,measuring=false,transferMode='idle',transferFrame=null;
  const shop=CMPShop.create({onChange:frame=>{
    $('customer-stage').dataset.phase=frame.phase;
    if(!frame.visible)return;
    speechLast=frame.last;
    $('shop-dialogue').textContent=frame.lines[frame.index];
    $('dialogue-position').textContent=`${frame.index+1} / ${frame.lines.length}`;
    $('dialogue-position').style.setProperty('--read',100*(frame.index+1)/frame.lines.length+'%');
    const closingLine=view==='settled' && frame.last;
    $('dialogue-next').classList.toggle('replay-line',frame.phase==='talking' && frame.last && !closingLine);
    $('dialogue-next').textContent=frame.phase!=='talking'?'대화 바로 보기 →':closingLine?(closedRunId===runId?'작업 일지 이어 보기 →':'인사 마치기 →'):frame.last?'다시 듣기':'계속 듣기 →';
    if(view==='brief'){
      if(frame.last && frame.phase==='talking')openingRead=true;
      $('accept-order').disabled=stale||!openingRead;
      $('accept-order').textContent=openingRead?'주문 받기 →':'대화를 마치면 주문을 받아요';
      $('dialogue-next').classList.toggle('next-cue',!openingRead);
    }else $('dialogue-next').classList.remove('next-cue');
    refreshGuide();
  }});
  function recallSessions(){
    const key=completed.map(e=>e.id).join('|');
    if(recallCache.key!==key)recallCache={key,sessions:completed.map(e=>game.restore(e.session)).filter(Boolean)};
    return recallCache.sessions;
  }
  try{
    const saved=JSON.parse(localStorage.getItem(saveKey)||'null');
    if([game.version,game.legacyVersion].includes(saved?.version)){
      isNewSave=false;best=story.restoreBest(saved.best);
      const restored=game.resume(saved.session);
      if(restored){state=restored;accepted=saved.orderAccepted===true||state.events.length>0||
        (saved.orderAccepted==null && ['feed','setup'].includes(saved.station));view=accepted?state.phase:'brief';
        if(accepted && state.phase==='setup' && saved.loadedWafer!==state.rows.length+1)view='feed';
        if(saved.station==='handover' && state.phase==='inspection' && game.inspectionDone(state))view='handover';if(state.recalled){
          rackResume=state.phase==='result'?'result':saved.rackResume==='setup'?'setup':'feed';
          view='result';
        }
        input=state.rows.at(-1)?.input||game.settings();}
      else{stale=true;readyNotice='저장된 진행을 확인하지 못해 멈췄어요. 저장 원본은 유지됩니다.';}
      if(typeof saved.runId==='string'&&/^[\w-]{1,100}$/.test(saved.runId))runId=saved.runId;      completed=game.restoreArchive(saved.completed);
      learning=CMPConcepts.restore(saved.learning);
      savedCourse=saved.course;
      controlDraft=saved.controls??null;
      savedMicrogames=saved.microgames;
      if(Array.isArray(saved.recentTasks))recentTasks=saved.recentTasks.slice(-3).filter(id=>typeof id==='string').map(CMPArcade.currentCard);
      normalPlayback=saved.normalPlayback===true;
      practiceHelp=saved.practiceHelp===true;
      pendingOperation=saved.pendingOperation??null;
      // Keep a previously earned pass. Unfinished legacy retries use the new tool.
      if(pendingOperation?.kind==='rotation'&&pendingOperation.stage!=='passed')pendingOperation.kind='rinse';
      legacyFiveGameDeck=Array.isArray(savedMicrogames) && ![2,3].includes(saved.microgameDeckVersion);
      legacySixGameDeck=Array.isArray(savedMicrogames) && saved.microgameDeckVersion===2;
      if(accepted||state.order!==0||completed.length||saved.firstLessonStep===null||story.restoreDialogue(saved.dialogue,state.order).length){
        firstLessonStep=null;
      }else if(Number.isInteger(saved.firstLessonStep)&&saved.firstLessonStep>=0){
        firstLessonStep=saved.lessonFormat==='live'?([0,0,1,2,2,3,3,4,4,4,4][saved.firstLessonStep]??0):Math.min(saved.firstLessonStep,4);
      }
      prologueRead=saved.prologueRead===true||firstLessonStep===null||firstLessonStep>0;
      if(Number.isInteger(saved.firstComicRevealed)){
        let bookmark=saved.firstComicRevealed;
        if(saved.comicEdition==='custom-polisher'){
          // The rejection call and its aftermath now come between the interview and the forum.
          if(bookmark>1)bookmark+=2;
        }else if(saved.comicEdition!==comicEdition){
          bookmark=1;
        }
        firstComicRevealed=Math.max(1,Math.min(bookmark,comicFrames.length));
      }
      if(state.phase==='settled' && saved.closedRunId===runId)closedRunId=runId;
      if(saved.tutorial&&typeof saved.tutorial==='object')tutorial={dismissed:saved.tutorial.dismissed===true,completed:saved.tutorial.completed===true,applied:saved.tutorial.applied===true};
      if(typeof saved.guidePreference==='boolean')guidePreference=saved.guidePreference;
      if(completed.some(e=>e.session.order===0)||(state.order>0&&!game.orderSpec(state).guest)||(state.order===0&&state.rows.length>1))tutorial.completed=true;
      handlingLearned=saved.handlingLearned===true||completed.length>0||state.events.some(e=>e.type==='advance'||e.type==='discard');
      if(saved.workshop){const restoredGrowth=CMPUpgrades.restore(saved.workshop);if(restoredGrowth)growth=restoredGrowth;else{stale=true;readyNotice='공방 자금 기록을 확인하지 못해 진행을 멈췄어요. 저장 원본은 유지됩니다.';}}
    }
  }catch{stale=true;readyNotice='저장된 진행을 확인하지 못해 멈췄어요. 저장 원본은 유지됩니다.';}
  if(isNewSave&&!stale)growth=CMPUpgrades.create(2);
  growth=campaign.initialize(growth);
  const growthMode=CMPUpgrades.isGrowth(growth),courseModel=growthMode?CMPGrowthCourse:CMPThreeDays;
  let course=courseModel.restore(savedCourse,growth.credited.length,state.phase==='settled'&&growth.credited.includes(runId));
  if(!growthMode&&!courseModel.position(course,growth.credited.length,state.phase==='settled').final){course.finished=false;course.endingFrame=0;}
  let microgames = CMPArcade.restore(savedMicrogames, !growthMode && state.order===0 && !growth.credited.length && !completed.length, state.rows.length, legacyFiveGameDeck, legacySixGameDeck);
  const notebook=CMPNotebook.create({active:growthMode,key:saveKey,
    current:()=>({state,day:businessDay().day,get sessions(){return recallSessions();},levels:growth.levels})});
  if(readyNotice)notice(readyNotice);
  function draftOrder(index){
    if(growthMode){syncCourse();const assignment=CMPGrowthCourse.assignment(course,growth.credited.length);return game.createGrowth(index,growth.levels,growth.balance,assignment.context);}
    return game.createFunded(index,growth.levels,growth.balance);
  }
  function syncCourse(){if(growthMode)course=CMPGrowthCourse.reconcile(course,growth,learning,state,runId);}
  function courseDay(day){return growthMode?CMPGrowthCourse.meta(day):CMPThreeDays.days[day-1];}
  function notice(message){$('save-warning').hidden=false;$('save-warning').textContent=message;}
  function campaignRecord(){
    return {version:game.version,best,runId,closedRunId,completed,microgames,microgameDeckVersion:3,tutorial,firstLessonStep,prologueRead,comicEdition,firstComicRevealed,lessonFormat:'preview',
      learning,course,handlingLearned,guidePreference,workshop:CMPUpgrades.serialize(growth),orderAccepted:accepted,rackResume,
      ...(growthMode?{recentTasks,normalPlayback,practiceHelp}:{}),
      ...(game.manualTuning(state)?{controls:controlDraft}:{}),
      ...(pendingOperation?{pendingOperation}:{}),
      station:view,loadedWafer:view==='setup'?state.rows.length+1:null,
      session:JSON.parse(game.serialize(state))};
  }
  function persist(record){
    if(stale)return false;
    try{
      localStorage.setItem(saveKey,JSON.stringify(record));
      CMPWorkshopResume.remember(localStorage,saveKey,record);
      return true;
    }
    catch{notice('브라우저 저장을 사용할 수 없습니다. 현재 탭에서는 진행되지만 닫으면 사라집니다.');return false;}
  }
  function save(){return persist(campaignRecord());}
  function dispatch(event){
    if(stale)throw new Error('다른 탭의 최신 진행을 불러오려면 새로고침해주세요.');
    if(businessDay().final)throw new Error('영업을 마쳤어요. 작업 일지를 확인해주세요.');
    const next=game.transition(state,event);
    const nextGrowth=campaign.sync(growth,runId,next);
    state=next;growth=nextGrowth;syncCourse();
    if(['advance','discard'].includes(event.type))handlingLearned=true;
    if(event.type==='run'){
      if(growthMode)recentTasks=[...recentTasks,microgames[0]].slice(-3);
      microgames=CMPArcade.advance(microgames,Math.random,growthMode?recentTasks:[]);
      if(growthMode)microgames=CMPGrowthCourse.deck(state,microgames);
      if(state.order===0&&state.rows.length>=2)tutorial.completed=true;
    }
    if(event.type==='ship'){
      best[state.order]=Math.max(best[state.order],game.summary(state).stars);
      completed=game.archiveSettlement(completed,runId,new Date().toISOString(),state);
      creditSettlement(runId,state);
    }
    save();
  }
  function creditSettlement(id,session){growth=campaign.sync(growth,id,session);}
  function workshopAppearance(){
    const look=CMPUpgrades.appearance(growth);
    const shift=businessDay();
    if(growthMode)look.workshopStage=CMPShop.workshopStage(shift.day);
    // Keep the last customer's light through their receipt and evening shop.
    look.daylight=['morning','noon','evening'][shift.slot-1]||'morning';
    return look;
  }
  function applyGrowthLook(){
    const look=workshopAppearance();
    document.body.dataset.decor=look.theme;
    document.body.dataset.daylight=look.daylight;
    if(growthMode)document.body.dataset.workshopStage=String(look.workshopStage);
    scene?.setAppearance(look);
  }
  function renderGrowth(){const current=game.equipment(state),effect=CMPUpgrades.effects(current);$('bench-equipment-info').textContent=`이번 주문: 패드 ${current.pad} · 컨디셔너 ${current.care} · 종점 ${current.endpoint} ${growthMode?' · 계측 '+(current.metrology||0):' · 환경 '+current.environment}단계 / 교육용 수치${CMPUpgrades.same(current,growth.levels)?'':' · 새 장비는 다음 주문부터'}`;$('equipment-applied').textContent=`패드 ${current.pad} · 컨디셔너 ${current.care} · 종점 ${current.endpoint}${growthMode?' · 계측 '+(current.metrology||0):''}${CMPUpgrades.same(current,growth.levels)?'':' · 새 장비 적용 대기'}`;applyGrowthLook();if($('upgrade-dialog').open)upgradeUI?.render();}
  function commitUpgrade(event){if(stale)throw new Error('다른 탭의 진행을 불러오려면 새로고침해주세요.');let next=CMPUpgrades.transition(growth,event);if(event.type==='buy'&&CMPUpgrades.themes.some(t=>t.id===event.id))next=CMPUpgrades.transition(next,{type:'equip',id:event.id});growth=next;const saved=save();renderGrowth();renderAccount();return saved;}
  function setView(next,focus=true){transfers.reset();view=next;render();if(focus){(document.body.dataset.place==='counter'?$('shop-dialogue'):document.body.dataset.benchFocus==='true'?$('bench-title'):$('game-title')).focus({preventScroll:true});$('work-screen').scrollTo({top:0,behavior:'auto'});scrollTo({top:0,behavior:'auto'});}}
  function readSettings(){input=game.settings(Object.fromEntries(['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct'].map(key=>[key,$('g-'+key).value===''?NaN:Number($('g-'+key).value)])));return input;}
  function fillSettings(){
    for(const k of ['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct']){$('g-'+k).value=input[k];$('g-'+k+'-slider').value=input[k];}
    for(const button of document.querySelectorAll('[data-duration-step]')){
      const step=(game.manualTuning(state)?1:5)*Math.sign(Number(button.dataset.durationStep));
      button.dataset.durationStep=String(step);button.setAttribute('aria-label',`연마 시간 ${Math.abs(step)}초 ${step<0?'감소':'증가'}`);
    }
  }
  function cashBalance(){return accepted&&state.version!==game.fundedVersion&&state.phase!=='settled'?state.wallet:growth.balance;}
  function ledger(host,rows){host.replaceChildren();for(const [label,value] of rows){const term=document.createElement('dt'),amount=document.createElement('dd');term.textContent=label;amount.textContent=value;host.append(term,amount);}}
  function renderAccount(){
    const shift=businessDay(),day=campaign.dailySummary(growth,shift.day+course.offset/3);
    $('daily-shift').textContent=growthMode?`${shift.day}일차 · ${shift.slot}/3`:`영업 ${shift.day}/3일 · ${shift.slot}/3`;
    $('course-status').textContent=`${shift.day}일차 · ${courseDay(shift.day).title}\n${courseDay(shift.day).focus}\n개념 ${learning.completed.length}/${CMPConcepts.ids.length} · 적용 확인 ${course.answers.length}/${courseModel.questions.length}`;
    $('daily-balance').textContent=`${cashBalance()} P`;
    $('request-support').hidden=accepted||view!=='brief'||!campaign.canSupport(growth,runId);
    $('request-support').disabled=stale;
    $('request-support').textContent=`재료 지원 받기 · +${(growthMode?180:100)-growth.balance} P`;
    renderGrowthGoal();
    $('cost-info').hidden=view!=='setup';
    $('cost-info').textContent=growthMode?'비용·비교':'비용';
    $('cost-info').setAttribute('aria-label',growthMode?'가공비 내역과 설정 비교':'가공비 내역');
    const loss=operationReport(shift.day);
    ledger($('daily-ledger'),[['시작 잔액',day.opening+' P'],['납품 수입','+'+day.revenue+' P'],['가공·측정·정비','−'+day.costs+' P'],...(loss?[['가공비 반영분',loss]]:[]),['공방 구매','−'+day.purchases+' P'],['운영금·지원','+'+(day.initial+day.support)+' P'],...(day.legacyIncome?[['이전 주문 정산','+'+day.legacyIncome+' P']]:[]),['현재 잔액',growth.balance+' P']]);
  }
  function operationReport(day){
    if(!growthMode||day<2)return '';
    const sessions=recallSessions().filter(s=>CMPOperationRisk.dayOf(s)===day);
    if(state.phase!=='settled'&&CMPOperationRisk.dayOf(state)===day)sessions.push(state);
    return CMPOperationRisk.report(sessions);
  }
  function renderGrowthGoal(){
    $('growth-goal').hidden=$('growth-status').hidden=!growthMode;
    $('commission-description').textContent=growthMode?'첫 3일은 학습, 7일차부터 성장 실적과 학습을 갖추면 최종 의뢰가 열려요.':'하루 세 주문씩 사흘 동안 진행해요. 마지막 학습 확인 뒤 엔딩을 봐요.';
    $('funding-rules').textContent=growthMode?'시작 운영금 200 P. 구매 뒤 180 P를 남겨요. 주문 전 부족분 지원은 실적에 포함되지 않아요.':'시작 운영금 100 P. 주문 전 40 P 미만이면 100 P까지 재료 지원을 받아요.';
    $('start-new-workshop').textContent=growthMode?'새 공방으로 처음부터':'7일 성장 캠페인 새로 시작';
    if(!growthMode)return;
    const s=CMPGrowthCourse.status(course,growth,learning,state);
    $('growth-goal').textContent=course.finalPassed?'성장 목표 완료':state.growthContext?.final?'최종 의뢰':`성장 ${s.earnings.toLocaleString('ko-KR')} / 4,000 P`;
    $('growth-profit').textContent=`누적 영업이익 ${s.earnings.toLocaleString('ko-KR')} / 4,000 P`;
    $('growth-progress').value=Math.max(0,Math.min(4000,s.earnings));
    $('growth-goal').style.setProperty('--earned',100*$('growth-progress').position+'%');
    $('growth-checks').replaceChildren(...s.checks.map(([label,done])=>{const li=document.createElement('li');li.textContent=(done?'✓ ':'○ ')+label;return li;}));
    $('growth-hint').textContent=s.hint;
    const awards=$('commission-badges');
    const earned=new Set(recallSessions().filter(session=>story.specialOrder(session)&&story.evaluation(session)?.achieved)
      .map(session=>story.specialOrder(session).kind));
    awards.hidden=course.scheduleVersion!==2;
    const heading=document.createElement('strong');
    heading.textContent='최근 30건 · 특별 주문 배지';
    awards.replaceChildren(heading,...Object.entries(story.commissions).map(([kind,rule])=>{
      const chip=document.createElement('span');
      chip.dataset.earned=String(earned.has(kind));
      chip.textContent=(earned.has(kind)?'✓ ':'○ ')+rule.name;
      chip.title=rule.badge+' · '+rule.condition;
      return chip;
    }));
    // Players can opt in from the first visit. Only the closing suggestion
    // depends on a settled, below-target order.
    $('growth-assist').hidden=course.finalPassed||firstDay();
    $('growth-assist').textContent=practiceHelp?'측정 길잡이 끄기':'측정 길잡이 켜기 · 이동과 시간 조절';
    $('growth-assist').setAttribute('aria-pressed',String(practiceHelp));
  }
  $('growth-goal').addEventListener('click',()=>{$('game-settings').showModal();$('growth-status').scrollIntoView({block:'nearest'});});
  function togglePracticeHelp(){
    if(stale||!growthMode)return;
    practiceHelp=!practiceHelp;guidePreference=null;
    save();renderGrowthGoal();
  }
  $('growth-assist').addEventListener('click',()=>{
    togglePracticeHelp();
    $('game-settings').close();render();
  });
  function renderProcessAction(fee){
    const cost=fee ? `예정 ${fee} P` : '';
    const task=CMPArcade.taskName(microgames[0]);
    $('process').dataset.task=microgames[0];
    $('process-action').textContent=task;
    $('process-cost').textContent=cost;
    $('process').setAttribute('aria-label',`${state.rows.length+1}번 웨이퍼 · ${task} 시작${cost?' · '+cost:''}`);
  }
  function renderQuote(){
    const quote=game.processingQuote(state,input,Number($('duration').value));
    renderProcessAction(quote.total);
    if(growthMode){
      const {reference,changes,before,after}=CMPGuidance.planComparison(state,input,Number($('duration').value));
      const comparison=CMPNotes.change(state,input,after.seconds);
      $('plan-title').textContent=reference+' → 현재 설정';
      $('plan-changes').textContent=changes.length?changes.join(' · ')+' 변경':'같은 설정이에요. 시간이나 조건을 바꿔 비교해 보세요.';
      const rule=story.specialOrder(state);
      $('plan-goal').hidden=!rule;
      if(rule)$('plan-goal').textContent=rule.name+' · '+rule.condition;
      ledger($('plan-comparison'),[
        ['설정 시간',before.seconds+' → '+after.seconds+'초'],
        ['예상 제거량',format(before.removal,2)+' → '+format(after.removal,2)+' nm'],
        ['목표까지 약',comparison.before.seconds+' → '+comparison.after.seconds+'초'],
        ['가공비',before.fee+' → '+after.fee+' P']
      ]);
      $('plan-note').textContent=game.estimateWarning(state,input)?
        '현재 보정값으로 비교했어요. 장비 상태나 조건이 달라졌다면 새로 가공한 장을 재세요.':
        '두 설정에 같은 보정 기준을 적용한 예상값이에요. 자동 정지는 반영하지 않아요.';
    }
    ledger($('cost-ledger'),[['기본',quote.base+' P'],['설정 시간',quote.time+' P'],['압력',quote.pressure+' P'],['회전',quote.rotation+' P'],['Slurry C',quote.slurry+' P'],['합계',quote.total+' P']]);
    if(growthMode){
      const day=businessDay().day;
      const info=$('operation-rules');info.hidden=false;
      info.textContent=day===1?'첫날은 무료 재도전 · 2일차부터 조작 결과에 따라 비용이 달라져요.':
        '게임 규칙 · S −3 P(도움 제외) / A 기본 / B +5 P / C +10 P. 복구하면 등급 대신 복구비만 반영해요. '+
        (day<4?'첫 직접 복구는 주문당 한 번 무료예요.':'직접 복구 1회 · 성공 5 P, 실패 시 종목별 5~15 P와 원판 1장을 잃어요.')+
        (day>=6?' 과연마나 종점 지연이 위험선을 넘으면 즉시 폐기 대상이에요.':'');
    }
    $('cost-info').disabled=false;
    return quote;
  }
  function validate(){
    $('plan-panel').hidden=!growthMode;
    $('cost-info').disabled=true;
    try{readSettings();CMPWorkshop.preview(state,input,$('duration').value===''?NaN:Number($('duration').value));const q=renderQuote();$('return-blank').hidden=q.total<=state.wallet;if(q.total>state.wallet)throw new Error(`가공비 ${q.total} P · ${q.total-state.wallet} P 부족해요. 조건을 낮추거나 원판을 돌려놓으세요.`);$('game-error').hidden=true;$('process').disabled=busy||stale;return true;}
    catch(error){$('game-error').hidden=false;$('game-error').textContent='⚠ '+error.message;$('process').disabled=true;count('known-rate',null);count('expected-removal',null);$('estimate-difference').textContent='입력 범위를 확인하면 예상값이 표시됩니다.';$('time-formula').textContent='유효한 조건을 입력해주세요.';$('time-hint').textContent='입력 확인 필요';return false;}
  }
  // Keep an out-of-spec reading distinguishable from a rounded, in-spec boundary.
  function readingDigits(value){
    const order=game.orderSpec(state),zone=game.quality(value,order);
    for(let digits=2;digits<14;digits++){
      if(game.quality(Number(value.toFixed(digits)),order)===zone)return digits;
    }
    return 14;
  }
  const removalText=row=>Number.isFinite(row.removed)?format(row.removed,readingDigits(row.removed)):'—';
  function renderForecastGauge(preview, tolerancePct, label, warning){
    const gauge = $('forecast-gauge');
    const tolerance = preview.target * tolerancePct / 100;
    const {low,high}=game.orderBounds(game.orderSpec(state));
    // The middle half of the scale is the order's tolerance band.
    const position = 50 + 25 * preview.delta / tolerance;
    const zone = preview.removal < low ? '미달' : preview.removal > high ? '초과' : '범위 안';
    gauge.style.setProperty('--needle', Math.max(0, Math.min(100, position)) + '%');
    gauge.dataset.outside = String(zone !== '범위 안');
    $('expected-removal-label').dataset.zone = zone;
    gauge.dataset.stale=String(!!warning);
    $('forecast-low').textContent = low;
    $('forecast-high').textContent = high;
    const description = [`${label} ${format(preview.removal,readingDigits(preview.removal))} nm · 목표 범위 ${low}–${high} nm · ${zone}`,warning].filter(Boolean).join(' · ');
    gauge.setAttribute('aria-label', description);
    gauge.title = description;
    gauge.hidden = false;
  }
  function renderTimeBudget(duration,removal){
    const budget=$('time-budget'),contract=story.contract(state.order,state);
    const rule=story.specialOrder(state);
    if(rule){
      budget.hidden=false;
      const fee=game.processingQuote(state,input,duration).total;
      const auto=game.endpointStatus(state,input).ready&&$('endpoint-enabled').checked;
      const rush=rule.kind==='rush',cheap=rule.kind==='budget';
      const within=rush?duration<=rule.limit:cheap?fee<=rule.limit:duration===rule.duration;
      budget.dataset.status=within?'within':'over';
      budget.textContent=rush?`긴급 · ${duration} / ${rule.limit}초 ${within?'이내':auto?'· 자동 정지 시 판정':'· 시간 초과'}`:
        cheap?`견적 ${fee} / ${rule.limit} P · ${within?(fee+5<=rule.limit?'B도 가능':'등급 주의'):`${fee-rule.limit} P 초과`}`:
        `정밀 · ${rule.duration}초${within?' 설정 ✓':'로 설정'} · 차이 ≤ ${rule.limit} nm`;
      budget.title=rule.hint;
      const hint=$('commission-hint'),zone=game.quality(removal,game.orderSpec(state));
      hint.hidden=false;
      if(!within){
        hint.textContent=rush?(auto?'자동 정지 후 실제 시간으로 판정해요.':'시간을 줄이고 회전으로 제거량을 맞춰 보세요.'):
          cheap?'유량을 낮춰 보세요. 등급·복구비도 포함해요.':`시간을 ${rule.duration}초로 맞춘 뒤 회전과 유량으로 조절하세요.`;
      }else if(cheap&&fee+5>rule.limit){
        hint.textContent='B +5 P · C +10 P · 자동 복구 +20 P';
      }else if(zone==='good'){
        hint.textContent='예상 범위 안 · 실제 제거량은 측정이나 검사로 확인해요.';
      }else{
        const adjust=zone==='over'?'낮춰':'높여';
        hint.textContent=rush?`회전이나 유량을 ${adjust} 보세요.`:
          cheap?'가공비를 보면서 시간과 회전을 맞춰 보세요.':
          `회전과 유량으로 맞춘 뒤 압력을 조금씩 ${adjust} 보세요.`;
      }
      return;
    }
    budget.hidden=!!state.growthContext?.final||contract.metric!=='time';
    if(budget.hidden){budget.textContent='';delete budget.dataset.status;return;}
    const count=game.orderSpec(state).count,remaining=Math.max(0,count-state.rows.length);
    // Completed time is public even before measurement; never read removal or quality.
    const elapsed=state.rows.reduce((sum,row)=>sum+game.elapsed(row),0);
    const total=elapsed+remaining*duration,over=total>contract.limit+1e-9;
    budget.dataset.status=over?'over':'within';
    budget.textContent=`시간 예산 · 지금 조건이면 ${count}장 합계 약 ${format(total,1)}초 / 한도 ${contract.limit}초 · ${over?'한도 초과':'한도 안'}`;
    budget.title=`가공 완료 ${format(elapsed,1)}초 + 남은 ${remaining}장 × 설정 ${duration}초. 자동 정지로 짧아질 시간은 미리 차감하지 않아요.`;
  }
  function updateEstimate(){
    const dial=$('duration-slider');
    const fraction=(dial.valueAsNumber-Number(dial.min))/(dial.max-dial.min);
    dial.style.setProperty('--turn', (fraction*270-135)+'deg');
    dial.setAttribute('aria-valuetext', dial.value+'초');
    if(busy)return;renderEndpoint();renderDock();$('return-blank').hidden=true;
    const secondReading=view==='setup'&&isSecondWaferAfterMeasurement();
    if(secondReading)$('first-wafer-instruction').textContent='';
    if(!validate()){$('commission-hint').hidden=true;$('estimate-caution').hidden=true;$('forecast-gauge').hidden=true;$('time-budget').hidden=true;$('time-budget').textContent='';if(view==='setup')$('bench-cue').hidden=true;delete $('game-form').dataset.nextAction;refreshGuide();return;}
    const p=CMPWorkshop.preview(state,input,Number($('duration').value));
    const autoStop=game.endpointStatus(state,input).ready&&$('endpoint-enabled').checked;
    $('expected-removal-label').textContent=autoStop?'시간 기준 제거량':'예상 제거량';
    const warning=game.estimateWarning(state,input),caution=$('estimate-caution');
    if(secondReading)$('first-wafer-instruction').textContent=CMPGuidance.secondWaferHint(state,p,warning,autoStop);
    caution.hidden=!warning;caution.textContent=warning;
    renderForecastGauge(p, game.orderSpec(state).tolerance, $('expected-removal-label').textContent,warning);
    document.querySelector('.estimate-disclaimer').textContent=autoStop?'자동 정지 전 예상 · 측정으로 확인':'예상값 · 측정으로 확인';
    count('known-rate',p.rate,2);counters.set($('expected-removal'),p.removal,{digits:readingDigits(p.removal),immediate:true});
    $('estimate-difference').textContent=`목표 대비 ${p.delta>=0?'+':''}${format(p.delta)} nm (${p.deltaPct>=0?'+':''}${format(p.deltaPct,2)}%)`;
    renderTimeBudget(p.seconds,p.removal);
    if(growthMode&&view==='setup')renderBenchCue();
    $('time-hint').textContent=game.manualTuning(state)?'1초 단위 · 조건 직접 조절':p.limited?`입력 한도 적용 · ${p.recommendation}초`:`예상 ${p.recommendation}초`;
    $('time-formula').textContent=`${p.target} ÷ ${format(p.rate,2)} × 60 ≈ ${format(p.rawSeconds,1)}초${p.limited?' · 입력 범위로 제한됩니다.':' · 정수 초로 적용합니다.'}`;
    if(game.manualTuning(state)&&view==='setup')controlDraft={runId,wafer:state.rows.length+1,input:{...input},duration:p.seconds,endpointEnabled:$('endpoint-enabled').checked};
  }
  function renderEndpoint(){
    const equipment=game.equipment(state),status=game.endpointStatus(state,readSettings()),on=$('endpoint-enabled').checked;
    $('endpoint-control').hidden=!equipment.endpoint;$('endpoint-enabled').disabled=busy||!equipment.endpoint;
    $('endpoint-control').dataset.ready=String(status.ready&&on);
    $('endpoint-status').textContent=on?status.reason:'수동 시간 모드';
    const correction=game.actions(state).remaining===0?'추가 행동 소진 · 시간을 직접 맞춰주세요.':'측정 5 P + 행동 1회로 보정.';
    $('endpoint-hint').textContent=game.usesCalibration(state)?(status.ready&&on?`설정 시간 내 자동 정지 · 보정 후 ${status.limit}장까지 · 오차·마모 영향 남음`:`${on?'자동 정지 대기 · ':''}설정 시간만큼 연마해요. ${correction}`):'이전 도전 규칙 유지 · 설정 시간 내 자동 정지';
  }
  function renderDock(){
    const status=game.endpointStatus(state,input),o=game.orderSpec(state);
    $('dock-target').textContent=`W${state.rows.length+1} / 6 · 목표 ${o.target} nm ±${o.tolerance}%`;
    $('dock-time').textContent=`설정 ${$('duration').value||'—'}초`;
    $('dock-mode').textContent=game.equipment(state).endpoint&&$('endpoint-enabled').checked?(status.ready?`자동 정지 · ${status.remaining===null?'이전 규칙':status.remaining+'장 남음'}`:`시간 연마 · ${status.reason}`):'시간만큼 연마';
  }
  function renderTutorial(){
    const t=CMPGuidance.tutorial(state,tutorial),visible=!firstDay()&&accepted&&['setup','result'].includes(view)&&!measuring&&!!t&&!state.recalled;
    $('bench-guide').hidden=!visible;
    if(!visible && $('first-order-guide').matches(':popover-open'))$('first-order-guide').hidePopover();
    $('first-order-guide').hidden=!visible;document.querySelectorAll('[data-guide-target]').forEach(el=>delete el.dataset.guideTarget);
    $('day-guide-toggle').hidden=!firstDay();
    $('day-guide-toggle').textContent=showWaferGuides()?'첫날 안내 끄기':'첫날 안내 켜기';
    $('day-guide-toggle').setAttribute('aria-pressed',String(showWaferGuides()));
    $('restart-guide').hidden=firstDay()||['handover','inspection','settled'].includes(view);
    $('restart-guide').textContent=showWaferGuides()?'작업대 조작 표시 끄기':'이 주문에 조작 표시 켜기';
    $('restart-guide').setAttribute('aria-pressed',String(showWaferGuides()));
    if(!visible)return;
    $('guide-step').textContent=`첫 주문 실습 · ${t.step} / 3`;$('guide-title').textContent=t.title;$('guide-copy').textContent=t.copy;
    document.querySelectorAll('[data-guide-step]').forEach(el=>el.dataset.current=String(Number(el.dataset.guideStep)===t.step));
    $(t.action).dataset.guideTarget='true';$('guide-focus').textContent={duration:'시간 확인 ↓',measure:'측정기로 ↓',advance:'보관 슬롯으로 ↓',process:CMPArcade.taskName(microgames[0])+' ↓','use-recommendation':'예상 시간 적용으로 ↓'}[t.action];
  }
  function qualityText(q){return {good:'규격 안',under:'덜 깎음',over:'너무 깎음'}[q]||'미측정';}
  function renderShop(){
    const handingOver=view==='handover', delivered=view==='settled', visible=['brief','handover','settled'].includes(view), c=story.contract(state.order,state),o=c.order;
    $('customer-stage').dataset.handover=String(handingOver);
    $('shipping-carrier').hidden=!handingOver;
    const shipmentCount=game.lotRows(state).length;
    $('deliver-to-guest').hidden=!handingOver;
    $('deliver-to-guest').setAttribute('aria-label',c.profile.name+'에게 건네기');
    $('received-shipper').hidden=!(delivered&&shipmentCount>0);
    if(handingOver){
      $('shipping-carrier').querySelector('[data-pickup]').setAttribute('aria-label',`납품 상자 · ${c.profile.name} 님 · ${shipmentCount}장`);
    }
    const closingVisit=delivered && businessDay().slot===customersPerDay;
    $('invite-guest').hidden=true;
    $('retry-order').hidden=true;
    const last=completed.at(-1);
    $('counter-history').hidden=!last||!visible||handingOver||closingVisit;
    if(last && visible){
      const previous=game.restore(last.session),summary=game.summary(previous);
      const eventLine=eventReceipt(previous);
      $('previous-receipt').textContent=`${story.contract(previous.order).profile.name} · 규격 안 ${summary.good}/${summary.total}장 · ${previous.version===game.fundedVersion?'순이익 '+(summary.revenue>=summary.spent?'+':'')+(summary.revenue-summary.spent):'이전 기금 +'+Math.max(0,summary.revenue-summary.spent)} P${eventLine?' · '+eventLine:''}`;
    }
    const settingsButton=$('open-settings');
    const benchMenu=document.querySelector('.bench-menu');
    const atBench=document.body.dataset.atWorkbench==='true';
    if(atBench && settingsButton.parentElement!==benchMenu)benchMenu.append(settingsButton);
    if(!atBench && settingsButton.parentElement!==document.body)$('factory-main').before(settingsButton);
    const report=$('inspection-screen');
    if(delivered && report.parentElement!==$('settled-records'))$('settled-records').append(report);
    if(!delivered && report.parentElement===$('settled-records'))$('inspection-anchor').after(report);
    const shift=businessDay();
    $('settings-shift').textContent=`영업 ${shift.day}일차 · 손님 ${shift.slot}/${customersPerDay} · 운영 자금 ${cashBalance()} P`;
    document.body.dataset.place=visible?'counter':'workbench';
    $('customer-stage').hidden=!visible;
    if(lastPresentation!==view){
      $('customer-stage').dataset.receiving=String(delivered&&lastPresentation==='handover');$('inspection-records').open=!delivered;$('inspection-debrief').open=view==='inspection';lastPresentation=view;}
    if(!visible){shop.leave();return;}
    if(view==='brief'&&firstLessonStep!==null&&!stale){
      $('customer-stage').dataset.phase='waiting';
      return;
    }
    const feedback=delivered?story.reaction(state):null;
    $('customer-stage').dataset.delivered=String(delivered);$('customer-stage').dataset.mood=feedback?.mood||'neutral';
    const art=CMPShop.artwork(c.profile.id,feedback?.mood);
    $('shop-figure').style.backgroundImage=`url("${art.src}")`;
    $('shop-figure').style.backgroundPosition=art.position;
    $('shop-figure').setAttribute('aria-label',`${c.profile.name} · ${art.label} 표정`);
    $('shop-arrival').textContent=handingOver?'손님이 상자를 기다려요.':delivered?`납품 대금 +${game.summary(state).revenue} P`:`딩동! ${c.profile.name}님이 찾아왔어요.`;
    $('counter-options').hidden=view!=='brief';
    $('accept-order').hidden=view!=='brief';
    const quantity = delivered ? `${shipmentCount}장 납품` : `원판 ${o.count}장`;
    const request=dialogue.briefing(state).request;
    const special=story.specialOrder(state);
    $('slip-spec').textContent = special?`${special.name} · ${o.target} nm ±${o.tolerance}% · ${delivered?quantity:'규격품 3장'}`:
      delivered ? `${o.target} nm ±${o.tolerance}% · ${quantity}` : `${request.low}–${request.high} nm · ${request.needed}장 이상 · ${quantity}`;
    $('slip-client').textContent=`${c.profile.name}의 ${o.guest?'특별':c.returning?'후속':'첫'} 의뢰 · ${delivered?'납품 완료':'주문 확인'}`;
    if(handingOver){
      speechText=dialogue.handover(state,runId);
    }else if(delivered && shipmentCount){
      const good=game.summary(state).good;
      const quantity=['','한 장','두 장','세 장','네 장','다섯 장','여섯 장'];
      const receipt=good===shipmentCount?(good===1?'상자 잘 받았어요, 이 한 장은 규격에 딱 맞네요.':`상자 잘 받았어요, ${quantity[good]} 모두 규격에 맞네요.`):
        good?`상자 잘 받았어요, ${quantity[shipmentCount]} 중 ${quantity[good]}을 실험에 쓸 수 있겠네요.`:
        `상자 잘 받았어요, 이번 ${quantity[shipmentCount]}은 규격을 벗어났네요.`;
      speechText=[receipt,...CMPShop.lines(feedback.message).slice(1)].join(' ');
    }else{
      speechText=delivered?feedback.message:c.opening;
    }
    speechLines=null;
    if(view==='brief'){
      // Greeting and small talk → the job → the request in numbers → extra goal and why → a tip from experience.
      speechLines=dialogue.briefing(state,{history:recallSessions(),seed:runId,day:businessDay().day}).lines;
      speechText=speechLines.join(' ');
    }
    renderGrowthChoice();
    if(growthMode&&state.growthContext?.final&&delivered)speechText=course.finalPassed?'측정 기록과 납품을 모두 확인했어요. 다음 개발도 이 공방에 맡기고 싶어요.':CMPGrowthCourse.finalResult(state).message+' 다음 영업일에 다시 부탁드릴게요.';
    // The debrief names what the player did in this order, using values already shown at inspection.
    const note=delivered&&shipmentCount?dialogue.debrief(state):null;
    if(note)speechText+=' '+note;
    if(delivered)speechText+=' '+dialogue.farewell(state,feedback?.mood,runId);
    shop.enter({id:`${runId}:${view}`,text:speechText,lines:speechLines,delivery:delivered,mood:feedback?.mood,reduced:motion.matches||document.hidden||handingOver||delivered});
  }
  function renderGrowthChoice(){
    const host=$('growth-order-choice');host.replaceChildren();
    const options=growthMode?CMPGrowthCourse.choices(growth.credited.length,course):[];
    host.hidden=!growthMode||view!=='brief'||accepted||options.length<2;
    if(host.hidden)return;
    for(const order of options){
      const button=document.createElement('button');
      const rule=story.specialOrder({order,growthContext:state.growthContext});
      button.type='button';button.className='game-secondary';
      button.textContent=rule?rule.name+' 주문':story.contract(order).metric==='time'?'시간 예산 의뢰':'정밀 납품 의뢰';
      if(rule)button.title=rule.condition;
      button.setAttribute('aria-pressed',String(state.order===order));
      button.disabled=stale||state.order===order;
      button.addEventListener('click',()=>{
        if(stale||accepted)return;
        course.choice={sequence:growth.credited.length,order};
        state=draftOrder(order);openingRead=false;speechLines=null;shop.leave();render();save();
      });
      host.append(button);
    }
  }
  function eventReceipt(session){
    const environment=game.environmentStatus(session);
    const responses={reserve:'예비 필터 교체',service:'기본 필터 교체',normal:'필터 정상',waited:'진동이 잦아들 때까지 대기',finished:'두 번째 장 가공 후 진동 해제'};
    const weather=environment?(environment.id==='dust'?'황사':'인근 공사')+' · '+(responses[environment.resolution]||'대응 전 주문 마감'):'';
    return [economicReceipt(session),weather].filter(Boolean).join(' / ');
  }
  function economicReceipt(session){
    const event=game.orderEvent(session);
    if(!event||event.id==='quiet')return '';
    const bill=game.summary(session);
    if(event.id==='priority'){
      const source=event.induced?'게시판 의뢰':'우선 납품';
      return bill.eventBonus?`${source} · 규격 ${bill.good}장으로 보너스 +${bill.eventBonus} P`:`${source} · 규격 ${bill.good}/${event.minimumGood}장, 보너스 0 P`;
    }
    const processed=session.rows.length;
    if(!processed)return '자재 수급 지연 · 가공 0장, 추가 비용 0 P';
    return event.blocked?`예비 자재함 · ${processed}장분 긴급 자재비 ${processed*CMPUpgrades.eventRules.shortageSurcharge} P 절약`:`자재 수급 지연 · ${processed}장분 긴급 자재비 ${bill.eventFee} P 지출`;
  }
  function renderCustomerContext(){
    const c=story.contract(state.order,state),o=c.order;$('active-customer').hidden=view==='brief';
    $('active-customer-summary').textContent=`${c.profile.name} · ${story.specialOrder(state)?.name??c.profile.focus} · 주문서 다시 보기`;
    $('active-customer-spec').textContent=`용도: ${c.purpose} · ${o.target} nm ±${o.tolerance}% · ${orderProgression(o)}`;
    $('active-customer-goal').textContent=state.growthContext?.final?'최종 인수 조건 · 규격 안 4장 이상, 마지막 조건 변경·정비 뒤 가공한 장의 측정 기록':`고객 추가 목표: ${story.goalLabel(state.order,state)}. ${story.specialOrder(state)?.hint || (c.metric==='time'?'장비가 연마한 게임 시간을 합산합니다. 종점 정지 시 단축된 시간을 사용하고 플레이·3D 재생 시간은 제외합니다.':'추가 목표 달성 여부는 대금·별점·해제 조건에 영향을 주지 않습니다.')}`;
  }
  function renderCommission(rule){
    const button=$('bench-commission'),detail=$('commission-progress');
    $('commission-hint').hidden=true;
    button.hidden=!rule||busy||measuring;
    detail.hidden=!rule;
    if(!rule)return;
    const {numbers,pending}=story.specialProgress(state);
    const list=numbers.map(n=>'W'+n).join(' · ');
    const progress=pending&&!numbers.length?`후보 ${pending}장`:`확인 ${numbers.length}/3`;
    button.textContent=`${rule.name} · ${progress} ↗`;
    button.title=rule.condition+' · 의뢰서 펼치기';
    detail.textContent=`조건 확인 ${numbers.length}/3장${list?' ('+list+')':''}${pending?' · 미측정 후보 '+pending+'장':''}${game.inspectionDone(state)?' · 검사 완료':' · 최종 검사에서 확정'}`;
  }
  function specialReport(rule,badge){
    const result=badge.achieved?'배지 획득 · '+rule.badge:rule.name+' 주문 · '+badge.numbers.length+'/3장';
    const selected=badge.numbers.map(n=>'W'+n).join(' · ');
    const gap=badge.spread===null?'':' · 가장 가까운 세 장 차이 '+
      (!badge.goalMet&&Number(badge.spread.toFixed(2))===rule.limit?rule.limit+' nm 초과':format(badge.spread,2)+' nm');
    return result+(selected?' · '+selected:'')+gap;
  }
  function orderProgression(order){
    const shift=businessDay();
    return `${shift.day}일차 · ${courseDay(shift.day).title} · ${growthMode?(state.growthContext?.final?'마지막 납품 심사':'성장 목표 4,000 P'):(shift.index===8?'마지막 납품 뒤 학습 확인과 엔딩':'주문을 마치면 다음 손님')}`;
  }
  function renderOrderPicker(){
    const progress=businessDay();
    const previous=new Map(recallSessions().map(session=>[session.growthContext?.sequence,session]));
    const plan=growthMode?Array.from({length:Math.max(21,progress.index+3)},(_,i)=>{
      if(i===progress.index)return state;
      if(previous.has(i))return previous.get(i);
      const {order,context}=CMPGrowthCourse.assignment(course,i);
      return game.createGrowth(order,growth.levels,growth.balance,context);
    }):CMPThreeDays.schedule;
    const cards=plan.map((entry,position)=>{
      const session=growthMode?entry:null,index=growthMode?session.order:entry;
      const c=story.contract(index),button=document.createElement('button');
      button.type='button';
      button.disabled=true;
      if(position===progress.index)button.setAttribute('aria-current','true');
      const portrait=document.createElement('span'),number=document.createElement('small');
      const title=document.createElement('strong'),customer=document.createElement('small'),status=document.createElement('span');
      portrait.className='order-portrait';
      portrait.setAttribute('aria-hidden','true');
      portrait.style.backgroundImage=`url("${CMPShop.artwork(c.profile.id).src}")`;
      number.textContent=`${Math.floor(position/3)+1}일차 · ${position%3+1}번째 주문`;
      const spec=session?game.orderSpec(session):c.order,rule=story.specialOrder(session);
      title.textContent=rule?rule.name+' · '+rule.title:spec.title;customer.textContent=`${c.profile.name} · 허용 오차 ±${spec.tolerance}%`;
      status.textContent=position<progress.settled?'마친 주문':position===progress.index?'진행 중':'방문 예정';
      button.append(portrait,number,title,customer,status);
      return button;
    });
    $('order-picker').replaceChildren(...cards);
  }
  $('commission-board').addEventListener('toggle',()=>{
    if($('commission-board').open)renderOrderPicker();
  });
  function renderLog(){
    const rows=game.visibleRows(state).map((row,i)=>measuring&&row.number===displayedRow()?.number?{...row,removed:null,quality:null,measured:false}:row);$('wafer-log').replaceChildren();
    for(let i=0;i<6;i++){const row=rows[i],box=document.createElement('div');const label=document.createElement('span'),value=document.createElement('b'),note=document.createElement('small');label.textContent=`WAFER ${String(i+1).padStart(2,'0')}`;value.textContent=row?.discarded&&row.removed==null?'—':row?.removed!=null?removalText(row)+' nm':row?'?':'대기';note.textContent=row?.discarded?'폐기':row?row.measured?qualityText(row.quality):'검사 때 공개':'미가공';box.append(label,value,note);$('wafer-log').append(box);}
  }
  function renderClues(){
    $('equipment-brief').hidden=busy;$('brief-wafer').textContent=`다음 가공 · W${String(state.rows.length+1).padStart(2,'0')}`;
    const priority=game.clues(state).find(c=>c.kind==='changed'||c.kind==='warning');$('brief-summary').textContent=priority?priority.title:'상태 확인';
    $('equipment-clues').replaceChildren();for(const clue of game.clues(state)){const card=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');card.dataset.kind=clue.kind;h.textContent=clue.title;p.textContent=clue.detail;card.append(h,p);$('equipment-clues').append(card);}
  }
  function renderComparison(){
    const prior=game.previousAttempt(completed,state,runId),comparison=game.comparison(state,prior);
    $('attempt-comparison-table').replaceChildren();$('attempt-comparison-feedback').hidden=!comparison;
    $('attempt-comparison-note').textContent=comparison?'같은 초기 조건에서의 비교입니다.':completed.some(e=>e.id!==runId&&e.session.order===state.order)?'같은 초기 조건으로 납품한 이전 기록이 아직 없어요.':'같은 주문에 다시 도전하면 비교할 수 있어요.';
    if(!comparison)return;
    const {before,after,delta}=comparison,table=document.createElement('table'),thead=document.createElement('thead'),tbody=document.createElement('tbody');
    const header=document.createElement('tr');for(const label of ['지표','직전 도전','이번 도전','변화']){const th=document.createElement('th');th.scope='col';th.textContent=label;header.append(th);}thead.append(header);
    const fields=[['good','규격 안','장',0],['mae','평균 절대 목표 오차','%',2],['profit','납품 대금 − 비용',' P',0],['measures','측정 사용','회',0],['services','정비 사용','회',0]];
    for(const [key,label,unit,digits]of fields){const tr=document.createElement('tr'),th=document.createElement('th');th.scope='row';th.textContent=label;tr.append(th);for(const val of [before[key],after[key],delta[key]]){const td=document.createElement('td');const isDelta=tr.children.length===3;td.textContent=(isDelta&&val>0?'+':'')+format(val,digits)+(key==='mae'&&isDelta?'%p':unit);tr.append(td);}tbody.append(tr);}table.append(thead,tbody);$('attempt-comparison-table').append(table);
    const change=delta.mae<-.005?`평균 절대 목표 오차를 ${format(-delta.mae)}%p 줄였습니다.`:delta.mae>.005?`평균 절대 목표 오차가 ${format(delta.mae)}%p 커졌습니다.`:'평균 절대 목표 오차가 직전과 같습니다.';
    $('attempt-comparison-feedback').textContent=`${change} 규격 안 장수와 비용도 함께 비교해보세요. 두 도전에서 바꾼 변수·측정·정비의 영향을 한 가지 원인으로 단정하지 않습니다.`;
  }
  function finishInspection(){clearTimeout(inspectionTimer);inspectionTimer=null;if(stale||state.phase!=='inspection'||game.inspectionDone(state))return;dispatch({type:'inspect',count:game.lotRows(state).length-state.inspected});render();}
  function scheduleInspection(){
    if(stale||view!=='inspection'||game.inspectionDone(state)||inspectionTimer!==null)return;
    inspectionTimer=setTimeout(()=>{inspectionTimer=null;if(stale||view!=='inspection')return;try{dispatch({type:'inspect',count:motion.matches||document.hidden?game.lotRows(state).length-state.inspected:1});render();}catch(error){notice(error.message);}},motion.matches?0:650);
  }
  const guide=CMPWalkthrough.createGuide();
  // Day one follows the actual station and the saved order, including a reload,
  // a detour to the rack or a discarded wafer. No independent step counter.
  function firstDay(){
    return growthMode&&state.growthContext?.sequence<customersPerDay;
  }
  function showWaferGuides(){
    return guidePreference??(firstDay()||(growthMode&&practiceHelp)||(state.order===0 && !handlingLearned && !tutorial.dismissed && !tutorial.completed));
  }
  function refreshGuide(){
    const enabled=firstDay()&&showWaferGuides()&&!stale;
    document.body.toggleAttribute('data-day-guide',enabled);
    const blocked=busy||measuring||firstLessonStep!==null||
      (view==='brief'&&$('customer-stage').dataset.phase!=='talking');
    if(!enabled||blocked){guide.update(null);return;}
    const step=CMPGuidance.dayGuide(state,view,{
      input,seconds:$('duration').valueAsNumber,task:CMPArcade.taskName(microgames[0]),
      openingRead,last:speechLast,ready:!$('process').disabled,
      invalid:!$('game-error').hidden&&$('return-blank').hidden
    });
    guide.update(step);
    return step;
  }
  const walkthrough=CMPWalkthrough.bind({
    checkpoint(index){
      if(firstLessonStep===null||firstLessonStep===index||stale)return;
      firstLessonStep=index;save();
    },
    closed(){
      if(firstLessonStep===null||stale)return;
      firstLessonStep=null;save();renderShop();
      $('shop-dialogue').focus({preventScroll:true});
    }
  });
  function openLesson(index){
    const initial=firstLessonStep!==null;
    const current=index??({feed:1,setup:2,playing:2,result:3,inspection:4,handover:4,settled:4}[view]??0);
    walkthrough.open(initial?firstLessonStep:current,initial);
  }
  let comicRevealed=1;
  function showComic(count,animate=false){
    comicRevealed=Math.max(1,Math.min(count,comicFrames.length));
    const newest=comicFrames[comicRevealed-1];
    const page=newest.closest('.comic-sheet');
    const next=comicFrames[comicRevealed];
    const pageComplete=!next||!page.contains(next);
    prologue.classList.toggle('complete-comic-page',pageComplete);
    comicFrames.forEach((frame,index)=>{
      frame.hidden=index>=comicRevealed;
      frame.classList.toggle('new-comic-frame',animate&&frame===newest);
    });
    comicPages.forEach(sheet=>{sheet.hidden=sheet!==page;});
    $('prologue-count').textContent=`${comicPages.indexOf(page)+1} / ${comicPages.length}`;
    $('prologue-scene').textContent=page.getAttribute('aria-label');
    $('prologue-prev').disabled=comicRevealed===1;
    let action='다음 컷 →';
    if(!next)action=prologueRead?'돌아가기':'첫 영업 시작';
    else if(pageComplete)action='다음 장 →';
    $('prologue-done').textContent=action;
    if(!prologueRead&&firstComicRevealed!==comicRevealed){firstComicRevealed=comicRevealed;save();}
  }
  function advanceComic(){
    if(comicRevealed===comicFrames.length)prologue.close();
    else showComic(comicRevealed+1,true);
  }
  function openPrologue(){
    showComic(prologueRead?1:firstComicRevealed);
    $('prologue-skip').textContent=prologueRead?'닫기':'건너뛰기';
    prologue.showModal();
  }
  $('open-prologue').addEventListener('click',openPrologue);
  $('prologue-prev').addEventListener('click',()=>showComic(comicRevealed-1));
  $('prologue-skip').addEventListener('click',()=>prologue.close());
  $('prologue-done').addEventListener('click',advanceComic);
  prologue.addEventListener('click',event=>{
    if(event.target.closest('button'))return;
    if(event.target.closest('.comic-panels'))advanceComic();
  });
  prologue.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();
    if(event.repeat)return;
    if(event.key==='ArrowLeft'&&comicRevealed>1)showComic(comicRevealed-1);
    if(event.key==='ArrowRight'&&comicRevealed<comicFrames.length)showComic(comicRevealed+1,true);
  });
  prologue.addEventListener('close',()=>{
    if(prologueRead||stale||firstLessonStep===null)return;
    prologueRead=true;
    save();
    openLesson();
  });

  const trail=$('gesture-trail');
  let routeStart=null,routeEnd=null;
  function positionTrail(){
    guide.position();
    const start=routeStart,end=routeEnd;
    if(!start || !end || !start.style.left || !end.style.left ||
       start.classList.contains('outside-view') || end.classList.contains('outside-view')){
      trail.hidden=true;return;
    }
    // Both coordinates share the viewport of the projected 3D hit targets.
    const x=parseFloat(start.style.left),y=parseFloat(start.style.top);
    const dx=parseFloat(end.style.left)-x,dy=parseFloat(end.style.top)-y;
    trail.style.left=x+'px';trail.style.top=y+'px';trail.style.width=Math.hypot(dx,dy)+'px';
    trail.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';trail.hidden=false;
  }
  const projectionObserver=new MutationObserver(positionTrail);
  function watchRoute(start,end){
    if(start===routeStart && end===routeEnd)return;
    projectionObserver.disconnect();
    routeStart=start;routeEnd=end;
    for(const node of [start,end])if(node)projectionObserver.observe(node,{attributes:true,attributeFilter:['style','class']});
    positionTrail();
  }
  function renderBenchCue(){
    const guided=showWaferGuides()&&!busy&&!measuring;
    const step=refreshGuide();
    const form=$('game-form');
    delete form.dataset.nextAction;
    let area=null,destination=null,copy='';
    if(guided&&view==='feed'&&!$('physical-feed').hidden&&step?.target!=='finish'){
      area=$('physical-feed');destination='place';copy='웨이퍼를 잡고 → 연마 패드에 놓기';
    }else if(guided&&view==='setup'){
      copy=(game.manualTuning(state)?'시간·압력·회전·유량 조절':'− / + 로 시간 조절')+' → 초록 눈금 확인 → '+CMPArcade.taskName(microgames[0]);
    }else if(guided&&view==='result'){
      const recommend=!state.recalled&&(!growthMode||CMPGuidance.measureCue(state,displayedRow()));
      area=$('physical-sorting');destination=recommend&&!displayedRow()?.measured&&!$('physical-meter').disabled?'measure':'store';
      copy=destination==='measure'?'패드의 웨이퍼 → 측정기로 끌기':displayedRow()?.measured?'측정기에서 꺼내 → 보관함 빈칸으로 끌기':'패드의 웨이퍼 → 보관함 빈칸으로 끌기';
    }
    if(growthMode&&!busy&&!measuring&&!state.recalled){
      if(view==='result'&&!displayedRow()?.measured){
        const row=displayedRow(),tip=CMPGuidance.measureCue(state,row);
        if(row?.restart)copy='재시작 첫 장 · 두 번째 장부터 기준으로 써요';
        else if(tip){
          const label=guided&&!state.lastMeasured&&!state.servicedSinceMeasure&&state.order===0&&row.number===1
            ?'측정기로 끌기 → 다음 장 시간 맞추기':tip;
          copy=label+' · '+game.orderSpec(state).measureCost+' P';
        }
      }else if(view==='setup'&&$('duration').validity.valid&&$('game-error').hidden){
        const rule=story.specialOrder(state);
        const ref=CMPGuidance.timeCue(state,input,$('duration').valueAsNumber,rule);
        // Storing W1 ends the drag tutorial, but the W2 time exercise is still open.
        const compareFirst=guidePreference!==false&&!tutorial.dismissed&&isSecondWaferAfterMeasurement();
        const cue=(guided||compareFirst)&&CMPGuidance.setupCue(state,input,$('duration').valueAsNumber,rule);
        if(cue){
          form.dataset.nextAction=cue.action;
          copy=cue.text;
        }else if(ref)copy=ref.text;
        else if(practiceHelp&&guided&&rule){
          const basic=CMPGuidance.timeCue(state,input,$('duration').valueAsNumber);
          if(basic)copy='기본 납품 · '+basic.text+' · 배지 조건 별도';
        }
      }
    }
    if(step?.target==='finish')copy='아래 버튼으로 주문을 마무리해요';
    else if(guided&&view==='feed'&&$('physical-feed').hidden)copy='원판을 다 썼어요 · 아래에서 주문 마무리';
    else if(guided&&view==='feed'&&firstDay()&&!$('physical-feed').hidden){
      const kept=game.lotRows(state).length;
      copy=kept>=3?'더 가공하거나 아래에서 납품 준비':`규격품 3장 이상이 목표예요 · 보관 ${kept}장`;
    }
    if(guided&&view==='result'&&state.recalled)copy='보관 슬롯으로 돌려놓거나 폐기할 수 있어요';
    $('bench-cue').textContent=copy;
    $('bench-cue').hidden=!copy;
    watchRoute(area?.querySelector('[data-pickup]')??null,area?.querySelector('[data-drop="'+destination+'"]')??null);
  }
  const conditions=$('advanced-conditions');
  function showSliderDirection(event){
    if(view!=='setup'||!showWaferGuides())return;
    const slider=event.target.closest('input[type=range]');
    if(!slider)return;
    const name=slider.getAttribute('aria-label').replace(' 슬라이더','');
    $('bench-cue').textContent=name+' · ← 왼쪽으로 줄이기　오른쪽으로 늘리기 →';
  }
  for(const event of ['focusin','pointerover'])conditions.addEventListener(event,showSliderDirection);
  for(const event of ['focusout','pointerout'])conditions.addEventListener(event,e=>{
    if(view==='setup' && showWaferGuides() && e.target.matches('input[type=range]'))renderBenchCue();
  });
  function isSecondWaferAfterMeasurement(){
    return state.order === 0 && state.rows.length === 1 && state.rows[0].measured;
  }
  function startingDuration(){
    if(game.manualTuning(state))return game.controlPlan(state,controlDraft?.runId===runId?controlDraft:null).duration;
    return isSecondWaferAfterMeasurement() ? state.rows[0].duration : game.recommendation(state,input);
  }
  function renderFirstWaferReading(){
    const onMeter = view === 'result' && !busy && !measuring && displayedRow()?.number === 1;
    const onControls = view === 'setup' && isSecondWaferAfterMeasurement();
    const first = state.order === 0 && (onMeter || onControls) ? game.visibleRows(state)[0] : null;
    const resultMount = $('first-wafer-reference');
    const controlsMount = $('second-wafer-reference');
    resultMount.hidden = !onMeter || !first?.measured;
    controlsMount.hidden = !onControls || !first?.measured;
    if (resultMount.hidden && controlsMount.hidden) return;

    const mount = onControls ? controlsMount : resultMount;
    const reading = $('first-wafer-reading');
    if (reading.parentElement !== mount) mount.append(reading);
    $('first-wafer-setting').textContent = `첫 장 · ${first.duration}초`;
    $('first-wafer-estimate').textContent = format(first.estimatedRemoval,readingDigits(first.estimatedRemoval)) + ' nm';
    $('first-wafer-measurement').textContent = removalText(first) + ' nm';
    $('first-wafer-instruction').textContent = onMeter ? CMPGuidance.firstComparison(first) : '';
  }
  function workbenchActivity(){
    if(!accepted || busy || measuring || stale)return null;
    if(view==='setup')return 'arcade';
    if(view==='result' && displayedRow()?.measured)return 'inspect';
    if(view==='feed')return 'arcade';
    return null;
  }
  const activityLabels={arcade:'미니게임 골라 하기',inspect:'빛으로 표면 검사'};
  const handbook=CMPHandbook.create($('cmp-handbook'),{
    notebook:isSeparateWorkshop?workshopId:'main',
    getLearning:()=>learning,
    onComplete(id,selected){
      if(stale)return false;
      learning=CMPConcepts.complete(learning,id,selected);
      syncCourse();save();renderAccount();return true;
    }
  });
  const courseView=CMPCourseView.create({
    getProgress:()=>course,getLearning:()=>learning,isStale:()=>stale,
    onAnswer(id,value){if(stale)return;course=courseModel.answer(course,id,value);syncCourse();save();renderAccount();},
    onFrame(frame){if(stale)return;course.endingFrame=frame;save();},
    onFinish(){if(stale||!businessDay().final||!courseModel.canFinish(course,learning))return;course.finished=true;save();},
    onBook:(id,trigger)=>handbook.open(id,trigger),onNew:()=>workshopLocation.assign(newWorkshopUrl()),
    getReport(){
      const ids=growthMode?growth.operating.filter(r=>r.settled).map(r=>r.id):growth.credited.slice(course.offset,course.offset+9);
      return CMPEndingReport.build(ids,completed);
    },
    getSummary(){
      if(growthMode){const orders=growth.operating.filter(r=>r.settled);return {growth:true,day:businessDay().day,profit:campaign.profit(growth),orders:orders.length,processed:orders.reduce((n,r)=>n+(r.processed||0),0),shipped:orders.reduce((n,r)=>n+(r.shipped||0),0),good:orders.reduce((n,r)=>n+(r.good||0),0),balance:growth.balance};}
      const ids=growth.credited.slice(course.offset,course.offset+9);
      const sessions=completed.filter(entry=>ids.includes(entry.id)).map(entry=>game.restore(entry.session)).filter(Boolean);
      return {orders:ids.length,processed:sessions.reduce((n,s)=>n+s.rows.length,0),
        shipped:sessions.reduce((n,s)=>n+game.lotRows(s).length,0),good:sessions.reduce((n,s)=>n+game.summary(s).good,0),balance:growth.balance};
    }
  });
  function learnBefore(ids,trigger,action,step){
    if(stale||busy||measuring)return true;
    const session=state,station=view,visit=runId;
    const topics=growthMode?CMPConcepts.missing(learning,ids):ids;
    return handbook.require(topics,trigger,()=>{
      if(stale||busy||measuring||state!==session||view!==station||runId!==visit)return;
      action();
    },growthMode?step:undefined);
  }
  CMPArcade.setLearningGate((kind,trigger,action)=>learnBefore(['overview',kind],trigger,action,{next:'미니게임으로'}));
  // Intercept settings before the first edit, including keyboard input and pasted numbers.
  const settingConcepts={pressure:'pressure',wafer_rotation_pct:'rotation',stage_rotation_pct:'rotation',slurry_c_pct:'slurry'};
  for(const [key,concept] of Object.entries(settingConcepts)){
    for(const control of [$('g-'+key),$('g-'+key+'-slider')]){
      for(const type of ['pointerdown','keydown','input'])control.addEventListener(type,event=>{
        if(type==='keydown'&&['Tab','Shift','Escape'].includes(event.key))return;
        if(learning.completed.includes('overview')&&learning.completed.includes(concept))return;
        if(type==='input'){control.value=input[key];}
        event.preventDefault();event.stopImmediatePropagation();
        learnBefore(['overview',concept],control,()=>control.focus({preventScroll:true}),{next:'조건 조절'});
      },true);
    }
  }
  for(const trigger of document.querySelectorAll('[data-open-handbook]')){
    trigger.addEventListener('click',()=>{
      const topic=view==='result'?'measure':view==='setup'?(microgames[0]==='rinse'?'slurry':microgames[0]):'overview';
      handbook.open(topic,trigger);
    });
  }
  const practiceButton=$('bench-practice');
  practiceButton.addEventListener('click',()=>{
    const mode=workbenchActivity();
    if(!mode)return;
    if(mode==='arcade')CMPArcade.openGallery(practiceButton,growthMode?businessDay().day:null);
    else CMPSurfacePractice.open(mode,practiceButton);
  });
  function closeWorkActivities(){
    operationUI.dispose();
    CMPArcade.closeGame();
    CMPSurfacePractice.close();
  }
  // Only show handling state. A wafer's grade belongs to measurement or inspection.
  function renderLotTrack(total,active){
    const labels=[],slots=[];
    for(let number=1;number<=total;number++){
      const row=state.rows[number-1],slot=document.createElement('span');
      const current=number===active;
      const stage=row?.discarded?'폐기':current?'작업 중':row?.measured?'측정 완료':row?'보관':'원판';
      slot.dataset.stage=stage;
      slot.textContent=row?.discarded?'×':number;
      slot.title=number+'번 '+stage;
      labels.push(slot.title);
      slots.push(slot);
    }
    $('lot-track').replaceChildren(...slots);
    $('lot-track').setAttribute('aria-label',labels.join(', '));
  }
  function render(){
    hideWaferInfo();
    renderFirstWaferReading();
    const guided=showWaferGuides();
    document.body.dataset.waferGuides=guided?'on':'off';
    const feeding=view==='feed', atBench=feeding||['setup','playing','result'].includes(view);
    const hasBlank=state.rows.length<game.orderSpec(state).count;
    $('physical-feed').hidden=!feeding||!hasBlank;
    $('wafer-feed').querySelector('.feed-fallback').hidden=!hasBlank;
    $('wafer-feed').hidden=!feeding;
    const kept=game.lotRows(state).length;
    const betweenWafers=feeding && state.rows.length>0;
    const activity=workbenchActivity();
    practiceButton.hidden=!activity;
    practiceButton.textContent=activity ? activityLabels[activity] : '';
    $('bench-lot').hidden=!(feeding&&(state.rows.length>0||state.version===game.fundedVersion));
    $('wafer-feed').querySelector('.transfer-help').hidden=!guided||!hasBlank||firstDay();
    $('feed-wafer-number').textContent=betweenWafers?'작업대':'웨이퍼 '+String(state.rows.length+1).padStart(2,'0');
    if(feeding){
      $('lot-stock').textContent=`원판 ${game.orderSpec(state).count-state.rows.length}장 · 보관 ${kept}장 · 폐기 ${state.rows.length-kept}장`;
      $('finish-lot').textContent=kept?`보관한 ${kept}장으로 납품 준비`:'납품 없이 주문 마감';
    }
    $('physical-sorting').hidden=view!=='result'||measuring;
    const rackAvailable=['feed','setup','result'].includes(view)&&!state.recalled&&!busy&&!measuring&&!stale;
    const storedRows=game.storedRows(state);
    const showRack=rackAvailable&&storedRows.length>0;
    $('physical-rack').hidden=$('rack-inventory').hidden=!showRack;
    if(!showRack)$('rack-inventory').open=false;
    const meterOccupied=state.phase==='result'&&!!state.rows.at(-1)?.measured;
    const paidScan=game.actions(state).remaining!==0 && game.availableForActions(state)>=game.orderSpec(state).measureCost;
    for(const button of rackPickups){
      const row=storedRows.find(row=>row.slot===Number(button.dataset.slot));
      button.hidden=!row;
      if(!row)continue;
      button.dataset.wafer=String(row.number);
      button.dataset.meterBlocked=String(meterOccupied||(!row.measured&&!paidScan));
      const name=`${row.slot+1}층 · W${String(row.number).padStart(2,'0')}`;
      button.setAttribute('aria-label',name);
      const label=button.querySelector('.shelf-caption');
      if(label)label.textContent=name+(row.measured?' · 측정됨':'');
    }
    for(const el of document.querySelectorAll('[data-transfer-area="rack"] [data-drop="measure"]')){
      el.disabled=meterOccupied||(!paidScan&&!storedRows.some(row=>row.measured));
    }
    document.body.dataset.atWorkbench=String(atBench);document.body.dataset.benchFocus=String(atBench&&focusMode);
    $('work-screen').dataset.mode=view;
    document.body.dataset.station=view;
    $('toggle-focus').textContent=focusMode?'상세 보기':'장비 화면';
    $('bench-order').hidden=!atBench;
    for(const el of document.querySelectorAll('body > .factory-header, .factory-main > *:not(#work-screen):not(dialog):not(#save-warning), body > .skip-link'))el.inert=atBench&&focusMode;
    const o=game.orderSpec(state),resultView=view==='result',inspection=['inspection','settled'].includes(view);
    // An unaccepted saved brief will use the new rules when the player accepts it.
    const billingState = state;
    const price = game.prices(billingState);
    $('order-wallet-note').textContent=billingState.version===game.fundedVersion?'공방 잔액은 다음 주문으로 이어져요':'이전 규칙 · 이 주문의 시작 자금 100 P';
    const spendable = game.availableForActions(state);
    $('under-payout').textContent = price.under ? '+' + price.under + ' P' : '0 P';
    $('order-fee').textContent = billingState.version===game.fundedVersion?'가공비는 설정 조건에 따라 달라져요 · ':price.run ? '가공 1장 ' + price.run + ' P · ' : '';
    $('help-payout').textContent = billingState.version===game.fundedVersion?'가공 시작 전 표시한 비용을 사용하고, 규격 안 1장당 100 P를 납품할 때 받아요. 비용은 교육용 수치예요.':price.run
      ? '가공 시작 시 ' + price.run + ' P 사용. 납품 시 규격 안 1장당 ' + price.good + ' P, 규격 밖은 0 P입니다.'
      : '이전 주문 규칙 · 규격 안 100 P · 부족 40 P · 과다 0 P.';
    $('order-progression').textContent=orderProgression(o);
    const help=CMPGuidance.rules(state,growthMode);
    for(const el of document.querySelectorAll('[data-rule-actions]'))el.textContent=help.actions;
    for(const el of document.querySelectorAll('[data-rule-campaign]'))el.textContent=help.campaign;
    for(const el of document.querySelectorAll('[data-rule-operations]'))el.textContent=growthMode?
      '첫날은 무료 재도전이에요. 2일차부터 등급에 따라 가공비가 달라져요. 실패하면 직접 복구, 자동 복구(20 P), 폐기 중 골라요. 4일차부터 직접 복구 성공 시 5 P, 실패 시 5~15 P와 폐기예요. 6일차부터 심한 과연마·종점 지연도 폐기 대상이에요. 폐기해도 가공비는 들어요.':
      '실패하면 같은 종목에 다시 도전할 수 있어요.';
    $('help-progression').textContent=help.progression;
    $('help-calculation').textContent=help.calculation;
    $('help-measurement').textContent=help.measurement;
    const orderNumber=businessDay().index+1;
    const special=story.specialOrder(state),orderTitle=special?special.name+' · '+special.title:o.title;
    $('order-eyebrow').textContent=`ORDER ${String(orderNumber).padStart(2,'0')}${growthMode?'':' / 09'} · ${orderTitle}`;
    const titles={feed:betweenWafers?'작업대 · 다음 작업 선택':guided?'웨이퍼를 연마 패드로 옮기세요.':'작업대 · 가공 대기',handover:'손님에게 상자를 건네세요.',brief:'어서오세요, 반도체 공방입니다.',setup:`${state.rows.length+1}번 웨이퍼, 시간을 정하세요.`,playing:'장비가 연마하고 있어요.',result:'웨이퍼를 어디로 보낼까요?',inspection:'검사 후, 손님에게 가져가요.',settled:'손님, 주문하신 웨이퍼 나왔어요.'};
    $('game-title').textContent=titles[view];$('game-title').style.whiteSpace='pre-line';
    if(['brief','handover','settled'].includes(view)){
      const {day,slot}=businessDay();
      $('order-eyebrow').textContent=`영업 ${day}일차 · 손님 ${slot}/${customersPerDay}`;
    }
    $('game-subtitle').textContent=view==='brief'?'손님의 이야기를 듣고, 딱 맞는 한 장을 만들어봐요.':`${story.contract(state.order,state).profile.role} · 목표 ${o.target} nm · 허용 오차 ±${o.tolerance}%`;
    count('wafer-count',state.rows.length);counters.set($('wallet'),cashBalance(),{digits:0,immediate:true});
    const budget=game.actions(state);count('action-count',budget.remaining);$('action-limit').textContent=budget.limit===null?' 이전 규칙':` / ${budget.limit}회`;
    $('action-budget-note').textContent=budget.limit===null?'저장된 도전은 이전 규칙으로 유지합니다. 새 주문·재도전부터 측정·정비 공통 2회 제한을 적용합니다.':budget.remaining===0?'추가 행동 소진 · 연마와 최종 검사는 가능해요.':'';
    if(growthMode&&game.equipment(state).metrology)$('action-budget-note').textContent=`공용 ${budget.sharedRemaining}/2회 · 측정 전용 ${budget.measurementRemaining}/1회`;
    $('action-budget-note').dataset.exhausted=String(budget.remaining===0);$('action-budget-note').hidden=!$('action-budget-note').textContent;
    $('bench-title').textContent=feeding?(betweenWafers?'작업대 · 다음 작업 선택':guided?'첫 웨이퍼 · 패드에 올리기':'작업대 · 가공 대기'):measuring?'웨이퍼 측정 중':view==='result'?`${displayedRow().number}번 웨이퍼 · ${displayedRow().measured?'측정 완료':'연마 완료'}`:busy?`${playbackRow().number}번 웨이퍼 · 자동 가공`:`${state.rows.length+1}번 웨이퍼 · 가공 준비`;
    $('bench-target').textContent=`목표 ${o.target} nm ±${o.tolerance}%`;count('bench-actions',budget.remaining);counters.set($('bench-wallet'),cashBalance(),{digits:0,immediate:true});
    renderCustomerContext();
    renderCommission(special);
    $('brief-screen').hidden=view!=='brief';$('work-screen').hidden=!atBench;$('result-screen').hidden=!resultView;$('inspection-screen').hidden=!inspection;
    document.querySelectorAll('[data-game-step]').forEach(el=>{if(el.dataset.gameStep===({feed:'setup',playing:'setup',handover:'inspection',settled:'inspection'}[view]||view))el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    $('client').textContent=story.contract(state.order,state).profile.role;$('order-name').textContent=orderTitle;counters.set($('target'),o.target,{digits:0,immediate:true});$('tolerance').textContent=`허용 오차 ±${o.tolerance}% · ${game.orderBounds(o).low}–${game.orderBounds(o).high} nm`;
    $('customer-goal').textContent=state.growthContext?.final?'규격 안 4장 이상 + 최종 조건 측정':story.goalLabel(state.order,state);
    $('customer-goal-note').textContent=state.growthContext?.final?'마지막 변경·정비 후 가공한 장을 측정하세요.':
      special?special.hint+' 조건을 맞추면 배지를 받아요. 납품 대금은 동일해요.':'규격 충족 + 목표 달성 시 배지';
    $('order-thread').textContent=`${story.contract(state.order,state).profile.name} · ${story.contract(state.order,state).purpose}`;
    if(atBench){
      renderClues();$('equipment-brief').hidden=feeding||busy||resultView;
      syncHandling();
      $('game-form').hidden=feeding||busy||resultView;$('animation-status').hidden=!busy;$('machine-state').textContent=busy?'연마 중 · 설명용 재생':'준비 완료';
      const activeWafer=resultView?displayedRow().number:Math.min(o.count,state.rows.length+(busy&&!preRinse?0:1));
      renderLotTrack(o.count,feeding?null:activeWafer);
      $('work-screen').dataset.playing=String(busy);$('work-wafer').textContent=`W${String(activeWafer).padStart(2,'0')} / ${String(o.count).padStart(2,'0')}`;
      if(busy){const row=playbackRow();$('running-conditions').replaceChildren();for(const [label,value] of [...(price.run?[[replaying?'재생 비용':preRinse?'예정 가공비':'가공비',replaying?'0 P':`−${row.processingFee??price.run} P`]]:[]),['설정 연마 시간',`${row.duration}초`],['Main outer 압력',`${format(row.input.pressure,3)} · 데이터 기준값`],['Wafer 회전',`${row.input.wafer_rotation_pct}%`],['Stage 회전',`${row.input.stage_rotation_pct}%`],['Slurry C 유량',`${row.input.slurry_c_pct}%`]]){const term=document.createElement('dt'),description=document.createElement('dd');term.textContent=label;description.textContent=value;$('running-conditions').append(term,description);}}
      counters.set($('wear-value'),state.wear,{digits:0,suffix:'%'});$('wear-value').setAttribute('aria-label',`컨디셔너 사용량 ${format(state.wear,0)}%`);$('wear-meter').value=state.wear;
      const padLevel=game.equipment(state).pad;
      const onPad=view==='result' && !measuring && !state.recalled && !displayedRow()?.measured;
      const padLabel=padLevel?`고효율 패드 ${padLevel}단계`:'기본 패드';
      $('bench-pad-info').textContent=`${padLabel} · 사용량 ${format(state.pad,0)}%`+
        (onPad?` · W${String(displayedRow().number).padStart(2,'0')} 연마 완료`:'');
      counters.set($('pad-value'),state.pad,{digits:0,suffix:'%'});$('pad-meter').value=state.pad;
      $('work-target').textContent=`${o.target} nm ±${o.tolerance}%`;
      $('measurement-age').textContent=state.lastMeasured?`W${state.lastMeasured} 측정 기준 · 이후 ${state.rows.length-state.lastMeasured}장 가공`:'측정 전 · 초기 가정값';
      $('shift-note').textContent=state.servicedSinceMeasure?'교체 후 제거율 변화 · 재측정 권장':state.order===2&&state.rows.length===0?'재시작 직후 · 첫 장 제거율 감소':'';
      renderEndpoint();
      $('service').disabled=feeding||busy||resultView||state.order===0||spendable<o.serviceCost||state.wear===0||(budget.sharedRemaining??budget.remaining)===0;$('service').textContent=state.order===0?'정비 · 다음 주문부터':(budget.sharedRemaining??budget.remaining)===0?'정비 불가 · 추가 행동 소진':spendable<o.serviceCost?'정비 불가 · 남은 가공비 확보':'컨디셔너 교체 · 30 P + 행동 1회';
      $('use-recommendation').disabled=busy||stale;
      $('use-recommendation').hidden=game.manualTuning(state)||isSecondWaferAfterMeasurement();
      renderProcessAction(price.run);
      ensureScene();syncHandling();if(view==='setup')updateEstimate();
    }
    if(resultView){
      const row=game.visibleRows(state)[displayedRow().number-1],measured=row.measured&&!measuring;
      $('result-action-note').textContent=measured?`W${row.number} · ${removalText(row)} nm / 목표 ${o.target} nm`:`W${row.number} 연마 완료 · 측정 여부를 선택하세요`;
      $('metrology-status').hidden=!measuring;
      $('advance').disabled=measuring||stale;$('replay-game').hidden=!!state.recalled;$('replay-game').disabled=measuring||stale||!!state.recalled;
      $('result-heading').textContent=measured?`${row.number}번 웨이퍼, 측정 완료.`:`${row.number}번 웨이퍼, 연마 완료.`;$('result-subtitle').textContent=`${row.actualDuration!==undefined?`설정 ${row.duration}초 · 연마 ${format(game.elapsed(row),1)}초${row.endpointStopped?' · 종점 정지':''}`:`설정 시간 ${row.duration}초`} · 목표 ${o.target} nm`;
      $('wafer-sorting').hidden=measuring;
      $('revealed-measurement').hidden=!measured;
      $('measure').disabled=measuring||measured||stale||!paidScan;
      $('measure-cost').textContent=measured?'측정 완료':budget.remaining===0?'행동 소진':spendable<o.measureCost?'자금 부족':o.measureCost+' P · 행동 1회';
      $('physical-meter').disabled=$('measure').disabled;
      $('physical-meter').hidden=measured;
      $('physical-finished').setAttribute('aria-label',measured?'측정기의 웨이퍼 집기':'연마 패드의 웨이퍼 집기');
      $('finished-wafer-label').textContent=(measured?'측정기':'연마 패드')+' · W'+String(row.number).padStart(2,'0');
      $('physical-meter').querySelector('b').textContent=measured?'완료':budget.remaining===0?'행동 소진':spendable<o.measureCost?'자금 부족':o.measureCost+' P';
      $('store-next').textContent=state.recalled?`${displayedRow().slot+1}층에 복귀`:'납품 후보';
      $('measurement-feedback').textContent=measuring?'':measured?CMPGuidance.measurementFeedback(state,row):
        budget.remaining===0?'추가 행동 소진 · 최종 검사에서 확인하세요.':
        spendable<o.measureCost?'자금 부족 · 최종 검사에서 확인하세요.':
        state.rows.length===o.count?'마지막 장 · 무료 최종 검사로 이동할 수 있어요.':
        '측정하면 규격을 확인하고 다음 장의 예상 제거량을 보정해요.';
      if(measured){
        count('measured-removal',row.removed,readingDigits(row.removed));
        $('quality-badge').textContent=qualityText(row.quality);$('quality-badge').dataset.quality=row.quality;$('measured-error').textContent=`목표 대비 ${row.error>=0?'+':''}${format(row.error)}%`;
        const start=50-o.tolerance*2,end=50+o.tolerance*2;$('result-needle').style.left=`${Math.min(100,Math.max(0,50+row.error*2))}%`;$('result-needle').parentElement.style.background=`linear-gradient(to right,#efdbbc ${start}%,#9ccab0 ${start}%,#9ccab0 ${end}%,#efc7c2 ${end}%)`;}
      renderLog();
    }
    if(inspection){
      const s=game.summary(state),settled=state.phase==='settled',done=game.inspectionDone(state);count('good-count',done?s.good:null);count('revenue',done?s.revenue:null);count('spent',s.spent);$('cost-breakdown').textContent=`가공 ${s.processingCost} · 측정·정비 ${s.actionCost} P`;$('stars').textContent=done?'★'.repeat(s.stars)+'☆'.repeat(3-s.stars):'검사 중';$('stars').setAttribute('aria-label',done?`별 ${s.stars}개 / 3개`:'검사 중');
      $('inspection-heading').textContent=!s.total?'납품할 웨이퍼가 없습니다.':settled?'납품을 마쳤습니다.':done?`보관한 ${s.total}장, 검사 완료.`:'한 장씩, 납품 규격 확인 중';
      $('lot-denominator').textContent=` / ${s.total}장`;
      const eventLine=done?eventReceipt(state):'';
      $('inspection-event').hidden=!eventLine;
      $('inspection-event').textContent=eventLine;
      const bounds=game.orderBounds(o);
      $('inspection-progress').textContent=`목표 ${o.target} nm · 허용 ${bounds.low}–${bounds.high} nm`;
      $('inspection-count').textContent=`${state.inspected} / ${s.total}장 검사${done?' 완료':' 중'} · 폐기 ${state.rows.length-s.total}장`;
      $('reveal-all').hidden=done;
      ['inspection-totals','inspection-detail-table','inspection-debrief','attempt-comparison'].forEach(id=>$(id).hidden=!done);
      upgradeUI.renderImpact($('inspection-equipment'),done?campaign.equipmentImpact([state]):null,'이번 주문의 장비 효과');
      $('inspection-cards').replaceChildren();game.visibleRows(state).filter(row=>!row.discarded).forEach((row,index)=>{const card=document.createElement('article'),name=document.createElement('span'),stamp=document.createElement('strong'),error=document.createElement('small');const revealed=index<state.inspected;card.className='inspection-tile';card.dataset.revealed=String(revealed);card.dataset.quality=revealed?row.quality:'pending';name.textContent=`WAFER ${String(row.number).padStart(2,'0')}`;stamp.textContent=revealed?qualityText(row.quality):'검사 대기';error.textContent=revealed?`${row.error>=0?'+':''}${format(row.error)}% · ${removalText(row)} nm`:'—';if(revealed&&index===state.inspected-1&&!done)card.classList.add('stamp-arrive');card.append(name,stamp,error);$('inspection-cards').append(card);});
      $('inspection-rows').replaceChildren();if(done)game.visibleRows(state).forEach(row=>{const tr=document.createElement('tr');for(const val of [`W${String(row.number).padStart(2,'0')}`,`${format(game.elapsed(row),1)} s${row.endpointStopped?` (설정 ${row.duration})`:""}`,row.removed==null?'—':`${removalText(row)} nm`,row.error==null?'—':`${row.error>=0?'+':''}${format(row.error)}%`,row.discarded?'폐기':qualityText(row.quality),row.measured?'측정함 · 5 P':'생략']){const td=document.createElement('td');td.textContent=val;tr.append(td);}$('inspection-rows').append(tr);});
      $('debrief').replaceChildren();for(const fact of CMPGuidance.debrief(state)||[]){const section=document.createElement('section'),title=document.createElement('h3'),text=document.createElement('p');title.textContent=fact.title;text.textContent=fact.text;section.append(title,text);$('debrief').append(section);}
      const opReport=CMPOperationRisk.report([state]);
      if(opReport){
        const block=document.createElement('section'),heading=document.createElement('h3'),detail=document.createElement('p');
        heading.textContent='조작 결과 · 가공비에 반영';detail.textContent=opReport;
        block.append(heading,detail);$('debrief').prepend(block);
      }
      $('ship').textContent=s.total?'상자 들고 카운터로 →':'납품 없이 마감하기';$('ship').hidden=settled;$('ship').disabled=!done||stale;$('export-order').disabled=!done;
      $('settlement-note').textContent=settled?`정산 완료 · 시작 ${state.initialWallet??100} + 납품 ${s.revenue} − 비용 ${s.spent} = ${state.wallet} P. ${state.version===game.fundedVersion?'이 잔액으로 다음 주문을 진행해요.':'이전 주문 규칙으로 정산했어요. 다음 주문부터 공방 지갑을 사용해요.'}`:'';
      if(!done)$('settlement-note').textContent='검사가 끝나면 납품할 수 있어요.';
      const badge=story.evaluation(state);
      $('inspection-goal').hidden=!badge;
      if(badge&&special){
        $('inspection-goal').textContent=specialReport(special,badge);
        const explanation=document.createElement('p');
        explanation.className='commission-review';
        const kept=game.lotRows(state);
        const details=kept.map(row=>{
          const value=special.kind==='rush'?Number(game.elapsed(row).toFixed(1))+'초':special.kind==='budget'?row.processingFee+' P':row.duration+'초 설정';
          return 'W'+row.number+' '+value+(badge.numbers.includes(row.number)?' ✓':'');
        });
        explanation.textContent=special.condition+' · '+(details.length?details.join(' / '):'납품 없음')+(badge.achieved?'':'\n'+special.hint);
        $('debrief').prepend(explanation);
      }else if(badge?.metric==='final'){
        $('inspection-goal').textContent=`최종 의뢰 · 규격 안 ${badge.good}장 (4장 이상 필요) · 최종 조건 측정 ${badge.goalMet?'완료':'누락'} · ${badge.achieved?'조건 충족':'조건 미달'}`;
      }else if(badge)$('inspection-goal').textContent=badge.achieved?`배지 획득 · ${badge.badge}`:`추가 목표 미달성 · ${story.goalLabel(state.order)}`;
      if(done)renderComparison();else scheduleInspection();
    }
    renderShop();renderGrowth();renderTutorial();renderBenchCue();renderDock();renderAccount();counters.refresh();
    notebook.sync(view,busy||measuring||stale,runId,firstDay()&&!showWaferGuides());
  }
  function unavailable(){const host=$('cmp-scene');host.dataset.renderer='unavailable';$('scene-fallback').hidden=false;$('scene-fallback').textContent='3D를 사용할 수 없어 정지 개념도로 표시합니다. 게임은 계속 진행할 수 있습니다.';$('cmp-canvas').hidden=true;$('game-surface').hidden=false;$('game-surface').open=true;host.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);}
  function ensureScene(){if(sceneTried){scene?.resize();return;}sceneTried=true;try{scene=CMPScene.create({host:$('cmp-scene'),canvas:$('cmp-canvas'),fallback:$('scene-fallback'),detail:$('game-surface'),onUnavailable:unavailable});if(!scene)unavailable();else applyGrowthLook();}catch{unavailable();}}
  function syncHandling(){
    const active=state.rows.length+(preRinse?1:0);
    const slots=game.storedRows(state).map(row=>row.slot);
    const reviewed=state.recalled?displayedRow():null;
    const parkedAt=reviewed&&rackResume!=='feed'?'platen':null;
    scene?.setHandling({slots,returnSlot:reviewed?.slot,freeSlot:game.freeSlot(state),parkedAt,guided:showWaferGuides(),docked:true,station:view,completed:active,measured:!!displayedRow()?.measured,interactive:!measuring&&!stale,canMeasure:game.actions(state).remaining!==0&&game.availableForActions(state)>=game.orderSpec(state).measureCost,mode:transferMode,frame:transferFrame});
    count('supply-count',Math.max(0,game.orderSpec(state).count-active-(view==='setup'?1:0)));
    count('output-count',slots.length);
    const route={feed:showWaferGuides()?'투입 슬롯 → 연마 패드':'작업 대기',setup:'연마 패드에 장착됨',playing:'자동 연마 중'};
    $('transport-label').textContent=measuring?'측정기 · 스캔 중':view==='result'?(displayedRow()?.measured?'측정 완료':'연마 완료'):route[view]||'연마기 준비';
    $('machine-state').textContent=measuring?'계측 중':busy?'자동 가공 중 · 설명용':'준비 완료';
  }
  function finishVisual(){
    const wasBusy=busy,wasMeasuring=measuring;
    busy=false;measuring=false;transferMode='idle';transferFrame=null;
    handlingPlayer.cancel();player.reset();
    if(wasBusy&&preRinse){
      const {open}=preRinse;
      preRinse=null;
      setView('setup',false);
      if(!stale)open();
    }else if(wasBusy)setView('result');
    else if(wasMeasuring){
      if(!document.hidden)CMPFeedback.play('scan');
      render();
      if(!stale && !document.hidden){
        const source=transferSource(), bounds=source.getBoundingClientRect();
        if(bounds.top<72 || bounds.bottom>innerHeight)source.scrollIntoView({block:'center',behavior:'instant'});
        source.focus({preventScroll:true});
      }
    }else syncHandling();
  }
  const handlingPlayer=CMPHandling.createPlayer({requestFrame:cb=>requestAnimationFrame(cb),cancelFrame:id=>cancelAnimationFrame(id),now:()=>performance.now(),onFrame:frame=>{
    transferFrame=frame;syncHandling();
    $('metrology-progress').value=frame.progress*100;
    $('metrology-copy').textContent='측정기에서 표면을 스캔하고 있어요.';
  },onComplete:()=>{if(!stale)finishVisual();}});
  const player=CMPPolish.createPlayer({requestFrame:cb=>requestAnimationFrame(cb),cancelFrame:id=>cancelAnimationFrame(id),now:()=>performance.now(),onFrame:frame=>{
    scene?.setFrame(frame);$('game-progress').value=frame?frame.progress*100:0;
    const key=frame?.phase||'approach';const row=playbackRow();if(busy&&row?.endpointEnabled){$('endpoint-live').textContent=key==='contact'?'목표 도달 감시 중 · 감지 오차 있음':key==='release'||key==='complete'?(row.endpointStopped?'목표 신호 감지 · 자동 정지':'설정 시간 도달 · 연마 종료'):'종점 감지 준비';}if(key!==observedPhase){observedPhase=key;const p=CMPWorkshop.phase(key);$('animation-copy').textContent=p.title;$('animation-phase-copy').textContent=p.copy;document.querySelectorAll('[data-polish-step]').forEach(el=>{if(Number(el.dataset.polishStep)===p.step)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});}
  },onState:status=>{scene?.setState(status);if(['completed','reduced'].includes(status)&&busy&&!stale)finishVisual();}});
  function playback(replay=false){
    if(stale||busy||measuring||state.recalled)return;
    const row=playbackRow();if(!row)return;
    focusMode=true;
    replaying=replay;
    if(!replay)CMPFeedback.play('start');
    const calc=engine.calculate(row.input);calc.mrr*=CMPUpgrades.effects(game.equipment(state)).rateScale;activeProfile=CMPPolish.profile(row.input,calc,engine.recipes.A456);
    $('endpoint-live').hidden=!row.endpointEnabled;$('endpoint-live').textContent=row.endpointEnabled?'종점 감지 준비 · 교육용 센서':'';busy=true;transferMode='polish';observedPhase=null;setView('playing');
    const speed=CMPGuidance.playbackSpeed(state,normalPlayback,replay);
    document.querySelector('#animation-status .playback-meter span').textContent=speed===1?'자동 이송 + 연마 · 설명용 재생':'반복 연마 · 3배속';
    if(speed>1)$('bench-title').textContent=row.number+'번 웨이퍼 · 연마 3배속';
    player.start({...activeProfile,durationMs:activeProfile.durationMs/speed},{reducedMotion:motion.matches||document.hidden});
  }
  function businessDay(){
    // Each settlement credits the fund once, including zero-income orders.
    return courseModel.position(course,growth.credited.length,state.phase==='settled'&&growth.credited.includes(runId));
  }
  function clearDeparture(){
    clearTimeout(exitTimer);exitTimer=null;
    delete $('customer-stage').dataset.leaving;
  }
  function canDepart(){
    return view==='settled'&&state.phase==='settled'&&speechLast&&!stale&&closedRunId!==runId&&!document.hidden&&
      !document.querySelector('dialog[open]')&&!$('counter-history').open&&!$('inspection-records').open;
  }
  function startDeparture(){
    if(!canDepart()||exitTimer!==null)return;
    const visit=runId;
    $('customer-stage').dataset.leaving='true';
    exitTimer=setTimeout(()=>{
      clearDeparture();
      if(runId!==visit||!canDepart())return;
      if(businessDay().slot===customersPerDay){
        closedRunId=runId;save();render();openClosingShop();
      }else newOrder(businessDay().next,true);
    },motion.matches?0:320);
  }
  function openClosingShop(){
    if(stale||closedRunId!==runId||state.phase!=='settled'||$('upgrade-dialog').open)return;
    if(document.querySelector('#course-review[open],#course-ending[open],#cmp-handbook[open]'))return;
    const day=businessDay().day;
    learnBefore(courseModel.required(day),$('dialogue-next'),()=>{
      courseView.review(day,()=>{
        if(stale||closedRunId!==runId)return;
        if(businessDay().final){if(courseModel.canFinish(course,learning))courseView.ending();}
        else showClosingShop();
      });
    });
  }
  function showClosingShop(){
    if(stale||businessDay().final||closedRunId!==runId)return;
    const day=campaign.dailySummary(growth,businessDay().day+course.offset/3);
    upgradeUI.renderImpact($('closing-equipment'),campaign.dailyEquipmentImpact(growth,day.day,completed),'오늘의 장비 효과');
    $('upgrade-title').textContent=`${businessDay().day}일차 영업 마감`;
    $('closing-income').textContent=`납품 +${day.revenue} · 가공·측정·정비 −${day.costs} · 순이익 ${day.profit>=0?'+':''}${day.profit} P${day.support?' · 지원 +'+day.support+' P':''}`;
    if(growthMode&&course.unlockedAt===null){
      const pace=CMPGrowthCourse.profitPace(campaign.profit(growth),growth.credited.length);
      if(pace)$('closing-income').append(document.createElement('br'),pace);
    }
    const loss=operationReport(businessDay().day);
    $('closing-operations').hidden=!loss;
    $('closing-operations').textContent=loss?'가공비 반영분 · '+loss:'';
    const journal=$('closing-journal');
    journal.hidden=growthMode?false:businessDay().day!==1;
    if(!journal.hidden)journal.textContent=(day.revenue>0||day.legacyIncome>0)
      ?'첫날 일지 · 내 연마기로 번 첫 납품 대금이다. 다음 주문에 쓸 패드 값부터 남겨 두자.'
      :'첫날 일지 · 매출 칸에 0을 적고 문을 닫았다. 공방 열쇠는 내 주머니에 있다. 내일 다시 열고, 첫 장부터 재 보자.';
    if(growthMode){
      const daily=CMPNotes.review(recallSessions().filter(s=>CMPOperationRisk.dayOf(s)===businessDay().day));
      journal.textContent=state.growthContext?.final&&!course.finalPassed?'최종 의뢰 재도전 · '+CMPGrowthCourse.finalResult(state).message:daily.note;
      const read=document.createElement('button');
      read.type='button';read.id='read-daily';read.textContent='내 기록 ↗';
      read.addEventListener('click',()=>notebook.open('review'));
      journal.append(' ',read);
    }
    if(growthMode){
      const earnedToday=recallSessions().filter(session=>story.specialOrder(session)&&
        Math.floor(session.growthContext.sequence/3)+1===businessDay().day)
        .map(session=>story.evaluation(session)).filter(badge=>badge?.achieved);
      if(earnedToday.length)journal.prepend('배지 · '+earnedToday.map(b=>b.badge).join(' / ')+' — ');
      if(growth.operating.some(r=>r.settled&&r.day===day.day&&r.processed>0&&r.good<3)){
        const button=document.createElement('button');
        button.id='closing-assist';button.type='button';
        const refresh=()=>{
          button.textContent=practiceHelp?'측정 길잡이 켜짐 ✓':'다음 주문부터 측정 길잡이 켜기';
          button.setAttribute('aria-pressed',String(practiceHelp));
        };
        button.addEventListener('click',()=>{togglePracticeHelp();refresh();});
        refresh();journal.append(' ',button);
      }
    }
    upgradeUI.open();
  }
  function startNextDay(){
    if(stale||closedRunId!==runId)return;
    if(businessDay().final||courseModel.pending(course,businessDay().day).length){openClosingShop();return;}
    const next=businessDay().next;
    closedRunId=null;
    newOrder(next,true);
  }
  function newOrder(index,fromConversation=false){
    if(stale||closedRunId===runId||businessDay().final||!fromConversation||state.phase!=='settled'||index!==businessDay().next)return;
    clearDeparture();
    if($('game-settings').open)$('game-settings').close();
    clearTimeout(inspectionTimer);inspectionTimer=null;
    handlingPlayer.cancel();busy=measuring=false;transferMode='idle';transferFrame=null;player.reset();
    state=draftOrder(index);runId=crypto.randomUUID();controlDraft=null;accepted=false;if(growthMode)microgames=CMPGrowthCourse.deck(state,microgames);
    openingRead=false;speechLines=null;
    if(!firstDay())guidePreference=null;
    $('commission-board').open=$('counter-history').open=false;
    input=game.manualTuning(state)?game.openingControls(state).input:game.settings();fillSettings();$('duration').value=startingDuration();
    $('duration-slider').value=$('duration').value;
    setView('brief',!fromConversation);save();
    if(fromConversation){
      $('shop-dialogue').focus({preventScroll:true});
      $('customer-stage').scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  $('dialogue-next').addEventListener('click',()=>{
    if(stale)return;
    if(closedRunId===runId){openClosingShop();return;}
    if(view==='settled' && speechLast){startDeparture();return;}
    if(speechLast && $('customer-stage').dataset.phase==='talking'){
      shop.say(speechText,speechLines);
    }
    else shop.next();
  });
  window.addEventListener('pagehide',clearDeparture);
  function chooseGuestOrder(index) {
    // Invitation entry point stays inert; all current customers belong to the campaign.
    return;
  }
  $('invite-guest').addEventListener('click',()=>{
    if(stale || !game.orders.some(order=>order.guest) || !['brief','settled'].includes(view))return;
    const list=$('guest-list');
    list.replaceChildren();
    game.orders.forEach((order,index)=>{
      if(!order.guest)return;
      const {profile}=story.contract(index);
      const button=document.createElement('button');
      button.type='button';
      button.className='guest-card';
      button.setAttribute('aria-label',profile.name+' 초대');
      const portrait=document.createElement('span');
      portrait.className='guest-portrait';
      portrait.style.backgroundImage=`url("${CMPShop.artwork(profile.id).src}")`;
      portrait.setAttribute('aria-hidden','true');
      const copy=document.createElement('span');
      const name=document.createElement('strong'),title=document.createElement('span'),goal=document.createElement('small');
      name.textContent=profile.name;title.textContent=order.title;goal.textContent=story.goalLabel(index);
      copy.append(name,title,goal);button.append(portrait,copy);list.append(button);
      button.addEventListener('click',()=>chooseGuestOrder(index));
    });
    $('return-campaign').hidden=!game.orderSpec(state).guest;
    $('guests-dialog').showModal();
  });
  $('close-guests').addEventListener('click',()=>$('guests-dialog').close());
  $('return-campaign').addEventListener('click',()=>{
    const next=story.campaignOrders.find(index=>!best[index]&&story.unlocked(best,index));
    chooseGuestOrder(next??story.campaignOrders.at(-1));
  });
  function openOrderSheet(){
    const {count,needed}=dialogue.briefing(state).request;
    $('order-needed').textContent=`원판 ${count}장 중 규격 안 ${needed}장 이상`;
    $('order-dialog').showModal();
  }
  $('open-order-slip').addEventListener('click',openOrderSheet);
  $('bench-commission').addEventListener('click',openOrderSheet);
  ['close-order-slip','order-dialog-done'].forEach(id=>$(id).addEventListener('click',()=>$('order-dialog').close()));
  const operationUI=CMPOperationView.create({
    session:()=>state,
    valid:spec=>readyToPolish()&&spec.id===runId&&spec.number===state.rows.length+1&&
      CMPArcade.currentCard(spec.kind)===microgames[0]&&spec.run?.type==='run'&&CMPOperationRisk.dayOf(state)>=2,
    remember(value,write=true){pendingOperation=value;if(write)save();},
    play(spec,operation,onContinue){
      CMPArcade.play(spec.kind,{opener:$('process'),waferNumber:spec.number,input:spec.run.input,
        day:CMPOperationRisk.dayOf(state),
        orderNote:CMPNotes.brief(state,spec.kind,spec.run),
        padHelp:spec.kind==='surface'&&spec.retries>0,operation,onContinue});
    },
    apply(run,discarded){
      dispatch(run);
      if(!discarded){if(run.operation?.kind==='rinse')setView('result');else playback();return;}
      $('duration').value=startingDuration();
      $('duration-slider').value=$('duration').value;
      player.reset();setView('feed');save();
    }
  });
  function acceptOrder(){
    if(stale||accepted||!openingRead||view!=='brief')return;
    state=draftOrder(state.order);
    controlDraft=null;
    if(game.manualTuning(state)){input=game.openingControls(state).input;fillSettings();}
    accepted=true;
    $('duration').value=startingDuration();
    $('duration-slider').value=$('duration').value;
    $('endpoint-enabled').checked=true;
    setView('feed');
    save();
    if(!growthMode){
      const introduction=CMPThreeDays.introductions[businessDay().index]||[];
      learnBefore(['overview',...introduction],$('bench-book-fallback'),()=>{});
    }
  }
  $('accept-order').addEventListener('click',()=>{
    if(stale||accepted||!openingRead||view!=='brief')return;
    // Growth lessons follow the action. Day close still checks any topics not encountered.
    if(growthMode)learnBefore(['overview'],$('accept-order'),acceptOrder,{next:'작업대로'});
    else acceptOrder();
  });
  function readyToPolish(){
    return accepted && !stale && !busy && !measuring && view==='setup' &&
      state.phase==='setup';
  }
  function startWafer(){
    if(!readyToPolish() || document.querySelector('dialog[open]') || !validate())return;
    notebook.hide();
    const orderRun=runId, processed=state.rows.length;
    const run={type:'run',duration:Number($('duration').value),input:readSettings(),endpointEnabled:$('endpoint-enabled').checked};
    const rinse=microgames[0]==='rinse';
    if(rinse){
      // Render the existing cycle before cleaning. Only the final dispatch
      // commits the fee, wear, next card and record (including a recovery).
      learnBefore(['slurry'],$('process'),()=>{
        const row=game.transition(state,run).rows.at(-1);
        preRinse={row,open:launchTask};
        playback();
      },{next:'연마 후 세정'});
    }else launchTask();
    function launchTask(){
      if(!readyToPolish()||runId!==orderRun||state.rows.length!==processed)return;
      if(growthMode&&businessDay().day>=2){
        operationUI.start({id:orderRun,number:processed+1,kind:microgames[0],run});
        return;
      }
      function startPolishing(){
        if(!readyToPolish() || runId!==orderRun || state.rows.length!==processed)return;
        try{
          dispatch(run);
          if(rinse)setView('result');else playback();
        }catch(error){
          if(readyToPolish()&&state.rows.length===processed)$('return-blank').hidden=false;
          $('game-error').hidden=false;
          $('game-error').textContent=error.message;
        }
      }
      const fee=game.processingQuote(state,run.input,run.duration).total;
      CMPArcade.play(microgames[0],{
        opener:$('process'),waferNumber:processed+1,input:run.input,
        day:growthMode?businessDay().day:null,
        orderNote:growthMode?CMPNotes.brief(state,microgames[0],run):'',
        continueLabel:(rinse?'세정 완료':'연마 시작')+(fee?' · −'+fee+' P':''),
        onContinue:startPolishing
      });
    }
  }
  $('game-form').addEventListener('submit',event=>{
    event.preventDefault();
    if(!readyToPolish()||document.querySelector('dialog[open]'))return;
    // The growth campaign checks pressure on its first edit or pressure game.
    // Opening the assigned game checks its own topic through the arcade gate.
    const prerequisites=growthMode?['overview','landing']:['overview','landing','pressure'];
    learnBefore(prerequisites,$('process'),startWafer);
  });
  $('duration').addEventListener('input',()=>{if($('duration').value!==''&&Number.isFinite(Number($('duration').value)))$('duration-slider').value=$('duration').value;updateEstimate();});
  $('duration-slider').addEventListener('input',()=>{$('duration').value=$('duration-slider').value;updateEstimate();});
  // Retain the native range for keyboard control and the non-WebGL layout.
  const timeDial=$('duration-slider');
  let turn=null;
  timeDial.addEventListener('pointerdown',event=>{
    if(event.button!==0||turn||!event.isPrimary||getComputedStyle(timeDial).getPropertyValue('--rotary').trim()!=='1')return;
    event.preventDefault();
    if(stale||busy||view!=='setup')return;
    const box=timeDial.getBoundingClientRect();
    timeDial.focus({preventScroll:true});
    timeDial.setPointerCapture(event.pointerId);
    const x=event.clientX-box.left-box.width/2,y=event.clientY-box.top-box.height/2;
    turn={id:event.pointerId,start:timeDial.valueAsNumber,x:event.clientX,y:event.clientY,
      cx:event.clientX-x,cy:event.clientY-y,angle:Math.atan2(y,x),total:0,rotate:Math.hypot(x,y)>box.width*.25};
  });
  timeDial.addEventListener('pointermove',event=>{
    if(!turn||event.pointerId!==turn.id||stale||busy||view!=='setup')return;
    const x=event.clientX-turn.cx,y=event.clientY-turn.cy;
    let delta=(event.clientX-turn.x)-(event.clientY-turn.y);
    if(turn.rotate){
      if(Math.hypot(x,y)<7)return;
      const angle=Math.atan2(y,x), diff=angle-turn.angle;
      turn.total+=Math.atan2(Math.sin(diff),Math.cos(diff));
      turn.angle=angle;
      delta=turn.total*(timeDial.max-timeDial.min)/(1.5*Math.PI);
    }
    const before=timeDial.value;
    timeDial.value=String(Math.round(turn.start+delta));
    if(before!==timeDial.value)timeDial.dispatchEvent(new Event('input',{bubbles:true}));
  });
  timeDial.addEventListener('lostpointercapture',event=>{
    if(turn?.id!==event.pointerId)return;
    const changed=turn.start!==timeDial.valueAsNumber;
    turn=null;
    if(changed)timeDial.dispatchEvent(new Event('change',{bubbles:true}));
  });
  function showComparison(id){
    if(stale||busy||view!=='setup'||!growthMode)return;
    if(!$('game-error').hidden||!$('duration').validity.valid){notebook.hide();return;}
    notebook.compare(id,input,$('duration').valueAsNumber);
  }
  $('game-form').addEventListener('input',event=>showComparison(event.target.id.replace(/^g-/,'').replace(/-slider$/,'')));
  $('endpoint-enabled').addEventListener('change',updateEstimate);
  // Fine taps still move by a single second. Holding repeats without writing a
  // whole campaign snapshot on every tick; release commits only the draft.
  for(const button of document.querySelectorAll('[data-duration-step]')){
    let timer=null,pointer=null,repeated=false;
    function changeTime(){
      if(!readyToPolish()||document.hidden||document.querySelector('dialog[open]'))return false;
      const value=$('duration').valueAsNumber;
      const next=Math.min(240,Math.max(30,Math.round(Number.isFinite(value)?value:30)+Number(button.dataset.durationStep)));
      if(value===next)return false;
      $('duration').value=next;timeDial.value=next;updateEstimate();showComparison('duration');
      return true;
    }
    function stop(event){
      if(pointer===null||(event?.pointerId!=null&&event.pointerId!==pointer))return;
      clearTimeout(timer);pointer=null;
      if(repeated&&!stale&&view==='setup')save();
    }
    button.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0||pointer!==null)return;
      repeated=false;
      if(!game.manualTuning(state)||!readyToPolish())return;
      pointer=event.pointerId;
      timer=setTimeout(function tick(){
        if(!changeTime()){stop();return;}
        repeated=true;
        timer=setTimeout(tick,95);
      },380);
    });
    for(const name of ['pointerup','pointerleave','pointercancel','lostpointercapture'])button.addEventListener(name,stop);
    window.addEventListener('blur',()=>stop());
    document.addEventListener('visibilitychange',()=>stop());
    button.addEventListener('click',event=>{
      if(repeated&&event.detail){repeated=false;return;}
      if(changeTime())save();
    });
  }
  ['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct'].forEach(k=>{$('g-'+k).addEventListener('input',()=>{if($('g-'+k).value!==''&&Number.isFinite(Number($('g-'+k).value)))$('g-'+k+'-slider').value=$('g-'+k).value;updateEstimate();});$('g-'+k+'-slider').addEventListener('input',()=>{$('g-'+k).value=$('g-'+k+'-slider').value;updateEstimate();});});
  document.querySelectorAll('#game-form input').forEach(control=>control.addEventListener('change',()=>{if(!busy&&!stale&&view==='setup'&&game.manualTuning(state))save();}));
  $('use-recommendation').addEventListener('click',()=>{try{readSettings();if(state.order===0&&state.lastMeasured){tutorial.applied=true;save();renderTutorial();}$('duration').value=game.recommendation(state,input);$('duration-slider').value=$('duration').value;updateEstimate();}catch{validate();}});
  $('service').addEventListener('click',()=>{
    if(view!=='setup'||busy)return;
    learnBefore(['overview','condition'],$('service'),()=>{
      try{dispatch({type:'service'});render();}catch(e){notice(e.message);}
    },{next:`교체 −${game.orderSpec(state).serviceCost} P`});
  });
  function transferSource(){
    const physical=document.querySelector('#physical-sorting [data-pickup]');
    return $('cmp-scene').dataset.transferReady==='true' && physical.getClientRects().length ? physical : $('finished-wafer');
  }
  function startScan(){
    measuring=true;
    transferMode='measure';
    render();
    $('metrology-copy').focus({preventScroll:true});
    handlingPlayer.play('scan',{reducedMotion:motion.matches||document.hidden});
  }
  function routeWorkpiece(destination,wafer) {
    if (stale || busy || measuring) return;
    const lesson=destination==='place'&&view==='feed'?'landing':destination==='measure'&&['feed','setup','result'].includes(view)?'measure':null;
    if(lesson&&CMPConcepts.missing(learning,['overview',lesson]).length){
      const step=lesson==='landing'?{next:'패드에 올리기',placement:true}:
        {next:wafer!==undefined&&game.storedRows(state).some(row=>row.number===wafer&&row.measured)?
          '측정값 보기':`측정 −${game.orderSpec(state).measureCost} P`};
      learnBefore(['overview',lesson],$('bench-book-fallback'),()=>{
        try{routeWorkpiece(destination,wafer);}catch(error){notice(error.message);}
      },step);return;
    }
    if(wafer!==undefined){
      const row=game.storedRows(state).find(row=>row.number===wafer);
      if(!row||!['feed','result','setup'].includes(view)||state.recalled)return;
      if(destination==='discard'){
        dispatch({type:'rackDiscard',wafer});
        render();
      }else if(destination==='measure'){
        rackResume=view;
        dispatch({type:row.measured?'rackReview':'measure',wafer});
        setView('result');
        save();
        if(!row.measured){
          if(isSecondWaferAfterMeasurement()){
            $('duration').value=state.rows[0].duration;
            $('duration-slider').value=$('duration').value;
          }
          startScan();
        }
      }
      return;
    }
    if(state.recalled){
      if(view==='result'&&['store','discard'].includes(destination)){
        dispatch({type:destination==='store'?'rackReturn':'rackDiscard',wafer:state.recalled});
        setView(rackResume);
        save();
      }
      return;
    }
    if (destination==='place' && view==='feed' && accepted && state.phase==='setup' && state.rows.length<game.orderSpec(state).count) {
      setView('setup');
      save();
      return;
    }
    if (destination==='deliver' && view==='handover' && state.phase==='inspection' && game.inspectionDone(state)) {
      dispatch({type:'ship'});
      setView('settled',false);
      $('shop-dialogue').focus({preventScroll:true});
      $('shop-dialogue').scrollIntoView({block:'nearest',behavior:'instant'});
      return;
    }
    if (view!=='result' || state.phase!=='result') return;
    if (destination==='measure' && !state.rows.at(-1)?.measured && !$('measure').disabled) {
      dispatch({type:'measure'});
      startScan();
    } else if (destination==='store'||destination==='discard') {
      dispatch({type:destination==='discard'?'discard':'advance',keepOpen:true});
      if(state.phase==='setup'){
        $('duration').value=startingDuration();
        $('duration-slider').value=$('duration').value;
        player.reset();
      }
      setView(state.phase==='setup'?'feed':state.phase);
    }
  }
  const rackPickups=[];
  for(let i=0;i<6;i++){
    for(const physical of [true,false]){
      const button=document.createElement('button');
      button.type='button';
      button.className=physical?'pickup anchor wafer-handle rack-wafer':'pickup';
      button.dataset.pickup='';
      button.dataset.slot=String(i);
      button.setAttribute('aria-pressed','false');
      button.hidden=true;
      if(physical){
        button.dataset.anchor='slot'+i;
        button.innerHTML='<i class="wafer-hit" aria-hidden="true"></i>';
        $('physical-rack').append(button);
      }else{
        button.innerHTML='<span class="piece piece-wafer" aria-hidden="true"></span><span class="shelf-caption"></span>';
        $('rack-shelves').append(button);
      }
      rackPickups.push(button);
    }
  }
  const waferInspector=$('wafer-inspector');
  const inspectableWafers=new Set([$('physical-finished'),$('finished-wafer'),...rackPickups]);
  let inspectedSource=null;
  function hideWaferInfo(){
    if(!inspectedSource)return;
    inspectedSource.setAttribute('aria-describedby','transfer-keys');
    waferInspector.hidden=true;
    inspectedSource=null;
  }
  function showWaferInfo(source){
    if(!inspectableWafers.has(source) || !source.getClientRects().length ||
       busy || measuring || stale || document.body.dataset.carrying)return;
    const number=source.hasAttribute('data-slot')?Number(source.dataset.wafer):displayedRow()?.number;
    const row=game.visibleRows(state).find(item=>item.number===number);
    if(!row || row.discarded)return;
    hideWaferInfo();
    inspectedSource=source;
    $('wafer-info-name').textContent=`웨이퍼 W${String(number).padStart(2,'0')}`;
    $('wafer-info-time').textContent=`${Number(game.elapsed(row).toFixed(1))}초`;
    $('wafer-info-removal').textContent=row.measured?`${removalText(row)} nm · ${qualityText(row.quality)}`:'미측정';
    waferInspector.hidden=false;
    source.setAttribute('aria-describedby','transfer-keys wafer-inspector');
    const anchor=source.getBoundingClientRect(), box=waferInspector.getBoundingClientRect();
    const gap=8, below=anchor.bottom+gap+25;
    // Keep the measurement and the pointer to the next drag visible together.
    const above=source.hasAttribute('data-teach')&&below+box.height<innerHeight-gap?
      below:anchor.top-box.height-gap;
    waferInspector.style.left=`${Math.max(gap,Math.min(innerWidth-box.width-gap,anchor.left+(anchor.width-box.width)/2))}px`;
    waferInspector.style.top=`${above>=gap?above:Math.max(gap,Math.min(innerHeight-box.height-gap,anchor.bottom+gap))}px`;
  }
  for(const source of inspectableWafers){
    source.addEventListener('pointerenter',event=>{
      if(event.pointerType!=='touch' && !event.buttons)showWaferInfo(source);
    });
    source.addEventListener('pointerleave',event=>{
      if(event.pointerType!=='touch' && inspectedSource===source)hideWaferInfo();
    });
    source.addEventListener('focus',()=>{if(source.matches(':focus-visible'))showWaferInfo(source);});
    source.addEventListener('blur',()=>{if(inspectedSource===source)hideWaferInfo();});
  }
  document.addEventListener('pointerdown',hideWaferInfo,true);
  document.addEventListener('keydown',event=>{
    if(['Escape',' ','Enter','Tab'].includes(event.key))hideWaferInfo();
  },true);
  document.addEventListener('scroll',hideWaferInfo,true);
  window.addEventListener('resize',hideWaferInfo);
  window.addEventListener('blur',hideWaferInfo);
  const transfers=CMPTransfers((destination,wafer)=>{
    try {const before=state,station=view;routeWorkpiece(destination,wafer);return state!==before||view!==station;} catch(error) {notice(error.message);return false;}
  },position=>scene?.moveWorkpiece(position),slot=>scene?.hoverSlot(slot),showWaferInfo);
  function prepareInspection(){
    if(stale||view!=='feed'||state.phase!=='setup'||(!state.rows.length&&state.version!==game.fundedVersion))return;
    dispatch({type:'finishLot'});
    setView('inspection');
  }
  $('finish-lot').addEventListener('click',()=>learnBefore(['overview','measure'],$('finish-lot'),prepareInspection,{next:'최종 검사'}));
  $('skip-measurement').addEventListener('click',finishVisual);
  $('skip-animation').addEventListener('click',finishVisual);$('replay-game').addEventListener('click',()=>playback(true));
  $('ship').addEventListener('click',()=>{if(stale||view!=='inspection'||state.phase!=='inspection'||!game.inspectionDone(state))return;if(!game.lotRows(state).length){dispatch({type:'ship'});setView('settled');return;}setView('handover');save();$('customer-stage').scrollIntoView({block:'start',behavior:'instant'});$('shipping-carrier').querySelector('[data-pickup]').focus({preventScroll:true});});
  $('reveal-all').addEventListener('click',finishInspection);
  $('retry-order').addEventListener('click',()=>{
    if(stale||!['brief','settled'].includes(view)||closedRunId===runId)return;
    const last=completed.at(-1);
    if(last)newOrder(last.session.order,true);
  });
  $('export-order').addEventListener('click',()=>{
    if(!['inspection','settled'].includes(state.phase)||!game.inspectionDone(state))return;
    const equipment=game.equipment(state),event=game.orderEvent(state),environment=game.environmentStatus(state),bill=game.summary(state);
    const header=['model','environment_level','care_level','pad_level','endpoint_level','actual_duration_s','endpoint_enabled','endpoint_stopped','order','wafer','duration_s','removed_nm_game','error_pct','quality','measured','pressure','wafer_pct','stage_pct','slurry_c_pct','endpoint_requested','calibration_status','calibration_remaining','disposition','processing_fee_p','opening_balance_p','order_event','event_gear_triggered','event_fee_p','order_bonus_p_once','order_environment','order_environment_resolution','campaign_rules','business_day','order_sequence','final_commission','target_nm','tolerance_pct','metrology_level','tuning_version'];
    const triggered=event?.blocked?'storage_cabinet':event?.induced?'note_board':'';
    const rows=game.visibleRows(state).map((r,i)=>[
      state.version,equipment.environment,equipment.care,equipment.pad,equipment.endpoint,game.elapsed(r),r.endpointEnabled??false,r.endpointStopped??false,
      state.order+1,r.number,r.duration,r.removed,r.error,r.quality,r.measured,r.input.pressure,r.input.wafer_rotation_pct,r.input.stage_rotation_pct,r.input.slurry_c_pct,
      r.endpointRequested??r.endpointEnabled??false,r.endpointReason??'legacy',r.calibrationRemaining??'',r.discarded?'discarded':'shipped',r.processingFee??game.prices(state).run,state.initialWallet??100,
      event?.id??'',triggered,r.eventFee??0,i===0?bill.eventBonus:'',environment?.id??'',environment?.resolution??'',
      state.growthContext?.version??1,businessDay().day,state.growthContext?state.growthContext.sequence+1:'',state.growthContext?.final??false,game.orderSpec(state).target,game.orderSpec(state).tolerance,equipment.metrology??0,state.growthContext?.tuningVersion??0
    ]);
    const blob=new Blob(['\ufeff'+[header,...rows].map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`CMP-game-order-${state.order+1}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  $('guide-dismiss').addEventListener('click',()=>{tutorial.dismissed=true;guidePreference=false;save();render();});
  $('guide-focus').addEventListener('click',()=>{const t=CMPGuidance.tutorial(state,tutorial);if(!t)return;$('first-order-guide').hidePopover();
    if(t.action==='use-recommendation' && focusMode){focusMode=false;render();}
    const control=['measure','advance'].includes(t.action)?transferSource():$(t.action);control.scrollIntoView({block:'center',behavior:motion.matches?'auto':'smooth'});control.focus({preventScroll:true});});
  $('day-guide-toggle').addEventListener('click',()=>{
    if(stale||!firstDay())return;
    guidePreference=!showWaferGuides();
    save();render();settingsDialog.close();
  });
  $('restart-guide').addEventListener('click',()=>{
    if(stale)return;
    guidePreference=!showWaferGuides();
    if(state.order===0 && state.rows.length<=1)tutorial.dismissed=!guidePreference;
    save();render();
  });
  $('review-concepts').addEventListener('click',()=>{settingsDialog.close();handbook.open('overview',$('open-settings'));});
  $('open-help').addEventListener('click',()=>openLesson());
  $('bench-cue').addEventListener('click',()=>openLesson());
  document.querySelectorAll('[data-scene-view]').forEach(b=>b.addEventListener('click',()=>scene?.setView(b.dataset.sceneView)));$('scene-cutaway').addEventListener('change',()=>scene?.setCutaway($('scene-cutaway').checked));$('scene-transparent').addEventListener('change',()=>scene?.setTransparent($('scene-transparent').checked));$('scene-zoom-in').addEventListener('click',()=>scene?.zoom(.85));$('scene-zoom-out').addEventListener('click',()=>scene?.zoom(1.15));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)shop.ready();if(document.hidden&&(busy||measuring))finishVisual();if(document.hidden&&view==='inspection')finishInspection();});motion.addEventListener('change',()=>{if(motion.matches)shop.ready();if(motion.matches&&(busy||measuring))finishVisual();if(motion.matches&&view==='inspection')finishInspection();});window.addEventListener('pagehide',e=>{if(preRinse)preRinse.open=()=>{};closeWorkActivities();if(busy||measuring)finishVisual();shop.destroy();clearTimeout(inspectionTimer);inspectionTimer=null;if(!e.persisted)scene?.dispose();});window.addEventListener('pageshow',e=>{if(e.persisted){shop.ready();if(pendingOperation&&!stale)operationUI.restore(pendingOperation);if(view==='inspection')scheduleInspection();}});
  // A second tab must never silently overwrite a more recent campaign.
  window.addEventListener('storage',e=>{if(e.key===saveKey){transfers.reset();stale=true;refreshGuide();handbook.cancel();courseView.cancel();closeWorkActivities();if(prologue.open)prologue.close();if($('game-help').open)$('game-help').close();clearTimeout(inspectionTimer);inspectionTimer=null;if(busy||measuring)finishVisual();notice('다른 탭에서 게임이 변경되었습니다. 이 탭을 새로고침해 최신 진행을 불러오세요.');document.querySelectorAll('#factory-main button,#factory-main input').forEach(el=>el.disabled=true);upgradeUI?.render();}});
  $('toggle-focus').addEventListener('click',()=>{focusMode=!focusMode;render();$('toggle-focus').focus({preventScroll:true});});
  $('return-blank').addEventListener('click',()=>{if(view==='setup'&&!busy&&!stale){setView('feed');save();}});
  $('request-support').addEventListener('click',()=>{if(stale||accepted||view!=='brief')return;try{growth=campaign.support(growth,runId);state=draftOrder(state.order);save();render();}catch(error){notice(error.message);}});
  CMPFeedback.bindMuteButton($('toggle-sound'));
  $('toggle-sound').addEventListener('click',()=>{if(!CMPFeedback.isMuted())CMPFeedback.play('seat');});
  $('bench-order').addEventListener('click',openOrderSheet);
  const settingsDialog=$('game-settings');
  function syncPace(){
    const button=$('toggle-pace');
    button.hidden=!growthMode;
    button.textContent=normalPlayback?'연마 재생 · 항상 1배속':'연마 재생 · 반복 시 3배속';
    button.setAttribute('aria-pressed',String(!normalPlayback));
    button.title='다음 연마부터 적용해요. 첫 연마와 다시 보기는 기본 속도예요.';
  }
  syncPace();
  $('toggle-pace').addEventListener('click',()=>{
    if(stale||!growthMode)return;
    normalPlayback=!normalPlayback;syncPace();save();
  });
  $('open-microgames').addEventListener('click',event=>CMPArcade.openGallery(event.currentTarget,growthMode?businessDay().day:null));
  const fullscreenButton=$('toggle-fullscreen');
  function syncFullscreen(){
    fullscreenButton.hidden=!document.fullscreenEnabled;
    fullscreenButton.textContent=document.fullscreenElement?'전체 화면 끄기':'전체 화면 켜기';
  }
  $('open-settings').addEventListener('click',()=>{
    syncFullscreen();
    $('fullscreen-notice').hidden=true;
    settingsDialog.showModal();
  });
  $('close-settings').addEventListener('click',()=>settingsDialog.close());
  settingsDialog.addEventListener('close',()=>{
    $('counter-history').open=false;
    if(view==='settled')$('inspection-records').open=false;
  });
  document.addEventListener('fullscreenchange',syncFullscreen);
  fullscreenButton.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('fullscreen-notice').textContent='이 창에서는 브라우저 전체 화면을 사용할 수 없어요.';
      $('fullscreen-notice').hidden=false;
    }
  });
  if(state.phase==='settled'&&!completed.some(e=>e.id===runId)){completed=game.archiveSettlement(completed,runId,new Date().toISOString(),state);}
  try{
    for(const entry of completed)creditSettlement(entry.id,game.restore(entry.session));
    if(accepted)growth=campaign.sync(growth,runId,state);
  }catch(error){stale=true;notice('자금 기록을 확인하지 못해 진행을 멈췄어요. 저장 원본은 유지됩니다. '+error.message);}
  syncCourse();
  if(!accepted)state=draftOrder(businessDay().next??state.order);
  if(game.manualTuning(state)){
    const plan=game.controlPlan(state,controlDraft?.runId===runId?controlDraft:null);
    controlDraft={runId,...plan};input=plan.input;$('endpoint-enabled').checked=plan.endpointEnabled;
  }
  if(growthMode)microgames=CMPGrowthCourse.deck(state,microgames);
  save();
  const installation=CMPInstallationView.create({getAppearance:workshopAppearance,isAccepted:()=>accepted,onClose:openClosingShop});
  upgradeUI=CMPUpgradeView.create({onPurchase:installation.show,onPreview:()=>installation.show(),onDone:startNextDay,getGrowth:()=>growth,getAppearance:workshopAppearance,getEquipment:()=>game.equipment(state),commit:commitUpgrade,isStale:()=>stale,isAccepted:()=>accepted});
  fillSettings();$('duration').value=startingDuration();$('duration-slider').value=$('duration').value;render();
  if(!stale && firstLessonStep!==null){
    if(prologueRead)openLesson();
    else openPrologue();
  }
  if(stale)document.querySelectorAll('#factory-main button,#factory-main input').forEach(el=>el.disabled=true);
  if(closedRunId===runId)openClosingShop();
  if(pendingOperation&&!stale)operationUI.restore(pendingOperation);
})();
