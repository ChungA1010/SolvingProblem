const {test}=require('node:test');
const assert=require('node:assert/strict');
const results=require('../microgame-results.js');
const micro=require('../polish-microgames.js');
test('records deduplicate an attempt, cap history and survive malformed saves',()=>{
 const record={id:'one',kind:'pressure',at:1,score:80,metric:'목표 유지 80%',success:true};
 const empty=results.restore(null),one=results.append(empty,record);
 assert.deepEqual(empty.items,[]);assert.equal(results.append(one,record).items.length,1);
 let s=one;for(let i=0;i<120;i++)s=results.append(s,{...record,id:'r'+i});assert.equal(s.items.length,100);
 for(const raw of [null,{},[],{version:1,items:[null,{}, {...record,score:Infinity},{...record,kind:'bad'}]}])assert.deepEqual(results.restore(raw).items,[]);
});
test('feedback is evidence based and cannot mutate engine state or imply yield',()=>{
 for(const kind of ['slurry','rotation','condition']){
   const r=micro.createRound(kind),before=JSON.stringify(r);r.phase='timeout';const terminal=JSON.stringify(r);
   const summary=results.summarize(kind,r);assert.equal(JSON.stringify(r),terminal);assert.ok(summary.metric);assert.ok(summary.next);assert.ok(Number.isFinite(summary.score));assert.equal(summary.grade,'재도전');
 }
 const p=results.summarize('pressure',{phase:'success',elapsed:8,insideTime:6,aboveTime:2,belowTime:0});assert.equal(p.score,75);assert.match(p.next,/떼/);
 const surf=results.summarize('surface',{phase:'failed',good:70,over:8,ridgesLeft:0});assert.match(surf.next,/굵은 패드/);
 const e=results.summarize('endpoint',{phase:'failed',elapsed:2,endpoint:9});assert.match(e.next,/첫 하강/);
});
test('completed attempts save once and preserve another tab’s newer records',()=>{
 const fs=require('node:fs'),vm=require('node:vm');let stored=null,writes=0;
 const element=()=>({children:[],append(...nodes){this.children.push(...nodes);},setAttribute(){},scrollIntoView(){},querySelector(){return null;}});
 const context={module:{exports:{}},document:{createElement:element},localStorage:{getItem(){return stored;},setItem(k,v){stored=v;writes++;}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../microgame-results.js'),'utf8'),context);
 const api=context.module.exports,dialog=element(),terminal={phase:'success',elapsed:10,insideTime:8,aboveTime:1,belowTime:1};
 api.begin(dialog,'pressure',{live:true,wafer:1});api.complete(dialog,'pressure',terminal);api.complete(dialog,'pressure',terminal);
 assert.equal(writes,1);assert.equal(JSON.parse(stored).items.length,1);
 const external={id:'other-tab',at:Date.now(),kind:'landing',score:84,success:true,metric:'external'};
 const save=JSON.parse(stored);save.items.push(external);stored=JSON.stringify(save);
 api.begin(dialog,'pressure');api.complete(dialog,'pressure',{...terminal,phase:'timeout'});
 const items=JSON.parse(stored).items;assert.equal(items.length,3);assert.ok(items.some(r=>r.id==='other-tab'));
 assert.equal(items.find(r=>r.wafer===1).mode,'주문');assert.equal(items.at(-1).grade,'재도전');
});

test('only a successful paid-order exercise shows the inspection note outside the score details',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const element=(tag)=>({tag,children:[],dataset:{},setAttribute(){},scrollIntoView(){},querySelector(){return null;},
   append(...nodes){this.children.push(...nodes);},insertBefore(node){this.append(node);}});
 const context={module:{exports:{}},document:{createElement:element},localStorage:{getItem(){return null;},setItem(){}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../microgame-results.js'),'utf8'),context);
 const api=context.module.exports;
 for(const kind of ['surface','pressure'])for(const live of [true,false])for(const passed of [true,false]){
  const dialog=element('dialog'),side=element('aside');
  dialog.querySelector=selector=>selector==='.mini-instrument-controls'?side:null;
  const terminal={phase:passed?'success':'failed',good:94,over:0,ridgesLeft:0,elapsed:10,insideTime:8,aboveTime:1,belowTime:1};
  api.begin(dialog,kind,{live,wafer:1});api.complete(dialog,kind,terminal);
  const panel=(kind==='surface'?dialog:side).children[0];
  const note=panel.children.find(el=>el.className==='mg-order-note');
  assert.equal(Boolean(note),live&&passed);
  if(note)assert.match(note.textContent,/조작 점수.*제거량.*\n.*측정.*최종 검사/);
 }
});

test('familiarity and previous best use only passes from the same game, mode and assistance',()=>{
 for(const kind of Object.keys(results.names)){
  const passed={kind,mode:'주문',assisted:false,success:true,score:72};
  const other={...passed,kind:kind==='surface'?'pressure':'surface',score:100};
  const history=[other,{...passed,mode:'연습',score:99},{...passed,assisted:true,score:98},
                 {...passed,success:false,score:97}];
  const current=()=>results.experience(history,kind,'주문');
  assert.deepEqual(current(),{best:null,passes:0,previous:97,expanded:true,recommend:false});
  history.push(passed);
  assert.deepEqual(current(),{best:72,passes:1,previous:72,expanded:false,recommend:false});
  history.push({...passed,score:65});
  assert.deepEqual(current(),{best:72,passes:2,previous:65,expanded:false,recommend:false});
  assert.equal(results.experience(history,kind,'연습').best,99);
  assert.equal(results.experience(history,kind,'주문',true).best,98);
 }
});

test('two misses offer optional help, while a pass ends the streak without mixing personal records',()=>{
 const pass={kind:'landing',mode:'연습',success:true,assisted:false,score:76};
 const miss={...pass,success:false,score:0};
 const history=[pass,miss,{...miss,mode:'주문'},{...miss,kind:'endpoint'}];
 const current=()=>results.experience(history,'landing','연습');
 assert.equal(current().recommend,false);
 history.push(miss);
 assert.deepEqual(current(),{best:76,passes:1,previous:0,expanded:true,recommend:true});
 history.push({...pass,assisted:true,score:100});
 assert.equal(current().recommend,false);
 assert.equal(current().best,76);
 history.push(miss,miss,pass);
 assert.equal(current().recommend,false);
 assert.equal(current().expanded,false);
});

test('familiarity is reconstructed from the retained history without new storage fields',()=>{
 const item={kind:'rotation',mode:'주문',assisted:false,success:true,score:96,metric:'회전',id:'first',at:0};
 let records=results.append(null,item);
 const original=JSON.stringify(records);
 assert.equal(results.experience(results.restore(JSON.parse(original)).items,'rotation','주문').best,96);
 assert.equal(JSON.stringify(records),original);
 for(let i=1;i<=100;i++)records=results.append(records,{...item,id:'other'+i,at:i,kind:'pressure'});
 const stats=results.experience(records.items,'rotation','주문');
 assert.equal(stats.best,null);
 assert.equal(stats.expanded,true);
 assert.deepEqual(Object.keys(records),['version','items']);
});
