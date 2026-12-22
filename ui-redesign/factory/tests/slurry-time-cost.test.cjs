const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const game=require('../game-model.js'),course=require('../growth-course.js'),story=require('../customer-story.js');

const fresh=(tuningVersion=3,order=0,sequence=0,equipment={})=>
  game.createGrowth(order,equipment,1000,{version:2,sequence,final:false,tuningVersion,...(tuningVersion===3?{slurryCostVersion:2}:{})});

function fillOrder(state,input){
  for(let wafer=1;wafer<=6;wafer++){
    state=game.transition(state,{type:'run',input,duration:game.recommendation(state,input)});
    if(wafer===1||wafer===4)state=game.transition(state,{type:'measure'});
    state=game.transition(state,{type:'advance'});
  }
  state=game.transition(state,{type:'inspect',count:6});
  return game.transition(state,{type:'ship'});
}

function campaignBalance(tuningVersion){
  let wallet=200,profit=0,reached=null;
  const report=[];
  for(let sequence=0;sequence<21;sequence++){
    // Exercise the final template too; learning/ending gates have their own existing tests.
    const assignment=course.assignment({...course.create(),unlockedAt:20},sequence);
    const before=game.createGrowth(assignment.order,{},wallet,{...assignment.context,tuningVersion,slurryCostVersion:tuningVersion===3?2:undefined});
    const state=fillOrder(before,game.openingControls(before).input),sum=game.summary(state);
    profit+=sum.revenue-sum.spent;wallet=state.wallet;
    if(reached===null&&profit>=4000)reached=sequence+1;
    report.push({good:sum.good,removals:state.rows.map(r=>r.removed),profit});
  }
  return {profit,reached,report};
}

test('v3 slurry charges grow with requested time and flow, with integer billing steps',()=>{
  const state=fresh(),input=game.settings();
  const times=[60,120,240].map(seconds=>game.processingQuote(state,input,seconds).slurry);
  const flows=[50,100,150].map(flow=>game.processingQuote(state,game.settings({slurry_c_pct:flow}),120).slurry);
  assert.ok(times[0]<times[1]&&times[1]<times[2]);
  assert.ok(flows[0]<flows[1]&&flows[1]<flows[2]);
  let previous=0;
  for(let seconds=30;seconds<=240;seconds++){
    const quote=game.processingQuote(state,input,seconds);
    assert.ok(quote.slurry>=previous);previous=quote.slurry;
    assert.equal(quote.total,quote.base+quote.time+quote.pressure+quote.rotation+quote.slurry);
  }
});

test('v1, v2 and unversioned orders retain the original quadratic flow charge and replay',()=>{
  for(const version of [undefined,1,2]){
    let state=fresh(version);
    if(version===undefined)state=game.createGrowth(0,{},1000,{version:2,sequence:0,final:false});
    const input=game.settings({slurry_c_pct:150});
    for(const duration of [60,120,240])assert.equal(game.processingQuote(state,input,duration).slurry,3);
    state=game.transition(state,{type:'run',input,duration:120});
    assert.equal(state.rows[0].processingFee,13);
    assert.deepEqual(game.restore(game.serialize(state)),state);
  }
});

test('new assignments use v3 while tolerances and opening controls remain equivalent to v2',()=>{
  for(let sequence=0;sequence<24;sequence++){
    const a=course.assignment(course.create(),sequence);
    assert.equal(a.context.tuningVersion,3);
    const next=game.createGrowth(a.order,{},1000,a.context);
    const old=game.createGrowth(a.order,{},1000,{...a.context,tuningVersion:2,slurryCostVersion:undefined});
    assert.ok(game.manualTuning(next));
    assert.deepEqual(game.orderSpec(next),game.orderSpec(old));
    assert.deepEqual(game.openingControls(next),game.openingControls(old));
  }
});

test('v3 serializes and replays paid costs without new row or journal fields',()=>{
  const state=fillOrder(fresh(),game.settings({slurry_c_pct:125}));
  const saved=game.serialize(state),restored=game.restore(saved);
  assert.equal(restored.growthContext.tuningVersion,3);
  assert.deepEqual(restored,state);
  assert.equal(game.summary(restored).spent,game.summary(state).spent);
  assert.equal(game.serialize(restored),saved);
  const legacy=fillOrder(fresh(2),game.settings({slurry_c_pct:125}));
  assert.deepEqual(Object.keys(state.rows[0]),Object.keys(legacy.rows[0]));
});

