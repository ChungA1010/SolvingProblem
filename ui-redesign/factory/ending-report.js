/* Read-only ending analysis. Reuse the session replay and its grading rules. */
(function(root,make){
  const api=typeof module==='object'?make(require('./game-model.js'),require('./customer-story.js')):make(root.CMPFactory,root.CMPCustomers);
  if(typeof module==='object')module.exports=api;else root.CMPEndingReport=api;
})(globalThis,function(game,story){
  'use strict';
  function build(orderIds,archive){
    const ids=new Set(orderIds);
    const a={orders:0,total:ids.size,worked:0,shipped:0,good:0,under:0,over:0,
      measuredOrders:0,measures:0,services:0,serviceMisses:0,changes:0,timeOnly:0,
      pressure:0,rotation:0,slurry:0,changedOrders:0,checked:0,processing:0,actions:0,
      misses:{rush:0,budget:0,precision:0},special:{}};
    let absoluteError=0;
    for(const entry of archive){
      if(!ids.has(entry.id))continue;
      const s=game.restore(entry.session);
      if(s?.phase!=='settled')continue;
      ids.delete(entry.id);
      a.orders++;
      const bill=game.summary(s);
      a.processing+=bill.processingCost;
      a.actions+=bill.actionCost;
      a.shipped+=bill.total;
      a.good+=bill.good;
      for(const row of game.lotRows(s)){
        if(row.quality==='under')a.under++;
        if(row.quality==='over')a.over++;
      }
      for(const error of bill.errors)absoluteError+=Math.abs(error);

      const measures=s.events.filter(e=>e.type==='measure').length;
      const services=s.events.filter(e=>e.type==='service').length;
      a.measures+=measures;
      a.services+=services;
      if(s.rows.length)a.worked++;
      if(measures)a.measuredOrders++;
      if(services&&s.rows.some(r=>r.servicesAtRun===services)&&
        !s.rows.some(r=>r.servicesAtRun===services&&r.measured))a.serviceMisses++;

      // Count changes between actual runs in one order, not slider moves or auto-stop times.
      let changed=false;
      for(let i=1;i<s.rows.length;i++){
        const last=s.rows[i-1],next=s.rows[i],x=last.input,y=next.input;
        if(game.sameConditions(x,y)){
          if(last.duration!==next.duration)a.timeOnly++;
          continue;
        }
        changed=true;
        a.changes++;
        if(x.pressure!==y.pressure)a.pressure++;
        if(x.wafer_rotation_pct!==y.wafer_rotation_pct||x.stage_rotation_pct!==y.stage_rotation_pct)a.rotation++;
        if(x.slurry_c_pct!==y.slurry_c_pct)a.slurry++;
      }
      if(changed){
        a.changedOrders++;
        if(game.freshMeasurement(s))a.checked++;
      }
      const rule=story.specialOrder(s);
      if(rule){
        const result=story.evaluation(s);
        const item=a.special[rule.kind]??={name:rule.name,orders:0,earned:0,short:0};
        item.orders++;
        if(result.achieved)item.earned++;
        else if(!result.qualityMet)item.short++;
        else a.misses[rule.kind]++;
      }
    }
    a.meanError=a.shipped?absoluteError/a.shipped:null;
    a.unitCost=a.good?(a.processing+a.actions)/a.good:null;
    a.reviews=reviews(a);
    return a;
  }

  // These are practice suggestions from observable decisions, never quiz error estimates.
  function reviews(a){
    if(!a.orders)return [];
    const items=[];
    function add(id,title,reason){items.push({id,title,reason});}
    const missed=a.changedOrders-a.checked;
    if(missed)add('measure','측정과 보정',`조건을 바꾼 뒤 최종 조건의 측정 기록이 없는 주문이 ${missed}건이에요. 새 조건에서 깎은 장을 재 보세요.`);
    else if(a.worked>a.measuredOrders)add('measure','측정과 보정',`가공 후 측정을 생략한 주문이 ${a.worked-a.measuredOrders}건이에요. 첫 장의 오차를 다음 장의 시간에 반영해 보세요.`);
    if(a.serviceMisses)add('condition','패드 컨디셔닝',`정비 후 새로 깎은 장을 재지 않은 주문이 ${a.serviceMisses}건이에요. 정비 전후의 제거율을 비교해 보세요.`);
    if(a.misses.budget)add('slurry','슬러리 공급',`규격은 맞췄지만 비용 목표를 놓친 주문이 ${a.misses.budget}건이에요. 유량을 바꿔 가공비를 비교해 보세요.`);
    if(a.misses.rush)add('rotation','상대 운동',`긴급 주문 ${a.misses.rush}건에서 시간 목표를 놓쳤어요. 회전을 바꾸며 예상 제거량을 비교해 보세요.`);
    if(a.misses.precision)add('pressure','접촉 압력',`정밀 주문 ${a.misses.precision}건에서 세 장을 한 세트로 맞추지 못했어요. 시간을 고정하고 압력을 조절해 보세요.`);
    if(a.over)add('endpoint','종점 검출',`목표 범위보다 많이 깎인 장이 ${a.over}장이에요. 연마를 멈추는 신호를 다시 살펴보세요.`);
    if(a.under&&!items.some(item=>item.id==='measure'))add('measure','측정과 보정',`목표 범위보다 덜 깎인 장이 ${a.under}장이에요. 측정한 제거율과 연마 시간의 관계를 확인해 보세요.`);
    if(!items.length){
      if(!a.worked)add('overview','CMP 한눈에','첫 가공 전에 웨이퍼와 패드가 어떻게 만나는지 살펴보세요.');
      else if(!a.changes)add('pressure','접촉 압력','주문 안에서 공정 조건을 유지했어요. 다음에는 시간을 고정하고 압력만 바꿔 보세요.');
      else add('rotation','상대 운동','다음 실험에서는 두 회전값 중 하나만 바꾸며 예상 제거량을 비교해 보세요.');
    }
    return items.slice(0,2);
  }
  return Object.freeze({build});
});
