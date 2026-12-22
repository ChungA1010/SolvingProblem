(function(root,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CMPConcepts=api;
})(globalThis,function(){
  'use strict';
  // Coordinates use the handbook's 320 × 165 diagram. Choices remain keyboard buttons.
  const checks={
    overview:{question:'두 그림 중 단차가 줄어든 윗면을 눌러보세요.',correct:['after'],feedback:'CMP로 윗면의 단차가 줄었어요. 이 위에 다음 층을 만들 수 있어요.',
      spots:[['before','왼쪽 · 단차가 여러 개 있는 윗면',12,34,121,51],['after','오른쪽 · 높이가 일정한 윗면',184,48,121,33]],
      hint:'왼쪽 그림의 울퉁불퉁한 윗면이 오른쪽에서 어떻게 달라졌는지 보세요.'},
    landing:{question:'웨이퍼에서 패드에 닿을 연마면을 골라보세요.',correct:['front'],feedback:'연마할 앞면은 아래 패드를 향해요. 위쪽 뒷면은 헤드가 받칩니다.',
      spots:[['back','1번 · 웨이퍼 위쪽 면',96,69,128,19],['front','2번 · 웨이퍼 아래쪽 면',96,91,128,19]],
      hint:'연마 패드는 웨이퍼 아래에 있어요. 패드를 향한 면을 찾아보세요.'},
    pressure:{question:'헤드가 웨이퍼를 누르는 힘의 방향을 골라보세요.',correct:['down'],feedback:'헤드는 웨이퍼를 아래 패드 쪽으로 눌러 접촉 압력을 가해요.',
      spots:[['down','아래로 누르기 ↓',32,33,46,67],['up','위로 들어 올리기 ↑',242,33,46,67]],
      hint:'아래로 향한 화살표를 따라가면 웨이퍼와 패드의 접촉부가 나와요.'},
    slurry:{question:'슬러리가 들어가야 할 접촉부를 골라보세요.',correct:['contact'],feedback:'슬러리는 웨이퍼와 패드 사이에서 화학 성분과 연마 입자를 공급해요.',
      spots:[['head','1번 · 헤드 하단',118,65,140,21],['contact','2번 · 웨이퍼 아래쪽',127,100,123,13]],
      hint:'구리색 웨이퍼와 그 아래 녹색 패드 사이를 보세요.'},
    rotation:{question:'웨이퍼와 패드의 회전 중심 두 곳을 눌러보세요.',correct:['wafer','pad'],feedback:'회전 중심이 서로 달라요. 접촉하는 위치의 상대 운동이 연마에 관여해요.',
      spots:[['wafer','작은 원 안의 점',178,49,24,24],['pad','큰 원 안의 점',142,72,24,24],['rim','큰 원의 가장자리',84,53,25,28]],
      hint:'각 원의 가운데 찍힌 검은 점을 찾아요. 두 중심을 모두 눌러주세요.'},
    surface:{question:'가공 전 점선의 두 돌출부 중 더 높은 쪽을 골라보세요.',correct:['high'],feedback:'점선으로 솟은 돌출부의 높이가 줄어들면서 표면이 고르게 변해요.',
      spots:[['high','오른쪽 점선으로 둘러싸인 부분',182,41,57,52],['low','왼쪽 점선으로 둘러싸인 부분',75,58,57,36]],
      hint:'왼쪽도 솟아 있어요. 두 갈색 점선 중 어디가 더 위에 있는지 비교해 보세요.'},
    condition:{question:'컨디셔너가 손질하는 대상을 골라보세요.',correct:['pad'],feedback:'컨디셔너는 연마 패드를 손질해요. 패드의 요철과 슬러리 통로를 관리하는 과정이에요.',
      spots:[['disc','위쪽 금속 디스크',62,43,168,35],['pad','아래쪽 녹색 패드',62,94,194,31]],
      hint:'디스크의 다이아몬드 입자가 닿는 아래쪽 초록색 표면을 보세요.'},
    endpoint:{question:'기준선 아래에서 신호가 계속 낮게 유지된 곳을 눌러보세요.',correct:['stable'],feedback:'이 그림의 짧은 하강은 다시 돌아왔어요. 미니게임에서는 신호가 0.40 아래에서 약 0.6초 유지되는지 확대 그래프로 관찰해요. 이 수치는 학습용 가정입니다. 실제 공정은 막·장비별 보정이 필요합니다.',
      spots:[['noise','왼쪽 하강 구간',75,31,44,88],['stable','오른쪽 하강 구간',216,80,82,34]],
      hint:'초반의 짧은 골짜기 뒤에는 신호가 올라왔어요. 오른쪽에서 낮게 이어지는 구간을 찾아요.'},
    measure:{question:'오른쪽 그림에서 깎여 나간 두께를 눌러보세요.',correct:['removed'],feedback:'500 − 350 = 150 nm를 제거했어요. 120초는 2분이므로 평균 MRR은 75 nm/min이에요.',
      spots:[['removed','오른쪽 점선과 초록색 막 사이',196,30,92,24],['remaining','오른쪽 초록색 막',196,54,92,56]],
      hint:'점선은 이전 높이이고 초록색 윗면은 현재 높이예요. 두 높이 사이를 골라보세요.'}
  };
  const ids=Object.keys(checks);
  function restore(raw){
    return {version:1,completed:raw?.version===1&&Array.isArray(raw.completed)?
      ids.filter(id=>raw.completed.includes(id)):[]};
  }
  function missing(state,required){return required.filter((id,i)=>ids.includes(id)&&!state.completed.includes(id)&&required.indexOf(id)===i);}
  function answered(id,selected){return !!checks[id]&&checks[id].correct.every(key=>selected.includes(key));}
  function complete(state,id,selected){
    if(!answered(id,selected))return restore(state);
    return restore({version:1,completed:[...state.completed,id]});
  }
  return Object.freeze({checks,ids,restore,missing,answered,complete});
});
