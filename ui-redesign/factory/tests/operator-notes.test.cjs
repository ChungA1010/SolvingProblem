const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js'),course=require('../growth-course.js'),story=require('../customer-story.js');
const notes=require('../operator-notes.js'),picture=require('../shift-diagrams.js');
function order(sequence,version){
  const {order,context}=course.assignment(course.create(),sequence);
  return game.createGrowth(order,{},1000,version?{...context,commissionVersion:version}:context);
}
test('new and accepted low-cost orders keep separate goals and identical fee calculations on reload',()=>{
  for(const seq of [6,17]){
    const newOrder=order(seq),oldOrder=order(seq,1);
    const run=s=>game.transition(s,{type:'run',input:game.settings(),duration:145,operation:{kind:'landing',action:'pass',retries:0,score:76,assisted:false}});
    const a=run(newOrder),b=run(oldOrder);
    assert.equal(story.specialOrder(game.restore(game.serialize(a))).limit,17);
    assert.equal(story.specialOrder(game.restore(game.serialize(b))).limit,12);
    assert.equal(a.wallet,b.wallet);
    assert.deepEqual(a.rows,b.rows);
    assert.match(notes.offer(a),/17 P/);
    assert.match(notes.offer(b),/12 P/);
  }
});
test('cost and time comparisons use public estimates and do not publish or commit a hidden reading',()=>{
  let s=order(0);
  const {input,duration}=game.openingControls(s);
  s=game.transition(s,{type:'run',input,duration});
  s=game.transition(s,{type:'advance'});
  const saved=game.serialize(s);
  const next={...input,slurry_c_pct:105};
  const comp=notes.change(s,next,duration);
  assert.equal(comp.before.fee,s.rows[0].processingFee);
  assert.ok(comp.after.seconds<comp.before.seconds);
  assert.ok(comp.after.nm>comp.before.nm);
  assert.equal(comp.after.fee,game.processingQuote(s,next,duration).total);
  assert.equal(game.serialize(s),saved);
  Object.assign(s.rows[0],{rate:12345,removed:777,quality:'over'});
  assert.deepEqual(notes.change(s,next,duration),comp);
});
test('all seven tasks display the current customer and terms, with a separate action budget',()=>{
  for(const seq of [0,1,2,4,6,9,17]){
    const s=order(seq);
    assert.equal(Object.keys(notes.tasks).length,7);
    for(const [task,copy] of Object.entries(notes.tasks)){
      const brief=notes.brief(s,task,game.openingControls(s));
      assert.ok(brief.startsWith(story.contract(s.order,s).profile.name));
      assert.ok(brief.includes(copy));
      if(seq===4)assert.match(brief,/95초/);
      if(seq===6)assert.match(brief,/17 P/);
      if(seq===9)assert.match(brief,/150초.*3 nm/);
      if(seq===2)assert.match(brief,/측정·정비만/);
    }
  }
});
test('daily reflection uses actual event order, not an inferred calibration',()=>{
  let s=order(1);
  const act=(type,args)=>s=game.transition(s,{type,...args});
  const input=game.settings();
  act('run',{input,duration:126});act('measure');act('advance');act('run',{input,duration:135});
  assert.match(notes.review([s]).note,/126초 → 135초/);
  act('advance');act('service');
  assert.match(notes.review([s]).note,/새 측정이 없었어요/);
  assert.doesNotMatch(notes.review([]).note,/측정 뒤/);
  const m=game.transition(order(6),{type:'run',input,duration:140,operation:{kind:'slurry',action:'auto',retries:0}});
  assert.match(notes.review([m]).note,/1회에 20 P/);
});
test('each shift question has a distinct diagram of its own givens, without a computed answer',()=>{
  const diagrams=course.questions.map(q=>picture(q.id));
  assert.equal(diagrams.length,10);
  assert.equal(new Set(diagrams).size,10);
  for(const image of diagrams)assert.match(image,/role="img" aria-label="[^"]+"/);
  assert.match(picture('removal-rate'),/520 nm.*90초.*340 nm/);
  assert.doesNotMatch(picture('removal-rate'),/180 nm|120 nm/);
  assert.match(picture('time-correction'),/120초.*100 nm.*150 nm/);
  assert.match(picture('relative-motion'),/Wafer.*Stage/);
  assert.match(picture('changed-condition'),/정비.*압력/);
});
