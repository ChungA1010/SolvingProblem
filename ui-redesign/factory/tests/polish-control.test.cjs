const test = require('node:test');
const assert = require('node:assert/strict');
const {createRound, advanceRound} = require('../polish-control.js');
const {pressurePreview} = require('../polish-control.js');

test('pressure preview matches the future target without advancing or changing the round',()=>{
 for(let pattern=0;pattern<6;pattern++)for(const elapsed of [0,2,4]){
  const r={...createRound(pattern*1.43),elapsed},before=JSON.stringify(r),preview=pressurePreview(r);
  for(const point of preview.points){
   const later=advanceRound({...r,stable:0},point.after,false);
   if(point.after>0)assert.ok(Math.abs(point.target-later.target)<1e-8);
  }
  assert.equal(JSON.stringify(r),before);assert.equal(preview.points.at(-1).after,1.2);
 }
 const help=pressurePreview(createRound(2,true));assert.equal(help.direction,'fixed');assert.ok(help.points.every(p=>p.target===.52));
});

test('leaving the pressure control alone times out without any extra ticks after the result', () => {
  const initial = createRound();
  const result = advanceRound(initial, 16, false);
  assert.equal(initial.pressure, 0.3);
  assert.equal(result.phase, 'timeout');
  assert.equal(result.elapsed, 12);
  assert.ok(result.stable < 4);
  assert.equal(advanceRound(result, 1, true), result);
});

test('tracking the moving band can finish all patterns before the deadline', () => {
  for (let wafer = 0; wafer < 6; wafer++) {
    const angle = wafer * 1.43;
    let state = createRound(angle);
    for (let frame = 0; frame < 360 && state.phase === 'active'; frame++) {
      const anticipate = state.pressure + state.speed * 0.12;
      state = advanceRound(state, 1 / 30, anticipate < state.target);
    }
    assert.equal(state.phase, 'success');
    assert.equal(state.stable, 4);
    assert.ok(state.elapsed < 12);
  }
});

test('held and released intervals yield identical pressure, movement and score at 30 and 120 Hz', () => {
  function simulate(hz) {
    let state = createRound(1);
    for (let i = 0; i < hz * 3; i++) {
      const holding = Math.floor(i / (hz / 2)) % 2 === 0;
      state = advanceRound(state, 1 / hz, holding);
    }
    return state;
  }
  const slower = simulate(30), faster = simulate(120);
  for (const key of ['elapsed','stable','pressure','target','speed']) {
    assert.equal(slower[key], faster[key], key);
  }
  assert.ok(slower.pressure >= 0 && slower.pressure <= 1);
});

test('slow calibration offers a fixed wider target without succeeding passively or imposing a deadline', () => {
  for (const untouched of [true,false]) {
    let state = createRound(1.43,true);
    for (let second = 0; second < 20; second++) state = advanceRound(state,1,untouched);
    assert.equal(state.target,0.52);
    assert.equal(state.phase,'active');
    assert.ok(state.elapsed > 19 && state.stable < 1.5);
    assert.ok(state.tolerance > createRound().tolerance);
    for (let frame = 0; frame < 150 && state.phase === 'active'; frame++) {
      state = advanceRound(state,1/30,state.pressure + state.speed * 0.1 < state.target);
    }
    assert.equal(state.phase,'success');
    assert.equal(state.stable,1.5);
  }
});

test('blind repeated tapping at 100/200/300 ms cannot accumulate a win across patterns and phase offsets',()=>{
  for(const interval of [.1,.2,.3]){
    let wins=0;
    for(let sample=0;sample<500;sample++){
      let r=createRound((sample%6)*1.43),offset=sample/500*interval*2;
      for(let frame=0;frame<1440&&r.phase==='active';frame++)r=advanceRound(r,1/120,Math.floor((frame/120+offset)/interval)%2===0);
      if(r.phase==='success')wins++;
    }
    assert.equal(wins,0,'blind interval '+interval);
  }
});
test('a player responding 250 ms late can still track every ordinary pattern',()=>{
 for(let pattern=0;pattern<6;pattern++){
   let r=createRound(pattern*1.43),history=[];
   for(let frame=0;frame<1440&&r.phase==='active';frame++){
     history.push(r);const read=history[Math.max(0,history.length-31)];
     r=advanceRound(r,1/120,read.pressure+read.speed*.12<read.target);
   }
   assert.equal(r.phase,'success','pattern '+pattern);
   assert.ok(Math.abs(r.insideTime+r.aboveTime+r.belowTime-r.elapsed)<1e-8);
 }
});
