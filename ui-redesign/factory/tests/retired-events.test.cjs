const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const upgrades=require('../factory-upgrades.js');
const campaign=require('../campaign-model.js');
const apply=(state,type,fields={})=>game.transition(state,{type,...fields});
const run=state=>apply(state,'run',{duration:138});
const old=(sequence,env=false)=>game.createFunded(0,{},100,{seed:'main',sequence,items:[],...(env?{environmentVersion:1}:{})});
const resume=state=>game.resume(game.serialize(state));
function deliver(state){
  state=apply(state,'finishLot');
  state=apply(state,'inspect',{count:game.lotRows(state).length});
  return apply(state,'ship');
}

test('resuming a dust- or construction-blocked order enables processing and metrology',()=>{
  const dust=old(2,true), vibration=run(old(3,true));
  assert.throws(()=>run(dust),/필터/);
  assert.throws(()=>apply(vibration,'measure'),/진동/);
  const first=run(resume(dust));
  assert.equal(game.environmentStatus(first),null);
  assert.equal(game.orderEvent(first),null);
  assert.equal(game.actions(first).used,0);
  const measured=apply(resume(vibration),'measure');
  assert.equal(game.actions(measured).used,1);
  assert.deepEqual(resume(measured),measured);
});

test('old charges survive the cutoff, new wafers use the standard price, and settlement credits only once',()=>{
  const first=apply(run(old(11)),'advance');
  assert.equal(first.rows[0].eventFee,3);
  let state=resume(first);
  const next=run(state);
  assert.equal(next.rows[1].processingFee,first.rows[0].processingFee-3);
  state=deliver(apply(next,'advance'));
  assert.equal(game.summary(state).eventFee,3);
  assert.equal(game.summary(state).eventBonus,0);
  assert.deepEqual(game.restore(game.serialize(state)),state);
  let growth=campaign.initialize(upgrades.create());
  growth=campaign.sync(growth,'order',first);
  growth=campaign.sync(growth,'order',state);
  assert.equal(growth.balance,state.wallet);
  assert.deepEqual(campaign.sync(growth,'order',resume(state)),growth);
  let previous=old(2);
  for(let i=0;i<3;i++)previous=apply(run(previous),'advance');
  assert.equal(game.summary(deliver(resume(previous))).eventBonus,0);
  const archive=deliver(previous);
  assert.equal(game.summary(resume(archive)).eventBonus,20);
  assert.deepEqual(resume(archive),archive);
});

test('returning a recalled wafer across the migration boundary keeps the journal replayable',()=>{
  let state=apply(apply(run(old(3)),'measure'),'advance');
  state=resume(apply(state,'rackReview',{wafer:1}));
  state=apply(state,'rackReturn',{wafer:1});
  assert.deepEqual(resume(state),state);
  const json=JSON.parse(game.serialize(state));
  assert.equal(game.restore({...json,eventsRetiredAt:json.events.length+1}),null);
});
