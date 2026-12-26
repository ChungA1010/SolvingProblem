// Each end-of-shift problem has its own diagram. It only illustrates the given data.
(function(root,build){
  const picture=build();
  if(typeof module==='object'&&module.exports)module.exports=picture;
  else root.CMPShiftDiagram=picture;
})(globalThis,function(){
  'use strict';
  const ink='#345449',jade='#83b5a0',brass='#f6c375',cream='#fffae9',rust='#ae5a3a';
  const label=(x,y,text)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" stroke="none" fill="'+ink+'">'+text+'</text>';
  const box=(x,y,w,h,color=cream,r=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>';
  const disk=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
  const path=(d,color=ink)=>'<path d="'+d+'" fill="none" stroke="'+color+'"/>';
  const arrow=(x,y,w)=>path('M'+x+' '+y+'h'+w+'m-6 -5l6 5-6 5');
  const stack=(x,h)=>box(x,88,87,11,jade)+box(x,88-h,87,h,brass);
  const plates=x=>box(x,78,104,13,jade)+box(x+9,68,86,9,cream)+box(x+20,55,64,13,brass);
  const jet=(x,n)=>box(x-25,32,50,10,jade)+Array.from({length:n},(_,i)=>disk(x+(i-(n-1)/2)*11,i%2?63:56,4,'#9eccdc')).join('')+box(x-43,77,86,12,brass);
  const cards={
    'removal-rate':()=>['연마 전 520 nm, 90초 후 340 nm',
      label(75,20,'연마 전')+label(285,20,'연마 후')+stack(32,52)+stack(242,34)+arrow(134,67,92)+label(180,51,'90초')+label(75,69,'520 nm')+label(285,77,'340 nm')],
    'pressure-contact':()=>['같은 패드와 속도에서 접촉 압력만 증가',
      plates(28)+plates(228)+path('M80 30v21m-6-6 6 6 6-6')+arrow(148,64,64)+label(80,19,'기존 압력')+label(280,19,'압력 증가')+
      [264,280,296].map(x=>path('M'+x+' 29v22m-6-6 6 6 6-6',rust)).join('')],
    'slurry-supply':()=>['슬러리 공급량을 두 배로 바꾼 두 조건',
      label(80,20,'공급량 × 1')+label(280,20,'공급량 × 2')+jet(80,2)+jet(280,4)+arrow(146,59,68)+label(180,84,'MRR ?')],
    'time-correction':()=>['첫 장 120초에 100 nm, 다음 장 목표 150 nm',
      label(72,32,'첫 장 120초')+box(138,14,124,24,jade)+label(198,31,'100 nm')+
      label(72,82,'다음 장 ?초')+box(138,64,186,24,brass)+label(230,81,'150 nm')],
    'conditioning-target':()=>['패드의 닳은 표면과 홈 속의 부산물',
      label(81,21,'패드 표면')+label(264,21,'쌓인 부산물')+path('M81 29v16M264 28l-23 24')+
      box(25,62,310,31,jade)+[27,91,155,219,283].map(x=>box(x,48,42,14,'#afc9a5')).join('')+
      [75,80,86,140,146,209,215,267,275].map((x,n)=>disk(x,56-n%2*6,4,brass)).join('')],
    'relative-motion':()=>['Wafer와 Stage의 회전값만 주어지고 방향, 반경, 축 간 거리는 모름',
      disk(72,48,26,brass)+disk(72,48,3,ink)+disk(287,48,36,jade)+disk(287,48,3,ink)+label(72,101,'Wafer')+label(287,101,'Stage')+
      label(177,37,'방향 ?')+label(177,60,'반경 ?')+label(177,83,'축 간 거리 ?')],
    'process-order':()=>['예상 목표에 도달한 직후, 남은 물방울과 입자가 있는 웨이퍼',
      box(20,59,135,17,jade)+label(86,26,'연마 직후')+[36,60,72,103,117,130].map((x,i)=>disk(x,51-i%2*4,i%2?6:3,i%2?'#9eccdc':brass)).join('')+
      arrow(173,59,40)+box(232,34,105,48)+label(284,63,'다음 과정 ?')],
    uniformity:()=>['평균 제거량은 목표와 같고 세 위치의 두께는 미측정',
      disk(91,55,45,jade)+[63,91,119].map(x=>disk(x,55,10,cream)+label(x,60,'?')).join('')+label(238,46,'평균 제거량 = 목표')+label(238,72,'위치별 두께 미측정')],
    'changed-condition':()=>['어제 측정한 조건과 오늘 정비하고 압력을 바꾼 조건 비교',
      box(12,15,122,80)+box(218,15,130,80)+label(73,39,'어제')+label(73,66,'측정값 있음')+arrow(148,52,56)+label(283,37,'오늘')+label(283,58,'정비 + 압력 변경')+label(283,81,'연마 시간 ?')],
    overpolish:()=>['같은 초기 두께에서 목표보다 더 많이 제거되어 막이 얇아진 한 장',
      stack(39,45)+stack(231,21)+path('M22 43H338',rust)+label(82,25,'목표 잔여 두께')+label(274,25,'이번 장')+label(275,60,'초과 제거')]
  };
  return id=>{
    const [title,body]=cards[id]();
    return '<svg viewBox="0 0 360 112" role="img" aria-label="'+title+'" stroke="'+ink+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
  };
});
