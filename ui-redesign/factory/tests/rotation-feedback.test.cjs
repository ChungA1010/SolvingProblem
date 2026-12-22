const {test}=require('node:test'),assert=require('node:assert/strict');
const {createRound,advanceRound,rotationFeedback}=require('../polish-microgames.js');
test('observed pattern drifts with speed error and stops at equal speed irrespective of phase',()=>{
 const r=createRound('rotation'),targetControl=(2.95-r.target)/2.25;
 for(const [control,direction,sign]of [[targetControl-.15,'slow',-1],[targetControl+.15,'fast',1],[targetControl,'matched',0]]){
  const state={...r,actual:control,control,revolutions:.37,referenceTurns:.08};
  const initial=rotationFeedback(state),before=JSON.stringify(state);assert.equal(initial.direction,direction);assert.equal(JSON.stringify(state),before);
  advanceRound(state,.5);const feedback=rotationFeedback(state),drift=feedback.drift-initial.drift;
  if(sign)assert.ok(drift*sign>0);else assert.ok(Math.abs(drift)<1e-10);
 }
});
test('reference and sensor lamps use their own turns, not a requirement for equal phase',()=>{
 const r=createRound('rotation');const f=rotationFeedback({...r,actual:(2.95-r.target)/2.25,referenceTurns:2.1,revolutions:2.6});
 assert.equal(f.direction,'matched');assert.equal(f.referenceLit,true);assert.equal(f.actualLit,false);
});
