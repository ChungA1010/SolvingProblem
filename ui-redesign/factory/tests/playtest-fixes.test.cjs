const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const g=require('../game-model.js'),course=require('../growth-course.js'),story=require('../customer-story.js');
const dialogue=require('../customer-dialogue.js'),concepts=require('../concept-learning.js'),base=require('../three-day-course.js');
const {balance}=require('./helpers/roster-balance.cjs');
function fresh(order=0,sequence=0){const a=course.assignment(course.create(),sequence);return g.createGrowth(order,{},1000,{...a.context,final:false});}
function quote(rotation,flow){const s=fresh(),input=g.settings({wafer_rotation_pct:rotation,stage_rotation_pct:rotation,slurry_c_pct:flow});
  const duration=g.recommendation(s,input),removed=g.estimate(s,input)*duration/60;
  return {...g.processingQuote(s,input,duration),duration,removed};}

test('equal 150 nm targets are slow < standard < fast by at least 2 P, standard <=15 P, fast >=30% shorter',()=>{
  // 60%/50% clips at 240 s and cannot reach 150 nm: compare valid, achievable recipes.
  const qs=[quote(75,50),quote(100,100),quote(150,150)];
  for(const q of qs)assert.ok(Math.abs(q.removed-150)<1,JSON.stringify(q));
  assert.ok(qs[0].duration>qs[1].duration&&qs[2].duration<=qs[1].duration*.7);
  assert.ok(qs[1].total<=15);
  for(let i=1;i<3;i++){
    assert.ok(qs[i].total-qs[i-1].total>=2,JSON.stringify(qs));
    assert.ok(qs[i].slurry/qs[i].removed>qs[i-1].slurry/qs[i-1].removed);
  }
  assert.deepEqual(qs.map(q=>q.total),[13,15,19]);
});

test('the 21-order standard-input replay remains within 8% of 6310 P and reaches 4000 by order 14',()=>{
  const r=balance({standard:true});
  assert.ok(r.profit>=6310*.92&&r.profit<=6310*1.08,JSON.stringify(r));
  assert.ok(r.reached!==null&&r.reached<=14,JSON.stringify(r));
  assert.equal(r.report.at(-1).order,10);assert.ok(r.report.at(-1).good>=4);
});

test('a cheap slow recipe cannot meet the day-two 750 s budget, but a fast measured recipe can',()=>{
  function play(rotation,flow){let s=fresh(9,4);const input=g.settings({wafer_rotation_pct:rotation,stage_rotation_pct:rotation,slurry_c_pct:flow});
    for(let w=1;w<=6;w++){s=g.transition(s,{type:'run',input,duration:g.recommendation(s,input)});if(w===1||w===4)s=g.transition(s,{type:'measure'});s=g.transition(s,{type:'advance'});}
    return s;
  }
  const slow=play(75,50),fast=play(150,150),total=s=>s.rows.reduce((n,r)=>n+g.elapsed(r),0);
  assert.ok(total(slow)>story.contracts[9].limit);
  assert.ok(total(fast)<=story.contracts[9].limit);assert.ok(g.summary(fast).good>=5);
});

test('pre-change v1/v2 and unmarked v3 journals replay exactly, including paid fees and pending quote',()=>{
  const fixtures=require('./fixtures/slurry-cost-before-playtest.json');assert.equal(fixtures.length,9);
  for(const f of fixtures){
    const restored=g.restore(f.save);assert.deepEqual(restored,f.expected);
    assert.ok(!Object.hasOwn(restored.growthContext,'slurryCostVersion'));
    const row=restored.rows[0];assert.equal(g.processingQuote(restored,row.input,row.duration).total,row.processingFee);
  }
  let revised=fresh();revised=g.transition(revised,{type:'run',input:g.settings({slurry_c_pct:150}),duration:120});
  assert.equal(revised.growthContext.slurryCostVersion,2);assert.deepEqual(g.restore(g.serialize(revised)),revised);
  assert.equal(revised.rows[0].processingFee,21);
});

test('invalid slurry price markers cannot leak the new formula into older tuning rules',()=>{
  for(const [tuningVersion,slurryCostVersion] of [[1,2],[2,2],[3,3]]){
    assert.throws(()=>g.createGrowth(0,{},1000,{version:2,sequence:0,final:false,tuningVersion,slurryCostVersion}),/슬러리 비용/);
    const raw=JSON.parse(g.serialize(fresh()));Object.assign(raw.growthContext,{tuningVersion,slurryCostVersion});
    assert.equal(g.restore(raw),null);
  }
});

