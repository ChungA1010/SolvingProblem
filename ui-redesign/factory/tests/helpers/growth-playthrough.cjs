const game=require('../../game-model.js'),upgrades=require('../../factory-upgrades.js'),campaign=require('../../campaign-model.js'),course=require('../../growth-course.js'),concepts=require('../../concept-learning.js');
function simulate({count=21,purchases={},empty=false,learn=true,stopBeforeFinal=false}={}){
  let growth=campaign.initialize(upgrades.create(2)),progress=course.create(),learning=concepts.restore(),session,runId,completed=[],report=[];
  if(learn)learning={version:1,completed:[...concepts.ids]};
  const setup=()=>{const a=course.assignment(progress,growth.credited.length);runId='growth-order-'+growth.credited.length;if(campaign.canSupport(growth,runId))growth=campaign.support(growth,runId);session=game.createGrowth(a.order,growth.levels,growth.balance,a.context);};
  function act(type,fields={}){session=game.transition(session,{type,...fields});growth=campaign.sync(growth,runId,session);progress=course.reconcile(progress,growth,learning,session,runId);}
  for(let sequence=0;sequence<count;sequence++){
    setup();if(stopBeforeFinal&&session.growthContext.final)break;
    if(!empty){
      const serviced=sequence===6;if(serviced)act('service');
      for(let n=0;n<6;n++){
        const input=game.settings();act('run',{input,duration:game.recommendation(session,input)});
        if(n===(session.order===2?1:0)||!serviced&&n===3)act('measure');
        act('advance',{keepOpen:true});
      }
    }
    act('finishLot');if(game.lotRows(session).length)act('inspect',{count:game.lotRows(session).length});act('ship');
    completed=game.archiveSettlement(completed,runId,'2026-11-27T12:00:00Z',session);
    report.push({day:Math.floor(sequence/3)+1,sequence,order:session.order,good:game.summary(session).good,profit:campaign.profit(growth),final:session.growthContext.final,passed:progress.finalPassed});
    if((sequence+1)%3===0){
      if(learn)for(const q of course.questions.filter(q=>q.day<=Math.floor(sequence/3)+1))progress=course.answer(progress,q.id,q.answer);
      progress=course.reconcile(progress,growth,learning,session,runId);
      for(const id of purchases[Math.floor(sequence/3)+1]||[])growth=upgrades.transition(growth,{type:'buy',id});
    }
    const restored=game.restore(game.serialize(session));if(!restored)throw Error('session replay failed at '+sequence);
    session=restored;growth=upgrades.restore(upgrades.serialize(growth));if(!growth)throw Error('wallet replay failed at '+sequence);
    progress=course.reconcile(course.restore(progress),growth,learning,session,runId);
    if(progress.finalPassed)break;
  }
  return {growth,progress,learning,session,runId,completed,report,setup,act,
    save(){return {version:game.version,best:Array(game.orders.length).fill(0),runId,closedRunId:session.phase==='settled'&&growth.credited.length%3===0?runId:null,completed,microgames:['landing','pressure','surface','slurry','condition','rotation'],microgameDeckVersion:2,tutorial:{completed:true},firstLessonStep:null,prologueRead:true,firstComicRevealed:8,learning,course:progress,handlingLearned:true,guidePreference:false,workshop:upgrades.serialize(growth),orderAccepted:session.events.length>0,station:session.phase==='setup'?'feed':session.phase,session:JSON.parse(game.serialize(session))};}};
}
module.exports={simulate};
