'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const course=require('../growth-course.js');
const upgrades=require('../factory-upgrades.js');
const campaign=require('../campaign-model.js');
const guide=require('../game-guidance.js');
const story=require('../customer-story.js');
const report=require('../ending-report.js');
const {simulate}=require('./helpers/growth-playthrough.cjs');

const high=game.settings({pressure:270,wafer_rotation_pct:150,stage_rotation_pct:150,slurry_c_pct:150});
function start(sequence,gear={}){
  const a=course.assignment(course.create(),sequence);
  return game.createGrowth(a.order,gear,1000,a.context);
}
test('잔액이 충분한 공방에서 누적 비용 200 P인 주문을 이어서 6장 납품할 수 있다',()=>{
  const p=simulate({count:4});p.setup();p.act('service');
  for(let i=0;i<5;i++){p.act('run',{input:high,duration:230});p.act('advance',{keepOpen:true});}
  const save=p.save(),id=save.runId;
  let s=game.restore(save.session),wallet=upgrades.restore(save.workshop);
  assert.equal(game.summary(s).spent,200);
  const act=event=>{s=game.transition(s,event);wallet=campaign.sync(wallet,id,s);};
  act({type:'run',input:game.settings(),duration:130});
  act({type:'advance'});act({type:'inspect',count:6});act({type:'ship'});
  assert.equal(game.summary(s).spent,215);
  assert.equal(wallet.balance,s.initialWallet-215+game.summary(s).revenue);
  assert.deepEqual(upgrades.restore(upgrades.serialize(wallet)),wallet);
  assert.deepEqual(campaign.sync(wallet,id,s),wallet);
});

test('최고 비용과 추가 측정까지 원장에 반영하고 실제 잔액 초과 및 비용 역행은 막는다',()=>{
  const p=simulate({count:12,purchases:{3:['metrology']}});
  p.setup();
  for(let i=0;i<6;i++){
    if(i<2)p.act('service');
    p.act('run',{input:high,duration:240});
    if(!i)p.act('measure');
    p.act('advance',{keepOpen:true});
  }
  const save=p.save(),wallet=upgrades.restore(save.workshop);
  assert.equal(game.summary(game.restore(save.session)).spent,275);
  const entry={type:'operating',id:save.runId,settled:false,revenue:0};
  for(const cost of [274,275+wallet.balance+1,275.5,-1])assert.throws(()=>upgrades.transition(wallet,{...entry,cost}));
});

test('설정 비교는 미측정 품질을 읽지 않고 동일한 보정 기준과 현재 견적을 사용한다',()=>{
  let s=start(4);
  const opening=game.openingControls(s);
  assert.deepEqual(guide.planComparison(s,opening.input,opening.duration).changes,[]);
  s=game.transition(s,{type:'run',input:high,duration:230});
  s=game.transition(s,{type:'discard'});
  const input=game.settings(),result=guide.planComparison(s,input,130);
  assert.equal(result.reference,'W1 설정');
  assert.equal(result.changes.length,5);
  assert.equal(result.before.removal,game.estimate(s,high)*230/60);
  assert.equal(result.after.fee,game.processingQuote(s,input,130).total);
  Object.assign(s.rows[0],{removed:999,rate:0,error:999,quality:'over'});
  assert.deepEqual(guide.planComparison(s,input,130),result);
});

test('폐기한 장의 자동 정지는 장비 효과와 결과 해설 모두에 포함하고 제거량은 공개하지 않는다',()=>{
  let s=start(13,{endpoint:1,pad:1});
  const act=(type,fields)=>s=game.transition(s,{type,...fields});
  act('run',{input:game.settings(),duration:130});act('measure');act('advance');
  act('run',{input:game.settings(),duration:180});act('discard');
  act('finishLot');act('inspect',{count:1});
  assert.equal(campaign.equipmentImpact([s]).endpoint.stops,1);
  assert.match(guide.debrief(s)[0].text,/자동 정지 1회.*폐기분 1회/);
  assert.equal(game.visibleRows(s)[1].removed,null);
  assert.equal(campaign.equipmentImpact([s]).pad[0].count,1);
});

test('엔딩에서 특별 주문의 규격품 부족과 추가 목표 미달을 구분하고 중복 없이 집계한다',()=>{
  const p=simulate(),data=report.build(p.growth.credited,p.completed);
  const result=p.completed.map(e=>game.restore(e.session)).filter(s=>story.specialOrder(s)).map(s=>story.evaluation(s));
  assert.equal(result.length,7);
  for(const kind of ['rush','budget','precision']){
    const rows=result.filter(r=>r.metric===kind),part=data.special[kind];
    assert.equal(part.orders,rows.length);
    assert.equal(part.earned,rows.filter(r=>r.achieved).length);
    assert.equal(part.short,rows.filter(r=>!r.qualityMet).length);
    assert.equal(part.earned+part.short+data.misses[kind],part.orders);
  }
  assert.deepEqual(report.build([],[]).special,{});
});
