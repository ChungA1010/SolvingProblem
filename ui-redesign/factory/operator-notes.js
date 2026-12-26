/* The notebook explains existing rules. It never creates an action or a payment. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(require('./game-model.js'),require('./customer-story.js'));
  else root.CMPNotes=build(root.CMPFactory,root.CMPCustomers);
})(globalThis,function(game,story){
  'use strict';
  const tools={
    pad:['고효율 연마 패드','자동 적용','같은 시간에 더 깎여요. 새 주문에서 목표 시간부터 다시 확인해요.'],
    care:['정밀 컨디셔너','자동 적용','장당 컨디셔너 사용량이 더 천천히 늘어요. 교체는 상세 보기에서 해요.'],
    metrology:['계측 보조 모듈','측정기로 드래그','측정 전용 1회를 먼저 써요. 측정비 5 P는 그대로예요.'],
    endpoint:['종점 감지기','측정 후 자동 정지','새 장을 재고 상세 보기에서 ‘보정 유효 시 자동 정지’를 확인해요. 설정 시간 안에서 작동해요.']
  };
  const tasks={
    landing:'초록 띠에서 헤드 감속',pressure:'목표 띠에 압력 유지',slurry:'눈금에 맞춰 슬러리 공급',
    condition:'표시된 패드 구간 손질',surface:'돌출부부터 다듬고 마감',rinse:'남은 슬러리 씻기',endpoint:'하강이 이어질 때 정지'
  };
  const tips={
    duration:'시간을 늘리면 더 깎여요. 설정 시간은 비용에도 반영돼요.',
    pressure:'압력을 높이면 목표까지 짧아져도 압력 비용은 늘 수 있어요.',
    wafer_rotation_pct:'Wafer 회전을 바꾼 뒤 목표 시간을 다시 맞춰요.',
    stage_rotation_pct:'Stage 회전을 높이면 목표 시간과 회전 비용이 함께 바뀔 수 있어요.',
    slurry_c_pct:'유량이 높을수록 비용이 빠르게 늘어요. 시간을 함께 비교해요.'
  };
  function offer(s){
    const rule=story.specialOrder(s);
    if(!rule)return null;
    if(rule.kind==='rush')return '긴급 · 규격품 3장, 각각 실제 '+rule.limit+'초 이내. 미니게임을 푸는 시간은 제외해요.';
    if(rule.kind==='budget')return '저비용 · 규격품 3장, 장당 '+rule.limit+' P 이하. B등급이라면 기본 견적 '+(rule.limit-5)+' P까지예요.';
    return '정밀 · '+rule.duration+'초로 설정한 규격품 3장의 최대·최소 차이 '+rule.limit+' nm 이내.';
  }
  function brief(s,task,run){
    const c=story.contract(s.order,s),rule=story.specialOrder(s);
    let request=game.orderSpec(s).target+' nm';
    if(rule?.kind==='rush')request='긴급 '+run.duration+'초 설정 · 실제 ≤ '+rule.limit+'초';
    if(rule?.kind==='precision')request='정밀 '+rule.duration+'초 · 편차 ≤ '+rule.limit+' nm';
    if(rule?.kind==='budget'){
      const fee=game.processingQuote(s,run.input,run.duration).total;
      request='견적 '+fee+' / '+rule.limit+' P · B +5 P';
    }
    if(!rule&&!s.growthContext?.final&&c.metric==='cost')request='측정·정비만 ≤ '+c.limit+' P';
    if(!rule&&!s.growthContext?.final&&c.metric==='time')request='6장 합계 ≤ '+c.limit+'초';
    if(s.growthContext?.final)request='최종 조건 재측정 · 규격품 4장';
    return [c.profile.name,request,tasks[task]].join(' · ');
  }
  function preview(s,input,seconds){
    const rate=game.estimate(s,input);
    return {nm:rate*seconds/60,seconds:Math.round(game.orderSpec(s).target*60/rate),
      fee:game.processingQuote(s,input,seconds).total};
  }
  function change(s,input,seconds){
    const last=s.rows.at(-1),base=last||game.openingControls(s);
    return {from:last?'W'+last.number:'시작',before:preview(s,base.input,base.duration),after:preview(s,input,seconds)};
  }
  function review(sessions){
    const rows=sessions.flatMap(s=>s.rows);
    const actions=sessions.flatMap(s=>s.events);
    const scans=actions.filter(e=>e.type==='measure').length;
    const auto=rows.filter(r=>r.operation?.action==='auto').length;
    const stops=rows.filter(r=>r.endpointStopped).length;
    const stats='가공 '+rows.length+'장 · 측정 '+scans+'회';
    let note='';
    const service=sessions.findLast(s=>s.events.some(e=>e.type==='service'));
    if(auto)note='자동 복구 '+auto+'회에 '+(auto*20)+' P를 썼어요. 복구비도 장당 가공비에 들어가요.';
    else if(service)note=service.servicedSinceMeasure?'교체 후 새 측정이 없었어요. 다음엔 측정 기회를 남겨요.':'교체 뒤 새 장을 측정해 보정 기준을 바꿨어요.';
    else if(stops)note='종점 감지기가 '+stops+'장 일찍 멈췄어요. 가공비는 설정 시간 기준이에요.';
    else {
      for(const s of sessions){
        let n=0,read=0;
        for(const e of s.events){
          if(e.type==='measure')read=e.wafer??n;
          if(e.type!=='run')continue;
          const prev=s.rows[n-1],next=s.rows[n];
          if(n&&read===n&&next&&prev&&prev.duration!==next.duration){
            note=story.contract(s.order,s).profile.name+' 주문에서 W'+n+' 측정 뒤 '+prev.duration+'초 → '+next.duration+'초로 조절했어요.';
            break;
          }
          n++;
        }
        if(note)break;
      }
    }
    if(!note)note=!rows.length?'첫 장부터 가공해 보세요.':!scans?'측정 없이 마쳤어요. 한 장을 재면 다음 예상값이 보정돼요.':'같은 설정도 마모에 따라 달라져요. 뒤쪽 장과 비교해 봐요.';
    return {stats,note};
  }
  return {tools,tasks,tips,offer,brief,preview,change,review};
});
