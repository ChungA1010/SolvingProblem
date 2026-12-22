const {test}=require('node:test'),assert=require('node:assert/strict');
const g=require('../game-model.js'),u=require('../factory-upgrades.js'),c=require('../campaign-model.js'),course=require('../growth-course.js'),base=require('../three-day-course.js');
const {simulate}=require('./helpers/growth-playthrough.cjs');
test('base equipment can complete the seven-day growth course using public estimates and paid measurements',()=>{
  const p=simulate();assert.equal(p.report.length,21);assert.ok(p.progress.finalPassed,JSON.stringify(p.report));
  assert.equal(p.report.filter(r=>r.final).length,1);assert.equal(p.report.at(-1).day,7);assert.ok(p.report.at(-1).good>=4);
  assert.ok(c.profit(p.growth)>=4000);assert.ok(p.progress.evidence.time&&p.progress.evidence.remeasure);
  assert.equal(p.growth.levels.pad,0);assert.equal(p.growth.levels.endpoint,0);
  assert.deepEqual(g.restore(g.serialize(p.session)),p.session);
  assert.equal(p.growth.operating.reduce((n,r)=>n+r.processed,0),126);
});
test('empty days, grants and missing learning never buy an ending',()=>{
  const p=simulate({count:30,empty:true});assert.equal(c.profit(p.growth),0);assert.equal(p.progress.unlockedAt,null);assert.equal(p.progress.finalPassed,false);
  const q=simulate({learn:false});assert.ok(c.profit(q.growth)>4000);assert.equal(q.progress.unlockedAt,null);assert.equal(q.progress.finalPassed,false);
});
test('new prices are versioned, unlock at closing, protect 180 P, and preserve earned profit',()=>{
  const p=simulate({count:3});const before=c.profit(p.growth);
  assert.throws(()=>u.transition(p.growth,{type:'buy',id:'endpoint'}));assert.throws(()=>u.transition(p.growth,{type:'buy',id:'environment'}));
  const bought=u.transition(p.growth,{type:'buy',id:'pad'});assert.equal(bought.balance,p.growth.balance-350);assert.equal(c.profit(bought),before);
  assert.deepEqual(u.restore(u.serialize(bought)),bought);assert.equal(bought.events.at(-1).price,350);assert.equal(bought.events.at(-1).rulesVersion,2);
  const corrupt=u.serialize(bought);corrupt.events=JSON.parse(JSON.stringify(corrupt.events));corrupt.events.at(-1).price=240;assert.equal(u.restore(corrupt),null);
  let old=c.initialize(u.create());old=u.transition(old,{type:'income',id:'old',amount:600});old=u.transition(old,{type:'buy',id:'pad'});assert.equal(old.balance,460);assert.deepEqual(u.restore(u.serialize(old)),old);
});
test('metrology adds one paid measurement only, never a third maintenance action',()=>{
  let s=g.createGrowth(1,{metrology:1},200,{version:2,sequence:6,final:false});
  const act=(type,fields={})=>s=g.transition(s,{type,...fields});
  act('service');act('run',{input:g.settings(),duration:120});act('measure');act('advance',{keepOpen:true});act('service');
  assert.equal(g.actions(s).remaining,0);assert.throws(()=>act('service'));
  let t=g.createGrowth(1,{metrology:1},200,{version:2,sequence:6,final:false});
  for(let i=0;i<3;i++){t=g.transition(t,{type:'run',input:g.settings(),duration:130});t=g.transition(t,{type:'measure'});t=g.transition(t,{type:'advance',keepOpen:true});}
  assert.equal(g.actions(t).used,3);assert.equal(g.actions(t).remaining,0);assert.equal(t.spent,15);assert.deepEqual(g.restore(g.serialize(t)),t);
});
test('final requires paid current-condition measurement and four actual good wafers',()=>{
  const p=simulate();assert.equal(course.finalResult(p.session).passed,true);
  const s=structuredClone(p.session);s.events=s.events.filter(e=>e.type!=='measure');assert.equal(course.finalResult(s).passed,false);
  s.events=p.session.events;s.rows=s.rows.map((r,i)=>({...r,quality:i<3?'good':'over'}));assert.equal(course.finalResult(s).passed,false);
  const noProof=course.restore({...p.progress,evidence:{}});assert.equal(course.reconcile(noProof,p.growth,{version:1,completed:[]},p.session,p.runId).finalPassed,false);
});
test('growth tolerance is per-order snapshot; legacy orders and archives stay unchanged',()=>{
  const old=g.createFunded(10,{},200);const fresh=g.createGrowth(10,{},200,{version:2,sequence:20,final:true});
  assert.deepEqual([g.orderSpec(old).target,g.orderSpec(old).tolerance],[160,2.5]);assert.deepEqual([g.orderSpec(fresh).target,g.orderSpec(fresh).tolerance],[150,3]);
  assert.deepEqual(base.schedule.map(i=>g.orders[i].tolerance),[8,6,6,5,5,5,4,3,2.5]);
  assert.equal(g.restore({...JSON.parse(g.serialize(fresh)),growthContext:{version:2,sequence:8,final:true}}),null);
});
test('all seven minigames stay shuffled on every wafer, with no forced teaching order',()=>{
  const arcade=require('../microgame-arcade.js'),s=g.createGrowth(0,{},200,{version:2,sequence:0,final:false});
  let bag=arcade.newDeck(false,undefined,()=>.4);const seen=[];
  for(let i=0;i<7;i++){bag=course.deck(s,bag);seen.push(bag[0]);assert.deepEqual(course.deck(s,JSON.parse(JSON.stringify(bag))),bag);bag=arcade.advance(bag,()=>.4);s.rows.push({});}
  assert.equal(new Set(seen).size,7);assert.notEqual(bag[0],seen.at(-1));
  assert.deepEqual(course.deck(s,['condition','rotation','surface']),['condition','rinse','surface']);
});