test('all first-visit seeds give the calibration advice; later research visits retain three tips',()=>{
  const first=fresh(),later=fresh(0,3),firstLines=new Set(),laterLines=new Set();
  for(let i=0;i<30;i++){
    const args={seed:'visit-'+i};firstLines.add(dialogue.briefing(first,args).lines[4]);laterLines.add(dialogue.briefing(later,args).lines[4]);
  }
  assert.equal(firstLines.size,1);assert.ok(laterLines.size>=3);
  const line=[...firstLines][0];for(const text of ['사용량','첫 장','덜 깎','재','다음 장 예상','보정'])assert.ok(line.includes(text),line);
  for(const line of laterLines)assert.ok(dialogue.orders[0].tips.includes(line));
  const noGrowth=g.create(0);assert.ok(dialogue.orders[0].tips.includes(dialogue.briefing(noGrowth,{seed:'legacy'}).lines[4]));
});

test('v2 has 2-3 visits per person, a guaranteed research return, and no consecutive or same-day repetition',()=>{
  for(const final of [false,true]){
    const p={...course.create(),unlockedAt:final?20:null},counts={};let last;
    const orders=Array.from({length:21},(_,i)=>course.assignment(p,i).order);
    assert.deepEqual(orders.slice(0,9),[0,8,1,7,9,2,1,7,11]);assert.ok(orders.slice(12,15).includes(3));
    for(let i=0;i<21;i++){
      const id=story.contract(orders[i]).profile.id;counts[id]=(counts[id]||0)+1;assert.notEqual(id,last);last=id;
      if(i%3===2)assert.equal(new Set(orders.slice(i-2,i+1).map(o=>story.contract(o).profile.id)).size,3);
    }
    assert.equal(Object.keys(counts).length,10);for(const n of Object.values(counts))assert.ok(n>=2&&n<=3);
  }
  for(const choice6 of [9,12])for(const choice7 of [6,3]){
    const p={...course.create(),unlockedAt:20},ids=[];
    for(let sequence=0;sequence<21;sequence++){
      if(sequence===15)p.choice={sequence,order:choice6};if(sequence===18)p.choice={sequence,order:choice7};
      ids.push(story.contract(course.assignment(p,sequence).order).profile.id);
      if(sequence)assert.notEqual(ids.at(-1),ids.at(-2));
      if(sequence%3===2)assert.equal(new Set(ids.slice(-3)).size,3);
    }
  }
});

test('schedule v1 is unchanged for all original and recurring choice slots',()=>{
  const p=course.restore({version:2}),original=[0,8,1,7,9,2,1,7,4,8,1,9,3,4,7,9,3,4];
  for(let sequence=0;sequence<45;sequence++){
    const expected=sequence>=15&&sequence%3===0?[9,3]:[original[sequence]??[8,3,4][sequence%3]];
    assert.deepEqual(course.choices(sequence,p),expected);
  }
});

// Exercise the game handlers with a synchronous, explicitly confirmed book.
function lessonFlow(kind,{growthMode=true,index=0,completed=[],demo=false}={}){
  const source=fs.readFileSync(path.join(__dirname,'../game.js'),'utf8');
  const section=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
  const handlers={},nodes={},opened=[],played=[];
  const $=id=>nodes[id]??={id,addEventListener(type,fn){handlers[id+':'+type]=fn;},focus(){}};
  let gate;
  const ctx={
    $,growthMode,demo,completed:[],game:g,state:fresh(),controlDraft:null,runId:'first',view:'brief',input:g.settings(),
    stale:false,busy:false,measuring:false,accepted:false,openingRead:true,microgames:[kind],
    CMPConcepts:concepts,learning:concepts.restore({version:1,completed}),CMPThreeDays:base,
    businessDay:()=>({day:1,index}),draftOrder:()=>ctx.state,
    setView(next){ctx.view=next;},save(){},fillSettings(){},readSettings:()=>ctx.input,
    document:{querySelector:()=>null},validate:()=>true,
    CMPArcade:{setLearningGate(fn){gate=fn;},play(id,options){gate(id,options.opener,()=>played.push(id));}},
    handbook:{require(ids,trigger,ready){
      const missing=concepts.missing(ctx.learning,Array.from(ids));
      if(missing.length)opened.push(missing);
      for(const id of missing)ctx.learning=concepts.complete(ctx.learning,id,concepts.checks[id].correct);
      ready();
    }}
  };
  vm.runInNewContext([
    section('  function isSecondWaferAfterMeasurement(', '  function renderFirstWaferReading('),
    section('  function learnBefore(', '  for(const trigger of document.querySelectorAll'),
    section('  function acceptOrder(', "  $('duration').addEventListener"),
    section('  function routeWorkpiece(', '  const rackPickups=')
  ].join('\n'),ctx);
  const fire=key=>handlers[key]({preventDefault(){},stopImmediatePropagation(){}});
  return {ctx,opened,played,accept:()=>fire('accept-order:click'),place:()=>ctx.routeWorkpiece('place'),
    edit:key=>fire('g-'+key+':pointerdown'),run:()=>fire('game-form:submit')};
}

