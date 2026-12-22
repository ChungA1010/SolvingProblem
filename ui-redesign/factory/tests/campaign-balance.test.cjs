const {test}=require('node:test');
const assert=require('node:assert/strict');
const arcade=require('../microgame-arcade.js');
const guide=require('../game-guidance.js');
const g=require('../game-model.js');
const course=require('../growth-course.js');
const risk=require('../operation-risk.js');
const {profiles,play,summarize}=require('../tools/campaign-balance.cjs');
const growth=(order=1,sequence=9,final=false)=>g.createGrowth(order,{},400,{version:2,sequence,final,tuningVersion:3,slurryCostVersion:2});
const run=(s,input=g.settings(),duration=120,operation)=>g.transition(s,{type:'run',input,duration,...(operation?{operation}:{})});
const act=(s,type)=>g.transition(s,{type,keepOpen:true});
const hint=s=>guide.measureCue(s,s.rows.at(-1));

test('seven-card bags keep one of each type, including across order and save boundaries',()=>{
  for(const random of [()=>0,()=>.999,()=>.5]){
    let deck=arcade.newDeck(false,null,random),last=[];
    const ids=[...deck].sort();
    for(let i=0;i<126;i++){
      if(!(i%7))assert.deepEqual([...deck].sort(),ids);
      if(!(i%6))assert.deepEqual(arcade.restore(deck,false,0),deck);
      assert.ok(!last.includes(deck[0]));
      last=[...last,deck[0]].slice(-3);
      deck=arcade.advance(deck,random,last);
    }
  }
});
test('no change to old bag behavior or pending card without recent history',()=>{
  assert.deepEqual(arcade.advance(['landing'],()=>0),arcade.newDeck(false,'landing',()=>0));
  assert.deepEqual(arcade.advance(['slurry','surface'],()=>0,['surface','slurry']),['surface']);
});
test('only repeat playback in growth is shorter and the journal is independent of speed',()=>{
  const first=run(growth(0,0)),second=run(act(first,'advance')),saved=g.serialize(second);
  assert.equal(guide.playbackSpeed(first),1);
  assert.equal(guide.playbackSpeed(second),3);
  assert.equal(guide.playbackSpeed(second,true),1);
  assert.equal(guide.playbackSpeed(second,false,true),1);
  assert.equal(guide.playbackSpeed(g.create()),1);
  assert.equal(saved,g.serialize(second));
});
test('a paid reference gives a live manual time delta without using unmeasured results',()=>{
  let s=run(growth());
  const tip=hint(s);
  assert.ok(tip);
  assert.equal(guide.timeCue(s,g.settings(),120),null);
  assert.equal(hint({...s,rows:[{...s.rows[0],removed:999,quality:'over',rate:999}]}),tip);
  assert.equal(hint({...s,wallet:1}),'');
  s=act(act(s,'measure'),'advance');
  const t=guide.timeCue(s,g.settings(),120);
  assert.equal(t.target,g.recommendation(s,g.settings()));
  assert.equal(guide.timeCue(s,g.settings(),121).diff,t.diff-1);
  assert.equal(guide.timeCue(s,g.settings(),NaN),null);
  assert.equal(guide.timeCue(s,g.settings(),120,{kind:'precision',duration:t.target+1}),null);
  assert.equal(guide.timeCue(s,g.settings(),120,{kind:'rush',limit:t.target-1}),null);
  assert.equal(guide.timeCue(s,g.settings(),120,{kind:'budget',limit:1}),null);
  const changed=g.settings({stage_rotation_pct:95});
  assert.equal(guide.timeCue(s,changed,120),null);
  assert.match(hint(run(s,changed)),/새 기준/);
  s=act(s,'service');
  assert.equal(guide.timeCue(s,g.settings(),120),null);
  assert.equal(hint(run(s)),'');
  assert.match(hint(run(act(growth(),'service'))),/정비/);
});
test('restart, worn pad, exhausted actions and missing final proof are different cues',()=>{
  let s=run(growth(2));
  assert.equal(hint(s),'');
  s=act(act(s,'measure'),'advance');
  assert.equal(guide.timeCue(s,g.settings(),120),null);
  assert.match(hint(run(s)),/새 기준/);
  s=act(act(run(growth()),'measure'),'advance');
  for(let i=0;i<2;i++)s=act(run(s),'advance');
  assert.match(hint(run(s)),/마모/);
  s=act(act(run(s),'measure'),'advance');
  assert.equal(hint(run(s,g.settings({slurry_c_pct:80}))),'');
  s=growth(10,20,true);
  for(let i=0;i<5;i++)s=act(run(s),'advance');
  assert.match(hint(run(s)),/최종 납품/);
});
test('first order cue follows the visible gauge, leaves all controls and the journal untouched',()=>{
  const s=growth(0,0),input=g.openingControls(s).input,original=g.serialize(s);
  const target=g.recommendation(s,input);
  const cue=t=>guide.setupCue(s,input,t);
  assert.equal(cue(113).action,'increase');
  assert.equal(cue(target).action,'run');
  assert.equal(cue(200).action,'decrease');
  assert.equal(cue(NaN),null);
  assert.equal(cue(241),null);
  assert.equal(guide.setupCue(g.create(),input,113),null);
  assert.equal(g.serialize(s),original);
  const first=run(s,input,target);
  const unread=act(first,'advance');
  assert.deepEqual(guide.setupCue(unread,input,target),guide.setupCue({...unread,rows:[{...first.rows[0],removed:999,rate:999}]},input,target));
  const paid=act(act(first,'measure'),'advance');
  const updated=guide.setupCue(paid,input,target);
  assert.equal(updated.action,'increase');
  assert.ok(updated.text.includes(String(g.recommendation(paid,input))));
  assert.equal(guide.setupCue(paid,{...input,stage_rotation_pct:106},target).action,'check');
  const repeat=act(act(run(growth(),input,target),'measure'),'advance');
  assert.equal(guide.setupCue(act(repeat,'service'),input,target).action,'check');
  assert.equal(guide.setupCue(paid,input,target,{kind:'precision',duration:150}),null);
  assert.equal(guide.setupCue(growth(2),input,target).action,'check');
});
test('successful direct repair cap never rewrites old invoices or discounts failed work',()=>{
  const s=growth(),op={kind:'slurry',action:'manual',score:85,assisted:true,retries:1};
  const old=run(s,g.settings(),120,op),fresh=run(s,g.settings(),120,{...op,repairVersion:2});
  assert.equal(old.wallet+10,fresh.wallet);
  assert.equal(old.rows[0].removed,fresh.rows[0].removed);
  for(const log of [old,fresh])assert.deepEqual(g.restore(g.serialize(log)),log);
  for(const kind of arcade.newDeck(false)){
    const policy=risk.policy(s,kind);
    assert.equal(risk.resolve(s,10,{...op,kind,repairVersion:2}).delta,5);
    assert.equal(risk.resolve(s,10,{...op,kind,action:'lost',repairVersion:2}).delta,policy.price);
    assert.equal(risk.resolve(s,10,{...op,kind,action:'auto',retries:0}).delta,20);
  }
});
test('remaining net profit is divided by slots before the final visit, not 21',()=>{
  assert.match(course.profitPace(0,0),/20건.*200 P/);
  assert.match(course.profitPace(3533,18),/2건.*234 P/);
  assert.match(course.profitPace(3800,21),/8일차.*2건.*100 P/);
  assert.match(course.profitPace(100,18),/이후/);
  assert.equal(course.profitPace(4000,18),'');
});
test('optional help is available after a poor delivered lot, never inferred from hidden rows',()=>{
  const p=course.create();
  const can=(settled,good)=>course.assistance(p,{credited:[],operating:[{processed:6,settled,good}]},growth()).available;
  assert.equal(can(false,0),false);
  assert.equal(can(true,2),true);
  assert.equal(can(true,3),false);
});
test('per-task audit covers the new seven-game deck and reconciles charges, retries and scrap',()=>{
  for(const mode of ['guided','earlyCoach','rinseStress']){
    const row=play('novice',101,mode,true);
    const tasks=summarize([row]).byTask;
    const sum=key=>Object.values(tasks).reduce((s,t)=>s+t[key],0);
    assert.ok(tasks.rinse.runs>0);
    assert.equal(Object.keys(tasks).length,7);
    assert.equal(sum('runs'),row.started);
    assert.equal(sum('accidents'),row.accidents);
    assert.equal(sum('discarded'),row.discarded);
    assert.equal(sum('retry'),row.retry);
    assert.equal(sum('extra')-sum('saved'),row.fees);
  }
});
test('seeded week replays all settlements, respects the two gates and keeps one task per wafer',()=>{
  for(const name of Object.keys(profiles)){
    const s=play(name,101,'guided',true);
    assert.deepEqual(s,play(name,101,'guided'));
    assert.equal(s.orders,21);
    assert.equal(s.day.length,7);
    assert.equal(s.started,Object.values(s.kinds).reduce((a,b)=>a+b,0));
    assert.equal(s.tries,s.started+s.retry);
    assert.equal(s.repeat,0);
    assert.equal(s.unlocked,s.gateProfit>=4000&&s.learned);
    if(s.passed)assert.ok(s.unlocked);
    assert.ok(play(name,101,'before').wait>s.wait);
  }
});
