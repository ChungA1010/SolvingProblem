const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const game=require('../game-model.js'),story=require('../customer-story.js'),dialogue=require('../customer-dialogue.js');
const course=require('../growth-course.js'),shop=require('../counter-scene.js');
const {balance}=require('./helpers/roster-balance.cjs');
const newIds=['gradlab','equipment','teacher','quality'];
const oldSlots=[0,8,1,7,9,2,1,7,4,8,1,9,3,4,7,9,3,4,9,3,4];

test('ten fictional customers own valid contracts and former guest slots keep their indices',()=>{
  assert.equal(story.customers.length,10);assert.equal(new Set(story.customers.map(c=>c.id)).size,10);
  assert.equal(game.orders.length,13);assert.equal(story.contracts.length,13);
  assert.ok(!story.customers.some(c=>['lee','jensen'].includes(c.id)));
  assert.ok(game.orders.every(o=>!o.guest));
  for(const c of story.contracts)assert.ok(Number.isInteger(c.customer)&&story.customers[c.customer]);
  assert.deepEqual([5,6,11,12].map(i=>story.contract(i).profile.id),newIds);
  for(const name of ['customer-story.js','customer-dialogue.js','game-model.js'])
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),/이재용|젠슨|가상 특별 손님|메모리 공정 비교|AI 가속기/);
  for(const i of [5,6,11,12])for(const field of ['purpose','opening','specLead','priorityLead','advice','empty','partialAccepted','partialRetry','badge'])
    assert.ok(story.contracts[i][field]?.length>5,`${i} ${field}`);
});

test('appended recipes stay in the approved teaching range and inherit growth tolerance',()=>{
  for(const index of [11,12]){
    const o=game.orders[index];assert.ok(o.target>=135&&o.target<=165);
    assert.ok(o.wear>=30&&o.wear<=70);assert.ok(o.pad>=20&&o.pad<=60);
    assert.equal(o.count,6);assert.equal(o.goodPay,100);assert.equal(o.measureCost,5);assert.equal(o.serviceCost,30);
    for(const [sequence,tolerance] of [[0,2.5],[6,2.25],[12,2],[20,2]]){
      const a=course.assignment(course.create(),sequence);
      assert.equal(a.context.tuningVersion,3);
      const s=game.createGrowth(index,{},1000,{...a.context,final:false});
      assert.equal(game.orderSpec(s).tolerance,tolerance);
    }
  }
});

test('missing scheduleVersion restores the exact legacy 21-slot sequence and choice',()=>{
  const raw={...course.create(),choice:{sequence:18,order:3}};delete raw.scheduleVersion;
  const restored=course.restore(raw);assert.equal(restored.scheduleVersion,1);
  assert.deepEqual(Array.from({length:21},(_,i)=>course.assignment(restored,i).order),oldSlots.map((o,i)=>i===18?3:o));
  restored.choice=null;
  assert.deepEqual(Array.from({length:21},(_,i)=>course.assignment(restored,i).order),oldSlots);
  assert.deepEqual(course.choices(15,restored),[9,3]);assert.deepEqual(course.choices(18,restored),[9,3]);
  assert.equal(course.restore(JSON.parse(JSON.stringify(restored))).scheduleVersion,1);
  for(const sequence of [21,24,27])assert.deepEqual(course.choices(sequence,restored),[9,3]);
});

test('v2 includes all four newcomers and no day repeats a customer on either choice path',()=>{
  const p=course.create();assert.equal(p.scheduleVersion,2);
  assert.deepEqual(Array.from({length:9},(_,i)=>course.assignment(p,i).order),[0,8,1,7,9,2,1,7,11]);
  for(const final of [false,true])for(const day6 of [9,12])for(const day7 of [6,3]){
    const state={...p,unlockedAt:final?20:null},seen=new Set();
    for(let day=0;day<7;day++){
      const ids=[];
      for(let slot=0;slot<3;slot++){
        const seq=day*3+slot;
        if(seq===15)state.choice={sequence:seq,order:day6};
        if(seq===18)state.choice={sequence:seq,order:day7};
        const a=course.assignment(state,seq),id=story.contract(a.order).profile.id;
        ids.push(id);if(day>=3)seen.add(id);
        if(seq===20)assert.equal(a.order,final?10:2);
      }
      assert.equal(new Set(ids).size,3,`day ${day+1}: ${ids}`);
    }
    for(const id of newIds)assert.ok(seen.has(id),id);
  }
  assert.deepEqual(course.choices(15,p).map(i=>story.contracts[i].metric),['time','error']);
  assert.deepEqual(course.choices(18,p).map(i=>story.contracts[i].metric),['time','error']);
});

test('saved v2 choices and post-week retries retain the schedule and final timing',()=>{
  for(const [sequence,order] of [[15,12],[18,3],[21,12],[24,3]]){
    const p=course.restore({...course.create(),choice:{sequence,order}});
    assert.equal(course.assignment(p,sequence).order,order);
    assert.deepEqual(course.restore(JSON.parse(JSON.stringify(p))),p);
  }
  const p={...course.create(),unlockedAt:20};
  for(let day=7;day<12;day++){
    const ids=Array.from({length:3},(_,slot)=>story.contract(course.assignment(p,day*3+slot).order).profile.id);
    assert.equal(new Set(ids).size,3);
    assert.equal(course.assignment(p,day*3+2).order,10);
  }
  assert.equal(course.restore({...course.create(),choice:{sequence:18,order:12}}).choice,null);
});

