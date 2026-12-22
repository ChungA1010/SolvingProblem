const {test}=require('node:test'),assert=require('node:assert/strict');
const g=require('../game-model.js'),course=require('../growth-course.js');
const fresh=(sequence=0,equipment={})=>{const a=course.assignment(course.create(),sequence);return g.createGrowth(a.order,equipment,1000,a.context);};

test('opening settings vary and start outside both expected and actual tolerance across the campaign and upgrades',()=>{
  const presets=new Set();
  for(let seq=0;seq<45;seq++)for(const gear of [{},{pad:1,care:1},{pad:2,care:2,endpoint:2}]){
    const s=fresh(seq,gear),p=g.openingControls(s),o=g.orderSpec(s);
    assert.notEqual(g.quality(g.estimate(s,p.input)*p.duration/60,o),'good',`expected sequence ${seq}`);
    const result=g.transition(s,{type:'run',...p});assert.notEqual(result.rows[0].quality,'good',`actual sequence ${seq}`);
    assert.ok(result.rows[0].processingFee<=26);assert.deepEqual(g.openingControls(g.restore(g.serialize(s))),p);
    presets.add(JSON.stringify(p.input));
  }
  assert.equal(presets.size,6);
});

test('new tolerance progressively narrows; prior accepted sessions replay their original criteria',()=>{
  assert.deepEqual(Array.from({length:7},(_,i)=>g.orderSpec(fresh(i*3)).tolerance),[2.5,2.5,2.25,2.25,2,2,2]);
  const old=g.createGrowth(0,{},200,{version:2,sequence:0,final:false});assert.equal(g.orderSpec(g.restore(g.serialize(old))).tolerance,8);
  let prior=g.createGrowth(0,{},200,{version:2,sequence:0,final:false,tuningVersion:1});
  prior=g.transition(prior,{type:'run',input:g.settings(),duration:125});
  assert.equal(g.orderSpec(prior).tolerance,4);assert.deepEqual(g.restore(g.serialize(prior)),prior);
  const progress={...course.create(),unlockedAt:20},a=course.assignment(progress,20),s=g.createGrowth(a.order,{},200,a.context);
  assert.deepEqual([g.orderSpec(s).target,g.orderSpec(s).tolerance],[150,2]);
  assert.match(require('../customer-story.js').contract(s.order,s).opening,/오차 2%/);
});

test('time and each process input produce distinct valid responses, including fractional controls',()=>{
  const s=fresh(),p=g.openingControls(s),base=g.estimate(s,p.input)*p.duration/60;
  for(const [key,value]of [['pressure',268.201],['wafer_rotation_pct',111.3],['stage_rotation_pct',117.7],['slurry_c_pct',105.4]]){
    const input={...p.input,[key]:value};assert.ok(g.estimate(s,input)*p.duration/60>base);
    const result=g.transition(s,{type:'run',input,duration:p.duration});assert.equal(result.rows[0].input[key],value);assert.deepEqual(g.restore(g.serialize(result)),result);
  }
  assert.ok(g.estimate(s,p.input)*(p.duration+1)/60>base);
});

test('saved control drafts and prior actual settings survive without auto-solving the next wafer',()=>{
  let s=fresh();const p=g.controlPlan(s),draft={...p,duration:143,input:{...p.input,slurry_c_pct:110.3},endpointEnabled:false};
  assert.deepEqual(g.controlPlan(s,JSON.parse(JSON.stringify(draft))),draft);
  assert.deepEqual(g.controlPlan(s,{...draft,duration:NaN}),p);
  s=g.transition(s,{type:'run',input:draft.input,duration:draft.duration,endpointEnabled:false});s=g.transition(s,{type:'measure'});s=g.transition(s,{type:'advance',keepOpen:true});
  const next=g.controlPlan(s,draft);assert.equal(next.wafer,2);assert.equal(next.duration,143);assert.deepEqual(next.input,draft.input);
  assert.notEqual(next.duration,g.recommendation(s,next.input));assert.equal(next.endpointEnabled,false);
});

test('more than one multivariable recipe can reach the visible target without widening input ranges',()=>{
  const s=fresh(),target=g.orderSpec(s).target;
  for(const input of [g.settings({pressure:263.8,wafer_rotation_pct:112.5,stage_rotation_pct:95.1,slurry_c_pct:108.7}),g.settings({pressure:258.5,wafer_rotation_pct:85.3,stage_rotation_pct:117.2,slurry_c_pct:91.8})]){
    const seconds=g.recommendation(s,input);assert.equal(g.quality(g.estimate(s,input)*seconds/60,g.orderSpec(s)),'good');
    assert.ok(Math.abs(g.estimate(s,input)*seconds/60-target)<1);
  }
});

test('day one requires measurement feedback but remains viable with base equipment and two paid actions',()=>{
  const play=measured=>{
    let s=fresh();const input=g.openingControls(s).input;
    for(let n=0;n<6;n++){
      s=g.transition(s,{type:'run',input,duration:g.recommendation(s,input)});
      if(measured&&(n===0||n===3))s=g.transition(s,{type:'measure'});
      s=g.transition(s,{type:'advance',keepOpen:true});
    }
    s=g.transition(s,{type:'finishLot'});s=g.transition(s,{type:'inspect',count:6});
    return g.transition(s,{type:'ship'});
  };
  const blind=play(false),adjusted=play(true),o=g.orderSpec(adjusted);
  assert.deepEqual([o.target*(1-o.tolerance/100),o.target*(1+o.tolerance/100)],[146.25,153.75]);
  assert.equal(g.summary(blind).good,0);
  assert.ok(g.summary(adjusted).good>=3);
  assert.ok(g.summary(adjusted).revenue>g.summary(adjusted).spent);
  assert.equal(g.actions(adjusted).used,2);
  assert.ok(Math.abs(adjusted.rows[1].error)<Math.abs(adjusted.rows[0].error));
  assert.deepEqual(g.restore(g.serialize(adjusted)),adjusted);
});
