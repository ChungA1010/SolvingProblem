/* Voluntary workshop rules for the growth campaign. No signal or score enters CMP. */
(function(root,build){
  const api=build();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CMPOperationRisk=api;
})(globalThis,function(){
  'use strict';
  // Prices and danger thresholds are fictional game values.
  const faults={
    landing:['헤드 정렬 불량','헤드 재정렬',10],
    pressure:['압력 유지 실패','압력 재조절',5],
    slurry:['슬러리 공급 불안정','슬러리 재공급',15],
    rinse:['세정 후 잔여물 발견','다시 세정',10],
    rotation:['회전 동기화 실패','회전 재설정',10],
    condition:['패드에 마모 구간이 남았어요','패드 추가 손질',10],
    surface:['표면 검사 미달','표면 재작업',15],
    endpoint:['종점 정지 실패','종점 재검출',10]
  };
  const dayOf=s=>s.growthContext?1+Math.floor(s.growthContext.sequence/3):0;
  function policy(s,kind){
    if(!Object.hasOwn(faults,kind))throw Error('조작 종목을 확인하세요.');
    const day=dayOf(s);
    const [fault,repair,price]=faults[kind];
    return {day,fault,repair,price,automatic:20,
      free:day===1||((day===2||day===3)&&!s.rows.some(row=>row.operation?.retries>0)),
      single:day>=4,
      over:day>=7?8:day===6?10:Infinity,
      late:day>=7?1.2:day===6?1.5:Infinity};
  }
  // Persist only the operator's choices, never a client-provided fee.
  function resolve(s,base,op){
    const {kind,action,retries,score,assisted}=op;
    const p=policy(s,kind);
    if(p.day<2||!Number.isInteger(retries)||retries<0||retries>(p.single?1:100)||
       !['pass','manual','auto','scrap','lost','critical'].includes(action))
      throw Error('복구 기록을 확인하세요.');
    const passed=action==='pass'||action==='manual';
    if(passed&&(!Number.isInteger(score)||score<0||score>100||typeof assisted!=='boolean'||(action==='manual')!==(retries>0)))
      throw Error('조작 통과 기록을 확인하세요.');
    if(action==='critical'&&(p.day<6||!['surface','endpoint'].includes(kind)))throw Error('긴급 정지 기록을 확인하세요.');
    if((action==='lost'&&(!p.single||!retries))||(p.single&&retries&&['scrap','auto'].includes(action)))
      throw Error('복구 기회를 확인하세요.');
    const discarded=['lost','critical','scrap'].includes(action);
    // New single-attempt repairs only pay a 5 P parts fee on success.
    // The original invoice is still replayed for every unversioned action.
    const price=op.repairVersion===2&&p.single&&action==='manual'?5:p.price;
    const repair=Math.max(0,retries-Number(p.free))*price+(action==='auto'?p.automatic:0);
    const grade=action!=='pass'?0:score>=95&&!assisted?-3:score>=85?0:score>=70?5:10;
    // A poor pass must not strand a wafer that was affordable before play.
    const delta=repair+Math.min(grade,Math.max(0,s.wallet-base));
    return {discarded,delta,fee:base+delta};
  }
  function critical(policy,kind,r){
    return policy.day>=6 && r.phase!=='success' && (
      (kind==='surface'&&r.over>=policy.over) ||
      (kind==='endpoint'&&r.elapsed-r.decisionAt>=policy.late-1e-8)
    );
  }
  function totals(sessions){
    let accidents=0,scrap=0,lost=0,extra=0,saved=0;
    for(const s of sessions)for(const row of s.rows){
      if(!row.operation)continue;
      const {action}=row.operation;
      if(action!=='pass')accidents++;
      if(['scrap','lost','critical'].includes(action)){
        scrap++;
        lost+=row.processingFee;
      }else if(row.operationDelta>0)extra+=row.operationDelta;
      else saved-=row.operationDelta;
    }
    return {accidents,scrap,lost,extra,saved};
  }
  function report(sessions){
    const {accidents,scrap,lost,extra,saved}=totals(sessions);
    return [accidents&&'사고 '+accidents+'장',scrap&&'폐기 '+scrap+'장 (−'+lost+' P)',
      extra&&'추가 비용 −'+extra+' P',saved&&'절약 +'+saved+' P'].filter(Boolean).join(' · ');
  }
  return {dayOf,policy,resolve,critical,totals,report};
});
