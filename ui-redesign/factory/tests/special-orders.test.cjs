const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game-model.js');
const course=require('../growth-course.js');
const story=require('../customer-story.js');
const dialogue=require('../customer-dialogue.js');

const visits=[
  [4,9,'rush'],[6,1,'budget'],[9,5,'precision'],[13,12,'precision'],
  [15,9,'rush'],[15,12,'precision'],[17,4,'budget'],[18,6,'rush'],[18,3,'precision']
];
function start(sequence,order,pad=0){
  const progress=course.create();
  progress.choice={sequence,order};
  const a=course.assignment(progress,sequence);
  assert.equal(a.order,order);
  return game.createGrowth(a.order,{pad},1000,a.context);
}

// Example strategies use only the displayed prediction and two readings, never hidden removal.
function play([sequence,order,kind],tune=true,pad=0){
  let s=start(sequence,order,pad);
  const act=(type,fields)=>s=game.transition(s,{type,...fields});
  const initial=game.openingControls(s).input;
  const fast={pressure:269,wafer_rotation_pct:134,stage_rotation_pct:144,slurry_c_pct:137};
  const cheap=order===4?{pressure:263.5,wafer_rotation_pct:100,stage_rotation_pct:100,slurry_c_pct:74}
    :{pressure:262,wafer_rotation_pct:98,stage_rotation_pct:100,slurry_c_pct:70};
  const steady=game.settings({wafer_rotation_pct:88,stage_rotation_pct:90,pressure:264});
  for(let n=0;n<6;n++){
    let input=tune?game.settings(kind==='rush'?fast:cheap):initial;
    let duration=game.recommendation(s,input);
    if(tune&&kind==='precision'){
      duration=150;
      const factor=n===0?1:n<=3?1.012:1.01;
      const ratio=game.orderSpec(s).target*factor/(game.estimate(s,steady)*duration/60);
      input=game.settings({...steady,slurry_c_pct:Math.round(1000*ratio/(2-ratio))/10});
    }
    // Include the B-grade surcharge when testing the revised machining budget.
    const operation=kind==='budget'?{kind:'landing',action:'pass',retries:0,score:78,assisted:false}:undefined;
    act('run',{input,duration,operation});
    if(n===0||n===3)act('measure');
    act('advance');
  }
  act('inspect',{count:6});
  act('ship');
  return s;
}

test('특별 주문은 새 일정의 해당 방문에만 배정하고 대화·의뢰서에 같은 조건을 쓴다',()=>{
  const progress=course.create();
  for(let i=0;i<21;i++){
    const a=course.assignment(progress,i);
    assert.equal(!!a.context.commissionVersion,visits.some(([seq])=>seq===i));
    assert.equal(course.assignment({...progress,scheduleVersion:1},i).context.commissionVersion,undefined);
  }
  for(const [seq,order,kind] of visits){
    const s=start(seq,order),rule=story.specialOrder(s),intro=dialogue.briefing(s);
    assert.equal(rule.kind,kind);
    assert.equal(intro.lines.length,5);
    assert.ok(intro.request.goal.includes(rule.condition));
    assert.ok(intro.lines[3].includes(String(rule.limit)));
    assert.match(intro.lines[4],/압력|회전|유량/);
  }
  assert.equal(story.specialOrder(start(21,9)).kind,'rush');
  assert.equal(course.assignment({...progress,unlockedAt:20},20).context.commissionVersion,undefined);
  assert.equal(story.specialOrder(game.create(1)),null);
});

test('기본 장비에서 시간만 추천값으로 바꾼 경우와 조건을 함께 조정한 경우가 구별되며 패드 전 단계에서 달성 가능하다',()=>{
  for(const visit of visits){
    assert.equal(story.evaluation(play(visit,false)).achieved,false,visit.join('/'));
    for(const pad of [0,1,2]){
      const s=play(visit,true,pad),result=story.evaluation(s);
      assert.equal(result.achieved,true,visit.join('/')+' pad='+pad);
      assert.equal(result.numbers.length,3);
      assert.equal(story.reaction(s).mood,'delighted');
      assert.deepEqual(story.evaluation(game.restore(game.serialize(s))),result);
    }
  }
});

test('특별 조건이 없는 기존 세션은 이전 목표를 유지하며 동일 이벤트의 판정·잔액·대금이 같다',()=>{
  for(const visit of visits.slice(0,3)){
    const s=play(visit),old=JSON.parse(game.serialize(s));
    delete old.growthContext.commissionVersion;
    const original=game.restore(old);
    assert.equal(story.specialOrder(original),null);
    assert.equal(story.evaluation(original).metric,story.contract(s.order).metric);
    assert.deepEqual(original.rows,s.rows);
    assert.equal(original.wallet,s.wallet);
    assert.deepEqual(game.summary(original),game.summary(s));
    assert.deepEqual(JSON.parse(game.serialize(original)),old);
  }
});

test('미측정 장은 조건 후보 수만 공개하고 폐기 시 제외한다',()=>{
  let s=start(4,9);
  const act=(type,fields)=>s=game.transition(s,{type,...fields});
  const input=game.settings({pressure:269,wafer_rotation_pct:134,stage_rotation_pct:144,slurry_c_pct:137});
  act('run',{input,duration:80});
  assert.deepEqual(story.specialProgress(s),{pending:1,numbers:[],spread:null});
  assert.equal(story.evaluation(s),null);
  act('measure');act('advance');
  act('run',{input,duration:90});
  assert.equal(story.specialProgress(s).pending,1);
  act('measure');
  assert.deepEqual(story.specialProgress(s).numbers,[2]);
  act('discard');
  assert.deepEqual(story.specialProgress(s),{pending:0,numbers:[],spread:null});
});

test('긴급은 실제 정지 시간, 저비용은 개별 가공비를 보며 조건을 충족한 장이 두 장이면 실패한다',()=>{
  for(const visit of visits.slice(0,2)){
    const s=play(visit),rush=visit[2]==='rush';
    const field=rush?'actualDuration':'processingFee',limit=rush?95:17;
    for(const row of s.rows){row.duration=165;row[field]=limit+1;}
    const good=s.rows.filter(r=>r.quality==='good');
    for(const row of good.slice(0,3))row[field]=limit;
    assert.equal(story.evaluation(s).achieved,true);
    good[2][field]+=rush?0.01:1;
    assert.equal(story.evaluation(s).achieved,false);
    assert.equal(story.reaction(s).mood,'accepted');
  }
});

test('정밀은 150초 설정 규격품 중 가장 가까운 세 장을 선택하고 3 nm 경계를 지킨다',()=>{
  const s=play(visits[2]);
  const amounts=[151,149,152,155,152.5,150];
  s.rows.forEach((r,i)=>{r.removed=amounts[i];r.quality='good';r.duration=150;});
  s.rows[2].duration=149;
  s.rows[4].quality='under';
  assert.deepEqual(story.evaluation(s).numbers,[1,2,6]);
  s.rows[0].removed=152;
  assert.equal(story.evaluation(s).spread,3);
  assert.equal(story.evaluation(s).achieved,true);
  s.rows[0].removed=152.001;
  assert.equal(story.evaluation(s).achieved,false);
  assert.equal(story.evaluation(s).numbers.length,2);
});
