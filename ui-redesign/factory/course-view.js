(function(root){
  'use strict';
  root.CMPCourseView={create({getProgress,getLearning,onAnswer,onFrame,onFinish,getSummary,getReport,onBook,onNew,isStale}){
    const course=CMPThreeDays;
    const review=document.createElement('dialog');review.id='course-review';review.setAttribute('aria-labelledby','course-title');
    review.innerHTML=`<header><div><small data-course-day></small><h2 id="course-title" tabindex="-1"></h2></div><button type="button" data-course-close aria-label="학습 확인 잠시 닫기">×</button></header>
      <div class="course-scroll"><p data-course-scene></p><div data-course-art></div><form data-course-form><div data-course-choices></div><div data-course-number hidden><label for="course-seconds">다음 장의 시간</label><div class="course-input"><input id="course-seconds" type="number" min="30" max="240" step="1" value="120"><span>초</span></div><input data-course-range type="range" min="30" max="240" value="120" aria-label="다음 장 연마 시간"><button type="submit">이 시간으로 확인</button></div></form><p data-course-feedback role="status"></p><button type="button" class="course-book" data-course-book>그림 개념서 다시 보기 ↗</button></div>
      <footer><span data-course-progress></span><button type="button" data-course-next disabled>다음으로 →</button></footer>`;
    document.body.append(review);
    const ending=document.createElement('dialog');ending.id='course-ending';ending.setAttribute('aria-labelledby','ending-title');
    ending.innerHTML=`<header><div><small data-ending-era>창업일지 · 사흘째</small><h2 id="ending-title" tabindex="-1">작은 공방에서 시작된 회사</h2></div><span data-ending-count></span></header>
      <div class="ending-scroll"><div data-ending-comic><button type="button" class="ending-art" data-ending-art aria-label="엔딩 만화 다음 컷"><img data-ending-image alt="연마기를 능숙하게 다루게 된 주인공, 의뢰서만 든 손님들이 줄 서는 공방, 몇 년 후 확장한 회사에서 직원의 보고를 받는 대표가 된 주인공"><span class="ending-mask ending-second"></span><span class="ending-mask ending-third"></span></button></div>
      <section data-ending-summary hidden>
        <div class="ending-epilogue"><p class="ending-word">끝</p><p data-ending-outcome></p></div>
        <dl class="ending-stats" data-ending-stats></dl>
        <section class="ending-report" aria-labelledby="report-title">
          <div class="report-heading"><h3 id="report-title">나의 공정 운영 기록</h3><span data-report-pattern hidden></span><span data-report-scope></span></div>
          <p data-report-style></p>
          <div class="report-grid" data-report-grid></div>
          <div class="report-commissions" data-report-commissions hidden></div>
          <div data-report-review><h3>다음 실험을 위한 복습</h3><div class="report-links" data-report-links></div></div>
          <details class="report-basis"><summary>집계 기준</summary>
            <p>납품한 각 장의 목표 대비 오차율에서 부호를 빼고 평균을 냈어요. 폐기한 장은 제외했어요.</p>
            <p>같은 주문에서 연속으로 가공한 두 장의 설정을 비교해요. 압력·회전·유량을 바꾼 주문은 마지막 변경과 정비 이후에 깎은 장을 측정했는지 확인해요.</p>
            <p>규격품당 원가는 폐기한 장을 포함한 가공비와 측정·정비비를 규격에 맞게 납품한 장수로 나눈 값이에요. 장비 구입비는 제외해요.</p>
          </details>
        </section>
        <div class="ending-learning"><strong data-ending-learning></strong><small>복습 추천은 게임에서 기록한 행동과 납품 결과에 근거해요. 실제 장비 운전 능력이나 개념 이해도를 평가하지 않아요.</small></div>
        <div class="ending-links"><button type="button" data-ending-replay>만화 다시 보기</button><button type="button" data-ending-book>개념서 다시 보기</button><button type="button" data-ending-new>새 공방으로 처음부터</button><a href="../index.html#home">첫 화면으로</a></div></section></div>
      <footer data-ending-footer><p class="ending-caption" data-ending-caption aria-live="polite"></p><span>기록이 이 브라우저에 저장돼요.</span><button type="button" data-ending-next>다음 컷 →</button></footer>`;
    document.body.append(ending);
    ending.querySelector("[data-ending-image]").src="./media/counter-art/ink-company-ending-v4.png";
    const r=s=>review.querySelector(s),e=s=>ending.querySelector(s);
    let day=1,question=null,ready=null,frame=1,replaying=false;
    function showQuestion(){
      question=course.pending(getProgress(),day)[0];
      if(!question){const callback=ready;ready=null;review.close();if(!isStale())callback?.();return;}
      review.dataset.question=question.id;
      const lesson=course.days[question.day-1];
      const label=day===question.day?lesson.title:`${question.day}일차 복습 · ${lesson.title}`;
      r('[data-course-day]').textContent=`${day}일차 작업 일지 · ${label}`;
      r('#course-title').textContent=question.title;
      r('[data-course-scene]').textContent=question.scene;
      r('[data-course-art]').innerHTML=question.numeric?`<svg viewBox="0 0 320 110" aria-hidden="true"><text x="12" y="20">120초 → 100 nm 제거</text><rect x="12" y="30" width="160" height="20" rx="3" fill="#8ba581"/><text x="12" y="76">다음 장 목표 150 nm</text><rect x="12" y="85" width="240" height="12" rx="3" fill="#cf9d62"/></svg>`:CMPHandbook.illustration(question.topic);
      const choices=r('[data-course-choices]');choices.replaceChildren();
      for(const [index,text]of (question.choices||[]).entries()){
        const button=document.createElement('button');button.type='button';button.textContent=text;button.dataset.courseChoice=index;
        button.addEventListener('click',()=>choose(index,button));choices.append(button);
      }
      r('[data-course-number]').hidden=!question.numeric;r('#course-seconds').value=120;r('[data-course-range]').value=120;
      r('[data-course-number] button').disabled=false;
      r('[data-course-feedback]').textContent='';delete review.dataset.correct;
      r('[data-course-progress]').textContent=`적용 확인 ${getProgress().answers.length} / ${course.questions.length}`;
      r('[data-course-next]').disabled=true;r('[data-course-next]').textContent='다음 확인 →';
      r('.course-scroll').scrollTop=0;r('#course-title').focus({preventScroll:true});
    }
    function choose(value,button){
      if(isStale()||!review.open||!question||review.dataset.correct==='true')return;
      const correct=course.correct(question.id,value);
      review.dataset.correct=String(correct);
      r('[data-course-feedback]').textContent=correct?'맞아요. '+question.why:'다시 생각해 볼까요? '+(question.hint||question.why);
      if(!correct){button?.setAttribute('aria-invalid','true');return;}
      onAnswer(question.id,value);
      for(const button of r('[data-course-choices]').children)button.disabled=true;
      r('[data-course-number] button').disabled=true;
      r('[data-course-next]').disabled=false;
      const last=!course.pending(getProgress(),day).length;
      r('[data-course-next]').textContent=last?(day===3&&getProgress().version!==2?'엔딩 보기 →':'오늘 일지 마치기 →'):'다음 확인 →';
      r('[data-course-progress]').textContent=`적용 확인 ${getProgress().answers.length} / ${course.questions.length}`;
    }
    r('[data-course-form]').addEventListener('submit',event=>{event.preventDefault();choose(r('#course-seconds').valueAsNumber);});
    r('#course-seconds').addEventListener('input',()=>{r('[data-course-range]').value=r('#course-seconds').value;});
    r('[data-course-range]').addEventListener('input',()=>{r('#course-seconds').value=r('[data-course-range]').value;});
    r('[data-course-next]').addEventListener('click',()=>{if(!isStale()&&review.dataset.correct==='true')showQuestion();});
    r('[data-course-book]').addEventListener('click',()=>onBook(question.topic,r('[data-course-book]')));
    r('[data-course-close]').addEventListener('click',()=>review.close());
    function renderReport(data){
      const grid=e('[data-report-grid]'),links=e('[data-report-links]');
      const special=e('[data-report-commissions]');
      special.replaceChildren();
      special.hidden=true;
      grid.replaceChildren();links.replaceChildren();
      const make=(tag,cls,text)=>{
        const node=document.createElement(tag);
        node.className=cls;
        if(text!==undefined)node.textContent=text;
        return node;
      };
      const num=n=>n.toLocaleString('ko-KR');
      function metric(name,value,parts,note){
        const card=make('section','report-metric'),heading=make('div','metric-heading');
        heading.append(make('h4','',name),make('strong','',value));
        const graph=make('div','metric-bar'),legend=make('div','metric-key');
        graph.setAttribute('aria-hidden','true');
        for(const [amount,label,color] of parts){
          const segment=make('span',color);
          segment.style.flexGrow=String(amount);
          if(amount)graph.append(segment);
          legend.append(make('span',color,label));
        }
        card.append(heading,graph,legend);
        if(note)card.append(make('p','metric-note',note));
        grid.append(card);
      }
      const {orders,total,worked,shipped,good,under,over,measures,services,changes,timeOnly,
        changedOrders,checked,meanError,unitCost,processing,actions,reviews}=data;
      const scope=e('[data-report-scope]');
      scope.textContent=orders===total?`전체 주문 ${orders}건`:`전체 ${total}건 중 상세 기록이 남은 ${orders}건`;
      const label=e('[data-report-pattern]');
      label.hidden=changes===timeOnly||changes+timeOnly<2;
      label.textContent=changes>timeOnly?'공정 조건 조절 중심':'시간 조절 중심';
      let pattern;
      if(!orders)pattern='분석할 상세 주문 기록이 남아 있지 않아요.';
      else if(!worked)pattern='가공한 웨이퍼가 없어 설정을 비교할 수 없어요.';
      else if(!changes&&!timeOnly)pattern='같은 주문에서 설정을 바꿔 가공한 기록이 없어요.';
      else if(!changes)pattern=`압력·회전·유량을 유지하고 연마 시간만 ${timeOnly}번 바꿨어요.`;
      else if(!timeOnly)pattern=`압력·회전·유량 중 하나 이상을 바꿔 ${changes}번 가공했어요.`;
      else pattern=`같은 주문에서 시간만 바꾼 경우는 ${timeOnly}번, 압력·회전·유량 중 하나 이상을 바꾼 경우는 ${changes}번이에요.`;
      e('[data-report-style]').textContent=pattern;
      e('.report-basis').hidden=!orders;
      e('[data-report-review]').hidden=!reviews.length;
      if(!orders)return;
      metric('목표 제거량 정확도',shipped?`평균 절대 오차 ${meanError.toFixed(2)}%`:'납품 없음',[
        [under,`미달 ${under}장`,'amber'],[good,`규격 안 ${good}장`,'pine'],[over,`초과 ${over}장`,'clay']
      ]);
      metric('측정과 정비',worked?`측정한 주문 ${data.measuredOrders}/${worked}건`:'가공 없음',[
        [measures,`측정 ${measures}회`,'pine'],[services,`정비 ${services}회`,'amber']
      ]);
      metric('조건 변경 후 재측정',changedOrders?`주문 ${changedOrders}건 중 ${checked}건`:'조건 변경 없음',[
        [checked,`재측정 ${checked}건`,'pine'],[changedOrders-checked,`미확인 ${changedOrders-checked}건`,'amber']
      ],`압력 ${data.pressure}회 · 회전 ${data.rotation}회 · 유량 ${data.slurry}회 변경`);
      metric('원가 관리',good?`규격품당 ${unitCost.toFixed(1)} P`:'규격품 없음',[
        [processing,`가공 ${num(processing)} P`,'pine'],[actions,`측정·정비 ${num(actions)} P`,'amber']
      ],`총비용 ${num(processing+actions)} P · 규격품 ${good}장`);
      for(const [kind,item] of Object.entries(data.special)){
        const card=make('section','report-challenge');
        const reasons=[];
        if(item.short)reasons.push('규격품 3장 미만 '+item.short+'건');
        if(data.misses[kind])reasons.push(({rush:'시간 초과',budget:'가공비 초과',precision:'설정 시간·편차 조건 미달'})[kind]+' '+data.misses[kind]+'건');
        card.append(make('strong','',item.name+' 배지 '+item.earned+'/'+item.orders+'건'),
          make('span','',reasons.join(' · ')||'모든 주문에서 획득'));
        special.append(card);
        special.hidden=false;
      }
      for(const {id,title,reason} of reviews){
        const button=make('button','report-topic');
        button.type='button';button.dataset.endingTopic=id;
        button.append(make('strong','',title+' ↗'),make('span','',reason));
        button.addEventListener('click',()=>onBook(id,button));
        links.append(button);
      }
    }
    function summary(){
      const s=getSummary();
      e('[data-ending-outcome]').textContent='나를 받아 줄 회사를 찾던 청년은, 이제 함께 일할 사람을 맞이하는 대표가 되었다.';
      e('[data-ending-stats]').replaceChildren();
      for(const [name,value]of [['마친 주문',s.growth?`${s.orders}건`:`${s.orders} / 9`],['가공한 웨이퍼',`${s.processed}장`],['규격 안 납품',s.shipped?`${s.good} / ${s.shipped}장`:'납품 없음'],['마지막 운영금',`${s.balance.toLocaleString('ko-KR')} P`],...(s.growth?[['영업 일수',`${s.day}일`],['누적 영업이익',`${s.profit.toLocaleString('ko-KR')} P`]]:[])]){
        const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;div.append(dt,dd);e('[data-ending-stats]').append(div);
      }
      e('[data-ending-learning]').textContent=`개념 확인 ${getLearning().completed.length} / ${CMPConcepts.ids.length} · 적용 확인 ${getProgress().answers.length} / ${course.questions.length}`;
      renderReport(getReport());
    }
    function paintEnding(){
      const growth=getProgress().version===2;const finished=getProgress().finished&&!replaying;
      ending.dataset.finished=String(finished);ending.dataset.frame=frame;
      e('[data-ending-summary]').hidden=!finished;e('[data-ending-comic]').hidden=finished;e('[data-ending-footer]').hidden=finished;
      e('.ending-scroll').scrollTop=0;
      e('[data-ending-count]').textContent=finished?(growth?'최종 납품 성공':'3일차 영업 종료'):`${frame} / 3`;
      e('#ending-title').textContent=finished?(growth?'공방의 첫 기록':'첫 사흘의 기록'):'작은 공방에서 시작된 회사';
      e('[data-ending-era]').textContent=finished?'엔딩 · 플레이 결과':[growth?'창업일지 · 마지막 납품':'창업일지 · 사흘째','입소문이 나기 시작하다','몇 년 후'][frame-1];
      e('[data-ending-caption]').textContent=[
        growth?'처음엔 낯설던 연마기. 이제는 기록을 보고 다음 한 장을 준비할 수 있다.': '사흘 동안 낯설던 연마기를 다루는 손이 조금씩 익숙해졌다. 한 장씩 재고 고쳐 가며, 내 일의 기준을 배웠다.',
        '주문에 맞춰 소량을 꼼꼼히 가공한다는 소문이 퍼졌다. 작은 공방 앞에 손님들이 줄을 서기 시작했다.',
        growth?'몇 년 후, 그 공방은 여러 사람이 함께 일하는 회사가 되었다. 대표가 된 지금도 첫 작업 일지는 내 책상 위에 있다.':'몇 년 후, 그 공방은 여러 사람이 함께 일하는 회사가 되었다. 대표가 된 지금도, 첫 사흘의 작업 일지는 내 책상 위에 있다.'
      ][frame-1];
      e('[data-ending-next]').textContent=frame===3?'내 운영 기록 보기 →':'다음 컷 →';
      e('[data-ending-art]').setAttribute('aria-label',frame===3?'엔딩 만화 마치고 결과 보기':'엔딩 만화 다음 컷');
      if(finished){
        summary();
        if(ending.open)e('#ending-title').focus({preventScroll:true});
      }
    }
    function nextFrame(){
      if(isStale())return;
      if(frame<3){frame++;if(!replaying)onFrame(frame);}
      else{if(!getProgress().finished)onFinish();replaying=false;}
      paintEnding();
    }
    e('[data-ending-art]').addEventListener('click',nextFrame);e('[data-ending-next]').addEventListener('click',nextFrame);
    e('[data-ending-replay]').addEventListener('click',()=>{replaying=true;frame=1;paintEnding();e('[data-ending-next]').focus({preventScroll:true});});
    e('[data-ending-book]').addEventListener('click',()=>onBook('overview',e('[data-ending-book]')));
    e('[data-ending-new]').addEventListener('click',()=>{if(!isStale())onNew();});
    ending.addEventListener('cancel',event=>event.preventDefault());
    return {
      review(nextDay,onReady){day=nextDay;ready=onReady;showQuestion();if(question&&!review.open)review.showModal();if(question)r('#course-title').focus({preventScroll:true});},
      ending(){if(isStale())return;replaying=false;frame=Math.max(1,getProgress().endingFrame);onFrame(frame);paintEnding();if(!ending.open)ending.showModal();e('#ending-title').focus({preventScroll:true});},
      cancel(){ready=null;if(review.open)review.close();if(ending.open)ending.close();}
    };
  }};
})(globalThis);
