const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const campaign=require('../campaign-model.js');
const course=require('../growth-course.js');
const {simulate}=require('./helpers/growth-playthrough.cjs');

function inspect(levels,steps,{legacy=false}={}){
  let s=legacy?game.createFunded(9,levels,1500):game.createGrowth(9,levels,1500,course.assignment(course.create(),15).context);
  function act(type,fields){s=game.transition(s,{type,...fields});}
  for(const {seconds=155,measure=false,discard=false,auto=true,settings={}} of steps){
    act('run',{input:game.settings(settings),duration:seconds,endpointEnabled:auto});
    if(measure)act('measure');
    act(discard?'discard':'advance',{keepOpen:true});
  }
  act('finishLot');
  if(game.lotRows(s).length)act('inspect',{count:game.lotRows(s).length});
  return s;
}
const report=s=>campaign.equipmentImpact([s]);

test('종점 감지 활성과 조기 정지를 구별하고 폐기한 장의 실제 단축 시간도 포함한다',()=>{
  const s=inspect({endpoint:1},[{measure:true},{seconds:30},{discard:true},{auto:false}]);
  const stopped=s.rows[2];
  assert.ok(stopped.endpointStopped);
  assert.deepEqual(report(s).endpoint,{
    level:1,processed:4,enabled:2,stops:1,savedSeconds:Number((stopped.duration-stopped.actualDuration).toFixed(1))
  });
  const off=inspect({endpoint:1},[{measure:true},{auto:false}]);
  assert.equal(report(off).endpoint.stops,0);
  assert.equal(report(off).endpoint.savedSeconds,0);
});

test('패드 교체 전후는 입력·마모가 같은 장을 이전 단계로 다시 돌린 평균과 일치한다',()=>{
  const steps=[{seconds:110,measure:true},{settings:{slurry_c_pct:125}},{discard:true},{settings:{pressure:254},seconds:40}];
  const mean=s=>game.lotRows(s).reduce((n,row)=>n+row.rate,0)/3;
  for(const level of [1,2]){
    const previous=inspect({pad:level-1,care:1},steps),now=inspect({pad:level,care:1},steps);
    const [pad]=report(now).pad;
    assert.equal(pad.count,3);
    assert.ok(Math.abs(pad.before-mean(previous))<1e-9);
    assert.equal(pad.after,mean(now));
    assert.equal(pad.percent.toFixed(1),level===1?'10.0':'9.1');
  }
});

test('검사 전에는 효과를 공개하지 않고 전부 폐기했을 때도 제거율을 노출하지 않는다',()=>{
  const s=inspect({pad:1,endpoint:1,metrology:1},[{discard:true}]);
  assert.equal(report(s).pad[0].before,null);
  assert.equal(report(s).pad[0].after,null);
  const uninspected=inspect({pad:1,endpoint:1,metrology:1},[{}]);
  uninspected.inspected=0;
  assert.deepEqual(report(uninspected),{pad:[],metrology:null,endpoint:null});
  assert.deepEqual(report(inspect({},[])),report(uninspected));
});

test('계측 모듈은 장수가 아닌 주문별로 한 번 지급하며 측정 전용 사용분만 센다',()=>{
  const equipped={metrology:1};
  const one=inspect(equipped,[{measure:true}]),three=inspect(equipped,Array(3).fill({measure:true}));
  const unused=inspect(equipped,[{}]),empty=inspect(equipped,[]);
  assert.deepEqual(campaign.equipmentImpact([one,three,unused,empty]).metrology,{granted:4,used:2});
  assert.equal(game.summary(three).actionCost,15);
  assert.equal(report(inspect({pad:1},[{measure:true}],{legacy:true})).metrology,null);
});

test('마감일 당일의 정산 건만 합산하고 신규 구매·중복·누락 기록은 소급 적용하지 않는다',()=>{
  const p=simulate({count:15,purchases:{1:['pad'],3:['metrology'],4:['endpoint'],5:['pad']}});
  const before=JSON.stringify(p.save());
  const day=campaign.dailyEquipmentImpact(p.growth,5,p.completed);
  assert.equal(p.growth.levels.pad,2);
  assert.equal(day.pad[0].level,1);
  assert.equal(day.pad[0].count,18);
  assert.equal(day.endpoint.processed,18);
  assert.deepEqual(day.metrology,{granted:3,used:3});
  assert.equal(day.missing,0);
  assert.equal(campaign.dailyEquipmentImpact(p.growth,4,p.completed).endpoint,null);
  const partial=campaign.dailyEquipmentImpact(p.growth,5,[...p.completed.slice(0,-1),p.completed.at(-2)]);
  assert.equal(partial.missing,1);
  assert.equal(partial.endpoint.processed,12);
  assert.equal(JSON.stringify(p.save()),before);
});

test('납품과 새로고침 후에도 효과·잔액·이벤트가 같다',()=>{
  const s=inspect({pad:2,metrology:1,endpoint:1},[{seconds:108,measure:true},{},{measure:true},{},{measure:true}]);
  const initial=report(s),shipped=game.transition(s,{type:'ship'}),raw=game.serialize(shipped);
  assert.equal(initial.endpoint.stops,4);
  assert.equal(initial.endpoint.savedSeconds,189.6);
  assert.deepEqual(report(game.restore(raw)),initial);
  assert.equal(game.serialize(shipped),raw);
  assert.equal(shipped.wallet,s.wallet+game.summary(s).revenue);
});
