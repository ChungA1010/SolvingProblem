const {test}=require('node:test');
const assert=require('node:assert/strict');
const g=require('../game-model.js');
const risk=require('../operation-risk.js');
const camp=require('../campaign-model.js');
const {simulate}=require('./helpers/growth-playthrough.cjs');
const growth=(day,wallet=200)=>g.createGrowth(1,{},wallet,{version:2,sequence:(day-1)*3,final:false});
const run={type:'run',input:g.settings(),duration:120};
const process=(s,operation)=>g.transition(s,{...run,operation});
const next=s=>g.transition(s,{type:'advance',keepOpen:true});
const op=(action,retries=0,kind='landing',score=80,assisted=false)=>({
  kind,action,retries,...(['manual','pass'].includes(action)?{score,assisted}:{})
});
const last=s=>s.rows.at(-1);
const replay=s=>assert.deepEqual(g.restore(g.serialize(s)),s);

test('practice, legacy, first day and existing records cannot acquire a fee on reload',()=>{
  for(const s of [g.create(),g.createFunded(),growth(1)]){
    const before=g.transition(s,run);
    replay(before);assert.equal(last(before).operation,undefined);
    assert.throws(()=>process(s,op('auto')));
  }
  for(const day of [2,7,12])replay(g.transition(growth(day),run));
});
test('normal grades change only the charge; a helped S cannot farm savings',()=>{
  const s=growth(3),baseline=last(g.transition(s,run));
  for(const [n,assisted,delta] of [[95,false,-3],[100,true,0],[94,false,0],[85,false,0],[84,false,5],[70,false,5],[69,false,10]]){
    const done=process(s,op('pass',0,'pressure',n,assisted));
    const row=last(done);
    for(const k of ['rate','removed','quality','error','duration','actualDuration','wear','pad','endpointStopped'])
      assert.equal(row[k],baseline[k]);
    assert.equal(row.processingFee,baseline.processingFee+delta);
    assert.equal(done.wallet,s.wallet-row.processingFee);
    replay(done);
  }
});
test('one direct repair is free per order on days 2 and 3; each later retry has a price',()=>{
  for(const day of [2,3]){
    const s=process(growth(day),op('manual',1));
    assert.equal(last(s).operationDelta,0);
    const second=process(next(s),op('manual',1,'slurry'));
    assert.equal(last(second).operationDelta,15);
    assert.equal(last(process(next(second),op('auto',2,'pressure'))).operationDelta,30);
    replay(second);
  }
});
test('all seven manual repairs are priced and a failed repair from day four consumes exactly one blank',()=>{
  const s=growth(4);
  for(const [kind,price] of Object.entries({pressure:5,landing:10,condition:10,rinse:10,rotation:10,endpoint:10,surface:15,slurry:15})){
    const m=process(s,op('manual',1,kind));
    assert.equal(last(m).operationDelta,price);
    assert.equal(m.phase,'result');
    const lost=process(s,op('lost',1,kind));
    assert.equal(lost.phase,'setup');assert.equal(lost.rows.length,1);
    assert.equal(last(lost).discarded,true);assert.equal(last(lost).operationDelta,price);
    assert.equal(g.lotRows(lost).length,0);
    assert.throws(()=>g.transition(lost,{type:'measure'}));
    assert.throws(()=>g.transition(lost,{type:'advance'}));
    assert.throws(()=>process(s,op('manual',2,kind)));
    assert.throws(()=>process(s,op('auto',1,kind)));
    replay(lost);
  }
});
test('the critical surface and endpoint limits start on day six; early stops never trigger them',()=>{
  for(const [day,limit,delay] of [[6,10,1.5],[7,8,1.2],[9,8,1.2]]){
    const s=growth(day),p=risk.policy(s,'surface');
    assert.equal(risk.critical(p,'surface',{over:limit-1}),false);
    assert.equal(risk.critical(p,'surface',{over:limit}),true);
    assert.equal(risk.critical(p,'endpoint',{elapsed:7+delay-.01,decisionAt:7}),false);
    assert.equal(risk.critical(p,'endpoint',{elapsed:7+delay,decisionAt:7}),true);
    assert.equal(risk.critical(p,'endpoint',{elapsed:3,decisionAt:7}),false);
    assert.equal(risk.critical(p,'rotation',{over:100}),false);
    assert.throws(()=>process(s,op('critical',0,'slurry')));
    replay(process(s,op('critical',0,'surface')));
  }
  assert.throws(()=>process(growth(5),op('critical',0,'endpoint')));
});
test('a damaged piece can never be inspected or sold, even in an all-scrap lot',()=>{
  let s=growth(6);
  for(let i=0;i<6;i++)s=process(s,op('scrap'));
  assert.throws(()=>process(s,op('auto')));
  s=g.transition(s,{type:'finishLot'});assert.ok(g.inspectionDone(s));
  s=g.transition(s,{type:'ship'});assert.equal(g.summary(s).revenue,0);
  assert.equal(g.summary(s).good,0);assert.equal(g.summary(s).total,0);
  assert.ok(g.visibleRows(s).every(r=>r.discarded&&r.removed===null));
  replay(s);
});
test('an expensive recovery cannot overdraw the wallet or prevent basic disposal',()=>{
  const base=g.processingQuote(growth(4),run.input,run.duration).total;
  const s=growth(4,base);
  assert.throws(()=>process(s,op('auto')));
  assert.throws(()=>process(s,op('manual',1)));
  assert.equal(process(s,op('scrap')).wallet,0);
  assert.equal(process(s,op('pass')).wallet,0);
  assert.throws(()=>process(s,op('pass',0,'pressure',120)));
  assert.throws(()=>process(s,op('manual',-1)));
});
test('campaign daily totals, archive and synced balance account for incidents once',()=>{
  const p=simulate({count:9});p.setup();
  for(const event of [op('auto'),op('lost',1),op('pass',0,'pressure',100)]){
    p.act('run',{...run,operation:event});
    if(event.action!=='lost')p.act('advance',{keepOpen:true});
  }
  p.act('finishLot');p.act('inspect',{count:2});p.act('ship');
  const data=p.save(),s=g.restore(data.session),u=require('../factory-upgrades.js').restore(data.workshop);
  const daily=camp.dailySummary(u,4),bill=g.summary(s);
  assert.equal(daily.costs,bill.spent);assert.equal(daily.balance,s.wallet);
  assert.deepEqual(risk.totals([s]),{accidents:2,scrap:1,lost:s.rows[1].processingFee,extra:20,saved:3});
  assert.deepEqual(camp.sync(u,data.runId,s),u);replay(s);
});
