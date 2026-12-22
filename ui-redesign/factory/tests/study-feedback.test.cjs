const {test}=require('node:test');
const assert=require('node:assert/strict');
const results=require('../microgame-results.js');
const micro=require('../polish-microgames.js');
const pressure=require('../polish-control.js');
const landing=require('../head-landing.js');
const endpoint=require('../endpoint-detection.js');

function review(kind,state){
  const snapshot=structuredClone(state);
  const summary=results.summarize(kind,state);
  const lines=results.feedback(kind,state);
  assert.equal(lines.length,3);
  assert.doesNotMatch(lines.join(' '),/undefined|NaN/);
  assert.deepEqual(state,snapshot);
  assert.deepEqual(results.summarize(kind,state),summary);
  assert.deepEqual(Object.keys(summary),['kind','success','assisted','score','grade','metric','explanation','next']);
  return lines.join(' ');
}

for(const [kind,wait,command,expected] of [['slurry',9.5,.425,96],['rotation',12.5,.655,100]]){
  test(kind+' separates final accuracy from insufficient continuous hold',()=>{
    const r=micro.createRound(kind);
    micro.advanceRound(r,wait);
    micro.setControl(r,command);
    micro.advanceRound(r,3);
    assert.equal(r.phase,'timeout');
    assert.equal(results.summarize(kind,r).score,expected);
    assert.equal(results.summarize(kind,r).grade,'재도전');
    const copy=review(kind,r);
    assert.match(copy,/유지가 짧/);
    assert.match(copy,kind==='slurry'?/0\.68 \/ 1\.15초/:/1\.04 \/ 2바퀴/);
  });
  test(kind+' identifies missing input and handles assisted completion',()=>{
    const idle=micro.createRound(kind);
    micro.advanceRound(idle,20);
    assert.match(review(kind,idle),/입력이 없/);
    const r=micro.createRound(kind,1,true);
    micro.setControl(r,command);
    micro.advanceRound(r,10);
    assert.equal(r.phase,'success');
    assert.match(review(kind,r),kind==='slurry'?/1\.15 \/ 1\.15초/:/2\.00 \/ 2바퀴/);
  });
}

test('conditioning reports remaining passes only for unfinished radii',()=>{
  const r=micro.createRound('condition');
  micro.setControl(r,0);r.contact=true;
  micro.advanceRound(r,20);
  const text=review('condition',r);
  assert.doesNotMatch(text,/중심부/);
  assert.match(text,/중간 2회 · 가장자리 3회/);
});
test('pressure advice separates inadequate travel from insufficient time',()=>{
  const r=pressure.advanceRound(pressure.createRound(),12,false);
  assert.match(review('pressure',r),/띠 아래/);
  assert.match(review('pressure',{...r,stable:r.required,lowSeen:.4,highSeen:.5}),/따라간 폭/);
  const assisted={...pressure.createRound(1,true),elapsed:2,stable:1.5,insideTime:1.5,phase:'success'};
  assert.doesNotMatch(review('pressure',assisted),/따라가기/);
});
test('landing distinguishes a pre-signal press from a return sweep',()=>{
  const r=landing.createRound();
  assert.match(review('landing',landing.trigger(r)),/신호 전/);
  const near=landing.trigger(landing.advance(r,r.wait+r.sweep*(2-r.center)));
  assert.equal(near.direction,-1);
  assert.equal(near.phase,'success');
  assert.match(review('landing',near),/목표 중심/);
});
test('endpoint explanations use the same stopping window in normal and assisted modes',()=>{
  for(const assisted of [false,true]){
    const r=endpoint.createRound(29,assisted);
    const at=delta=>endpoint.stopRound(endpoint.advanceRound(r,r.decisionAt+delta));
    assert.match(review('endpoint',at(-.1)),/일찍/);
    assert.match(review('endpoint',at(r.tolerance)),/허용 구간/);
    assert.match(review('endpoint',at(r.tolerance+.05)),/늦게/);
    assert.match(review('endpoint',endpoint.advanceRound(r,15)),/입력 없이/);
  }
});