test('pre-change completed orders 5 and 6 replay identical rows, wallet, payout and stars',()=>{
  const fixtures=require('./fixtures/reassigned-orders-v1.json');
  assert.equal(fixtures.length,8);
  for(const f of fixtures){
    const s=game.restore(f.save);assert.ok(s,`${f.index} ${f.mode}`);
    assert.equal(s.wallet,f.wallet);assert.deepEqual(game.summary(s),f.summary);
    assert.equal(crypto.createHash('sha256').update(JSON.stringify(s.rows)).digest('hex'),f.rowsHash);
    assert.equal(story.contract(s.order).profile.id,s.order===5?'gradlab':'equipment');
    assert.ok(story.reaction(s)?.message);
    if(s.order===6)assert.doesNotMatch(story.reaction(s).message,/[가-힣]요[.!?]/);
  }
});

test('new customers retain their voice for empty, partial and full shipments',()=>{
  for(const index of [5,6,11,12])for(const count of [0,3,6]){
    let s=game.createFunded(index,{},1000);
    const input=game.settings();
    for(let i=0;i<count;i++){
      s=game.transition(s,{type:'run',input,duration:game.recommendation(s,input)});
      if(i===0)s=game.transition(s,{type:'measure'});
      s=game.transition(s,{type:'advance',keepOpen:true});
    }
    s=game.transition(s,{type:'finishLot'});
    if(count)s=game.transition(s,{type:'inspect',count});
    s=game.transition(s,{type:'ship'});
    const r=story.reaction(s);assert.ok(r.message?.length>10);
    if([6,12].includes(index)){
      assert.doesNotMatch(r.message,/[가-힣]요[.!?]/);
      for(const q of story.questionList)assert.doesNotMatch(story.answer(index,q.id),/[가-힣]요[.!?]/);
    }
  }
});

test('best-star restore accepts all historical lengths, including 10 and 11',()=>{
  for(const length of [5,7,10,11,13]){
    const old=Array.from({length},(_,i)=>i%4),saved=[...old];
    assert.deepEqual(story.restoreBest(old),[...old,...Array(13-length).fill(0)]);assert.deepEqual(old,saved);
  }
  assert.deepEqual(story.restoreBest(Array(12).fill(3)),Array(13).fill(0));
  assert.deepEqual(story.restoreBest([3,2,1,0,99]),Array(13).fill(0));
});

test('each new visitor has deterministic short bubbles, full numbers and formal voices where needed',()=>{
  for(const index of [5,6,11,12]){
    const s=game.createGrowth(index,{},1000,{version:2,sequence:12,final:false,tuningVersion:3});
    const greetings=new Set(),scenes=new Set(),tips=new Set(),id=story.contract(index).profile.id;
    for(let visit=0;visit<40;visit++){
      const options={seed:`visitor-${visit}`,day:5},b=dialogue.briefing(s,options);
      assert.deepEqual(b,dialogue.briefing(s,options));assert.equal(b.lines.length,5);
      assert.ok(b.lines[2].includes(`${game.orderSpec(s).target} nm`));assert.match(b.lines[2],/6장 중 3장/);
      assert.ok(b.lines[3].includes(story.goalLabel(index)));
      for(const line of b.lines)assert.ok(shop.lines(line).length<=2,line);
      if(['equipment','quality'].includes(id))for(const line of b.lines)assert.doesNotMatch(line,/[가-힣]요[.!?]/);
      greetings.add(b.lines[0]);scenes.add(b.lines[1]);tips.add(b.lines[4]);
    }
    assert.ok(greetings.size>=3&&scenes.size>=2&&tips.size>=2);
    const p=dialogue.personas[id];for(const key of ['greet','returning','chat','handover'])assert.equal(new Set(p[key]).size,p[key].length);
    for(const mood of ['delighted','accepted','retry'])assert.ok(p.farewell[mood].includes(dialogue.farewell(s,mood,'x')));
  }
});

test('all campaign customers use matching RGBA sheets with three portrait frames',()=>{
  const names={research:'seoyun',startup:'dohyeon',production:'minjae',mirae:'mirae',nuru:'nuru',taeo:'taeo',
    gradlab:'haeun',equipment:'jungho',teacher:'sora',quality:'jihoon'};
  for(const c of story.customers){
    const art=shop.artwork(c.id);
    assert.equal(art.src,`./media/counter-art/${names[c.id]}-expressions.png`);
    const png=fs.readFileSync(path.resolve(__dirname,'..',art.src));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.toString('ascii',12,16),'IHDR');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[25]],[1774,887,6],c.name);
    assert.deepEqual(['neutral','accepted','retry'].map(m=>shop.artwork(c.id,m).position),['0% 0','50% 0','100% 0']);
    for(const mood of ['neutral','accepted','delighted','retry'])assert.equal(shop.artwork(c.id,mood).src,art.src);
  }
  assert.match(fs.readFileSync(path.join(__dirname,'..','game.html'),'utf8'),/id="invite-guest" hidden/);
});

test('v2 reaches 4000 P before order 21 on either late choice path without altering teaching payouts',()=>{
  for(const alternate of [false,true]){
    const r=balance({alternate});assert.ok(r.reached!==null&&r.reached<21,JSON.stringify(r));
    assert.ok(r.profit>=4000);assert.equal(r.report.length,21);
    for(const row of r.report)assert.equal(row.revenue,row.good*100);
    assert.ok(r.report.at(-1).good>=4);
  }
  assert.equal(balance({scheduleVersion:1,tuningVersion:2}).reached,14);
  assert.equal(balance({scheduleVersion:1,tuningVersion:3,revisedCosts:false}).reached,16);
});