test('failed final pays actual good pieces and returns only as next day third commission',()=>{
  const p=simulate({stopBeforeFinal:true});assert.equal(p.session.growthContext.final,true);
  for(let i=0;i<6;i++){p.act('run',{input:g.settings(),duration:30});if(!i)p.act('measure');p.act('advance',{keepOpen:true});}
  p.act('finishLot');p.act('inspect',{count:6});p.act('ship');
  let saved=p.save(),wallet=u.restore(saved.workshop),s=g.restore(saved.session);
  assert.equal(saved.course.finalPassed,false);assert.equal(g.summary(s).good,0);assert.equal(wallet.operating.at(-1).revenue,g.summary(s).revenue);
  assert.equal(saved.course.unlockedAt,20);
  assert.equal(course.assignment(saved.course,21).context.final,false);assert.equal(course.assignment(saved.course,22).context.final,false);
  assert.equal(course.assignment(saved.course,23).context.final,true);
  assert.equal(course.reconcile(course.restore(saved.course),wallet,saved.learning,s,saved.runId).unlockedAt,20);
  assert.equal(course.position(saved.course,21,true).day,7);
});

test('purchase reserve, post-start support lock and repeat settlement are enforced',()=>{
  const p=simulate({count:3,empty:true});assert.equal(u.offer(p.growth,'pad').gap,330);assert.throws(()=>u.transition(p.growth,{type:'buy',id:'pad'}));
  let w=c.initialize(u.create(2)),s=g.createGrowth(0,{},200,{version:2,sequence:0,final:false});
  s=g.transition(s,{type:'run',input:g.settings(),duration:120});w=c.sync(w,'started',s);assert.throws(()=>c.support(w,'started'));
  const paid=simulate({count:3});assert.deepEqual(c.sync(paid.growth,paid.runId,paid.session),paid.growth);
});

test('practice proof uses paid same-condition measurements, not inspection reveals or old stored wafers',()=>{
  let s=g.createGrowth(1,{metrology:1},200,{version:2,sequence:6,final:false});
  const a=(type,fields={})=>s=g.transition(s,{type,...fields});
  a('run',{input:g.settings(),duration:120});a('measure');a('advance',{keepOpen:true});
  a('service');a('run',{input:g.settings(),duration:125});a('advance',{keepOpen:true});
  assert.equal(course.practical(s).time,undefined);assert.equal(course.practical(s).remeasure,undefined);
  a('measure',{wafer:2});assert.equal(course.practical(s).remeasure,2);assert.equal(course.freshMeasurement(s),true);
  a('rackReturn',{wafer:2});
  a('run',{input:g.settings({wafer_rotation_pct:110}),duration:120});a('advance',{keepOpen:true});
  assert.equal(course.freshMeasurement(s),false);
});

test('day six choice and late assistance survive the normal progress format',()=>{
  const p=course.restore({...course.create(),choice:{sequence:15,order:12}});
  assert.equal(course.assignment(p,15).order,12);assert.equal(course.assignment(p,16).order,5);
  const long=simulate({count:30,empty:true});assert.equal(course.assistance(long.progress,long.growth,long.session).available,true);
  assert.equal(course.assignment(course.restore(long.progress),30).context.final,false);
  assert.equal(course.assistance(course.create(),u.create(2),g.createGrowth(0,{},200,{version:2,sequence:0,final:false})).available,false);
});

