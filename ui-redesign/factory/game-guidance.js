/* Evidence-based teaching copy; unavailable outcomes never enter the UI. */
(function(root,factory){const api=factory(typeof module==='object'?require('./game-model.js'):root.CMPFactory);if(typeof module==='object')module.exports=api;else root.CMPGuidance=api;})(globalThis,function(g){
  'use strict';
  const f=(n,d=1)=>n.toFixed(d);
  // Compare two plans with the current estimate. No hidden wafer reading or
  // sensor stop enters the comparison, even if the previous wafer was scrapped.
  function planComparison(s,input,duration){
    const last=s.rows.at(-1);
    const base=last||g.openingControls(s);
    const plan=(x,t)=>({
      seconds:t,removal:g.estimate(s,x)*t/60,fee:g.processingQuote(s,x,t).total
    });
    const changes=[];
    if(base.duration!==duration)changes.push('시간');
    if(base.input.pressure!==input.pressure)changes.push('압력');
    if(base.input.wafer_rotation_pct!==input.wafer_rotation_pct)changes.push('Wafer 회전');
    if(base.input.stage_rotation_pct!==input.stage_rotation_pct)changes.push('Stage 회전');
    if(base.input.slurry_c_pct!==input.slurry_c_pct)changes.push('유량');
    return {reference:last?'W'+last.number+' 설정':'시작 설정',changes,
      before:plan(base.input,base.duration),after:plan(input,duration)};
  }
  function rules(s,growthMode){
    const budget=g.actions(s),bonus=s.growthContext?(g.equipment(s).metrology||0):0;
    const allowance=budget.limit===null?'이 저장의 주문은 추가 행동 횟수 제한이 없는 이전 규칙이에요.':
      `측정·정비 공용 2회${bonus?' + 측정 전용 1회 (먼저 사용 · 정비에는 사용 불가)':''}.`;
    const remaining=budget.limit===null?'':s.growthContext?
      `남은 공용 ${budget.sharedRemaining}/2회${bonus?` · 측정 전용 ${budget.measurementRemaining}/1회`:''}.`:
      `남은 공용 ${budget.remaining}/2회.`;
    return {allowance,actions:`측정 5 P / 정비 30 P. ${allowance} ${remaining}`.trim(),
      campaign:growthMode?'하루 세 주문을 마치면 필요한 개념·적용 확인을 하고 상점으로 가요. 7일차 이후 누적 영업이익 4,000 P와 학습·실습 조건을 채우면 세 번째 손님으로 최종 의뢰가 열려요. 최종 의뢰는 규격 안 4장 이상과 마지막 조건에서의 유료 측정, 납품 완료가 필요해요. 실패하면 다음 날 다시 도전해요.':
        '이 저장은 3일 캠페인이에요. 하루 세 주문 뒤 필요한 개념·적용을 확인해요. 1·2일차에는 상점, 3일차 마지막 주문과 학습 확인 뒤에는 엔딩으로 이어져요.',
      progression:'일반 주문은 납품 성적과 관계없이 다음 손님으로 이어져요. 추가 목표는 배지·고객 반응에 반영되며 대금·별점은 바꾸지 않아요.',
      calculation:'Main outer 압력은 단위가 공개되지 않은 데이터 기준 입력, 회전·유량은 가상 기준 대비 비율이에요. 접촉 압력 미니게임의 0~1 눈금은 별도 조작 연습이며 이 입력값을 측정한 값이 아니에요. 예상 제거량은 초기 가정 또는 마지막 측정으로 계산하며 이후 마모 변화까지 예측하지 않아요.',
      measurement:'이 게임의 측정은 계측 오차가 없는 가정이에요. 공개된 측정값으로 다음 장의 시간을 조절하되, 조건 변경·정비 후에는 새 장의 측정으로 확인해요.'};
  }
  function tutorial(s,{dismissed=false,completed=false}={}){
    if(dismissed||completed||s.order!==0||s.rows.length>1||['inspection','settled'].includes(s.phase))return null;
    const first=g.visibleRows(s)[0],target=g.orderSpec(s).target;
    if(!first)return {step:1,title:'조건을 맞추고, 한 장 연마해요',copy:g.manualTuning(s)?`목표는 제거량 ${target} nm예요. 초기 조건은 규격 밖이에요. 시간·압력·회전·유량을 바꾸며 바늘을 초록 띠에 맞추고, 실제 결과는 측정해요.`:`목표는 제거량 ${target} nm예요. 우선 기본 조건과 예상 시간으로 시작하고, 실제 결과는 측정해서 확인해요.`,action:'duration'};
    if(!first.measured){
      if(s.phase==='setup')return null;
      return {step:2,title:'첫 장을 측정해 확인해요',copy:'웨이퍼를 측정기로 옮겨 예상과 실제를 비교해요. '+rules(s,!!s.growthContext).actions,action:'measure'};
    }
    return {step:3,title:'두 번째 장의 시간을 직접 정해요',copy:`첫 장은 ${first.duration}초에 ${f(first.removed)} nm였어요. 목표는 ${target} nm예요. ${s.phase==='result'?'첫 장을 보관하거나 폐기한 뒤 다음 원판을 올려요.':'같은 시간으로 갈지, 시간을 바꿀지 예상 눈금을 보고 정해요.'}`,action:s.phase==='result'?'advance':'duration'};
  }
  function firstComparison(row){
    if(!row?.measured||!Number.isFinite(row.estimatedRemoval))return '';
    const delta=row.removed-row.estimatedRemoval;
    if(Math.abs(delta)<.005)return '예상과 거의 같음';
    return `예상보다 ${f(Math.abs(delta),2)} nm ${delta<0?'적음':'많음'}`;
  }
  // This factor only retimes the explanatory animation, never the order clock.
  function playbackSpeed(s,normal=false,replay=false){
    if(!s.growthContext||normal||replay)return 1;
    return s.growthContext.sequence>0||s.rows.slice(0,-1).some(row=>!row.discarded)?3:1;
  }
  function measureCue(s,row){
    if(!s.growthContext||s.phase!=='result'||s.recalled||!row||row.number!==s.rows.length||
       row.measured||row.discarded||row.restart||!g.actions(s).remaining||
       g.availableForActions(s)<g.orderSpec(s).measureCost)return '';
    if(s.growthContext.final&&!g.freshMeasurement(s))return '최종 납품 · 이 조건의 측정 기록 필요';
    if(row.number>=g.orderSpec(s).count)return '';
    if(s.servicedSinceMeasure)return '정비 후 첫 기준 · 측정기로';
    if(g.estimateWarning(s,row.input))return '새 기준이 필요해요 · 측정기로';
    if(!s.lastMeasured)return '마모 오차 확인 · 측정기로';
    if(row.number-s.lastMeasured>=3)return '마모가 쌓였어요 · 다시 측정';
    return '';
  }
  function timeCue(s,input,seconds,rule=null){
    if(!s.growthContext||!s.lastMeasured||s.phase!=='setup'||s.recalled||
       !Number.isInteger(seconds)||seconds<30||seconds>240||g.estimateWarning(s,input)||
       s.rows.length>=g.orderSpec(s).count)return null;
    const target=g.recommendation(s,input);
    // Avoid contradicting the optional badges on a fixed-time, rush or budget order.
    if((rule?.kind==='precision'&&target!==rule.duration)||
       (rule?.kind==='rush'&&target>rule.limit)||
       (rule?.kind==='budget'&&g.processingQuote(s,input,target).total>rule.limit))return null;
    if(g.quality(g.estimate(s,input)*target/60,g.orderSpec(s))!=='good')return null;
    const diff=target-seconds;
    return {target,diff,text:'W'+s.lastMeasured+' 측정 기준 · '+target+'초'+
      (diff?' ('+(diff>0?'+':'')+diff+'초)':' · 목표 근처')};
  }
  // Use the same public estimate as the gauge. Never infer a time from the
  // hidden removal on a finished or discarded wafer.
  function setupCue(s,input,seconds,rule=null){
    if(!g.manualTuning(s)||s.phase!=='setup'||s.recalled||s.rows.length>=g.orderSpec(s).count||
       !Number.isInteger(seconds)||seconds<30||seconds>240)return null;
    const spec=g.orderSpec(s),warning=g.estimateWarning(s,input);
    if(warning)return {action:'check',text:warning};
    const rate=g.estimate(s,input),zone=g.quality(rate*seconds/60,spec);
    const ref=timeCue(s,input,seconds,rule);
    // Special commissions have their own instruction next to the gauge.
    if(rule&&(!ref||(zone==='good'&&(
      (rule.kind==='precision'&&seconds!==rule.duration)||
      (rule.kind==='rush'&&seconds>rule.limit)||
      (rule.kind==='budget'&&g.processingQuote(s,input,seconds).total>rule.limit)))))return null;
    if(zone==='good'){
      return {action:'run',text:ref?'측정 기준 · 지금 시간으로 예상 범위 안':'예상 범위 안 · 한 장 가공해 보세요'};
    }
    const up=zone==='under',limit=up?240:30;
    if(g.quality(rate*limit/60,spec)===zone){
      return {action:'check',text:up?'시간만으로 부족해요 · 회전이나 유량을 높여요':'시간만으로 초과해요 · 회전이나 유량을 낮춰요'};
    }
    const key=up?'+':'−';
    const text=ref?`W${s.lastMeasured} 기준 ${ref.target}초 · ${key} ${Math.abs(ref.diff)}초`:
      (up?'예상 미달 · 초록 띠까지 + 누르기':'예상 초과 · 초록 띠까지 − 누르기');
    return {action:up?'increase':'decrease',text};
  }
  // A hint describes the next available action, not a separate tutorial state.
  // In particular, no hint depends on the hidden result of an unmeasured wafer.
  function dayGuide(s,station,{input,seconds,task,openingRead,last,ready,invalid}={}){
    const spec=g.orderSpec(s),kept=g.lotRows(s).length,number=s.rows.length+1;
    const tip=(target,text)=>({target,text});
    if(station==='brief')return openingRead?tip('accept','주문을 받고 작업대로 가요'):tip('talk','계속 듣기를 눌러 주문을 확인해요');
    if(station==='settled')return tip('talk',last?'인사를 마치고 다음으로 가요':'손님의 이야기를 계속 들어요');
    if(station==='inspection')return g.inspectionDone(s)?tip('ship',kept?'검사 완료! 상자를 들고 카운터로 가요':'납품할 장이 없어요. 주문을 마쳐요'):null;
    if(station==='handover')return tip('parcel','상자를 손님 앞으로 끌어 주세요');
    if(station==='feed'){
      if(number>spec.count)return tip('finish',kept?'보관한 '+kept+'장을 검사해요':'원판을 다 썼어요. 주문을 마쳐요');
      if(s.wallet<g.prices(s).run)return tip('finish',kept?'남은 돈이 부족해요. 보관한 장을 검사해요':'가공비가 부족해요. 주문을 마쳐요');
      return tip('load',number===1?'맨 위 웨이퍼를 패드로 끌어요':number+'번째 원판을 패드로 끌어요');
    }
    if(station==='result'){
      const row=s.rows[(s.recalled||s.rows.length)-1];
      if(!row)return null;
      if(s.recalled)return tip('store','꺼낸 웨이퍼를 보관 슬롯으로 돌려놓아요');
      if(!row.measured&&measureCue(s,row))return tip('measure','측정기로 끌어 실제 값을 봐요 · '+spec.measureCost+' P');
      return tip('store',row.measured?'측정한 웨이퍼를 보관 슬롯으로 끌어요':'오른쪽 보관 슬롯에 넣어요');
    }
    if(station!=='setup')return null;
    if(invalid)return tip('invalid','표시된 입력 범위를 확인해요');
    if(!ready)return tip('budget','가공비가 부족해요. 원판을 돌려놓거나 비용을 낮춰요');
    const rate=g.estimate(s,input),zone=g.quality(rate*seconds/60,spec);
    if(zone==='good')return tip('run','초록 띠 안이에요. ‘'+task+'’ 시작!');
    const up=zone==='under',limit=up?240:30;
    if(g.quality(rate*limit/60,spec)===zone)return tip('flow',up?'유량을 오른쪽으로 올려요':'유량을 왼쪽으로 낮춰요');
    const goal=g.recommendation(s,input);
    return tip(up?'plus':'minus',(up?'＋':'−')+' 버튼을 길게 눌러 '+goal+'초 근처로 맞춰요');
  }
  function timeDirection(quality,seconds){
    if(quality==='under')return seconds>=240?'최대 240초예요. 회전이나 유량을 조절해 보세요.':'시간을 늘려 보세요.';
    return seconds<=30?'최소 30초예요. 회전이나 유량을 조절해 보세요.':'시간을 줄여 보세요.';
  }
  // Only the paid reading and the public state of the tool can guide the next run.
  function measurementFeedback(s,row){
    if(!row?.measured)return '';
    if(s.rows.length>=g.orderSpec(s).count)return '원판을 모두 가공했어요. 보관한 장은 최종 검사에서 확인해요.';
    if(s.servicedSinceMeasure)return '교체 전 웨이퍼예요. 정비 후에는 제거율이 달라져요.';
    if(row.number!==s.lastMeasured)return s.lastMeasured?
      `보관한 장이에요. 다음 예상에는 W${s.lastMeasured} 측정값을 써요.`:'교체 전 웨이퍼라 현재 보정에 쓰지 않아요.';
    if(row.restart)return '재시작 첫 장만 제거율이 낮아요.\n시간을 바로 늘리면 다음 장은 너무 깎일 수 있어요.';
    if(g.estimateWarning(s,s.rows.at(-1).input))return '가공 조건이 바뀌었어요. 이전 측정값을 그대로 적용하면 오차가 날 수 있어요.';
    if(row.number<s.rows.length)return `W${row.number} 측정 후에도 가공한 장이 있어요. 마모로 제거율이 달라질 수 있어요.`;
    if(row.endpointStopped)return `종점 감지로 ${f(g.elapsed(row))}초에 멈췄어요. 설정 시간과 실제 연마 시간이 달라요.`;
    const context=Number.isFinite(row.estimatedRemoval)?'첫 예상에는 패드·컨디셔너 사용량이 빠져 있어요.\n':'';
    if(row.quality==='good')return context+'규격 안이에요. 다음 장도 이 시간에서 시작해 보세요.';
    return context+'다음 장 · '+timeDirection(row.quality,row.duration);
  }
  function secondWaferHint(s,preview,warning,autoStop){
    if(s.order!==0||s.rows.length!==1||!s.rows[0].measured)return '';
    if(warning)return '조건이 바뀌어 첫 장과 직접 비교하기 어려워요.';
    if(autoStop)return '종점 감지 시 설정 시간보다 일찍 멈출 수 있어요.';
    const quality=g.quality(preview.removal,g.orderSpec(s));
    if(quality==='good')return `${preview.seconds}초면 예상 제거량이 규격 안에 들어요.`;
    return `${preview.seconds}초 예상 · ${quality==='under'?'하한 미달':'상한 초과'} · ${timeDirection(quality,preview.seconds)}`;
  }
  function debrief(s){
    if(!g.inspectionDone(s))return null;
    const visible=g.visibleRows(s),rows=visible.filter(row=>!row.discarded),summary=g.summary(s),measured=rows.filter(r=>r.measured),stops=visible.filter(r=>r.endpointStopped),services=s.events.filter(e=>e.type==='service').length;
    if(!s.rows.length)return [{title:'이번 판단',text:'이번 주문은 가공 없이 마감했어요.'+
      (summary.spent?` 추가 행동에 ${summary.spent} P를 썼어요.`:'')}];
    if(!rows.length)return [{title:'이번 판단',text:`가공한 ${s.rows.length}장을 폐기해 납품 대금이 없습니다. 가공과 추가 행동에 ${summary.spent} P를 썼어요.`+(stops.length?` 폐기한 장에서 자동 정지 ${stops.length}회.`:'')}];
    const discardedStops=stops.filter(row=>row.discarded).length;
    const facts=[{title:'이번 판단',text:`납품 ${rows.length}장 중 ${summary.good}장 규격 충족 · 측정 ${s.events.filter(e=>e.type==='measure').length}회 · 정비 ${services}회 · 자동 정지 ${stops.length}회${discardedStops?' (폐기분 '+discardedStops+'회 포함)':''}.`}];
    let observation,advice;
    if(measured.length){
      const runs=s.events.filter(e=>e.type==='run');
      const m=measured.find(r=>{
        const nextRun=runs[r.number];
        if(!nextRun||!rows.some(next=>next.number===r.number+1))return false;
        const between=s.events.slice(s.events.indexOf(runs[r.number-1])+1,s.events.indexOf(nextRun));
        return between.some(e=>e.type==='measure' && (e.wafer===undefined||e.wafer===r.number));
      });
      const next=m&&rows.find(r=>r.number===m.number+1);
      if(next){const same=g.sameConditions(m.input,next.input);observation=`W${m.number} 측정 ${f(m.rate,2)} nm/min 뒤 W${next.number}의 설정 시간을 ${m.duration} → ${next.duration}초로 ${m.duration===next.duration?'유지':'변경'}했어요. 목표 오차는 ${f(m.error,2)}% → ${f(next.error,2)}%였어요.${same?'':' 공정 조건도 바뀌어 시간만의 효과로 볼 수는 없어요.'}`;}
      else {
        const last=measured.at(-1).number;
        observation=s.events.some(e=>e.type==='measure'&&e.wafer===last)
          ?`W${last} 측정은 보관함에서 꺼낸 뒤에 했어요. 측정 전에 끝난 가공에는 이 값이 반영되지 않았어요.`
          :`W${last} 측정 뒤 바로 다음 장과 비교할 납품 기록이 없어요.`;
      }
      if(next?.endpointStopped)observation+=` W${next.number}는 종점 신호로 ${f(g.elapsed(next))}초에 멈췄어요.`;
    }else if(s.rows.some(row=>row.discarded&&row.measured)){
      observation='측정 뒤 폐기한 장의 보정값은 다음 가공에 사용할 수 있어요. 보관한 장의 제거량은 최종 검사에서 확인했어요.';
    }else observation=stops.length?`사전 측정 없이 자동 정지가 ${stops.length}번 작동했어요. 측정으로 시간을 보정한 결과는 아니에요.`:'사전 측정을 생략해 중간에 실제 제거율을 확인하지 않았어요. 결과는 최종 검사에서 처음 확인했어요.';
    // Same input, same actual time, no restart: describe observed trend, not a proved causal effect.
    const pair=rows.flatMap((a,i)=>rows.slice(i+1).map(b=>[a,b])).filter(([a,b])=>g.sameConditions(a.input,b.input)&&g.elapsed(a)===g.elapsed(b)&&!a.restart&&!b.restart).sort((x,y)=>(y[1].number-y[0].number)-(x[1].number-x[0].number))[0];
    if(pair){const [a,b]=pair;observation+=` 같은 조건·${f(g.elapsed(a))}초인 W${a.number}와 W${b.number}는 ${f(a.removed)} → ${f(b.removed)} nm였어요. 마모와 고정 변동이 함께 반영된 결과예요.`;}
    facts.push({title:'기록에서 확인한 변화',text:observation});
    if(g.usesCalibration(s)&&rows.some(r=>r.endpointRequested&&!r.endpointEnabled)){
      const waiting=rows.filter(r=>r.endpointRequested&&!r.endpointEnabled);
      advice=`W${waiting.map(r=>r.number).join('·W')}은 보정 대기라 자동 정지 없이 설정 시간만큼 연마했어요. 첫 측정과 보정 잔여 장수를 확인하고, 만료 후에는 시간을 직접 맞추거나 재측정하세요.`;
    }else if(services)advice='정비 뒤에는 제거율이 달라져요. 정비 전 측정값을 그대로 쓰기보다 남은 행동으로 다시 확인할지 판단해요.';
    else if(s.order===2&&rows[0].number===1&&rows[0].measured)advice='첫 장에는 재시작 저하가 있었어요. 정상 운전으로 돌아온 다음 장에서 다시 측정할지 판단해요.';
    else if(!s.rows.some(r=>r.measured))advice='다음 도전에서는 첫 장 또는 상태가 달라진 장을 한 번 측정해 시간을 다시 계산해보세요.';
    else if(stops.length)advice='자동 정지는 시간을 줄여주지만 최종 품질을 보장하지 않아요. 보정 유지 범위와 실제 검사 결과를 함께 확인하세요.';
    else if(summary.good<rows.length)advice=`${rows.filter(r=>r.quality==='under').length}장은 부족, ${rows.filter(r=>r.quality==='over').length}장은 과다 연마였어요. 최신 측정값으로 시간을 맞추되, 이후 마모 변화도 살펴보세요.`;
    else advice='이번에는 모두 규격 안이었어요. 다음 주문에서는 더 좁은 허용 오차와 장비 상태에 맞춰 측정 시점을 선택해보세요.';
    facts.push({title:'다음 판단',text:advice});return facts;
  }
  return Object.freeze({dayGuide,tutorial,debrief,rules,firstComparison,measurementFeedback,secondWaferHint,planComparison,playbackSpeed,measureCue,timeCue,setupCue});
});