test('demo: the first wafer still launches the game without awarding lesson credit',()=>{
  const demo=lessonFlow('landing',{demo:true});
  demo.accept();
  const {state,input,$}=demo.ctx;
  assert.deepEqual(input,g.settings());
  const seconds=$('duration').value;
  assert.equal(seconds,g.recommendation(state,input));
  assert.equal(g.quality(g.estimate(state,input)*seconds/60,g.orderSpec(state)),'good');
  demo.place();
  demo.run();
  assert.deepEqual(demo.opened,[]);
  assert.deepEqual(demo.played,['landing']);
  assert.equal(demo.ctx.learning.completed.length,0);
});

test('growth: acceptance, loading, drawn task and first measurement teach only their own topics',()=>{
  for(const id of ['landing','pressure','surface','condition','slurry','rotation','endpoint']){
    const f=lessonFlow(id);
    f.accept();assert.deepEqual(f.opened,[['overview']]);assert.equal(f.ctx.view,'feed');
    f.place();assert.deepEqual(f.opened,[['overview'],['landing']]);assert.equal(f.ctx.view,'setup');
    f.run();f.run();
    const needed=[['overview'],['landing']];
    if(id!=='landing')needed.push([id]);
    assert.deepEqual(f.opened,needed);
    assert.deepEqual(f.played,[id,id]);
    assert.equal(f.ctx.state.events.length,0);
    f.ctx.state=g.transition(f.ctx.state,{type:'run',input:f.ctx.input,duration:120});
    f.ctx.view='result';
    f.ctx.dispatch=event=>{f.ctx.state=g.transition(f.ctx.state,event);};
    f.ctx.startScan=()=>{};
    f.ctx.routeWorkpiece('measure');
    assert.deepEqual(f.opened,[...needed,['measure']]);
    assert.equal(f.ctx.state.events.filter(e=>e.type==='measure').length,1);
  }
});

test('growth: shared rotation lesson, repeated settings and restored topics are not requeued',()=>{
  const f=lessonFlow('slurry',{index:1,completed:['overview','landing']});
  f.accept();f.place();assert.deepEqual(f.opened,[]);
  for(const key of ['wafer_rotation_pct','stage_rotation_pct-slider','pressure-slider','pressure','slurry_c_pct'])f.edit(key);
  f.run();
  assert.deepEqual(f.opened,[['rotation'],['pressure'],['slurry']]);
  assert.deepEqual(f.played,['slurry']);
  assert.deepEqual(concepts.missing(f.ctx.learning,course.required(1)),['measure']);
});

test('legacy: scheduled introductions and pressure before polishing remain separate from growth',()=>{
  const f=lessonFlow('rotation',{growthMode:false,index:1});
  f.accept();assert.deepEqual(f.opened,[['overview','slurry']]);
  f.place();f.run();
  assert.deepEqual(f.opened,[['overview','slurry'],['landing'],['pressure'],['rotation']]);
});

test('retired awkward lines are gone and formal voices handle every reputation stage',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../customer-dialogue.js'),'utf8');
  for(const old of ['지나가던 분도 여기 문 열었다고 반가워했어요.','옆집에서도 여기 손님이 늘었다고 반가워했어요.','소개해 준 이웃도 공방이 잘된다고 반가워했어요.','공용 우산에 이름표를 붙이니 덜 잃어버려요.','출장 가방에 우산은 늘 있는데 쓸 때는 차에 있습니다.','덜 깎는 쪽으로 되돌릴 수는 없더라고요.'])assert.ok(!source.includes(old));
  for(const order of [2,6,12])for(const day of [1,3,6])for(let i=0;i<30;i++)
    assert.doesNotMatch(dialogue.briefing(fresh(order,3),{seed:'v-'+i,day}).lines[0],/[가-힣]요[.!?]/);
});
