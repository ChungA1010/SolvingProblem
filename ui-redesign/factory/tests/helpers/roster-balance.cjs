const game=require('../../game-model.js'),course=require('../../growth-course.js');

// Public estimates only. The final slot is unlocked as an economic fixture;
// growth-playthrough.cjs separately exercises the actual learning/ending gates.
function balance({scheduleVersion=2,tuningVersion=3,alternate=false,revisedCosts=true,standard=false}={}){
  let wallet=200,profit=0,reached=null;
  const report=[],progress={...course.create(),scheduleVersion,unlockedAt:20};
  for(let sequence=0;sequence<21;sequence++){
    const choices=course.choices(sequence,progress);
    if(alternate&&choices.length>1)progress.choice={sequence,order:choices[1]};
    const a=course.assignment(progress,sequence);
    let state=game.createGrowth(a.order,{},wallet,{...a.context,tuningVersion,slurryCostVersion:tuningVersion===3&&revisedCosts?2:undefined});
    const input=standard?game.settings():game.openingControls(state).input;
    for(let wafer=1;wafer<=6;wafer++){
      state=game.transition(state,{type:'run',input,duration:game.recommendation(state,input)});
      if(wafer===1||wafer===4)state=game.transition(state,{type:'measure'});
      state=game.transition(state,{type:'advance'});
    }
    state=game.transition(state,{type:'inspect',count:6});
    state=game.transition(state,{type:'ship'});
    const sum=game.summary(state);
    profit+=sum.revenue-sum.spent;wallet=state.wallet;
    if(reached===null&&profit>=4000)reached=sequence+1;
    report.push({sequence:sequence+1,day:Math.floor(sequence/3)+1,order:a.order,good:sum.good,
      revenue:sum.revenue,cost:sum.spent,processing:sum.processingCost,actions:sum.actionCost,profit});
  }
  return {scheduleVersion,tuningVersion,alternate,profit,reached,report};
}
module.exports={balance};
