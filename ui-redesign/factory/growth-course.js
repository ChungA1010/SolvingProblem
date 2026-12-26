/* Versioned seven-day teaching campaign. Money comes only from the replayed ledger. */
(function(root,make){const api=make(typeof module==='object'?require('./three-day-course.js'):root.CMPThreeDays,typeof module==='object'?require('./game-model.js'):root.CMPFactory,typeof module==='object'?require('./campaign-model.js'):root.CMPCampaign,typeof module==='object'?require('./microgame-arcade.js'):root.CMPArcade);if(typeof module==='object')module.exports=api;else root.CMPGrowthCourse=api;})(globalThis,function(base,game,campaign,arcade){
  'use strict';
  const target=4000;
  const legacySchedule=[0,8,1,7,9,2,1,7,4,8,1,9,3,4,7,9,3,4];
  // New workshops: each day has distinct customers, including either selectable commission.
  // Day 3 slot 3 is the teacher by explicit user choice; v1 journals keep the old order.
  const schedule=[0,8,1,7,9,2,1,7,11,5,6,8,3,12,11,9,5,4,6,12,2];
  const days=[...base.days,
    {title:'새 장비, 새 기준',focus:'장비 교체 뒤 시간과 측정 다시 확인'},
    {title:'정밀도와 비용',focus:'측정 시점과 유효한 종점 보정'},
    {title:'주문을 선택하는 공방',focus:'가공 시간과 정밀 요구 비교'},
    {title:'내 이름으로 납품하기',focus:'성장 실적과 학습을 갖추고 최종 의뢰'}];
  const meta=day=>days[Math.min(6,Math.max(0,day-1))];
  function create(){return {version:2,scheduleVersion:2,offset:0,answers:[],evidence:{},unlockedAt:null,finalPassed:false,endingFrame:0,finished:false,choice:null};}
  function restore(raw){
    const p=create();if(raw?.version!==2)return p;
    p.scheduleVersion=raw.scheduleVersion===2?2:1;
    p.answers=base.questions.map(q=>q.id).filter(id=>raw.answers?.includes(id));
    for(const key of ['time','remeasure']){const proof=raw.evidence?.[key];if(proof&&typeof proof.runId==='string'&&/^[\w-]{1,100}$/.test(proof.runId)&&Number.isInteger(proof.wafer)&&proof.wafer>=1&&proof.wafer<=6)p.evidence[key]={runId:proof.runId,wafer:proof.wafer};}
    p.unlockedAt=Number.isSafeInteger(raw.unlockedAt)&&raw.unlockedAt>=20&&raw.unlockedAt%3===2?raw.unlockedAt:null;
    p.endingFrame=Number.isInteger(raw.endingFrame)?Math.min(3,Math.max(0,raw.endingFrame)):0;
    p.finished=raw.finished===true;
    if(raw.choice&&Number.isSafeInteger(raw.choice.sequence)&&choices(raw.choice.sequence,p).includes(raw.choice.order))p.choice={...raw.choice};
    return p;
  }
  function required(day){return base.required(Math.min(day,3));}
  const pending=(p,day)=>base.pending(p,Math.min(day,3));
  const learned=(p,learning)=>base.canFinish(p,learning)&&!!p.evidence.time&&!!p.evidence.remeasure;
  const slotFor=sequence=>sequence<15?sequence:15+(sequence-15)%6;
  function choices(sequence,p=create()){
    if(p.scheduleVersion!==2){
      if(sequence>=15&&sequence%3===0)return [9,3];
      return [legacySchedule[sequence]??[8,3,4][sequence%3]];
    }
    // Repeat day 6/7 patterns after the first week; final-order substitution stays in assignment.
    const index=slotFor(sequence);
    if(index===15)return [9,12];
    if(index===18)return [6,3];
    return [schedule[index]];
  }
  function assignment(p,sequence){
    const final=p.unlockedAt!==null&&sequence>=20&&sequence%3===2;
    const options=choices(sequence,p);
    const order=final?10:p.choice?.sequence===sequence&&options.includes(p.choice.order)?p.choice.order:options[0];
    // These are variants of the scheduled visits, not extra customers or paid runs.
    const special=p.scheduleVersion===2&&!final&&[4,6,9,13,15,17,18].includes(slotFor(sequence));
    return {order,context:{version:2,sequence,final,tuningVersion:3,slurryCostVersion:2,
      ...(special?{commissionVersion:[1,4].includes(order)?2:1}:{})}};
  }
  function position(p,credited,currentSettled=false){
    const index=Math.max(0,credited-(currentSettled?1:0));
    return {index,day:Math.floor(index/3)+1,slot:index%3+1,settled:credited,final:p.finalPassed,next:p.finalPassed?null:assignment(p,credited).order};
  }
  function practical(session){
    let n=0,measured=null,services=0,lastInput=null,changedRun=0;const result={};
    for(const event of session.events){
      if(event.type==='service')services++;
      if(event.type==='run'){
        const row=session.rows[n++];
        if(lastInput&&!game.sameConditions(lastInput,row.input))changedRun=n;
        if(measured&&measured.row.number>=changedRun&&measured.services===services&&game.sameConditions(measured.row.input,row.input)){
          const source=measured.row,error=source.error,{target,tolerance}=game.orderSpec(session);
          const duration=game.elapsed(source),chosen=row.duration;
          // Judge the plan from the PAID measurement, never the next wafer's hidden result.
          // Both errors are percent. A useful one-second adjustment counts; overshooting does not.
          const projected=source.rate*chosen/60;
          const projectedError=100*(projected/target-1);
          const improves=Number.isFinite(projectedError)&&Math.abs(projectedError)+1e-7<Math.abs(error);
          // An already-good measurement may be retained (rounding an automatic stop to whole seconds).
          const retainsGood=source.quality==='good'&&game.quality(projected,{target,tolerance})==='good'&&Math.abs(chosen-duration)<=1;
          const correct=improves||retainsGood;
          // A restart wafer does not represent the following normal run.
          if(correct&&!source.restart)result.time=n;
        }
        lastInput=row.input;
      }
      if(event.type==='measure'){
        const row=session.rows[(event.wafer??n)-1];
        if(!row)continue;
        if(game.acceptsReference(row,measured?.row.number,services)){
          measured={row,services};
          if((services>0||changedRun>0)&&row.number>=changedRun)result.remeasure=row.number;
        }
      }
    }
    return result;
  }
  const freshMeasurement=game.freshMeasurement;
  function finalResult(session){
    const {good,measured,eligible,message}=game.finalInspection(session);
    return {good,measured,passed:session.phase==='settled'&&eligible,message};
  }
  function reconcile(previous,growth,learning,session,runId){
    const p=JSON.parse(JSON.stringify(previous));
    if(session.growthContext){for(const [key,wafer]of Object.entries(practical(session)))if(!p.evidence[key])p.evidence[key]={runId,wafer};}
    if(p.unlockedAt!==null){
      const settled=growth.operating.filter(r=>r.settled);
      const prefix=settled.slice(0,p.unlockedAt).reduce((n,r)=>n+r.revenue-r.cost,0);
      if(p.unlockedAt>settled.length||prefix<target||!learned(p,learning))p.unlockedAt=null;
    }
    const sequence=growth.credited.length;
    if(p.unlockedAt===null&&sequence>=20&&sequence%3===2&&campaign.profit(growth)>=target&&learned(p,learning))p.unlockedAt=sequence;
    const credited=growth.operating.find(r=>r.id===runId&&r.settled);
    p.finalPassed=p.unlockedAt!==null&&learned(p,learning)&&!!credited&&finalResult(session).passed&&credited.cost===game.summary(session).spent&&credited.revenue===game.summary(session).revenue;
    if(!p.finalPassed){p.finished=false;p.endingFrame=0;}
    return p;
  }
  function deck(session,previous){
    // Keep the existing shuffled seven-game bag, including its pending game on reload.
    // First-time concept gates run separately; no day/wafer forces a particular game.
    return arcade.restore(previous,false,0);
  }
  // The money gate is evaluated BEFORE the third visitor, not at day close.
  function profitPace(earnings,settled){
    if(earnings>=target)return '';
    const gate=20+3*Math.max(0,Math.ceil((settled+1-20)/3));
    const left=gate-settled,short=target-earnings,mean=Math.ceil(short/left);
    const reference=mean>550?'7일 이후에도 영업을 이어갈 수 있어요.':
      (1+Math.floor(gate/3))+'일차 심사까지 '+left+'건 · 건당 평균 순이익 '+mean+' P 필요';
    return '목표까지 '+short.toLocaleString('ko-KR')+' P · '+reference;
  }
  function status(p,growth,learning,session){
    const earnings=campaign.profit(growth),checks=[['개념 확인',base.required(3).every(id=>learning.completed.includes(id))],['적용 확인',!base.pending(p,3).length],['측정 후 시간 조절·유지',!!p.evidence.time],['조건 변경·정비 후 측정',!!p.evidence.remeasure]];
    const shift=position(p,growth.credited.length,session.phase==='settled');
    const hint=!p.evidence.time?'한 장을 측정한 뒤 압력·회전·유량을 유지하고, 측정값으로 계산한 다음 장의 예상 제거량이 목표에 더 가까워지도록 시간을 조절해요. 이미 규격 안이면 시간을 유지해도 돼요.':!p.evidence.remeasure?'정비하거나 압력·회전·유량을 바꾼 뒤 새로 가공한 장을 측정해 보세요.':earnings<target?'규격에 맞는 납품을 이어가며 영업이익을 쌓아 보세요.':shift.day<7?'성장 목표를 채웠어요. 7일차부터 마지막 의뢰가 열려요.':'학습 확인을 마치면 세 번째 손님이 마지막 의뢰를 맡겨요.';
    return {earnings,checks,hint:session.growthContext?.final?'최종 의뢰 · 6장 중 4장 이상과 유효한 측정 근거가 필요해요.':p.unlockedAt!==null?'최종 의뢰 해금 · 매일 세 번째 손님으로 찾아와요.':hint};
  }
  function assistance(p,growth,session){
    const day=position(p,growth.credited.length,session.phase==='settled').day;
    const failures=p.unlockedAt===null?0:growth.operating.filter((r,i)=>r.settled&&i>=p.unlockedAt&&i%3===2).length;
    const struggling=growth.operating.some(r=>r.settled&&r.processed>0&&r.good<3);
    return {available:!p.finalPassed&&(struggling||day>=10||failures>=2),failures};
  }
  return Object.freeze({target,days,meta,create,restore,assignment,choices,position,required,pending,learned,practical,freshMeasurement,finalResult,reconcile,deck,status,profitPace,assistance,questions:base.questions,correct:base.correct,answer:base.answer,canFinish:(p,l)=>p.finalPassed&&learned(p,l)});
});