test('unsupported tuning versions are rejected on creation and restore',()=>{
  assert.throws(()=>fresh(4),/조건 조절 규칙 버전/);
  const saved=JSON.parse(game.serialize(fresh()));saved.growthContext.tuningVersion=4;
  assert.equal(game.restore(saved),null);
});

test('endpoint early stop still pays the requested-time quote once, without refund',()=>{
  let state=fresh(3,1,2,{endpoint:2});const input=game.settings();
  state=game.transition(state,{type:'run',input,duration:130});
  state=game.transition(state,{type:'measure'});state=game.transition(state,{type:'advance'});
  const balance=state.wallet,quote=game.processingQuote(state,input,240);
  state=game.transition(state,{type:'run',input,duration:240});
  assert.ok(game.elapsed(state.rows[1])<240);
  assert.equal(state.rows[1].processingFee,quote.total);
  assert.equal(balance-state.wallet,quote.total);
  assert.deepEqual(game.restore(game.serialize(state)),state);
});

test('time-budget rendering uses public elapsed time, includes discarded work and clears on non-time orders',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../game.js'),'utf8');
  const render=source.slice(source.indexOf('  function renderTimeBudget('),source.indexOf('  function updateEstimate('));
  assert.ok(render.includes('function renderTimeBudget'));
  const state=fresh(3,9,4),element={hidden:true,dataset:{},textContent:''};
  state.rows=[{duration:120,actualDuration:90},{duration:100,discarded:true}];
  for(const row of state.rows)for(const key of ['removed','rate','quality'])
    Object.defineProperty(row,key,{get(){throw new Error('hidden result read');}});
  const context={state,game,story,$:()=>element,format:(n,d)=>Number(n.toFixed(d)).toString()};
  vm.createContext(context);vm.runInContext(render,context);
  context.renderTimeBudget(140);
  assert.equal(element.hidden,false);assert.equal(element.dataset.status,'within');
  assert.match(element.textContent,/750초.*750초.*한도 안/);
  context.renderTimeBudget(141);
  assert.equal(element.dataset.status,'over');assert.match(element.textContent,/754초.*한도 초과/);
  context.state=fresh(3,0,0);context.renderTimeBudget(140);
  assert.equal(element.hidden,true);assert.equal(element.textContent,'');assert.equal(element.dataset.status,undefined);
});

test('the 21-order economic replay reaches 4000 P before order 21 with unchanged removal results',()=>{
  const old=campaignBalance(2),next=campaignBalance(3);
  assert.ok(next.reached!==null&&next.reached<21);
  assert.ok(next.profit>=4000);assert.ok(next.profit<old.profit);
  assert.deepEqual(next.report.map(r=>({good:r.good,removals:r.removals})),old.report.map(r=>({good:r.good,removals:r.removals})));
});

test('equal 150 nm public targets expose at least a 2 P slow-versus-fast quoted cost difference',()=>{
  const state=fresh(),slow=game.settings({slurry_c_pct:50});
  const fast=game.settings({wafer_rotation_pct:150,stage_rotation_pct:150,slurry_c_pct:150});
  const slowSeconds=game.recommendation(state,slow),fastSeconds=game.recommendation(state,fast);
  assert.ok(slowSeconds>fastSeconds);
  for(const [input,seconds] of [[slow,slowSeconds],[fast,fastSeconds]])
    assert.equal(game.quality(game.estimate(state,input)*seconds/60,game.orderSpec(state)),'good');
  assert.ok(game.processingQuote(state,fast,fastSeconds).total-game.processingQuote(state,slow,slowSeconds).total>=2);
});

test('raising rotations and slurry can meet the 750-second order while keeping five good wafers',()=>{
  const slow=fillOrder(fresh(3,9,4),game.settings());
  const fast=fillOrder(fresh(3,9,4),game.settings({wafer_rotation_pct:150,stage_rotation_pct:150,slurry_c_pct:150}));
  const elapsed=s=>s.rows.reduce((sum,row)=>sum+game.elapsed(row),0);
  assert.ok(elapsed(slow)>story.contracts[9].limit);assert.ok(elapsed(fast)<=story.contracts[9].limit);
  assert.ok(game.summary(fast).good>=5);
  assert.ok(fast.rows.every(row=>row.duration>=30&&row.duration<=240));
});
