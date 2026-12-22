const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const course=require('../growth-course.js');
const report=require('../ending-report.js');
const concepts=require('../concept-learning.js');
const {simulate}=require('./helpers/growth-playthrough.cjs');

function session(steps,{sequence=4,legacy=false,devices={}}={}){
  const a=course.assignment(course.create(),sequence);
  let s=legacy?game.createFunded(a.order,{},1000):game.createGrowth(a.order,devices,1000,a.context);
  const act=(type,fields={})=>s=game.transition(s,{type,...fields});
  for(const step of steps){
    if(step.service){act('service');continue;}
    if(step.recall){act('measure',{wafer:step.recall});act('rackReturn',{wafer:step.recall});continue;}
    if(step.review){act('rackReview',{wafer:step.review});act('rackReturn',{wafer:step.review});continue;}
    const input=game.settings(step.input);
    act('run',{input,duration:step.time??game.recommendation(s,input)});
    if(step.measure)act('measure');
    act(step.discard?'discard':'advance',{keepOpen:true});
  }
  act('finishLot');
  if(game.lotRows(s).length)act('inspect',{count:game.lotRows(s).length});
  act('ship');
  return s;
}
const record=(id,s)=>({id,session:JSON.parse(game.serialize(s))});
const build=(...sessions)=>report.build(sessions.map((_,i)=>String(i)),sessions.map((s,i)=>record(String(i),s)));

test('목표 오차는 납품 장별 절댓값으로 계산하고 폐기한 장의 비용은 남긴다',()=>{
  const a=session([{time:50},{time:200},{time:230,discard:true}]);
  const b=session([{time:119,measure:true},{time:135},{time:130}]);
  const result=build(a,b),lot=[...a.rows.slice(0,2),...b.rows];
  assert.equal(result.shipped,5);
  assert.equal(result.good+result.under+result.over,5);
  assert.ok(result.under>0&&result.over>0&&result.good>0);
  assert.ok(Math.abs(result.meanError-lot.reduce((n,r)=>n+Math.abs(r.error),0)/5)<1e-8);
  assert.equal(result.processing,[...a.rows,...b.rows].reduce((n,r)=>n+r.processingFee,0));
  assert.equal(result.actions,5);
  assert.equal(result.unitCost,(game.summary(a).spent+game.summary(b).spent)/result.good);
});

test('시간과 공정 조건 변경을 나눠 집계하고 여러 변수 동시 변경을 한 번으로 센다',()=>{
  const input={pressure:263,wafer_rotation_pct:95,stage_rotation_pct:102,slurry_c_pct:91};
  const s=session([{time:120,measure:true},{time:123},{time:150,input,measure:true},{time:150,input}]);
  const r=build(s,session([{time:173}]));
  assert.deepEqual([r.timeOnly,r.changes,r.pressure,r.rotation,r.slurry],[1,1,1,1,1]);
  assert.deepEqual([r.changedOrders,r.checked],[1,1]);
  const sensor=session([{time:180,measure:true},{time:180}],{devices:{endpoint:1}});
  assert.ok(sensor.rows[1].endpointStopped);
  assert.equal(build(sensor).timeOnly,0);
});

test('A→B→A 뒤 예전 장을 꺼내 재거나 값을 다시 열어도 새 조건의 측정으로 올리지 않는다',()=>{
  const steps=[{time:120},{input:{pressure:262}},{time:120}];
  const older=build(session([...steps,{recall:1},{review:1}]));
  assert.equal(older.measures,1);
  assert.equal(older.checked,0);
  assert.equal(older.reviews[0].id,'measure');
  assert.equal(build(session([...steps,{recall:3}])).checked,1);
});

test('정비 뒤에는 정비 후 가공한 장만 새 측정 근거로 사용한다',()=>{
  const older=build(session([{}, {service:true},{}, {recall:1}]));
  assert.equal(older.services,1);
  assert.equal(older.serviceMisses,1);
  assert.ok(older.reviews.some(r=>r.id==='condition'));
  const newer=build(session([{}, {service:true},{measure:true}]));
  assert.equal(newer.serviceMisses,0);
});

test('미가공·전량 폐기·규격품 0장과 3일 기록에서 비율 분모가 없으면 값을 만들지 않는다',()=>{
  const empty=build(session([],{legacy:true}));
  assert.equal(empty.meanError,null);
  assert.equal(empty.unitCost,null);
  assert.equal(empty.reviews[0].id,'overview');
  const discarded=build(session([{discard:true}]));
  assert.equal(discarded.meanError,null);
  assert.equal(discarded.unitCost,null);
  assert.ok(discarded.processing>0);
  const bad=build(session([{time:35}],{legacy:true}));
  assert.equal(bad.unitCost,null);
  assert.ok(bad.meanError>0);
});

test('주문 ID가 맞는 완료 주문만 한 번 집계하며 손상되거나 빠진 기록은 제외한다',()=>{
  const a=record('a',session([{time:100}]));
  const incomplete=record('open',game.createFunded());
  const result=report.build(['a','missing','corrupt','open'],[a,a,{id:'corrupt',session:{}},incomplete,record('extra',session([]))]);
  assert.deepEqual([result.orders,result.total,result.shipped],[1,4,1]);
  assert.deepEqual(report.build(['x'],[]).reviews,[]);
});

test('7일치 분석 및 추천을 반복해도 금액·저장 기록·학습·미니게임 대기열이 유지된다',()=>{
  const p=simulate(),save=p.save(),before=JSON.stringify(save),ids=p.growth.credited;
  const stats=report.build(ids,save.completed);
  assert.equal(stats.orders,21);
  assert.equal(stats.good,p.report.reduce((sum,s)=>sum+s.good,0));
  assert.equal(stats.actions+stats.processing,p.growth.operating.reduce((sum,o)=>sum+o.cost,0));
  assert.equal(stats.reviews.length,2);
  assert.ok(stats.reviews.every(item=>concepts.ids.includes(item.id)));
  assert.equal(new Set(stats.reviews.map(item=>item.id)).size,stats.reviews.length);
  assert.deepEqual(stats,report.build(ids,save.completed));
  assert.equal(JSON.stringify(p.save()),before);
});
