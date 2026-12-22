const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createRound,signalAt,observationAt,advanceRound,stopRound}=require('../endpoint-detection.js');
test('seeded short disturbances recover and never overlap the sustained transition',()=>{
 const counts=new Set();
 for(let seed=0;seed<300;seed++){
  const r=createRound(seed),original=JSON.stringify(r);counts.add(r.dips.length);
  assert.deepEqual(createRound(seed),r);assert.ok(r.endpoint>=5&&r.endpoint<=13);
  for(const dip of r.dips){
   const t=dip.start+dip.width/2;
   assert.ok(signalAt(r,t)<.4);assert.deepEqual(observationAt(r,t),{signal:signalAt(r,t)});
   assert.equal(stopRound(advanceRound(r,t)).phase,'failed');
   assert.ok(dip.width<=.65);assert.ok(dip.start+dip.width<r.endpoint-r.transitionDuration);
  }
  const observed=observationAt(r,r.endpoint-.1);
  assert.deepEqual(Object.keys(observed),['signal']);assert.ok(observed.signal<.4);
  assert.equal(stopRound(advanceRound(r,r.decisionAt-1/120)).phase,'failed');
  assert.equal(stopRound(advanceRound(r,r.decisionAt)).phase,'success');
  assert.equal(stopRound(advanceRound(r,r.decisionAt+.5)).phase,'success');
  assert.equal(stopRound(advanceRound(r,r.decisionAt+.51)).phase,'failed');
  assert.equal(JSON.stringify(r),original);
 }
 assert.equal(counts.size,4);
});
test('any fixed stop time from 4 to 14 seconds wins under 15% across 5000 seeds',()=>{
 const rounds=Array.from({length:5000},(_,seed)=>createRound(seed));
 for(let i=40;i<=140;i++){
  const elapsed=i/10,wins=rounds.filter(r=>stopRound({...r,elapsed}).phase==='success').length;
  assert.ok(wins/rounds.length<.15,elapsed+'s: '+wins/rounds.length);
 }
});
test('observing 0.6 s of low public signal succeeds; reacting to the first dip usually fails',()=>{
 let historyWins=0,instantWins=0;
 for(let seed=0;seed<5000;seed++){
  const r=createRound(seed);let lowFor=0,instantStop=null,historyStop=null;
  // The player sees signal history only, never endpoint or transition progress.
  for(let t=0;t<14;t+=1/120){const o=observationAt(r,t);lowFor=o.signal<.4?lowFor+1/120:0;if(instantStop===null&&lowFor>0)instantStop=t;if(lowFor>=.6){historyStop=t+.3;break;}}
  if(historyStop!==null&&stopRound({...r,elapsed:historyStop}).phase==='success')historyWins++;
  if(instantStop!==null&&stopRound({...r,elapsed:instantStop}).phase==='success')instantWins++;
 }
 assert.equal(historyWins,5000);assert.equal(instantWins,0);
});
test('no input times out, terminal states cannot change, 30/120 Hz are equal',()=>{
 const timeout=advanceRound(createRound(),99);assert.equal(timeout.phase,'timeout');assert.equal(timeout.elapsed,14);
 assert.equal(advanceRound(timeout,1),timeout);assert.equal(stopRound(timeout),timeout);
 const states=[30,120].map(hz=>{let r=createRound(9);for(let i=0;i<hz*9;i++)r=advanceRound(r,1/hz);return r;});
 assert.equal(states[0].elapsed,states[1].elapsed);assert.equal(signalAt(states[0],9),signalAt(states[1],9));
});
test('help mode widens the decision window without a passive success',()=>{
 const r=createRound(21,true);assert.equal(stopRound(advanceRound(r,r.decisionAt+.7)).phase,'success');
 assert.equal(advanceRound(r,14).phase,'timeout');
});
