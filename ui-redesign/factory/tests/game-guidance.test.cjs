const {test}=require('node:test'),assert=require('node:assert/strict');
const g=require('../game-model.js'),view=require('../game-guidance.js');
const act=(s,type,extra={})=>g.transition(s,{type,...extra});
const run=(s,duration=g.recommendation(s,g.settings()),extra={})=>act(s,'run',{duration,input:g.settings(),...extra});
const advance=s=>act(s,'advance');
const measure=s=>act(s,'measure');
function finish(s){while(s.rows.length<6){if(s.phase==='result')s=advance(s);s=run(s);}return act(advance(s),'inspect',{count:6});}

test('unmeasured maximum-time endpoint strategy no longer wins any order or tier',()=>{
 for(const endpoint of [1,2])for(let order=0;order<5;order++){
  let s=g.create(order,{endpoint});for(let i=0;i<6;i++){s=run(s,240);assert.equal(s.rows[i].endpointEnabled,false);assert.equal(s.rows[i].actualDuration,240);s=advance(s);}
  assert.equal(g.summary(s).good,0);assert.equal(g.actions(s).used,0);assert.deepEqual(g.restore(g.serialize(s)),s);
 }
});
test('paid measurement enables exactly two or three subsequent runs, with no reset on reload',()=>{
 for(const endpoint of [1,2]){
  let s=advance(measure(run(g.create(0,{endpoint}))));const limit=endpoint===1?2:3;
  assert.equal(g.endpointStatus(s).remaining,limit);
  for(let n=0;n<limit;n++){s=run(g.restore(g.serialize(s)),240);const r=s.rows.at(-1);assert.equal(r.endpointEnabled,true);assert.equal(r.endpointStopped,true);assert.ok(Math.abs(r.error)<4);s=advance(s);}
  assert.equal(g.endpointStatus(s).ready,false);assert.match(g.endpointStatus(s).reason,/만료/);
  s=run(s,140);assert.equal(s.rows.at(-1).endpointEnabled,false);s=advance(measure(s));assert.equal(g.endpointStatus(s).remaining,limit);assert.equal(g.actions(s).remaining,0);
 }
});
test('maintenance, changed inputs and a restart sample invalidate calibration without using extra actions',()=>{
 let s=advance(measure(run(g.create(1,{endpoint:2}))));
 for(const key of ['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct']){const input=g.settings({[key]:key==='pressure'?260:110});assert.equal(g.endpointStatus(s,input).ready,false);const r=run(s,130,{input}).rows.at(-1);assert.equal(r.endpointEnabled,false);}
 assert.equal(g.endpointStatus(s).ready,true);s=act(s,'service');assert.equal(g.endpointStatus(s).ready,false);assert.equal(g.actions(s).remaining,0);
 let restart=advance(measure(run(g.create(2,{endpoint:2}))));assert.match(g.endpointStatus(restart).reason,/재시작/);restart=advance(measure(run(restart)));assert.equal(g.endpointStatus(restart).ready,true);
});
test('calibrated endpoint respects manual off and short time; unmeasured outcomes remain hidden',()=>{
 const s=advance(measure(run(g.create(0,{endpoint:1}))));
 const manual=run(s,240,{endpointEnabled:false});assert.equal(manual.rows.at(-1).actualDuration,240);
 const short=run(s,30);assert.equal(short.rows.at(-1).endpointStopped,false);assert.equal(short.rows.at(-1).quality,'under');
 const automatic=run(s,240),visible=g.visibleRows(automatic).at(-1);assert.equal(visible.endpointStopped,true);assert.equal(visible.removed,null);assert.equal(visible.quality,null);assert.equal(g.actions(automatic).used,1);
});
test('new sensor keeps all orders passable with two visible measurement decisions',()=>{
 for(const endpoint of [1,2])for(let order=0;order<5;order++){
  let s=g.create(order,{endpoint});
  for(let i=0;i<6;i++){s=run(s,g.endpointStatus(s).ready?240:g.recommendation(s,g.settings()));if(i===(order===2?1:0)||i===3)s=measure(s);s=advance(s);}
  assert.ok(g.summary(s).good>=3,`${order}/${endpoint}`);assert.equal(g.actions(s).used,2);
 }
});
test('first-order guide follows real actions, resumes after reload and is optional',()=>{
 let s=g.create();assert.equal(view.tutorial(s).step,1);s=run(s);assert.equal(view.tutorial(s).step,2);assert.doesNotMatch(view.tutorial(s).copy,/138\.6/);
 assert.equal(view.tutorial(advance(s)),null);
 s=measure(s);assert.equal(view.tutorial(s).step,3);assert.match(view.tutorial(s).copy,/138\.6/);s=advance(g.restore(g.serialize(s)));assert.equal(view.tutorial(s).action,'duration');assert.equal(view.tutorial(s,{applied:true}).action,'duration');
 assert.equal(view.tutorial(s,{dismissed:true}),null);assert.equal(view.tutorial(g.create(1)),null);assert.equal(view.tutorial(run(s)),null);
});
test('a first wafer recalled for metrology keeps its pre-run estimate through calibration and replay',()=>{
 const input=g.settings({slurry_c_pct:110}), duration=113;
 const initial=g.createFunded(0,{pad:1},100);
 const expected=g.estimate(initial,input)*duration/60;
 let s=act(initial,'run',{input,duration});
 assert.equal(g.visibleRows(s)[0].removed,null);
 s=act(advance(s),'measure',{wafer:1});
 const row=g.visibleRows(g.restore(g.serialize(s)))[0];
 assert.equal(row.estimatedRemoval,expected);
 assert.notEqual(row.estimatedRemoval,row.removed);
 assert.notEqual(row.estimatedRemoval,g.estimate(s,input)*duration/60);
});
test('debrief never leaks hidden results and never credits measurement when skipped',()=>{
 let s=run(g.create());assert.equal(view.debrief(s),null);s=finish(s);const text=view.debrief(s).map(x=>x.text).join(' ');assert.match(text,/측정 0회/);assert.match(text,/생략/);assert.doesNotMatch(text,/잘 연결/);
 const legacy=g.restore({version:'factory-v4',equipment:{environment:0,care:0,pad:0,endpoint:2},order:0,events:[]});let auto=legacy;for(let n=0;n<6;n++)auto=advance(run(auto,240));auto=act(auto,'inspect',{count:6});assert.match(view.debrief(auto)[1].text,/측정으로 시간을 보정한 결과는 아니/);
});
test('feedback uses recorded times, measurements, maintenance and multi-input caveat',()=>{
 let s=advance(measure(run(g.create())));s=run(s,131,{input:g.settings({wafer_rotation_pct:110})});s=finish(s);let text=view.debrief(s).map(x=>x.text).join(' ');assert.match(text,/121 → 131/);assert.match(text,/시간만의 효과/);
 let service=act(g.create(1),'service');service=finish(service);text=view.debrief(service).map(x=>x.text).join(' ');assert.match(text,/정비 1회/);assert.match(text,/정비 뒤/);
});
test('version 1 through 4 histories preserve their serialized rules and replay without new metadata',()=>{
 for(const version of ['factory-v1','factory-v2','factory-v3','factory-v4']){
  const raw={version,order:0,events:[{type:'run',input:g.settings(),duration:130}],...(['factory-v3','factory-v4'].includes(version)?{equipment:{environment:0,care:0,pad:0,endpoint:version==='factory-v4'?1:0}}:{})};
  const s=g.restore(raw);assert.ok(s);assert.equal(s.version,version);assert.equal(s.rows[0].endpointReason,undefined);assert.deepEqual(g.restore(g.serialize(s)),s);
  if(version!=='factory-v4')assert.equal(s.rows[0].removed,74.1*(1-.16*.4)*(1-.08*.25)*(1+Math.sin(20)*.012)*130/60);
 }
});

