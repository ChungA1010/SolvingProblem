// Run with node factory/tools/campaign-balance.cjs [runs] [first seed] [scenario ...]
// Offline only. Actions are synthetic. All orders, charges, practical evidence and settlements
// run through production reducers. No hidden wafer result is used to choose a control.
'use strict';
const g=require('../game-model.js'),u=require('../factory-upgrades.js'),camp=require('../campaign-model.js');
const c=require('../growth-course.js'),concepts=require('../concept-learning.js'),arcade=require('../microgame-arcade.js');
const risk=require('../operation-risk.js'),guide=require('../game-guidance.js'),story=require('../customer-story.js');
const profiles={
  novice:  {measure:.62,again:.45,adjust:.69,change:.08,restart:.35,error:3,fail:.34,recover:.58,manual:.65,score:73,seconds:1.38},
  typical: {measure:.89,again:.75,adjust:.90,change:.19,restart:.78,error:2,fail:.18,recover:.78,manual:.51,score:84,seconds:1},
  expert:  {measure:.99,again:.94,adjust:.99,change:.30,restart:.98,error:1,fail:.06,recover:.94,manual:.33,score:94,seconds:.78}
};
// Separate streams for the bag and decisions. Replaying a seed does not couple draw order
// to how many buttons were pressed during a previous recovery.
function random(seed){
  let x=seed|0;
  return ()=>{x=x+0x6D2B79F5|0;let t=Math.imul(x^x>>>15,1|x);
    t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
}
const gameSeconds={landing:5,slurry:9,condition:11,surface:15,rinse:10,pressure:10,endpoint:8};
const bounded=n=>Math.min(240,Math.max(30,Math.round(n)));
const round=n=>Math.round(n*100)/100;
function play(name,seed,scenario='current',check=false){
  const p=profiles[name],before=scenario==='before';
  const modes={before:0,current:0,guided:.5,practised:.85,full:1,coach:.5,closingCoach:.5,earlyCoach:1,rinseStress:.5,shortLot:.5,noShop:0,manual:0,auto:0};
  if(!Object.hasOwn(modes,scenario)||!Object.hasOwn(profiles,name))throw Error('Unknown policy');
  const draws=random(seed),learning={version:1,completed:[...concepts.ids]};
  let deck=arcade.newDeck(false,null,draws),recent=[],progress=c.create(),growth=camp.initialize(u.create(2)),enabled=scenario==='earlyCoach';
  const stats={seed,orders:0,started:0,good:0,short:0,tries:0,discarded:0,accidents:0,retry:0,automatic:0,manual:0,
    repeat:0,measures:0,support:0,bought:0,firstBuy:0,fees:0,wait:0,play:0,day:[],kinds:{},
    prompts:0,aligned:0,emptyOrders:0,byTask:{}};
  // Seconds of active time before opening, for chapters and daily reviews. No idle time.
  let active=65+concepts.ids.length*18+c.questions.length*9,blocked='';
  const buyList=['pad','care','metrology','endpoint','care','pad','endpoint'];
  for(let seq=0;seq<21;seq++){
    const day=1+Math.floor(seq/3),id='sim-'+seq;
    const options=c.choices(seq,progress),r=random(seed*31337+seq*17);
    if(options.length>1)progress.choice={sequence:seq,order:options[Math.floor(r()*options.length)]};
    const a=c.assignment(progress,seq);
    if(camp.canSupport(growth,id)){growth=camp.support(growth,id);stats.support++;}
    let s=g.createGrowth(a.order,growth.levels,growth.balance,a.context);
    // A sensitivity case, not an assumption that every user accepts help.
    if(scenario==='coach'||(scenario==='closingCoach'&&seq%3===0))enabled||=c.assistance(progress,growth,s).available;
    const help=enabled;
    const uptake=help?1:modes[scenario];
    const act=(type,fields={})=>{s=g.transition(s,{type,...fields});};
    const spec=g.orderSpec(s),rule=story.specialOrder(s),special=rule?.kind;
    let input=g.openingControls(s).input,lastDuration=0;
    const restart=s.order===2&&r()<p.restart,experiment=r()<p.change;
    if(special==='rush')input=g.settings({pressure:269,wafer_rotation_pct:140,stage_rotation_pct:140,slurry_c_pct:128});
    if(special==='budget')input=g.settings({pressure:258,slurry_c_pct:72});
    if(s.order>0&&s.wear>0&&g.availableForActions(s)>=spec.serviceCost&&r()<p.change*.38)act('service');
    // Arrival, reading the order, manual setup, inspecting, delivery and dialogue.
    active+=29;stats.orders++;
    for(let n=1;n<=spec.count;n++){
      if(scenario==='shortLot'&&!a.context.final&&n>5)break;
      const rnd=random(seed*100003+seq*301+n),[change,aim,offset,fail,hard,choice,success,grade,take,attention]=Array.from({length:10},rnd);
      const changed=n===3&&experiment;
      if(changed)input={...input,stage_rotation_pct:input.stage_rotation_pct+(change<.5?-4:4)};
      const expected=g.recommendation(s,input);
      const next=lastDuration&&!changed&&(s.lastMeasured!==n-1||aim>p.adjust);
      const drift=name==='expert'&&s.lastMeasured?1:0;
      let duration=next?lastDuration:bounded(expected+Math.round((2*offset-1)*p.error)+drift);
      if(s.lastMeasured===n-1&&rnd()<uptake){
        const hint=guide.timeCue(s,input,duration,help?null:rule);
        if(hint&&hint.target!==duration){duration=hint.target;stats.aligned++;}
      }
      lastDuration=duration;
      const base=g.processingQuote(s,input,duration).total;
      if(base>s.wallet){stats.short++;break;}
      const kind=deck[0],policy=risk.policy(s,kind);
      if(recent.includes(kind))stats.repeat++;
      recent=[...recent,kind].slice(-3);
      deck=arcade.advance(deck,draws,before?[]:recent);
      stats.kinds[kind]=(stats.kinds[kind]||0)+1;
      stats.started++;stats.tries++;
      // Load, fine-tune, play and read the result. Scores stand in for motor skill.
      active+=3.5+(next&&duration===s.rows.at(-1).duration?1:5)+gameSeconds[kind];
      let action='pass',retries=0;
      // Sensitivity test only. Keep the same random stream and grading rules.
      const extraMiss=scenario==='rinseStress'&&kind==='rinse'?0.15:0;
      const miss=fail<p.fail*(.93+.025*day)+extraMiss;
      const task=stats.byTask[kind]??={runs:0,accidents:0,retry:0,discarded:0,extra:0,saved:0};
      task.runs++;
      if(miss&&day>1){
        stats.accidents++;active+=4;
        const critical=day>=6&&['surface','endpoint'].includes(kind)&&hard<(day===6?.18:.26);
        const manual=policy.free||scenario==='manual'||(scenario!=='auto'&&choice<p.manual);
        if(critical)action='critical';
        else if(manual&&s.wallet>=base+(policy.free?0:policy.price)){
          stats.retry++;stats.tries++;retries=1;active+=gameSeconds[kind]+2;
          if(success<p.recover){stats.manual++;action='manual';}
          else if(policy.single)action='lost';
          else action=s.wallet>=base+(policy.free?0:policy.price)+policy.automatic?'auto':'scrap';
        }else action=s.wallet>=base+policy.automatic?'auto':'scrap';
        if(action==='auto')stats.automatic++;
      }
      const operation={kind,action,retries,...(!before&&day>=4&&action==='manual'?{repairVersion:2}:{}),
        ...(['pass','manual'].includes(action)?{
        assisted:action==='manual',score:Math.min(100,Math.round(p.score+grade*22-11))}:{})};
      act('run',{input,duration,endpointEnabled:true,...(day>1?{operation}:{})});
      const row=s.rows.at(-1);
      task.accidents+=Number(action!=='pass');
      task.retry+=retries;
      task.discarded+=Number(!!row.discarded);
      task.extra+=Math.max(0,row.operationDelta||0);
      task.saved+=Math.max(0,-row.operationDelta||0);
      stats.fees+=row.operationDelta||0;
      if(row.discarded){stats.discarded++;continue;}
      stats.wait+=6/(before?1:guide.playbackSpeed(s));
      active+=2;
      const first=n===(restart?2:1),later=n===4||(n===5&&s.equipment?.metrology),wants=first||later||changed;
      const follow=take<(first||changed?p.measure:p.again)&&wants;
      const prompted=attention<uptake&&guide.measureCue(s,row);
      if((follow||prompted)&&g.actions(s).remaining&&g.availableForActions(s)>=spec.measureCost){
        if(!follow)stats.prompts++;
        act('measure');stats.measures++;active+=4;stats.wait+=2;
      }
      act('advance',{keepOpen:true});
    }
    act('finishLot');
    const count=g.lotRows(s).length;
    if(count)act('inspect',{count});
    stats.wait+=count*.65;act('ship');
    if(check){const restored=g.restore(g.serialize(s));if(!restored||restored.wallet!==s.wallet)throw Error('journal '+seq);}
    growth=camp.sync(growth,id,s);progress=c.reconcile(progress,growth,learning,s,id);
    stats.good+=g.summary(s).good;
    if(!g.summary(s).good)stats.emptyOrders++;
    if(seq===19){
      stats.gateProfit=camp.profit(growth);
      stats.money=stats.gateProfit>=c.target;
      stats.learned=c.learned(progress,learning);
      stats.unlocked=progress.unlockedAt===20;
      if(!stats.money)blocked='profit';else if(!stats.learned)blocked='learning';
    }
    if((seq+1)%3===0){
      for(const q of c.pending(progress,day))progress=c.answer(progress,q.id,q.answer);
      progress=c.reconcile(progress,growth,learning,s,id);
      active+=20;
      if(day<7&&scenario!=='noShop'){
        const item=buyList.find(k=>u.offer(growth,k).canBuy);
        if(item){growth=u.transition(growth,{type:'buy',id:item});stats.bought++;stats.firstBuy||=day;}
      }
      stats.day.push(camp.profit(growth));
    }
    if(seq===20&&stats.unlocked&&!progress.finalPassed)blocked=g.summary(s).good<4?'quality':'measurement';
  }
  if(check&&!u.restore(u.serialize(growth)))throw Error('wallet');
  return {...stats,profit:camp.profit(growth),passed:progress.finalPassed,blocked,play:round((active*p.seconds+stats.wait)/60)};
}
function summarize(rows){
  const avg=k=>round(rows.reduce((sum,row)=>sum+Number(row[k]),0)/rows.length);
  const byTask=Object.fromEntries(Object.keys(gameSeconds).map(kind=>{
    const totals={};
    for(const key of ['runs','accidents','retry','discarded','extra','saved']){
      totals[key]=rows.reduce((sum,row)=>sum+(row.byTask[kind]?.[key]??0),0);
    }
    return [kind,totals];
  }));
  const range=k=>{const values=rows.map(r=>r[k]).sort((a,b)=>a-b);return [.1,.5,.9].map(f=>values[Math.floor(f*values.length)]);};
  return {n:rows.length,byTask,blocks:Object.fromEntries(['profit','learning','quality','measurement'].map(k=>[k,rows.filter(r=>r.blocked===k).length])),
    passes:rows.filter(r=>r.passed).length,helped:rows.filter(r=>r.support).length,shortages:rows.filter(r=>r.short).length,
    buyDay:rows.filter(r=>r.firstBuy).length?round(rows.reduce((n,r)=>n+r.firstBuy,0)/rows.filter(r=>r.firstBuy).length):null,
    average:Object.fromEntries('money learned unlocked profit started good tries repeat accidents retry automatic manual fees discarded measures bought wait play prompts aligned emptyOrders'.split(' ').map(k=>[k,avg(k)])),
    p10_50_90:{gateProfit:range('gateProfit'),profit:range('profit'),minutes:range('play')},
    days:rows[0].day.map((_,d)=>round(rows.reduce((n,r)=>n+r.day[d],0)/rows.length))};
}
module.exports={profiles,play,summarize};
if(require.main===module){
  const [count='100',start='101',...modes]=process.argv.slice(2);
  if(!Number.isSafeInteger(+count)||+count<1||!Number.isSafeInteger(+start))throw Error('invalid seeds');
  for(const scenario of modes.length?modes:['before','current','guided'])for(const name of Object.keys(profiles)){
    const rows=Array.from({length:+count},(_,i)=>play(name,+start+i,scenario,!i));
    console.log(JSON.stringify({scenario,name,start:+start,...summarize(rows)}));
  }
}
