/* Fictional teaching game. No fitted wear model, real metrology or money. */
(function(root,factory){const api=factory(typeof module==='object'?require('./engine.js'):root.CMPDemo,typeof module==='object'?require('./factory-upgrades.js'):root.CMPUpgrades);if(typeof module==='object')module.exports=api;else root.CMPFactory=api;})(globalThis,function(engine,upgrades){
  'use strict';
  const risk=typeof module==='object'?require('./operation-risk.js'):globalThis.CMPOperationRisk;
  const version='factory-v2',legacyVersion='factory-v1';
  const upgradedVersion='factory-v3',equipmentVersion='factory-v4',balancedVersion='factory-v5',economyVersion='factory-v6',fundedVersion='factory-v7';
  const orders=Object.freeze([
    {title:'첫 납품',client:'NOVA · 센서 연구팀',target:150,tolerance:8,wear:40,pad:25,lesson:'첫 측정으로 예상과 실제의 차이를 확인해보세요.'},
    {title:'정비의 타이밍',client:'ORBIT · 소자 개발팀',target:135,tolerance:6,wear:70,pad:35,lesson:'컨디셔너를 교체하면 제거율도 달라집니다. 이전 측정값을 그대로 믿어도 될까요?'},
    {title:'다시 켠 장비',client:'LUMEN · 광학 연구팀',target:165,tolerance:5,wear:45,pad:45,lesson:'정지 후 첫 웨이퍼에는 가상의 재시작 효과가 있습니다. 첫 측정을 다음 장에 그대로 적용할지 판단하세요.'},
    {title:'좁아지는 공차',client:'NOVA · 공정 연구원',target:145,tolerance:4,wear:60,pad:55,lesson:'측정비를 아끼는 것과 불량을 줄이는 것 사이에서 균형을 찾아보세요.'},
    {title:'정밀 시제품',client:'ORBIT · 스타트업 개발자',target:155,tolerance:3,wear:55,pad:60,lesson:'사용량 변화와 측정 최신성을 함께 보고 여섯 장을 납품하세요.'},
    {title:'여섯 장의 간격',client:'한빛대 · 하은의 비교 실험',target:150,tolerance:5,wear:28,pad:20,lesson:'여섯 장 중 가장 많이 깎인 장과 가장 적게 깎인 장을 비교해요.'},
    {title:'시연 전 마지막 로트',client:'대성정밀 · 정호의 장비 시연',target:140,tolerance:6,wear:42,pad:22,lesson:'규격을 맞추면서 여섯 장의 실제 연마 시간을 합계 720초 안으로 맞춰요.'},
    {title:'좌우 한 쌍',client:'다시소리 · 오디오 수리실',target:148,tolerance:5,wear:36,pad:32,lesson:'한 장의 오차를 맞춘 뒤, 첫 장과 뒷장의 제거량 차이도 확인해 보세요.'},
    {title:'유리온실의 아침',client:'새잎온실 · 재배팀',target:138,tolerance:6,wear:48,pad:34,lesson:'예산 안에서 어느 장을 측정해야 남은 장에 도움이 될지 골라보세요.'},
    {title:'해 지기 전까지',client:'별마루천문대 · 관측 장비팀',target:142,tolerance:5,wear:44,pad:40,lesson:'여섯 장의 연마 시간을 나누고, 설정을 바꿀 때마다 예상 제거량을 확인하세요.'},
    {storyOnly:true,title:'사흘째의 마지막 의뢰',client:'LUMEN · 광학 연구팀',target:160,tolerance:2.5,wear:58,pad:58,lesson:'측정과 조건 조정, 패드 상태를 함께 판단하세요. 평균값이 맞아도 위치별 균일도가 검증된 것은 아니에요.'},
    {title:'동아리의 비교 수업',client:'소라 · 반도체 동아리',target:140,tolerance:5,wear:38,pad:30,lesson:'측정·정비 예산 안에서 실제 값을 확인하고 다음 장 시간을 잡아보세요.'},
    {title:'시험 전 인수 기준',client:'한결모빌리티 · 지훈의 품질보증팀',target:152,tolerance:3,wear:56,pad:48,lesson:'목표에서 벗어난 정도를 확인하고, 조건 변경 뒤에는 새 장을 측정하세요.'}
  ].map(o=>Object.freeze({...o,count:6,measureCost:5,serviceCost:30,goodPay:100,underPay:40})));
  const clone=value=>JSON.parse(JSON.stringify(value));
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  function create(index=0,equipment={}){assert(Number.isInteger(index)&&index>=0&&index<orders.length,'지원하지 않는 주문입니다.');return {version:economyVersion,equipment:upgrades.levels(equipment),order:index,phase:'setup',wallet:100,spent:0,wear:orders[index].wear,pad:orders[index].pad,estimateScale:1,lastMeasured:null,servicedSinceMeasure:false,inspected:0,rows:[],events:[]};}
  function growthContext(raw){
    assert(raw?.version===2&&Number.isSafeInteger(raw.sequence)&&raw.sequence>=0&&raw.sequence<100000,'성장 캠페인 주문 순번 오류');
    assert(typeof raw.final==='boolean'&&(!raw.final||(raw.sequence>=20&&raw.sequence%3===2)),'최종 의뢰 순서 오류');
    assert(raw.tuningVersion===undefined||[1,2,3].includes(raw.tuningVersion),'조건 조절 규칙 버전 오류');
    assert(raw.slurryCostVersion===undefined||raw.tuningVersion===3&&raw.slurryCostVersion===2,'슬러리 비용 규칙 버전 오류');
    assert(raw.commissionVersion===undefined||[1,2].includes(raw.commissionVersion),'특별 주문 버전 오류');
    return {version:2,sequence:raw.sequence,final:raw.final,...(raw.tuningVersion!==undefined?{tuningVersion:raw.tuningVersion}:{}),...(raw.slurryCostVersion!==undefined?{slurryCostVersion:raw.slurryCostVersion}:{}),
      ...(raw.commissionVersion&&!raw.final&&raw.slurryCostVersion===2?{commissionVersion:raw.commissionVersion}:{})};
  }
  function createGrowth(index,equipment,initialWallet,context){
    const s=createFunded(index,equipment,initialWallet);s.growthContext=growthContext(context);
    assert(!s.growthContext.final||index===10,'최종 의뢰 종류 오류');return s;
  }
  function orderSpec(state){
    const order=orders[state.order];if(!state.growthContext)return order;
    const {sequence,final}=state.growthContext,day=Math.floor(sequence/3)+1;
    // Version the grading contract so an accepted order never changes on reload.
    const tolerances=[2,3].includes(state.growthContext.tuningVersion)?[2.5,2.5,2.25,2.25,2,2,2]:manualTuning(state)?[4,3.5,3,3,2.5,2.5,2]:[8,6,5,5,4,4,3];
    const tolerance=tolerances[Math.min(6,day-1)];
    return {...order,tolerance,...(final?{title:'공방의 마지막 납품 심사',target:150,lesson:'실제 측정으로 확인하고 여섯 장 중 네 장 이상을 규격에 맞춰 납품하세요.'}:{})};
  }
  function eventSetup(context){
    const {seed,sequence,items}=context;
    assert(typeof seed==='string' && seed.length>0 && seed.length<=100 && Number.isSafeInteger(sequence) && sequence>=1,'공방 이벤트 순번을 확인해주세요.');
    assert(Array.isArray(items) && items.length<=2 && new Set(items).size===items.length &&
      items.every(id=>id==='storage_cabinet'||id==='note_board'),'공방 이벤트 장비를 확인해주세요.');
    assert(context.environmentVersion===undefined || context.environmentVersion===1,'환경 이벤트 버전을 확인해주세요.');
    const setup={seed,sequence,items:[...items].sort()};
    if(context.environmentVersion===1)setup.environmentVersion=1;
    return setup;
  }
  function percentDraw(key){
    let hash=2166136261;
    for(const ch of key)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
    hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
    return ((hash^(hash>>>13))>>>0)/0x100000000*100;
  }
  // The shop and delivery slot determine the draw, independently of the customer,
  // retry id, and installed items. A board converts quiet draws only.
  function orderEvent(state){
    if(!state.eventSetup || state.eventsRetiredAt!==undefined)return null;
    const {seed,sequence,items}=state.eventSetup,rules=upgrades.eventRules;
    const roll=percentDraw(seed+'|'+sequence);
    const common={blocked:false,induced:false,feePerWafer:0,bonus:0,minimumGood:rules.priorityMinGood};
    if(sequence>1 && roll<rules.shortageChance){
      const blocked=items.includes('storage_cabinet');
      return {...common,id:'shortage',title:'자재 수급 지연',tone:blocked?'neutral':'warning',blocked,
        feePerWafer:blocked?0:rules.shortageSurcharge,detail:blocked?'예비 자재함의 비축분으로 추가 가공비를 막았어요.':`긴급 자재를 써서 가공할 때마다 ${rules.shortageSurcharge} P가 더 들어요.`};
    }
    const chance=items.includes('note_board')?rules.boardPriorityChance:rules.priorityChance;
    if(sequence>1 && roll<rules.shortageChance+chance){
      const induced=roll>=rules.shortageChance+rules.priorityChance;
      const offer=`규격 안 웨이퍼를 ${rules.priorityMinGood}장 이상 납품하면 ${rules.priorityBonus} P를 더 받아요.`;
      return {...common,id:'priority',title:'우선 납품 의뢰',tone:'positive',induced,bonus:rules.priorityBonus,
        detail:induced?'의뢰 게시판으로 연결됐어요. '+offer:offer};
    }
    return {...common,id:'quiet',title:'평상 영업',tone:'neutral',detail:'기본 가공비와 납품 단가가 적용돼요.'};
  }
  function environmentStatus(state){
    const setup=state.eventSetup;
    if(state.eventsRetiredAt!==undefined || setup?.environmentVersion!==1 || setup.sequence===1)return null;
    let id,resolution=null;
    if(setup.sequence===2)id='dust';
    else if(setup.sequence===3)id='construction';
    else{
      const roll=percentDraw('environment|'+setup.seed+'|'+setup.sequence);
      if(roll>=36)return null;
      id=roll<18?'dust':'construction';
      if(id==='dust' && roll>=12)resolution='normal';
    }
    const hasSpare=id==='dust' && setup.items.includes('storage_cabinet');
    if(id==='dust'){
      if(state.events.some(event=>event.type==='replaceFilter'))resolution=hasSpare?'reserve':'service';
    }else if(state.events.some(event=>event.type==='waitForQuiet'))resolution='waited';
    else if(state.rows.length>=2)resolution='finished';
    const active=resolution===null && (state.phase==='setup'||state.phase==='result');
    return {id,active,hasSpare,resolution};
  }
  function createFunded(index=0,equipment={},initialWallet=100,context){
    assert(Number.isSafeInteger(initialWallet)&&initialWallet>=0&&initialWallet<=1000000000,'시작 운영 자금을 확인해주세요.');
    const state={...create(index,equipment),version:fundedVersion,initialWallet,wallet:initialWallet};
    if(context!==undefined)state.eventSetup=eventSetup(context);
    return state;
  }
  // A quoted teaching-game resource charge; not a physical CMP operating cost.
  // It uses requested settings only, never a hidden removal result or sensor reading.
  const slurryTimeCost=3; // Revised v3: high-flow surcharge, P per 120 requested seconds.
  const legacySlurryTimeCost=9; // Unmarked v3 journals must retain the original paid quote.
  function processingQuote(state,input=settings(),duration=120){
    nominal(input);
    assert(Number.isInteger(duration)&&duration>=30&&duration<=240,'연마 시간은 30–240초의 정수로 입력하세요.');
    if(state.version!==fundedVersion)return {total:prices(state).run,base:prices(state).run,time:0,pressure:0,rotation:0,slurry:0};
    const recipe=engine.recipes.A456;
    const pressureRatio=Math.max(0,Math.min(1,(input.pressure-recipe.min)/(recipe.max-recipe.min)));
    const parts={base:5,time:Math.ceil(duration/60),pressure:Math.ceil(1.5*pressureRatio),
      rotation:Math.ceil(((input.wafer_rotation_pct/100)**2+(input.stage_rotation_pct/100)**2)/2),
      slurry:state.growthContext?.tuningVersion===3
        ?state.growthContext.slurryCostVersion===2
          ?Math.ceil(slurryTimeCost*(input.slurry_c_pct/100)**3*duration/120)
          :Math.ceil(legacySlurryTimeCost*(input.slurry_c_pct/100)*duration/120)
        :Math.ceil((input.slurry_c_pct/100)**2)};
    const historicalEvent=orderEvent(state);
    if(historicalEvent)parts.eventFee=historicalEvent.feePerWafer;
    return {total:Object.values(parts).reduce((sum,cost)=>sum+cost,0),...parts};
  }
  function equipment(state){return [upgradedVersion,equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(state.version)?upgrades.levels(state.equipment):upgrades.levels();}
  function usesCalibration(state) {
    return [balancedVersion,economyVersion,fundedVersion].includes(state.version);
  }
  function prices(state) {
    const current = [economyVersion,fundedVersion].includes(state.version);
    return { run: state.version===fundedVersion?8+(orderEvent(state)?.feePerWafer??0):current?10:0, good: orderSpec(state).goodPay, under: current ? 0 : orderSpec(state).underPay };
  }
  function availableForActions(state) {
    const unfinished = orderSpec(state).count - state.rows.length;
    return state.wallet - unfinished * prices(state).run;
  }
  const sameConditions=(a,b)=>['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct'].every(k=>a[k]===b[k]);
  // A stored wafer may be inspected without replacing a newer reference.
  function acceptsReference(row,lastMeasured,services){
    return row.number>=(lastMeasured||0)&&(row.servicesAtRun||0)===services;
  }
  // Edits to the controls are reversible. Running a wafer with different
  // settings breaks the reference even if the operator later restores them.
  function changedSinceMeasurement(state,row,input){
    return !sameConditions(row.input,input) ||
      state.rows.slice(row.number).some(r=>!sameConditions(row.input,r.input));
  }
  function estimateWarning(state,input){
    if(state.order===2&&!state.rows.length)return '재시작 첫 장 · 제거율 감소';
    if(!state.lastMeasured)return '';
    const row=state.rows[state.lastMeasured-1];
    if(state.servicedSinceMeasure)return '정비 전 기준 · 새 장 재측정 필요';
    if(row.restart)return '재시작 기준 · 정상 장 재측정';
    if(changedSinceMeasurement(state,row,input))
      return '조건 변경 · 새 조건에서 재측정 필요';
    return '';
  }
  // Calibration is a visible teaching-game contract, not a model of a commercial sensor.
  // Reconstruct it from paid measurements; no extra hidden save-state or reroll.
  function endpointStatus(state,input=settings()){
    return calibrationFor(state,input,false);
  }
  function calibrationFor(state,input,historical){
    const tier=equipment(state).endpoint,limit=tier===2?3:2;
    const result=(ready,reason,remaining=0)=>({ready,reason,remaining,limit,tier});
    if(!tier)return result(false,'미장착');
    if(!usesCalibration(state))return result(true,'이전 도전 규칙',null);
    if(!state.lastMeasured)return result(false,'첫 측정 필요');
    const row=state.rows[state.lastMeasured-1],age=state.rows.length-state.lastMeasured;
    if(state.servicedSinceMeasure)return result(false,'정비 후 재측정 필요');
    if(row.restart)return result(false,'재시작 이후 정상 장 재측정 필요');
    const changed=historical ? !sameConditions(row.input,input) : changedSinceMeasurement(state,row,input);
    if(changed)
      return result(false,'조건 변경 · 재측정 필요');
    if(age>=limit)return result(false,'보정 만료 · 재측정 필요');
    return result(true,`W${row.number} 보정 · ${limit-age}장 남음`,limit-age);
  }
  function actions(state){
    const used=state.events.filter(e=>['measure','service'].includes(e.type)).length,limit=state.version===legacyVersion?null:2;
    if(!state.growthContext)return {used,limit,remaining:limit===null?null:Math.max(0,limit-used)};
    const bonus=equipment(state).metrology||0,measures=state.events.filter(e=>e.type==='measure').length;
    const dedicatedUsed=Math.min(bonus,measures),sharedUsed=used-dedicatedUsed;
    const sharedRemaining=Math.max(0,2-sharedUsed),measurementRemaining=bonus-dedicatedUsed;
    return {used,limit:2+bonus,remaining:sharedRemaining+measurementRemaining,sharedRemaining,measurementRemaining};
  }
  function requireAction(state,type){const a=actions(state);assert((type==='service'?(a.sharedRemaining??a.remaining):a.remaining)!==0,'사용할 추가 행동을 모두 썼습니다. 가공과 최종 검사는 계속할 수 있습니다.');}
  function settings(values={}){return {...engine.educationalDefaults(),...values};}
  function nominal(input){assert(input.recipe==='A456'&&input.scenario==='continuous'&&input.mrr===74.1&&input.model===engine.educationalModel,'게임은 고정된 A456 교육용 기준을 사용합니다.');return engine.calculate(input).mrr;}
  function rated(state,input){return nominal(input)*upgrades.effects(equipment(state)).rateScale;}
  function estimate(state,input){return rated(state,input)*state.estimateScale;}
  function elapsed(row){return row.actualDuration??row.duration;}
  function recommendation(state,input){return Math.max(30,Math.min(240,Math.round(orderSpec(state).target/estimate(state,input)*60)));}
  const manualTuning=state=>[1,2,3].includes(state.growthContext?.tuningVersion);
  function openingControls(state){
    const presets=[
      [260.4,88,92,84,.78],[266.2,114,120,116,1.4],
      [256.8,108,84,94,.76],[263.5,118,112,122,1.4],
      [268.1,82,106,88,.8],[258.9,122,118,108,1.42]
    ];
    if(!manualTuning(state)){const input=settings();return {input,duration:recommendation(state,input)};}
    const [pressure,wafer_rotation_pct,stage_rotation_pct,slurry_c_pct,ratio]=presets[(state.growthContext.sequence+Math.floor(state.growthContext.sequence/3))%presets.length];
    const input=settings({pressure,wafer_rotation_pct,stage_rotation_pct,slurry_c_pct});
    const duration=Math.max(30,Math.min(240,Math.round(orderSpec(state).target*ratio/estimate(state,input)*60)));
    return {input,duration};
  }
  // A draft is player input, not a measurement or a recommendation. Never replay it as a paid run.
  function controlPlan(state,draft){
    const wafer=state.rows.length+1;
    if(draft?.wafer===wafer){try{
      const input=settings(Object.fromEntries(['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct'].map(k=>[k,draft.input[k]])));
      nominal(input);assert(Number.isInteger(draft.duration)&&draft.duration>=30&&draft.duration<=240,'시간 입력 오류');
      return {wafer,input,duration:draft.duration,endpointEnabled:draft.endpointEnabled!==false};
    }catch{ /* Ignore incomplete/corrupt drafts without changing the paid journal. */ }}
    const last=state.rows.at(-1),initial=openingControls(state);
    return {wafer,input:clone(last?.input??initial.input),duration:last?.duration??initial.duration,endpointEnabled:last?.endpointRequested!==false};
  }
  function orderBounds(order){
    const {target,tolerance}=order;
    // Catalog targets are whole nm and tolerances have at most two decimal places.
    // Multiply before dividing so 165 nm + 2.5% includes the exact 169.125 nm edge.
    return {low:target*(100-tolerance)/100,high:target*(100+tolerance)/100};
  }
  function quality(value,order){
    const {low,high}=orderBounds(order);
    return value<low?'under':value>high?'over':'good';
  }
  // Count only samples produced after the last change, even when an old slot is measured later.
  function freshMeasurement(session){
    let n=0,services=0,change=1,last=null;const candidates=[];
    for(const event of session.events){
      if(event.type==='service'){services++;change=n+1;}
      if(event.type==='run'){const row=session.rows[n++];if(last&&!sameConditions(last,row.input))change=n;last=row.input;}
      if(event.type==='measure')candidates.push(session.rows[(event.wafer??n)-1]);
    }
    return candidates.some(row=>row&&row.number>=change&&(row.servicesAtRun||0)===services&&last&&sameConditions(last,row.input));
  }
  function finalInspection(session){
    const good=summary(session).good,measured=freshMeasurement(session);
    const eligible=session.growthContext?.final===true&&session.growthContext.sequence>=20&&good>=4&&measured;
    const message=good<4?'규격 안 웨이퍼가 4장 이상 필요해요.':!measured?'마지막 조건 변경·정비 이후의 웨이퍼를 측정해 주세요.':'측정 근거와 납품 규격을 확인했어요.';
    return {good,measured,eligible,message};
  }
  // Inspections count pieces in the output cassette, not wafer serial numbers.
  function lotRows(state) {
    return state.rows.filter(row => !row.discarded);
  }
  function storedRows(state) {
    return state.rows.filter(row => Number.isInteger(row.slot) && !row.discarded && row.number !== state.recalled);
  }
  function freeSlot(state) {
    const occupied = new Set(storedRows(state).map(row => row.slot));
    return Array.from({length:orderSpec(state).count}, (_,i)=>i).find(i=>!occupied.has(i));
  }
  function inspectionDone(state) {
    return ['inspection', 'settled'].includes(state.phase) && state.inspected === lotRows(state).length;
  }
  function summary(state) {
    const price = prices(state);
    const lot = lotRows(state);
    const good = lot.filter(row => row.quality === 'good').length;
    const under = lot.filter(row => row.quality === 'under').length;
    const processingCost = state.version===fundedVersion?state.rows.reduce((sum,row)=>sum+row.processingFee,0):price.run * state.rows.length;
    const event=orderEvent(state);
    const eventFee=state.rows.reduce((sum,row)=>sum+(row.eventFee??0),0);
    const eventBonus=event && inspectionDone(state) && good>=event.minimumGood ? event.bonus : 0;
    return {
      good, total: lot.length, stars: good >= 5 ? 3 : good >= 4 ? 2 : good >= 3 ? 1 : 0,
      revenue: good * price.good + under * price.under + eventBonus,
      eventFee,eventBonus,eventNet:eventBonus-eventFee,
      processingCost, actionCost: state.spent, spent: processingCost + state.spent,
      errors: lot.map(row => row.error)
    };
  }
  function transition(previous,event){
    return applyEvent(previous,event,false);
  }
  function applyEvent(previous,event,replaying){
    const s=clone(previous),o=orderSpec(s);
    assert(event&&typeof event.type==='string','진행 명령을 확인해주세요.');
    if(s.recalled)assert(['rackReturn','rackDiscard'].includes(event.type),'측정기 위의 웨이퍼를 먼저 옮겨주세요.');
    const fromRack = event.wafer !== undefined;
    const selected = fromRack && s.rows.find(row=>row.number===event.wafer && Number.isInteger(row.slot) && !row.discarded);
    if(fromRack){
      assert(['measure','rackReview','rackReturn','rackDiscard'].includes(event.type),'보관함 이송 명령을 확인해주세요.');
      assert(['setup','result'].includes(s.phase) && selected,'이 층에 보관된 웨이퍼가 없습니다.');
      if(s.recalled)assert(s.recalled===event.wafer,'측정기에 있는 웨이퍼를 확인해주세요.');
    }
    const environment=environmentStatus(s);
    if(event.type==='replaceFilter'){
      assert(s.phase==='setup' && !s.rows.length && environment?.id==='dust' && environment.active,'지금은 외기 필터를 교체할 필요가 없어요.');
    }else if(event.type==='waitForQuiet'){
      assert(environment?.id==='construction' && environment.active,'지금은 측정대의 진동 대기가 필요 없어요.');
    }else if(event.type==='run'){
      assert(s.phase==='setup'&&s.rows.length<o.count,'현재 웨이퍼의 결과를 확인해주세요.');
      assert(!(environment?.id==='dust' && environment.active),'외기 필터를 교체한 뒤 가공을 시작해주세요.');
      const input=settings(event.input),base=rated(s,input),duration=event.duration;
      assert(Number.isInteger(duration)&&duration>=30&&duration<=240,'연마 시간은 30–240초의 정수로 입력하세요.');
      assert(event.endpointEnabled===undefined||typeof event.endpointEnabled==='boolean','종점 감지 설정을 확인해주세요.');
      assert(event.calibrationVersion===undefined||event.calibrationVersion===2,'종점 보정 기록 버전 오류');
      // Fixed per-wafer perturbation: refresh/replay never rerolls a result.
      const effect=upgrades.effects(equipment(s));
      const n=s.rows.length,noise=1+Math.sin((s.order+1)*13+(n+1)*7)*.012*effect.noiseScale;
      const restart=s.order===2&&n===0?.88:1;
      const rate=base*(1-.16*s.wear/100)*(1-.08*s.pad/100)*restart*noise;
      // A synthetic in-situ sensor, distinct from the final thickness measurement.
      // Deterministic error prevents reload/replay from rerolling a stop point.
      // Old saves reconstruct actual times, fees and deliveries from events alone.
      // Mark only runs affected by the change. Never reinterpret an old stop on load.
      const historical=replaying && event.calibrationVersion===undefined;
      const calibration=calibrationFor(s,input,historical),endpointRequested=equipment(s).endpoint>0&&event.endpointEnabled!==false;
      if(!replaying && usesCalibration(s) && equipment(s).endpoint && s.lastMeasured){
        const reference=s.rows[s.lastMeasured-1];
        if(sameConditions(reference.input,input) && changedSinceMeasurement(s,reference,input))
          event={...event,calibrationVersion:2};
      }
      const endpointEnabled=endpointRequested&&calibration.ready;
      const drift=usesCalibration(s)&&calibration.ready?(n-s.lastMeasured)*(equipment(s).endpoint===2?.005:.012):0;
      const sensorBias=Math.sin((s.order+1)*19+(n+1)*11)*effect.sensorError+drift;
      const stopSeconds=o.target/(rate*(1+sensorBias))*60;
      const actualDuration=endpointEnabled?Math.min(duration,Math.ceil(stopSeconds*10)/10):duration;
      const removed=rate*actualDuration/60;
      const quote=processingQuote(s,input,duration);
      const incident=event.operation===undefined?null:risk.resolve(s,quote.total,event.operation);
      const processingFee=incident?.fee??quote.total;
      assert(s.wallet >= processingFee, '가공할 운영 자금이 부족합니다.');
      s.wallet -= processingFee;
      s.rows.push({number:n+1,input,duration,...(s.version===fundedVersion?{processingFee}:{}),...([equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(s.version)?{actualDuration,endpointEnabled,endpointStopped:endpointEnabled&&actualDuration<duration}:{}),...(usesCalibration(s)?{endpointRequested,endpointReason:calibration.reason,calibrationRemaining:calibration.remaining}:{}),rate,removed,error:(removed/o.target-1)*100,quality:quality(removed,o),measured:false,wear:s.wear,pad:s.pad,restart:restart!==1});
      if(quote.eventFee!==undefined)s.rows.at(-1).eventFee=quote.eventFee;
      if(incident){
        const row=s.rows.at(-1);
        row.operation=clone(event.operation);
        row.operationDelta=incident.delta;
        // Resolve in one event, so a reload can never put a damaged item back on the rack.
        if(incident.discarded)row.discarded=true;
      }
      if(s.order===0 && n===0){
        // Event replay also reconstructs the estimate shown before older first runs.
        s.rows[0].estimatedRemoval = base * s.estimateScale * duration / 60;
      }
      const services=s.events.filter(e=>e.type==='service').length;
      if(services)s.rows.at(-1).servicesAtRun=services;
      s.wear=Math.min(100,s.wear+effect.wearStep);s.pad=Math.min(100,s.pad+1.5);
      s.phase=incident?.discarded?'setup':'result';
    }else if(event.type==='measure'){
      const row=fromRack?selected:s.rows.at(-1);assert((fromRack||s.phase==='result')&&row&&!row.measured,'이미 측정했거나 측정할 웨이퍼가 없습니다.');
      assert(!(environment?.id==='construction' && environment.active),'측정대가 흔들려요. 진동이 잦아들면 측정해주세요.');
      requireAction(s,'measure');
      assert(availableForActions(s)>=o.measureCost,'남은 가공비를 제외하면 측정 비용이 부족합니다.');
      if(fromRack){
        assert(s.phase!=='result'||!s.rows.at(-1).measured,'측정기가 사용 중입니다.');
        s.recalled=row.number;
      }
      row.measured=true;
      s.wallet-=o.measureCost;
      s.spent+=o.measureCost;
      // A sample made before maintenance cannot calibrate the serviced tool.
      const servicesAtRun=s.events.filter(e=>e.type==='service').length;
      if(!fromRack || acceptsReference(row,s.lastMeasured,servicesAtRun)){
        s.estimateScale=row.rate/rated(s,row.input);
        s.lastMeasured=row.number;
        s.servicedSinceMeasure=false;
      }
    }else if(event.type==='rackReview'){
      assert(selected && selected.measured && (s.phase!=='result'||!s.rows.at(-1).measured),'측정기를 사용할 수 없습니다.');
      s.recalled=selected.number;
    }else if(event.type==='rackReturn'){
      assert(selected && selected.number===s.recalled,'측정기의 웨이퍼를 확인해주세요.');
      delete s.recalled;
      // Reopening an existing reading is free and may be repeated indefinitely.
      if(s.events.at(-1)?.type==='rackReview' && s.events.length>(s.eventsRetiredAt??-1)){s.events.pop();return s;}
    }else if(event.type==='rackDiscard'){
      assert(selected,'폐기할 웨이퍼를 확인해주세요.');
      selected.discarded=true;
      delete s.recalled;
    }else if(event.type==='advance'||event.type==='discard'){
      assert(s.phase==='result','가공한 웨이퍼의 결과가 없습니다.');
      if(event.type==='discard')s.rows.at(-1).discarded=true;
      if(event.type==='advance')s.rows.at(-1).slot=freeSlot(s);
      s.phase=s.rows.length===o.count&&event.keepOpen!==true?'inspection':'setup';if(s.phase==='inspection'&&s.version===legacyVersion)s.inspected=lotRows(s).length;
    }else if(event.type==='finishLot'){
      assert(s.phase==='setup' && (s.rows.length>0||s.version===fundedVersion),'웨이퍼를 먼저 보관하거나 폐기하세요.');
      s.phase='inspection';
      if(s.version===legacyVersion)s.inspected=lotRows(s).length;
    }else if(event.type==='service'){
      assert(s.phase==='setup'&&s.order>=1,'컨디셔너 교체는 두 번째 주문부터, 가공 전에 가능합니다.');
      requireAction(s,'service');
      assert(availableForActions(s)>=o.serviceCost,'남은 가공비를 제외하면 정비 비용이 부족합니다.');assert(s.wear>0,'새 컨디셔너입니다.');
      s.wallet-=o.serviceCost;s.spent+=o.serviceCost;s.wear=0;s.servicedSinceMeasure=true;
    }else if(event.type==='inspect'){
      assert(s.phase==='inspection'&&s.inspected<lotRows(s).length,'검사를 시작할 수 없거나 이미 완료했습니다.');
      assert(Number.isInteger(event.count)&&event.count>=1&&event.count<=lotRows(s).length-s.inspected,'검사할 장수를 확인해주세요.');s.inspected+=event.count;
    }else if(event.type==='ship'){
      assert(s.phase==='inspection'&&inspectionDone(s),'보관한 웨이퍼의 검사를 먼저 완료하세요.');s.wallet+=summary(s).revenue;s.phase='settled';
    }else throw new Error('지원하지 않는 진행 명령입니다.');
    s.events.push(clone(event));return s;
  }
  function restore(serialized){
    try{
      const value=typeof serialized==='string'?JSON.parse(serialized):serialized;
      assert([version,legacyVersion,upgradedVersion,equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(value?.version)&&Array.isArray(value.events)&&value.events.length<=60,'저장 형식 오류');
      assert(value.version===fundedVersion || !Object.hasOwn(value,'eventSetup'),'공방 이벤트 형식 오류');
      assert(value.version!==fundedVersion||(Number.isSafeInteger(value.initialWallet)&&value.initialWallet>=0),'시작 자금 기록 누락');
      const enhanced=[upgradedVersion,equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(value.version);
      if(enhanced)assert(value.equipment&&Object.hasOwn(value.equipment,'environment')&&Object.hasOwn(value.equipment,'care'),'장비 기록 누락');
      if([equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(value.version))assert(['pad','endpoint'].every(k=>Object.hasOwn(value.equipment,k)),'새 장비 기록 누락');
      if(value.version===upgradedVersion)assert(!value.equipment.pad&&!value.equipment.endpoint,'이전 기록의 장비가 변경됐습니다.');
      let state=value.version===fundedVersion?createFunded(value.order,value.equipment,value.initialWallet,value.eventSetup):create(value.order,enhanced?value.equipment:{});
      if(value.growthContext!==undefined){assert(value.version===fundedVersion&&!value.eventSetup,'성장 주문 버전 오류');state=createGrowth(value.order,value.equipment,value.initialWallet,value.growthContext);}
      else assert(!value.equipment?.metrology,'이전 주문에 계측 보조 효과를 추가할 수 없습니다.');
      state.version=value.version;
      if(!enhanced)delete state.equipment;
      // Replay the historical prices and actions up to the first event-free visit.
      const cutoff=value.eventsRetiredAt;
      if(cutoff!==undefined)assert(state.eventSetup && Number.isInteger(cutoff) && cutoff>=0 && cutoff<=value.events.length,'이전 주문 이력 오류');
      for(const [index,event] of value.events.entries()){
        if(index===cutoff)state.eventsRetiredAt=cutoff;
        state=applyEvent(state,event,true);
      }
      if(cutoff===value.events.length)state.eventsRetiredAt=cutoff;
      return state;
    }catch{return null;}
  }
  function resume(serialized){
    const state=restore(serialized);
    if(state?.eventSetup && state.phase!=='settled' && state.eventsRetiredAt===undefined)state.eventsRetiredAt=state.events.length;
    return state;
  }
  function serialize(state){return JSON.stringify({version:state.version,...(state.version===fundedVersion?{initialWallet:state.initialWallet}:{}),...(state.eventSetup?{eventSetup:state.eventSetup,eventsRetiredAt:state.eventsRetiredAt}:{}),...([upgradedVersion,equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(state.version)?{equipment:equipment(state)}:{}),...(state.growthContext?{growthContext:state.growthContext}:{}),order:state.order,events:state.events});}
  function visibleRows(state){
    const inspected=new Set(lotRows(state).slice(0,state.inspected).map(row=>row.number));
    return state.rows.map(r=>r.measured||inspected.has(r.number)?clone(r):{number:r.number,...(r.discarded?{discarded:true}:{}),input:clone(r.input),duration:r.duration,...(r.processingFee!==undefined?{processingFee:r.processingFee}:{}),...(r.eventFee!==undefined?{eventFee:r.eventFee}:{}),...(r.actualDuration!==undefined?{actualDuration:r.actualDuration,endpointEnabled:r.endpointEnabled,endpointStopped:r.endpointStopped}:{}),measured:false,wear:r.wear,pad:r.pad,restart:r.restart,rate:null,removed:null,error:null,quality:null});}
  function clues(state){
    const o=orderSpec(state),next=state.rows.length+1,result=[];
    if(state.order===2&&next===1)result.push({kind:'warning',title:'정지 후 첫 가공',detail:'이번 장에는 제거율이 낮아지는 재시작 효과가 적용됩니다. 다음 장에는 이 효과가 사라집니다.'});
    if(state.order===2&&next===2)result.push({kind:'warning',title:'재시작 영향 해제',detail:'첫 장의 일시적인 저하가 사라집니다. 첫 측정값으로 시간을 늘렸다면 과다 연마 가능성을 다시 생각하세요.'});
    if(state.servicedSinceMeasure)result.push({kind:'changed',title:'컨디셔너 교체 후',detail:'사용량이 초기화됐습니다. 교체 전보다 제거율이 높아질 수 있어 이전 측정값의 적용에 주의하세요.'});
    const effect=upgrades.effects(equipment(state));
    result.push({kind:state.wear>=70?'warning':'normal',title:state.wear>=70?'컨디셔너 사용량 높음':'컨디셔너 점진적 마모',detail:`사용량 ${state.wear.toFixed(0)}% · 한 장마다 ${effect.wearStep}%p 증가합니다. 이 게임에서는 마모가 쌓일수록 제거율이 낮아집니다.`});
    if([upgradedVersion,equipmentVersion,balancedVersion,economyVersion,fundedVersion].includes(state.version))result.push({kind:'normal',title:'이번 주문에 적용된 장비',detail:`패드 ${equipment(state).pad} · 컨디셔너 ${equipment(state).care} · 종점 ${equipment(state).endpoint}단계. 가공률 ×${effect.rateScale.toFixed(2)}, 외부 변동 ±${(1.2*effect.noiseScale).toFixed(2)}%. 교육용 수치이며 실제 장비 성능이 아닙니다.`});
    result.push({kind:state.pad>=55?'warning':'normal',title:state.pad>=55?'패드 사용량도 확인하세요':'패드 상태',detail:`사용량 ${state.pad.toFixed(1)}% · 컨디셔너를 교체해도 패드 사용량은 그대로 남습니다.`});
    if(state.lastMeasured&&state.rows.length>state.lastMeasured)result.push({kind:'changed',title:'측정 이후 상태 변화',detail:`마지막 측정 후 ${state.rows.length-state.lastMeasured}장을 더 가공했습니다. 이전 측정값은 현재 제거율을 보장하지 않습니다.`});
    return result;
  }
  function comparable(a,b){
    if(a.order!==b.order || a.version!==b.version || !upgrades.same(equipment(a),equipment(b)))return false;
    if(!!a.growthContext!==!!b.growthContext||orderSpec(a).target!==orderSpec(b).target||orderSpec(a).tolerance!==orderSpec(b).tolerance)return false;
    if((a.eventsRetiredAt!==undefined || b.eventsRetiredAt!==undefined) && summary(a).eventFee!==summary(b).eventFee)return false;
    const aEnv=environmentStatus(a),bEnv=environmentStatus(b);
    if(aEnv?.id!==bEnv?.id || (aEnv?.resolution==='normal')!==(bEnv?.resolution==='normal'))return false;
    const left=orderEvent(a),right=orderEvent(b);
    return (left?.feePerWafer??0)===(right?.feePerWafer??0) && (left?.bonus??0)===(right?.bonus??0);
  }
  function comparison(current,previous){
    if(!previous||!comparable(current,previous)||!inspectionDone(current)||!current.inspected||!previous.inspected||previous.phase!=='settled')return null;
    const metrics=s=>{const v=summary(s);return {good:v.good,mae:v.errors.reduce((a,b)=>a+Math.abs(b),0)/v.total,profit:v.revenue-v.spent,actions:actions(s).used,measures:s.events.filter(e=>e.type==='measure').length,services:s.events.filter(e=>e.type==='service').length};};
    const before=metrics(previous),after=metrics(current);return {before,after,delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]]))};
  }
  function restoreArchive(entries){if(!Array.isArray(entries))return [];const seen=new Set();return entries.filter(e=>{if(!e||typeof e.id!=='string'||!/^[\w-]{1,100}$/.test(e.id)||seen.has(e.id)||!Number.isFinite(Date.parse(e.at)))return false;const s=restore(e.session);if(s?.phase!=='settled')return false;seen.add(e.id);return true;}).slice(-30).map(e=>({id:e.id,at:e.at,session:JSON.parse(serialize(restore(e.session)))}));}
  function archiveSettlement(entries,id,at,state){assert(state.phase==='settled','납품 완료 기록만 보관할 수 있습니다.');const archive=restoreArchive(entries);if(archive.some(e=>e.id===id))return archive;return restoreArchive([...archive,{id,at,session:JSON.parse(serialize(state))}]);}
  function previousAttempt(entries,state,id){
    for(const entry of restoreArchive(entries).reverse()){
      if(entry.id===id || entry.session.order!==state.order)continue;
      const previous=restore(entry.session);
      if(comparable(state,previous))return previous;
    }
    return null;
  }
  return Object.freeze({version,legacyVersion,upgradedVersion,equipmentVersion,balancedVersion,economyVersion,fundedVersion,usesCalibration,prices,processingQuote,availableForActions,equipment,endpointStatus,sameConditions,acceptsReference,estimateWarning,orderBounds,freshMeasurement,finalInspection,orders,create,createFunded,orderEvent,environmentStatus,settings,orderSpec,createGrowth,manualTuning,openingControls,controlPlan,estimate,recommendation,elapsed,quality,summary,lotRows,storedRows,freeSlot,inspectionDone,transition,restore,resume,serialize,visibleRows,actions,clues,comparison,restoreArchive,archiveSettlement,previousAttempt});
});