test('help distinguishes seven-day campaign, legacy course and optional goals',()=>{
 const growth=view.rules(g.createGrowth(0,{},200,{version:2,sequence:0,final:false}),true);
 assert.match(growth.campaign,/7일차 이후.*4,000 P/);assert.match(growth.campaign,/규격 안 4장/);assert.doesNotMatch(growth.campaign,/3일차.*엔딩/);
 const legacy=view.rules(g.create(),false);assert.match(legacy.campaign,/3일 캠페인/);assert.match(legacy.progression,/성적과 관계없이/);
 assert.match(growth.calculation,/0~1/);assert.match(growth.measurement,/계측 오차가 없는 가정/);
});
test('measurement module help shows dedicated allowance and remaining shared actions',()=>{
 let s=g.createGrowth(1,{metrology:1},200,{version:2,sequence:6,final:false});
 let text=view.rules(s,true).actions;assert.match(text,/공용 2회.*측정 전용 1회/);assert.match(text,/정비에는 사용 불가/);assert.match(text,/남은 공용 2\/2회 · 측정 전용 1\/1회/);
 s=act(s,'service');s=measure(run(s,120));text=view.rules(s,true).actions;
 assert.match(text,/남은 공용 1\/2회 · 측정 전용 0\/1회/);
 const base=view.rules(g.createGrowth(0,{},200,{version:2,sequence:0,final:false}),true).actions;
 assert.doesNotMatch(base,/측정 전용/);assert.match(base,/남은 공용 2\/2회/);
});

