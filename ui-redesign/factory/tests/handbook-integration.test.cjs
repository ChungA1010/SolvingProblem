const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const story=require('../customer-story.js');
const dialogue=require('../customer-dialogue.js');
const course=require('../growth-course.js');
const results=require('../microgame-results.js');
const endpoint=require('../endpoint-detection.js');

function visit(sequence,{final=false,legacy=false}={}){
  const progress=course.create();
  if(final)progress.unlockedAt=20;
  const {order,context}=course.assignment(progress,sequence);
  let state=legacy?game.create(10):game.createGrowth(order,{},1000,context);
  const act=(type,fields={})=>state=game.transition(state,{type,...fields});
  return {
    get state(){return state;},act,
    run:(duration,input=game.settings())=>act('run',{input,duration}),
    store:()=>act('advance',{keepOpen:true}),
    inspect(){act('finishLot');act('inspect',{count:game.lotRows(state).length});}
  };
}

test('all 21 displayed intervals include both exact edges and exclude values just outside them',()=>{
  for(let i=0;i<21;i++){
    const {state}=visit(i,{final:i===20});
    const o=game.orderSpec(state),{low,high}=dialogue.briefing(state).request;
    assert.equal(low,Number((o.target-o.target*o.tolerance/100).toFixed(4)));
    assert.equal(high,Number((o.target+o.target*o.tolerance/100).toFixed(4)));
    for(const edge of [low,high])assert.equal(game.quality(edge,o),'good',`order ${i+1}, ${edge}`);
    assert.equal(game.quality(low-.00001,o),'under');
    assert.equal(game.quality(high+.00001,o),'over');
  }
  const p=visit(0);
  p.run(135,game.settings({pressure:267.597}));
  assert.equal(dialogue.briefing(p.state).request.high,153.75);
  assert.equal(p.state.rows[0].quality,'over');
});

test('restart warning outlasts storage and reload until a normal wafer is measured',()=>{
  const p=visit(5),input=game.settings();
  p.run(120);p.act('measure');p.store();
  const state=game.restore(game.serialize(p.state));
  assert.match(game.estimateWarning(state,input),/재시작/);
  assert.equal((game.estimate(state,input)*168/60).toFixed(2),'165.10');
  p.run(168);
  assert.equal(p.state.rows[1].removed.toFixed(2),'184.98');
  assert.equal(course.practical(p.state).time,undefined);
  p.act('measure');
  assert.equal(game.estimateWarning(p.state,input),'');
});

test('the latest produced calibration survives measuring an older stored wafer',()=>{
  const p=visit(0);
  p.run(120);p.store();p.run(120);p.act('measure');p.store();
  p.act('measure',{wafer:1});p.act('rackReturn',{wafer:1});
  assert.equal(p.state.lastMeasured,2);
  p.run(142);
  assert.equal(course.practical(game.restore(game.serialize(p.state))).time,3);
});

test('reverting rotation does not make a pre-change sample fresh for learning or final review',()=>{
  const p=visit(0),changed=game.settings({wafer_rotation_pct:110});
  p.run(120);p.act('measure');p.store();
  assert.match(game.estimateWarning(p.state,changed),/조건 변경/);
  p.run(120,changed);p.store();p.run(131);
  assert.match(game.estimateWarning(p.state,game.settings()),/조건 변경/);
  assert.equal(course.practical(p.state).time,undefined);
  assert.equal(course.freshMeasurement(p.state),false);
  p.act('measure');
  assert.equal(course.freshMeasurement(p.state),true);
  assert.equal(course.practical(p.state).remeasure,3);
});

test('service warning is only about an existing pre-service reference',()=>{
  const p=visit(2);
  p.run(120);p.act('measure');p.store();p.act('service');
  assert.match(game.estimateWarning(p.state,game.settings()),/정비/);
  assert.equal(course.freshMeasurement(p.state),false);
  const fresh=visit(2);fresh.act('service');
  assert.equal(game.estimateWarning(fresh.state,game.settings()),'');
});

test('only the growth final uses quantity plus a fresh measurement, never the legacy badge',()=>{
  for(const [good,measure,pass] of [[3,true,false],[4,false,false],[6,false,false],[4,true,true]]){
    const p=visit(20,{final:true});
    for(let i=0;i<6;i++){
      const duration=[140,142,143,144,145,146][i];
      p.run(i<good?duration:65);
      if(measure&&i===0)p.act('measure');
      p.store();
    }
    p.inspect();
    assert.equal(game.summary(p.state).good,good);
    const evaluation=story.evaluation(p.state);
    assert.equal(evaluation.badge,null);
    assert.equal(evaluation.achieved,pass);
    assert.equal(course.finalResult(p.state).passed,false);
    p.act('ship');
    assert.equal(course.finalResult(p.state).passed,pass);
    assert.equal(story.reaction(p.state).mood,pass?'delighted':'retry');
  }
  const legacy=visit(8,{legacy:true});
  for(let i=0;i<6;i++){legacy.run(120);legacy.store();}
  legacy.inspect();
  assert.equal(story.evaluation(legacy.state).metric,'time');
  assert.equal(story.evaluation(legacy.state).limit,900);
});

test('endpoint feedback uses the same reference as the displayed success interval',()=>{
  const r=endpoint.createRound(14);
  const result=results.summarize('endpoint',endpoint.stopRound(endpoint.advanceRound(r,r.decisionAt+.3)));
  assert.equal(result.success,true);
  assert.ok(result.metric.includes('기준 '+r.decisionAt.toFixed(2)+'초'));
  assert.match(result.metric,/오차 \+0\.30초/);
});