test('refining an already in-tolerance measurement also earns the time-adjustment evidence',()=>{
  let s=g.createGrowth(0,{},200,{version:2,sequence:0,final:false});
  s=g.transition(s,{type:'run',input:g.settings(),duration:121});s=g.transition(s,{type:'measure'});
  assert.ok(Math.abs(s.rows[0].error)<g.orderSpec(s).tolerance);
  s=g.transition(s,{type:'advance',keepOpen:true});
  s=g.transition(s,{type:'run',input:g.settings(),duration:g.recommendation(s,g.settings())});
  assert.equal(course.practical(s).time,2);
});

function measuredPlan(firstDuration,nextDuration,{measure=true,input=g.settings()}={}){
  let s=g.createGrowth(0,{},200,{version:2,sequence:0,final:false,tuningVersion:2});
  s=g.transition(s,{type:'run',input:g.settings(),duration:firstDuration});
  if(measure)s=g.transition(s,{type:'measure'});
  s=g.transition(s,{type:'advance',keepOpen:true});
  return g.transition(s,{type:'run',input,duration:nextDuration});
}
test('time evidence requires projected error improvement, not just the right direction',()=>{
  for(const seconds of [121,131])assert.equal(course.practical(measuredPlan(120,seconds)).time,2);
  for(const seconds of [119,120,240])assert.equal(course.practical(measuredPlan(120,seconds)).time,undefined,'next '+seconds);
  for(const seconds of [139,131])assert.equal(course.practical(measuredPlan(140,seconds)).time,2);
  assert.equal(course.practical(measuredPlan(140,30)).time,undefined,'overshot in opposite direction');
});
test('a good measured plan may be retained; unmeasured or changed inputs do not earn time evidence',()=>{
  assert.equal(course.practical(measuredPlan(131,131)).time,2);
  assert.equal(course.practical(measuredPlan(131,240)).time,undefined);
  assert.equal(course.practical(measuredPlan(120,131,{measure:false})).time,undefined);
  assert.equal(course.practical(measuredPlan(120,131,{input:g.settings({slurry_c_pct:110})})).time,undefined);
});
test('time proof does not peek at the next hidden outcome and existing saved proof is retained',()=>{
  const s=measuredPlan(120,121),p={...course.create(),evidence:{time:{runId:'previous-save',wafer:2}}};
  const hidden=structuredClone(s);Object.assign(hidden.rows[1],{rate:999,removed:9999,error:999,quality:'over'});
  assert.equal(course.practical(hidden).time,course.practical(s).time);
  assert.equal(course.practical(g.restore(g.serialize(s))).time,2);
  const bad=measuredPlan(120,240),wallet=c.initialize(u.create(2));
  const restored=course.restore(p),after=course.reconcile(restored,wallet,{version:1,completed:[]},bad,'current-run');
  assert.deepEqual(after.evidence,p.evidence);
});

test('a measured restart wafer cannot earn time evidence for the following normal wafer',()=>{
  let s=g.createGrowth(2,{},1000,{version:2,sequence:5,final:false,tuningVersion:3,slurryCostVersion:2});
  const input=g.settings();
  s=g.transition(s,{type:'run',input,duration:120});
  s=g.transition(s,{type:'measure'});
  assert.equal(s.rows[0].restart,true);
  s=g.transition(s,{type:'advance',keepOpen:true});
  const duration=g.recommendation(s,input);assert.ok(duration>120);
  s=g.transition(s,{type:'run',input,duration});
  const before=structuredClone(s);
  assert.equal(course.practical(s).time,undefined);
  assert.deepEqual(s,before); // Evidence review never edits the processing ledger.
  assert.equal(course.practical(g.restore(g.serialize(s))).time,undefined);

  // The second wafer is normal; measuring it can ground the third wafer's plan.
  assert.equal(s.rows[1].restart,false);
  s=g.transition(s,{type:'measure'});
  s=g.transition(s,{type:'advance',keepOpen:true});
  s=g.transition(s,{type:'run',input,duration:g.recommendation(s,input)});
  assert.equal(course.practical(s).time,3);
});

test('earlier saved time evidence is preserved without migrating learning or money records',()=>{
  let s=g.createGrowth(2,{},1000,{version:2,sequence:5,final:false});
  const input=g.settings();
  s=g.transition(s,{type:'run',input,duration:120});s=g.transition(s,{type:'measure'});
  s=g.transition(s,{type:'advance',keepOpen:true});
  s=g.transition(s,{type:'run',input,duration:g.recommendation(s,input)});
  const p=course.restore({...course.create(),evidence:{time:{runId:'old-restart-proof',wafer:2}}});
  const before=g.serialize(s),wallet=c.initialize(u.create(2));
  const after=course.reconcile(p,wallet,{version:1,completed:[]},s,'new-proof-review');
  assert.deepEqual(after.evidence,p.evidence);
  assert.equal(g.serialize(s),before);
});
