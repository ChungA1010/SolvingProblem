const {test}=require('node:test');
const assert=require('node:assert/strict');
const course=require('../three-day-course.js');
const game=require('../game-model.js');
const campaign=require('../campaign-model.js');
const upgrades=require('../factory-upgrades.js');
const concepts=require('../concept-learning.js');
const story=require('../customer-story.js');

test('nine dated orders narrow tolerances, retain customers and do not modify archived recipes',()=>{
  assert.equal(course.schedule.length,9);
  const tolerances=course.schedule.map(i=>game.orders[i].tolerance);
  assert.deepEqual(tolerances,[8,6,6,5,5,5,4,3,2.5]);
  for(let i=1;i<tolerances.length;i++)assert.ok(tolerances[i]<=tolerances[i-1]);
  for(const i of course.schedule){assert.ok(story.contract(i).opening);assert.equal(game.orders[i].count,6);}
  assert.deepEqual(game.orders.slice(0,10).map(o=>o.tolerance),[8,6,5,4,3,5,6,5,6,5]);
  const oldStars=[1,2,3,2,1,0,0,1,0,0];
  assert.deepEqual(story.restoreBest(oldStars),[...oldStars,0,0,0]);
});
test('an unsuccessful campaign still ends on day three; revenue cannot be duplicated by closing or replay',()=>{
  let growth=campaign.initialize(upgrades.create()),progress=course.restore();
  for(let n=0;n<9;n++){
    const before=course.position(progress,growth.credited.length);
    assert.equal(before.day,Math.floor(n/3)+1);assert.equal(before.slot,n%3+1);assert.equal(before.next,course.schedule[n]);
    let s=game.createFunded(before.next,growth.levels,growth.balance);
    s=game.transition(s,{type:'finishLot'});s=game.transition(s,{type:'ship'});
    growth=campaign.sync(growth,'empty-'+n,s);
    const after=course.position(progress,growth.credited.length,true);
    assert.equal(after.day,before.day);assert.equal(after.slot,before.slot);
    const snapshot=JSON.stringify(growth);growth=campaign.sync(growth,'empty-'+n,s);assert.equal(JSON.stringify(growth),snapshot);
  }
  const final=course.position(progress,9,true);
  assert.equal(final.day,3);assert.equal(final.slot,3);assert.equal(final.final,true);assert.equal(final.next,null);
  assert.equal(course.position(progress,10,true).day,3);
  assert.equal(growth.balance,100);
});
test('every handbook chapter has a deadline and all ten applications are required for the ending',()=>{
  assert.deepEqual(new Set(course.required(3)),new Set(concepts.ids));
  assert.equal(course.required(1).length,6);assert.equal(course.required(2).length,8);
  let p=course.restore(),learned=concepts.restore();
  assert.equal(course.pending(p,1).length,3);assert.equal(course.pending(p,2).length,6);
  for(const q of course.questions){
    assert.ok(concepts.ids.includes(q.topic));
    assert.equal(course.answer(p,q.id,q.answer+1),p);
    assert.equal(course.correct(q.id,NaN),false);
    p=course.answer(p,q.id,q.answer);
    assert.equal(course.canFinish(p,learned),false);
  }
  for(const id of concepts.ids)learned=concepts.complete(learned,id,concepts.checks[id].correct);
  assert.equal(course.canFinish(p,learned),true);
  assert.equal(course.correct('time-correction',150),false);
  assert.equal(course.correct('time-correction',180),true);
  assert.equal(course.correct('time-correction','180'),false);
  assert.equal(course.correct('unknown',0),false);
});
test('saved learning and comic position survive reload, and old endless saves keep their current financial day',()=>{
  let p=course.restore();p=course.answer(p,'time-correction',180);p.endingFrame=2;
  assert.deepEqual(course.restore(JSON.parse(JSON.stringify(p)),9,true),p);
  assert.deepEqual(course.restore({version:1,offset:0,answers:['uniformity','bogus','uniformity'],endingFrame:999},3,true).answers,['uniformity']);
  assert.equal(course.restore(undefined,15,false).offset,15);
  assert.equal(course.restore(undefined,15,true).offset,12);
  const legacy=course.restore(undefined,15,true);assert.equal(course.position(legacy,15,true).day,1);
  for(const raw of [undefined,{},null,{version:1,offset:-3},{version:1,offset:100}])assert.equal(course.restore(raw).offset,0);
});
test('final precision order can be completed using two measurements and the public time recommendation',()=>{
  let s=game.createFunded(10,{},100);
  for(let n=0;n<6;n++){
    s=game.transition(s,{type:'run',duration:game.recommendation(s,game.settings()),input:game.settings()});
    if(n===0||n===3)s=game.transition(s,{type:'measure'});
    s=game.transition(s,{type:'advance'});
  }
  s=game.transition(s,{type:'inspect',count:6});s=game.transition(s,{type:'ship'});
  assert.ok(game.summary(s).good>=3,JSON.stringify(game.summary(s)));
  assert.equal(game.actions(s).used,2);
  assert.deepEqual(game.restore(game.serialize(s)),s);
});

test('all nine paid lots finish with the shared wallet and measured recommendations, without hidden-rate access',()=>{
  let growth=campaign.initialize(upgrades.create()),totalGood=0;
  for(const [slot,index]of course.schedule.entries()){
    let s=game.createFunded(index,growth.levels,growth.balance);
    for(let n=0;n<6;n++){
      s=game.transition(s,{type:'run',duration:game.recommendation(s,game.settings()),input:game.settings()});
      growth=campaign.sync(growth,'full-'+slot,s);
      // The customer explicitly warns that the restart's first wafer is atypical.
      if(n===(index===2?1:0)||n===3){s=game.transition(s,{type:'measure'});growth=campaign.sync(growth,'full-'+slot,s);}
      s=game.transition(s,{type:'advance'});
    }
    s=game.transition(s,{type:'inspect',count:6});s=game.transition(s,{type:'ship'});
    growth=campaign.sync(growth,'full-'+slot,s);totalGood+=game.summary(s).good;
    assert.ok(game.summary(s).good>=3,`slot ${slot} good ${game.summary(s).good}`);
    assert.equal(game.actions(s).used,2);assert.equal(growth.balance,s.wallet);
  }
  assert.equal(growth.credited.length,9);assert.ok(totalGood>=27);
  assert.ok(growth.cashflow.filter(e=>e.kind==='sale').every(e=>e.day>=1&&e.day<=3));
});
