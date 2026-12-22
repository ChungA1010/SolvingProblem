// The bookmark is separate from the campaign. A fresh comic or a practice
// session must not replace the last workshop that actually took an order.
(function(root){
  'use strict';
  const base='cmp-factory-campaign-v1', bookmark='cmp-factory-last-workshop-v1';
  const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  function hasWork(record){
    return record?.orderAccepted===true || record?.session?.events?.length>0 || record?.completed?.length>0;
  }
  function remember(storage,key,record){
    if(!hasWork(record))return;
    // Failure to update this optional shortcut must not invalidate a saved order.
    try{if(storage.getItem(bookmark)!==key)storage.setItem(bookmark,key);}catch{}
  }
  function read(storage,key){
    if(key!==base && !(key?.startsWith(base+':') && uuid.test(key.slice(base.length+1))))return null;
    try{
      const record=JSON.parse(storage.getItem(key));
      if(!['factory-v1','factory-v2'].includes(record?.version) || !Array.isArray(record.session?.events) ||
        !Number.isInteger(record.session.order) || !hasWork(record))return null;
      const latest=record.completed?.at(-1);
      const index=record.session.growthContext?.sequence ??
        Math.max(0,(record.completed?.length||0)-(latest && latest.id===record.runId?1:0));
      if(!Number.isSafeInteger(index)||index<0)return null;
      return {id:key===base?'':key.slice(base.length+1),day:Math.floor(index/3)+1,slot:index%3+1,
        completed:record.course?.finished===true,at:Date.parse(latest?.at)||0};
    }catch{return null;}
  }
  function find(storage){
    const recent=read(storage,storage.getItem(bookmark));
    if(recent)return recent;
    // Older workshops have no bookmark. Prefer the most recent receipt.
    let best=null;
    for(let i=0;i<storage.length;i++){
      const candidate=read(storage,storage.key(i));
      if(candidate && (!best||candidate.at>best.at))best=candidate;
    }
    return best;
  }
  const api={remember,find};
  if(typeof module==='object'){module.exports=api;return;}
  root.CMPWorkshopResume=api;
  const button=document.getElementById('resume-workshop');
  if(!button)return;
  function refresh(){
    let saved;
    try{saved=find(localStorage);}catch{}
    button.hidden=!saved;
    if(!saved)return;
    button.textContent=saved.completed?'완료한 공방 보기 →':`이어서 하기 · ${saved.day}일차 ${saved.slot}번째 손님 →`;
    button.onclick=()=>{
      const bundled=typeof window.__cmpAsset==='function' && location.protocol==='about:';
      const target=bundled?window.parent.location:location;
      const url=bundled?new URL(target.href):new URL('./factory/game.html',target.href);
      url.searchParams.delete('workshop');
      if(saved.id)url.searchParams.set('workshop',saved.id);
      if(bundled)url.hash='game';
      target.assign(url.href);
    };
  }
  refresh();
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  window.addEventListener('storage',e=>{if(!e.key||e.key===bookmark||e.key.startsWith(base))refresh();});
})(globalThis);
