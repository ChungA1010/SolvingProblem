const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const game=require('../game-model.js');
const course=require('../growth-course.js');
const dialogue=require('../customer-dialogue.js');
const story=require('../customer-story.js');
const guidance=require('../game-guidance.js');
const resume=require('../workshop-resume.js');
const act=(state,type,fields={})=>game.transition(state,{type,...fields});
const run=(state,duration,input=game.settings())=>act(state,'run',{duration,input,endpointEnabled:true});
const store=state=>act(state,'advance',{keepOpen:true});
function order(sequence=0,endpoint=0){
  const a=course.assignment(course.create(),sequence);
  return game.createGrowth(a.order,{endpoint},1000,a.context);
}
function settle(s){
  s=act(s,'finishLot');
  const count=game.lotRows(s).length;
  if(count)s=act(s,'inspect',{count});
  return act(s,'ship');
}

test('a paid shelf scan keeps the selected serial number through replay at every load',()=>{
  let s=order();
  for(let n=1;n<=6;n++){
    s=store(run(s,130));
    for(const row of game.storedRows(s)){
      const scanned=game.restore(game.serialize(act(s,'measure',{wafer:row.number})));
      assert.equal(scanned.recalled,row.number);
      assert.deepEqual(scanned.rows.filter(r=>r.measured).map(r=>r.number),[row.number]);
      assert.equal(scanned.wallet,s.wallet-5);
    }
  }
});

test('discarded hidden quality cannot change delivery dialogue or imply a different measured wafer',()=>{
  const s=store(act(run(order(),121),'measure'));
  const replies=[],quality=[];
  for(const duration of [100,131,190]){
    const done=settle(act(run(s,duration),'discard'));
    quality.push(done.rows[1].quality);
    assert.equal(game.visibleRows(done)[1].quality,null);
    assert.equal(game.summary(done).total,1);
    replies.push(dialogue.debrief(done));
    assert.match(guidance.debrief(done)[1].text,/W1 측정/);
  }
  assert.deepEqual(quality,['under','good','over']);
  assert.equal(new Set(replies).size,1);
  assert.match(replies[0],/폐기/);
  const measured=settle(act(act(run(s,131),'measure'),'discard'));
  assert.equal(game.summary(measured).total,1);
  assert.doesNotMatch(dialogue.debrief(measured)||'',/범위에 들어|재지 않고/);
  const restart=settle(act(run(store(act(run(order(5),121),'measure')),230),'discard'));
  assert.doesNotMatch(dialogue.debrief(restart)||'',/범위를 넘/);
});

test('edit-and-revert keeps calibration, but a real intermediate run requires a new measurement',()=>{
  for(const tier of [1,2])for(const key of ['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct']){
    const a=game.settings(),b=game.settings({[key]:key==='pressure'?260:110});
    const first=store(act(run(order(12,tier),130,a),'measure'));
    assert.equal(game.endpointStatus(first,b).ready,false);
    assert.equal(game.endpointStatus(first,a).ready,true);
    const interrupted=store(run(first,130,b));
    assert.match(game.estimateWarning(interrupted,a),/조건 변경/);
    assert.match(game.endpointStatus(interrupted,a).reason,/조건 변경/);
    const third=run(interrupted,180,a);
    assert.equal(third.rows[2].endpointEnabled,false);
    assert.equal(game.elapsed(third.rows[2]),180);
    assert.equal(game.freshMeasurement(third),false);
    assert.deepEqual(game.restore(game.serialize(third)),third);
    const calibrated=store(act(third,'measure'));
    assert.equal(game.endpointStatus(calibrated,a).ready,true);
    assert.equal(game.freshMeasurement(calibrated),true);
    assert.equal(game.estimateWarning(calibrated,a),'');
  }
});

test('a historical A-B-A stop remains 135.5 s and replays without changing settlement',()=>{
  const first=store(act(run(order(12,1),130),'measure'));
  const interrupted=store(run(first,130,game.settings({slurry_c_pct:110})));
  const legacy=JSON.parse(game.serialize(interrupted));
  legacy.events.push({type:'run',duration:180,input:game.settings(),endpointEnabled:true});
  const old=game.restore(legacy);
  assert.equal(game.elapsed(old.rows[2]),135.5);
  assert.equal(old.rows[2].endpointStopped,true);
  assert.deepEqual(JSON.parse(game.serialize(old)),legacy);
  const closed=settle(store(old));
  assert.deepEqual(game.restore(game.serialize(closed)),closed);
  assert.equal(run(game.restore(game.serialize(interrupted)),180).rows[2].actualDuration,180);
});

test('resume prefers the last accepted workshop, ignores blank copies and finds pre-bookmark saves',()=>{
  const main='cmp-factory-campaign-v1',separate=main+':11111111-2222-4333-8444-0123456789ab';
  const data=new Map();
  const storage={get length(){return data.size;},key:i=>[...data.keys()][i],
    getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const save=(k,s,accepted,remember=true)=>{
    const record={version:game.version,session:JSON.parse(game.serialize(s)),orderAccepted:accepted};
    data.set(k,JSON.stringify(record));
    if(remember)resume.remember(storage,k,record);
  };
  save(main,order(),false);
  assert.equal(resume.find(storage),null);
  save(separate,order(4),true,false);
  assert.equal(resume.find(storage).day,2);
  assert.equal(resume.find(storage).slot,2);
  save(main,game.create(),true);
  assert.equal(resume.find(storage).id,'');
  save(separate,order(4),true);
  save(main,order(),false);
  assert.equal(resume.find(storage).id,separate.split(':')[1]);
  data.set(separate,'malformed');
  assert.equal(resume.find(storage),null);
});

test('home advertises the current first order and keeps first-comic and resume actions separate',()=>{
  const home=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
  const first=game.orderSpec(order());
  assert.ok(home.includes(`${first.target} nm ±${first.tolerance}% · 원판 ${first.count}장`));
  assert.ok(home.includes(`손님 ${story.customers.length}명 · 하루 의뢰 3건`));
  assert.match(home,/game\.html#new-workshop"[\s\S]*?<\/a>\s*<button id="resume-workshop"/);
  assert.equal(game.orderSpec(game.create()).tolerance,8);
});

test('no processing, service only, and discarding all processed wafers are different outcomes',()=>{
  const text=s=>guidance.debrief(settle(s))[0].text;
  assert.equal(text(order()),'이번 주문은 가공 없이 마감했어요.');
  assert.match(text(act(order(12),'service')),/가공 없이.*30 P/);
  assert.match(text(act(run(order(),130),'discard')),/1장을 폐기/);
});