function firstRun(seconds){
 const s=g.createGrowth(0,{},200,{version:2,sequence:0,final:false,tuningVersion:3,slurryCostVersion:2});
 return run(s,seconds,{input:g.openingControls(s).input});
}
test('a paid comparison uses forecast for the gap but the specification for the next adjustment',()=>{
 for(const [seconds,quality,direction] of [[146,'under',/늘려/],[157,'good',/규격 안/],[187,'over',/줄여/]]){
  const unmeasured=firstRun(seconds),hidden=g.visibleRows(unmeasured)[0];
  assert.equal(view.firstComparison(hidden),'');
  assert.equal(view.measurementFeedback(unmeasured,hidden),'');
  assert.equal(view.secondWaferHint(unmeasured,{}),'');
  const s=measure(unmeasured),saved=g.serialize(s),row=g.visibleRows(s)[0];
  assert.equal(row.quality,quality);
  assert.match(view.firstComparison(row),seconds===146?/10\.94 nm 적음/:/적음/);
  assert.match(view.measurementFeedback(s,row),direction);
  assert.match(view.measurementFeedback(s,row),/사용량/);
  const restored=g.restore(saved);
  assert.equal(view.measurementFeedback(restored,g.visibleRows(restored)[0]),view.measurementFeedback(s,row));
  assert.equal(g.serialize(s),saved);
 }
});
test('second wafer uses the live preview, both inclusive edges, and no stale advice after a setup change',()=>{
 const s=advance(measure(firstRun(146))),input=s.rows[0].input;
 const preview=require('../workshop-view.js').preview;
 const hint=(seconds,settings=input,auto=false)=>view.secondWaferHint(s,preview(s,settings,seconds),g.estimateWarning(s,settings),auto);
 assert.match(hint(146),/늘려/);
 assert.match(hint(157),/규격 안/);
 assert.match(hint(187),/줄여/);
 for(const removal of Object.values(g.orderBounds(g.orderSpec(s)))){
  assert.match(view.secondWaferHint(s,{seconds:157,removal}),/규격 안/);
 }
 for(const key of ['pressure','wafer_rotation_pct','stage_rotation_pct','slurry_c_pct']){
  const message=hint(146,{...input,[key]:input[key]+1});
  assert.match(message,/조건/);
  assert.doesNotMatch(message,/늘려|줄여|규격 안/);
 }
 assert.match(hint(187,input,true),/종점/);
 assert.match(view.secondWaferHint(s,{seconds:240,removal:100}),/최대/);
 assert.match(view.secondWaferHint(s,{seconds:30,removal:200}),/최소/);
 assert.equal(view.secondWaferHint(run(s,157),{}),'');
});
test('measurement feedback handles restart, older samples, maintenance, stop and the last blank',()=>{
 const feedback=(s,n=s.rows.length)=>view.measurementFeedback(s,g.visibleRows(s)[n-1]);
 const restart=measure(run(g.create(2),120));
 assert.match(feedback(restart),/재시작.*\n.*바로 늘리면/);
 const old=advance(run(g.create(1),130));
 const newer=advance(measure(run(old,140)));
 assert.match(feedback(act(newer,'measure',{wafer:1}),1),/W2/);
 assert.match(feedback(act(act(old,'service'),'measure',{wafer:1})),/교체 전/);
 const changed=advance(run(old,140,{input:g.settings({pressure:260})}));
 assert.match(feedback(act(changed,'measure',{wafer:1}),1),/조건이 바뀌/);
 const stopped=measure(run(advance(measure(run(g.create(0,{endpoint:1}),140))),240));
 assert.match(feedback(stopped),/종점 감지/);
 let s=g.create(1);
 for(let i=1;i<6;i++)s=advance(run(s,130));
 assert.match(feedback(measure(run(s,130))),/최종 검사/);
});
