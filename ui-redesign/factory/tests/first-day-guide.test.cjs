const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const course=require('../growth-course.js');
const {dayGuide}=require('../game-guidance.js');

function order(sequence=0) {
  const {order,context}=course.assignment(course.create(),sequence);
  return game.createGrowth(order,{},200,context);
}
const act=(s,type,args={})=>game.transition(s,{type,...args});
const target=(s,view,options)=>dayGuide(s,view,options)?.target;

test('all three day-one customers guide the actual action through inspection and handover',()=>{
  for (const sequence of [0,1,2]){
    let s=order(sequence);
    assert.equal(target(s,'brief'),'talk');
    assert.equal(target(s,'brief',{openingRead:true}),'accept');
    const {input,duration}=game.openingControls(s);
    assert.equal(target(s,'setup',{input,seconds:duration,ready:true}),sequence===1?'minus':'plus');
    for(let n=0;n<6;n++){
      assert.equal(target(s,'feed'),'load');
      const seconds=game.recommendation(s,input);
      const message=dayGuide(s,'setup',{input,seconds,ready:true,task:'웨이퍼 세정'});
      assert.equal(message.target,'run');
      assert.match(message.text,/웨이퍼 세정/);
      s=act(s,'run',{duration:seconds,input});
      assert.equal(target(s,'result'),n===0||n===3?'measure':'store');
      if(n===0||n===3)s=act(s,'measure');
      assert.equal(target(s,'result'),'store');
      s=act(s,'advance',{keepOpen:true});
      s=game.restore(game.serialize(s));
    }
    assert.equal(target(s,'feed'),'finish');
    s=act(s,'finishLot');
    assert.equal(target(s,'inspection'),undefined);
    s=act(s,'inspect',{count:6});
    assert.equal(target(s,'inspection'),'ship');
    assert.equal(target(s,'handover'),'parcel');
    s=act(s,'ship');
    assert.equal(target(s,'settled',{last:true}),'talk');
  }
});

test('a hint never peeks at an unmeasured result or sends an unaffordable wafer to the meter',()=>{
  let s=order();
  const {input,duration}=game.openingControls(s);
  s=act(s,'run',{input,duration});
  const before=dayGuide(s,'result');
  const copy=structuredClone(s);
  Object.assign(copy.rows[0],{removed:800,rate:500,quality:'over'});
  assert.deepEqual(dayGuide(copy,'result'),before);
  assert.equal(target({...s,wallet:40},'result'),'store');
  assert.equal(target({...s,recalled:1},'result'),'store');
  s=act(s,'discard',{keepOpen:true});
  assert.equal(target(s,'feed'),'load');
  assert.equal(target({...s,wallet:0},'feed'),'finish');
  assert.equal(target(s,'playing'),undefined);
});

test('invalid, unaffordable and time-limited settings point to controls that can change the outcome',()=>{
  const s=order();
  assert.equal(target(s,'setup',{invalid:true}),'invalid');
  assert.equal(target(s,'setup',{ready:false}),'budget');
  const input=game.settings({wafer_rotation_pct:50,stage_rotation_pct:50,slurry_c_pct:50});
  assert.equal(target(s,'setup',{input,seconds:240,ready:true}),'flow');
});
