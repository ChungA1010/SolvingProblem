const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const story=require('../customer-story.js');
const dialogue=require('../customer-dialogue.js');

const growth=(order,sequence=0,final=false)=>game.createGrowth(order,{},1000,{version:2,sequence,final,tuningVersion:2});
function settled(order,{measure=[],sequence=3}={}){
  let s=growth(order,sequence);const input=game.openingControls(s).input;
  for(let w=1;w<=6;w++){
    s=game.transition(s,{type:'run',input,duration:game.recommendation(s,input)});
    if(measure.includes(w))s=game.transition(s,{type:'measure'});
    s=game.transition(s,{type:'advance'});
  }
  s=game.transition(s,{type:'inspect',count:game.lotRows(s).length});
  return game.transition(s,{type:'ship'});
}
const seeds=Array.from({length:30},(_,i)=>'visit-'+i);

test('every customer has a voice and every order template has a job and a process tip',()=>{
  for(const c of story.customers){
    const p=dialogue.personas[c.id];assert.ok(p,c.id);
    const added=['gradlab','equipment','teacher','quality'].includes(c.id),minimum=added?{greet:3,returning:2,chat:3,handover:2}:{greet:5,returning:3,chat:6,handover:3};
    for(const key of ['greet','returning','chat','handover'])assert.ok(p[key].length>=minimum[key],`${c.id}.${key}`);
    for(const mood of ['delighted','accepted','retry'])assert.ok(p.farewell[mood].length>=(added?2:3),`${c.id}.${mood}`);
  }
  assert.equal(dialogue.orders.length,game.orders.length);
  for(const [index,o] of dialogue.orders.entries()){
    const minimum=[5,6,11,12].includes(index)?2:3;
    assert.ok(o.scenes.length>=minimum,`order ${index} scenes`);
    assert.ok(o.tips.length>=minimum,`order ${index} tips`);
  }
  assert.ok(dialogue.orders[10].finalScenes.length>=3,'final scenes');
});

test('the first two bubbles identify the project and what the wafers will be used for',()=>{
  const projects={
    research:/온도/, startup:/손목|밴드|활동량/, production:/광센서/,
    mirae:/마이크/, nuru:/습도/, taeo:/별|천문대|망원경|밤하늘/,
    gradlab:/논문|졸업/, equipment:/시연|장비/, teacher:/반도체|동아리/, quality:/자동차|차에 들어갈/
  };
  const uses=[/센서/,/센서/,/광센서/,/센서/,/센서/,/비교|논문/,/장비|시연/,/센서/,/센서/,/검출기/,/광센서/,/관찰/,/시험/];
  for(const [index,order] of dialogue.orders.entries()){
    const id=story.contract(index).profile.id,voice=dialogue.personas[id];
    for(const opening of [...voice.greet,...voice.returning])assert.match(opening,projects[id],opening);
    for(const scene of [...order.scenes,...(order.finalScenes||[])]){
      assert.match(scene,/웨이퍼/,scene);
      assert.match(scene,uses[index],scene);
    }
    for(const final of order.finalScenes?[false,true]:[false]){
      const state=growth(index,final?20:3,final);
      for(const seed of seeds){
        const [intro,job]=dialogue.briefing(state,{seed}).lines;
        assert.match(intro,projects[id]);
        assert.ok((final?order.finalScenes:order.scenes).includes(job),job);
      }
    }
  }
});

test('the briefing always states the accepted range, the count needed and the extra goal',()=>{
  for(const order of story.campaignOrders){
    const s=growth(order,3),o=game.orderSpec(s),before=game.serialize(s),b=dialogue.briefing(s,{seed:'x',day:2});
    assert.equal(b.lines.length,5);
    assert.equal(b.request.low,Number((o.target*(100-o.tolerance)/100).toFixed(4)));
    assert.equal(b.request.high,Number((o.target*(100+o.tolerance)/100).toFixed(4)));
    assert.ok(b.lines[2].includes(`${o.target} nm씩, ${b.request.low}~${b.request.high} nm`));
    assert.match(b.lines[2],/3장 이상/);
    assert.ok(b.lines[3].includes(story.goalLabel(order)));
    assert.ok(dialogue.orders[order].tips.includes(b.lines[4]));
    assert.equal(game.serialize(s),before,'talking never changes the order');
  }
});

test('the same visit repeats its lines and different visits sound different',()=>{
  const s=growth(0);
  assert.deepEqual(dialogue.briefing(s,{seed:'run-a'}).lines,dialogue.briefing(s,{seed:'run-a'}).lines);
  for(const order of [0,1,2,7,8,9]){
    const st=growth(order,3),openers=new Set(),scenes=new Set(),tips=new Set();
    for(const seed of seeds){const l=dialogue.briefing(st,{seed,day:4}).lines;openers.add(l[0]);scenes.add(l[1]);tips.add(l[4]);}
    assert.ok(openers.size>=4,`order ${order} openers ${openers.size}`);
    assert.ok(scenes.size>=3&&tips.size>=3,`order ${order} scenes ${scenes.size}, tips ${tips.size}`);
  }
});

test('small talk follows the shop\'s reputation as the days go on',()=>{
  const s=growth(0),lines=day=>new Set(seeds.map(seed=>dialogue.briefing(s,{seed,day}).lines[0]));
  assert.ok([...lines(1)].some(l=>/새로 연 공방|간판이 새것/.test(l)));
  assert.ok(![...lines(7)].some(l=>/새로 연 공방|간판이 새것/.test(l)));
  assert.ok([...lines(7)].some(l=>/유명|다른 연구실/.test(l)));
});

test('the final order asks for four wafers and a fresh measurement instead of an extra goal',()=>{
  const b=dialogue.briefing(growth(10,20,true),{seed:'f'});
  assert.equal(b.request.needed,4);assert.equal(b.request.goal,null);
  assert.match(b.lines[2],/147~153 nm/);assert.match(b.lines[3],/측정한 기록/);
});

test('a returning customer remembers the last settled order of the same person',()=>{
  const first=settled(0,{measure:[1,4],sequence:0});
  const remembered=dialogue.briefing(growth(3,9),{history:[first],seed:'r'}).lines[0];
  assert.match(remembered,new RegExp(`지난번.*${game.summary(first).good}장`));
  assert.ok(dialogue.personas.research.returning.some(g=>remembered.startsWith(g)));
  assert.ok(!/지난번/.test(dialogue.briefing(growth(1,1),{history:[first],seed:'r'}).lines[0]),'a different customer has no memory line');
});

test('handover and farewell lines come from the customer\'s own voice and follow the mood',()=>{
  const s=growth(8,4);
  assert.ok(dialogue.personas.nuru.handover.includes(dialogue.handover(s,'a')));
  for(const mood of ['delighted','accepted','retry'])assert.ok(dialogue.personas.nuru.farewell[mood].includes(dialogue.farewell(s,mood,'a')));
  assert.ok(dialogue.personas.nuru.farewell.accepted.includes(dialogue.farewell(s,undefined,'a')));
});

test('the debrief names the player\'s own actions and stays silent before shipment',()=>{
  assert.equal(dialogue.debrief(growth(0)),null);
  assert.match(dialogue.debrief(settled(0)),/측정 기록이 하나도 없/);
  assert.match(dialogue.debrief(settled(0,{measure:[1,4]})),/1번 장을 재고 시간을 늘려.*2번 장이 범위/);
  assert.match(dialogue.debrief(settled(2,{measure:[1],sequence:5})),/재시작 영향/);
});
