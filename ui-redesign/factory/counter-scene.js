/* Presentation only. No campaign events, random outcomes or economic effects. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.CMPShop=api;})(globalThis,function(){
  'use strict';
  // Each strip shows the same customer at rest, satisfied and disappointed.
  const portraits=Object.freeze({
    research:'seoyun-expressions.png',startup:'dohyeon-expressions.png',production:'minjae-expressions.png',
    mirae:'mirae-expressions.png',nuru:'nuru-expressions.png',taeo:'taeo-expressions.png',
    gradlab:'haeun-expressions.png',equipment:'jungho-expressions.png',
    teacher:'sora-expressions.png',quality:'jihoon-expressions.png'
  });
  function artwork(customer,mood='neutral'){
    const person=portraits[customer]||portraits.research;
    const expression=mood==='retry'?2:['delighted','accepted'].includes(mood)?1:0;
    return {src:`./media/counter-art/${person}`,position:`${expression*50}% 0`,label:['기본','만족','아쉬움'][expression]};
  }
  function lines(text){return String(text||'').match(/.+?(?:[.!?。！？](?=\s|$)|$)/gs)?.map(s=>s.trim()).filter(Boolean)||[''];}
  function create({schedule=setTimeout,cancel=clearTimeout,onChange=()=>{}}={}){
    let key=null,timer=null,epoch=0,current={visible:false,phase:'hidden',index:0,lines:[''],mood:'neutral'};
    function publish(){onChange({...current,lines:[...current.lines],last:current.index===current.lines.length-1});}
    function stop(){epoch++;if(timer!==null)cancel(timer);timer=null;}
    function ready(){stop();if(!current.visible)return;current.phase='talking';publish();}
    // Pre-grouped bubbles may hold more than one sentence; plain text is split per sentence.
    const bubbles=(text,groups)=>Array.isArray(groups)&&groups.length?groups.map(String):lines(text);
    function enter({id,text,lines:groups,delivery=false,mood='neutral',reduced=false}){
      if(key===id)return;stop();key=id;
      current={visible:true,phase:reduced?'talking':delivery?'delivery':'arriving',index:0,lines:bubbles(text,groups),mood};publish();
      if(!reduced){const ticket=epoch;timer=schedule(()=>{if(ticket===epoch)ready();},delivery?750:1100);}
    }
    function say(text,groups){ready();current.lines=bubbles(text,groups);current.index=0;publish();}
    function next(){if(current.phase!=='talking'){ready();return;}current.index=Math.min(current.index+1,current.lines.length-1);publish();}
    function leave(){stop();key=null;current.visible=false;current.phase='hidden';publish();}
    return Object.freeze({enter,say,next,ready,leave,destroy:stop});
  }
  // The counter and the two 3D views share one visual milestone. Zero is the original room.
  function workshopStage(day){
    if(!Number.isSafeInteger(day)||day<1)return 0;
    return day>=7?7:day>=5?5:day>=3?3:1;
  }
  return Object.freeze({lines,create,artwork,workshopStage});
});
