const {test}=require('node:test');
const assert=require('node:assert/strict');
const arcade=require('../microgame-arcade.js');
const results=require('../microgame-results.js');
const {policy}=require('../operation-risk.js');
const rinse=import('../src/wafer-rinse.mjs');
const at=(r,p)=>({
  x:p.x*Math.cos(r.angle)-p.y*Math.sin(r.angle),
  y:p.y*Math.cos(r.angle)+p.x*Math.sin(r.angle),down:true
});

test('replacement keeps the order and the previous campaign and practice record types',()=>{
  const saved=['rotation','endpoint','pressure'];
  const deck=arcade.restore(saved,false,3);
  assert.deepEqual(saved,['rotation','endpoint','pressure']);
  assert.deepEqual(deck,['rinse','endpoint','pressure']);
  assert.deepEqual(arcade.restore(deck,false,3),deck);
  assert.equal(arcade.taskName('rinse'),'웨이퍼 세정');
  assert.ok(arcade.isRoute('#microgames/rinse'));
  const session={growthContext:{sequence:12},rows:[]};
  assert.equal(policy(session,'rinse').price,policy(session,'rotation').price);
  const before={id:'old',kind:'rotation',score:97,at:3,metric:'기준 주기',success:true};
  const savedResults=results.append({version:1,items:[before]},{...before,id:'new',at:4,kind:'rinse'});
  assert.deepEqual(savedResults.items.map(r=>r.kind),['rotation','rinse']);
  assert.equal(results.names.rotation,'회전 조절');
});

test('rinse uses the slurry lesson, forwards the order callback and never launches the old dial',()=>{
  const old=globalThis.CMPWaferRinse,topics=[],played=[];
  try{
    globalThis.CMPWaferRinse={open:options=>played.push(options)};
    arcade.setLearningGate((topic,trigger,open)=>{topics.push(topic);open();});
    const options={day:5,onContinue(){},waferNumber:5};
    arcade.play('rinse',options);
    assert.deepEqual(topics,['slurry']);
    assert.equal(played[0].onContinue,options.onContinue);
    assert.equal(played[0].challenge.rinseSpots,7);
  }finally{
    arcade.setLearningGate(null);globalThis.CMPWaferRinse=old;
  }
});

test('the rotating pools clean only at jet contact, and thick pools need longer',async()=>{
  const {createRinse,advanceRinse}=await rinse;
  const r=createRinse(arcade.challenge(1));r.phase='active';
  advanceRinse(r,1,{...at(r,r.spots[0]),down:false});
  assert.ok(r.angle>0);assert.equal(r.progress,0);
  advanceRinse(r,.41,at(r,r.spots[1]));
  assert.ok(r.spots[1].left>0&&r.spots[1].left<r.spots[1].strength);
  advanceRinse(r,.41,at(r,r.spots[0]));
  assert.equal(r.spots[0].left,0);
  assert.equal(r.left,4);
  advanceRinse(r,22,{down:false});
  assert.equal(r.phase,'timeout');
  assert.equal(results.summarize('rinse',r).success,false);
});

test('all four levels can be cleared at multiple frame rates, including the last frame',async()=>{
  const {createRinse,advanceRinse}=await rinse;
  for(const day of [1,3,5,7])for(const hz of [24,60,120]){
    const r=createRinse(arcade.challenge(day),day,false,.27);
    assert.equal(r.spots.length,5+(day-1)/2);
    assert.equal(r.timeLimit,16-(day-1)/2);
    r.phase='active';
    while(r.phase==='active')advanceRinse(r,1/hz,at(r,r.spots.find(p=>p.left)));
    assert.equal(r.phase,'success');
    assert.equal(r.progress,1);
    assert.equal(results.summarize('rinse',r).grade,'S');
    const finished=r.elapsed;
    advanceRinse(r,.7,{down:false});assert.equal(r.elapsed,finished);
  }
});

test('help is untimed and cannot auto-clear a wafer',async()=>{
  const {createRinse,advanceRinse}=await rinse;
  const r=createRinse(arcade.challenge(7),3,true);r.phase='active';
  advanceRinse(r,40,{x:.8,y:0,down:true});
  assert.ok(r.progress>0&&r.left>0);
  assert.equal(r.phase,'active');
  advanceRinse(r,30,{down:false});
  assert.equal(r.phase,'active');
});
