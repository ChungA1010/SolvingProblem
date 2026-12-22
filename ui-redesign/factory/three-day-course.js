/* Finite teaching campaign. Keeps the historical recipe/journal contracts unchanged. */
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else root.CMPThreeDays=api;})(globalThis,function(){
  'use strict';
  const schedule=Object.freeze([0,8,1,7,9,2,3,4,10]);
  const days=Object.freeze([
    {title:'접촉에서 제거까지',focus:'접촉 방향 · 압력 · 슬러리 · 회전 · 제거량',concepts:['overview','landing','pressure','slurry','rotation','measure']},
    {title:'측정하고 조정하기',focus:'표면 평탄화 · 패드 관리 · 측정값으로 시간 조정',concepts:['surface','condition']},
    {title:'근거를 갖고 납품하기',focus:'좁은 허용 오차 · 조건 변경 후 재확인 · 모델의 한계',concepts:['endpoint']}
  ]);
  const introductions=[['overview'],['slurry'],['rotation'],['surface'],['condition'],['measure'],[],[],[]];
  const questions=Object.freeze([
    {id:'removal-rate',day:1,topic:'measure',title:'두께와 제거율을 구분해 볼까요?',
      scene:'연마 전 막 두께는 520 nm, 연마 후에는 340 nm예요. 90초 동안의 제거량과 평균 MRR을 찾아보세요.',
      choices:['제거량 180 nm · 평균 MRR 2 nm/min','제거량 180 nm · 평균 MRR 120 nm/min','제거량 340 nm · 평균 MRR 120 nm/min'],answer:1,
      hint:'전후 두께를 빼서 제거량을 구한 다음 초를 분으로 바꿔 나눠 보세요.',
      why:'520 − 340 = 180 nm를 제거했어요. 90초는 1.5분이므로 평균 MRR은 180 ÷ 1.5 = 120 nm/min이에요.'},
    {id:'pressure-contact',day:1,topic:'pressure',title:'압력을 조금 높이면?',
      scene:'패드·재료·상대속도는 그대로예요. 적절한 사용 범위에서 접촉 압력만 조금 높입니다.',
      choices:['제거율이 커질 수 있어요. 측정으로 확인해요','패드가 같으니 제거율도 같을 거예요','제거율이 커지면 균일도도 좋아진 거예요'],answer:0,
      why:'접촉 압력은 제거율에 영향을 줘요. 단순 Preston 관계는 제한된 조건의 근사이며, 과도한 압력과 결함까지 보장하지 않아요.'},
    {id:'slurry-supply',day:1,topic:'slurry',title:'슬러리를 두 배 공급하면?',
      scene:'슬러리는 웨이퍼와 패드 사이에 화학 성분과 연마 입자를 공급해요.',
      choices:['MRR도 두 배로 보고 시간을 절반으로 줄여요','회전이 같으니 MRR은 그대로라고 봐요','단순 비례로 보기 어려워 측정으로 확인해요'],answer:2,
      why:'공급 상태와 재료·패드에 따라 영향이 달라요. 유량만 두 배로 늘린다고 제거율이 두 배가 되는 것은 아니에요.'},
    {id:'time-correction',day:2,topic:'measure',title:'다음 장의 시간을 직접 맞춰보세요',
      scene:'연습 예시 · 120초 동안 100 nm를 제거했어요. 다음 장 목표는 150 nm예요. 다른 조건과 제거율이 같다고 가정해요.',
      numeric:true,answer:180,min:30,max:240,unit:'초',
      hint:'목표 제거량은 측정한 양의 몇 배인가요? 같은 비율을 처음 연마한 시간에 적용해 보세요.',
      why:'100 nm에서 150 nm로 목표가 1.5배가 됐으니 120 × 1.5 = 180초예요. 이번 연습은 제거율이 일정하다는 가정이며, 실제 다음 장은 마모·조건 변화 때문에 다시 확인해야 해요.'},
    {id:'conditioning-target',day:2,topic:'condition',title:'컨디셔닝을 하는 이유는?',
      scene:'여러 장을 가공하면서 패드 표면이 닳고 부산물이 쌓였어요.',
      choices:['컨디셔너의 사용량 기록을 초기화해요','웨이퍼에 남은 막 두께를 다시 측정해요','패드의 요철과 슬러리 통로를 관리해요'],answer:2,
      why:'컨디셔닝 대상은 패드예요. 패드 상태가 달라지면 제거율도 달라질 수 있어 이전 측정값을 그대로 믿지 않아요.'},
    {id:'relative-motion',day:2,topic:'rotation',title:'회전수 두 개만 알면 충분할까요?',
      scene:'Wafer와 Stage 회전값은 있지만 반경·중심 간 거리·회전 방향 정보가 없어요.',
      choices:['두 회전값의 차이가 각 위치의 상대속도예요','위치별 실제 상대속도를 확정할 수 없어요','두 회전값의 합이 각 위치의 상대속도예요'],answer:1,
      why:'각 접촉 위치의 운동을 알려면 회전축과 기하 정보가 필요해요. 게임의 회전 %는 교육용 기준값이에요.'},
    {id:'process-order',day:3,topic:'overview',title:'연마가 끝난 뒤에는?',
      scene:'목표 제거량에 도달한 것으로 예상돼요. 실제 공정의 후속 순서를 골라보세요.',
      choices:['슬러리와 입자를 세정하고, 정해진 검사·측정으로 확인해요','예상값을 최종 두께로 적고 포장해요','패드 상태만 확인하고 다음 공정으로 보내요'],answer:0,
      why:'가공 후 세정과 검증이 필요해요. 게임은 일부 단계를 생략하며, 측정 행동 제한도 실제 공정 지침이 아니에요.'},
    {id:'uniformity',day:3,topic:'surface',title:'평균이 맞으면 표면도 고를까요?',
      scene:'평균 제거량은 목표와 같지만, 위치별 두께 측정값은 없어요.',
      choices:['중심과 가장자리의 제거량이 같다고 봐요','평균 오차를 위치별 두께 편차로 써요','위치별 균일도는 추가 측정이 필요해요'],answer:2,
      why:'평균 제거량과 위치별 균일도는 달라요. 위치별 계측과 결함 검사가 있어야 판단할 수 있어요. 게임의 3D·표면 그림은 설명용이에요.'},
    {id:'changed-condition',day:3,topic:'measure',title:'정비 후에도 같은 시간일까요?',
      scene:'어제 측정값으로 시간을 맞췄지만 오늘은 패드를 관리하고 압력도 바꿨어요.',
      choices:['새 조건에서 가공한 장을 재고 시간을 정해요','정비 전에 보관한 장을 재고 시간을 정해요','목표가 같으니 어제의 보정값을 계속 써요'],answer:0,
      why:'정비와 조건 변경은 제거율을 바꿀 수 있어요. 예상값과 측정값을 구분하고, 한 변수씩 바꿔 비교하면 원인을 파악하기 좋아요.'},
    {id:'overpolish',day:3,topic:'measure',title:'너무 많이 깎은 한 장은?',
      scene:'이번 장은 목표보다 많이 제거됐어요. 다른 조건을 유지하며 다음 장을 준비합니다.',
      choices:['이번 장을 더 짧게 한 번 더 연마해요','이번 장을 분리하고 다음 장은 시간을 줄여 봐요','다음 장의 시간을 늘려 두 장의 차이를 줄여요'],answer:1,
      why:'연마는 재료를 제거해요. 과다 제거된 막을 연마로 복구할 수는 없고, 판정에 따라 분리한 뒤 다음 장 조건을 조정해야 해요.'}
  ]);
  function restore(raw,credited=0,currentSettled=false){
    const previous=Math.max(0,credited-(currentSettled?1:0));
    // Old endless saves continue their current business day as day one, without rewriting any money or measurements.
    const fallback=previous>=schedule.length?Math.floor(previous/3)*3:0;
    const offset=raw?.version===1&&Number.isSafeInteger(raw.offset)&&raw.offset>=0&&raw.offset<=previous&&raw.offset%3===0?raw.offset:fallback;
    return {version:1,offset,answers:raw?.version===1&&Array.isArray(raw.answers)?questions.map(q=>q.id).filter(id=>raw.answers.includes(id)):[],
      endingFrame:raw?.version===1&&Number.isInteger(raw.endingFrame)?Math.min(3,Math.max(0,raw.endingFrame)):0,
      finished:raw?.version===1&&raw.finished===true};
  }
  function position(progress,credited,currentSettled=false){
    const settled=Math.max(0,credited-progress.offset),index=Math.min(8,Math.max(0,settled-(currentSettled?1:0)));
    return {index,day:Math.floor(index/3)+1,slot:index%3+1,settled,final:settled>=9,next:settled<9?schedule[settled]:null};
  }
  function required(day){return days.slice(0,day).flatMap(d=>d.concepts);}
  function pending(progress,day){return questions.filter(q=>q.day<=day&&!progress.answers.includes(q.id));}
  function correct(id,value){const q=questions.find(q=>q.id===id);return !!q&&Number.isFinite(value)&&value===q.answer;}
  function answer(progress,id,value){return correct(id,value)?{...progress,answers:Array.from(new Set([...progress.answers,id]))}:progress;}
  function canFinish(progress,concepts){return required(3).every(id=>concepts.completed.includes(id))&&!pending(progress,3).length;}
  return Object.freeze({schedule,days,introductions,questions,restore,position,required,pending,correct,answer,canFinish});
});
