/* Workshop tips are read-only. Dismissing one never marks a concept as learned. */
'use strict';
window.CMPNotebook={
  create({active,key,current}){
    const $=id=>document.getElementById(id),notes=CMPNotes,game=CMPFactory;
    const tabs={work:'가공',service:'마모·정비',repair:'복구',order:'의뢰',gear:'장비',review:'일지'};
    const book=document.createElement('dialog');
    book.id='operator-book';
    book.setAttribute('aria-labelledby','operator-title');
    book.innerHTML=`<header><h2 id="operator-title">공방 운영 수첩</h2><button type="button" aria-label="운영 수첩 닫기">×</button></header>
      <nav aria-label="수첩 목차"></nav><section></section><footer>교육용 게임 규칙 · CMP 개념 확인과 별도로 읽을 수 있어요.</footer>`;
    const card=document.createElement('aside');
    card.id='operator-cue';card.hidden=true;
    card.innerHTML='<button type="button" aria-haspopup="dialog"><b></b><span></span></button><button type="button" aria-label="설명 닫기">×</button>';
    const gear=document.createElement('button');
    gear.id='installed-tools';gear.type='button';gear.hidden=true;
    gear.setAttribute('aria-haspopup','dialog');
    document.body.append(book,card,gear);
    const body=book.querySelector('section'),close=book.querySelector('header button');
    let topic='work',timer=null,stamp='',task=null;
    const receipts=new Set(),slot=key+':operator-notes-v1';
    try{for(const id of JSON.parse(localStorage.getItem(slot)||'[]'))receipts.add(id);}catch{}
    function record(id){
      if(receipts.has(id))return;
      receipts.add(id);
      try{localStorage.setItem(slot,JSON.stringify([...receipts]));}catch{}
    }
    function line(title,copy,tag='',icon=''){
      const row=document.createElement('article');
      if(icon){
        const image=document.createElement('img');
        image.width=65;image.height=55;image.alt='';
        image.src='./media/workshop-catalog/'+icon;
        row.append(image);
      }
      const part=document.createElement('div'),name=document.createElement('h3'),desc=document.createElement('p');
      name.textContent=title;desc.textContent=copy;
      if(tag){const label=document.createElement('small');label.textContent=tag;name.append(label);}
      part.append(name,desc);row.append(part);body.append(row);
    }
    function fill(id){
      const {state:s,day,sessions,levels}=current();
      body.replaceChildren();
      for(const b of book.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.tab===id));
      const rule=CMPCustomers.specialOrder(s),budget=rule?.kind==='budget'?rule.limit:CMPCustomers.commissions.budget.limit;
      if(id==='work'){
        line('① 원판 → 패드','왼쪽 맨 위 원판을 패드로 끌어요. 초록 띠가 목표 범위예요.');
        line('② 시간과 조건','압력·회전·유량을 바꾸면 목표까지 필요한 시간이 바뀌어요. 설정 시간은 직접 조절해요.');
        line('③ 장당 견적','기본료와 설정 시간·압력·회전·유량 비용의 합이에요. 자동 정지해도 설정 시간으로 계산해요.','비용·비교');
        line('④ 측정 → 보관','첫 장을 측정기로, 끝난 장은 오른쪽 슬롯으로 옮겨요. 납품 준비 후 검사하고 상자를 건네요.');
      }else if(id==='service'){
        line('사용량이란?','패드와 컨디셔너는 쓸수록 마모돼요. 같은 조건이라도 뒤쪽 장은 덜 깎일 수 있어요.');
        const a=game.actions(s);
        line('측정','측정한 장의 실제 제거량으로 다음 예상을 보정해요. 압력·회전·유량을 바꾸면 새 장을 재세요.','5 P');
        line('컨디셔너 교체','첫 주문이 끝난 뒤 상세 보기에서 교체해요. 컨디셔너 사용량만 0%가 돼요. 교체 뒤 깎은 장을 다시 재세요.','30 P');
        line('이번 주문','측정·정비 공용 '+a.sharedRemaining+'회, 측정 전용 '+a.measurementRemaining+'회 남음. 측정 전용부터 써요.');
      }else if(id==='repair'){
        line('첫날은 무료 재도전','2일차부터 S −3 P(도움 제외), A 그대로, B +5 P, C +10 P예요. 복구할 때는 등급 대신 복구비를 내요.');
        line('직접 복구','2~3일차는 주문마다 첫 복구가 무료예요. 4일차부터 한 번만 도전해요. 성공 5 P, 실패하면 5~15 P와 원판을 잃어요.');
        line('자동 복구','다시 조작하지 않고 이번 장을 마쳐요. 제거량은 원래 설정대로 계산돼요. 마모는 그대로예요.','+20 P');
        line('폐기','지금 장은 납품에서 빠져요. 가공비는 돌려받지 못해요. 6일차부터 큰 실수는 복구할 수 없어요.');
      }else if(id==='order'){
        line('기본 납품과 배지',s.growthContext.final?'최종 의뢰는 규격품 4장과 마지막 변경·정비 후 가공한 장의 측정 기록이 필요해요.':'특수 의뢰는 규격 안에 들고 추가 조건도 맞는 3장이면 배지를 받아요. 배지는 대금을 바꾸지 않아요.');
        line('긴급','한 장의 실제 연마 시간으로 봐요. 회전을 올리고 설정 시간을 줄여 보세요.','장당 95초 이내');
        line('저비용','장당 최종 가공비에 등급 또는 복구비가 들어가요. 유량을 낮춰 B등급 추가분 5 P를 남겨 보세요.','장당 '+budget+' P 이하');
        line('측정·정비 예산','손님이 측정·정비 예산을 따로 요청하면 두 행동의 합계만 봐요. 가공비는 제외해요.');
        line('정밀','150초로 설정한 규격품 3장의 최대·최소 제거량 차이를 3 nm 안에 맞춰요.');
      }else if(id==='gear'){
        const now=game.equipment(s);
        if(document.body.dataset.station==='setup'&&!document.querySelector('dialog[open]:not(#operator-book)')){
          const nav=document.createElement('div');
          nav.className='locate-control';
          const locate=(name,target)=>{
            const button=document.createElement('button');
            button.type='button';button.textContent=name+' 위치 보기 ↗';
            button.onclick=()=>{
              book.close();hide();
              if(document.body.dataset.benchFocus==='true')$('toggle-focus').click();
              const item=$(target);
              item.scrollIntoView({block:'center',behavior:'instant'});
              item.focus({preventScroll:true});
              item.classList.add('control-point');
              setTimeout(()=>item.classList.remove('control-point'),3500);
            };
            nav.append(button);
          };
          if(s.order!==0)locate('정비','service');
          if(now.endpoint)locate('자동 정지','endpoint-enabled');
          if(nav.childElementCount)body.append(nav);
        }
        for(const [k,[name,mode,hint]] of Object.entries(notes.tools)){
          const level=levels[k]||0;
          line(name,mode+' · '+hint,level>(now[k]||0)?'다음 주문 Lv.'+level:level?'사용 중 Lv.'+level:'미보유',
            k==='metrology'?'metrology.svg':k+'-'+(level||1)+'.png');
        }
        line('주변 소품','공방이 커지며 생기는 화면·서류함·수납장은 장식이에요. 측정하려면 화면 아래 둥근 측정대로 웨이퍼를 끌어요.');
      }else if(id==='review'){
        const today=sessions.filter(x=>CMPOperationRisk.dayOf(x)===day);
        if(s.phase!=='settled')today.push(s);
        const result=notes.review(today);
        line(day+'일차 · '+result.stats,result.note);
        for(const session of today){
          const profile=CMPCustomers.contract(session.order,session).profile;
          const detail=CMPCustomers.specialOrder(session);
          const done=session.phase==='settled';
          const cost=session.rows.reduce((sum,row)=>sum+row.processingFee,0);
          line(profile.name+(detail?' · '+detail.name:''),'가공 '+session.rows.length+'장 · 가공비 '+cost+' P · 측정 '+session.events.filter(e=>e.type==='measure').length+'회',
            done?'규격 안 납품 '+game.summary(session).good+'장':'진행 중');
        }
      }
      body.scrollTop=0;
    }
    for(const [id,text] of Object.entries(tabs)){
      const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.tab=id;
      b.onclick=()=>fill(id);book.querySelector('nav').append(b);
    }
    function hide(){clearTimeout(timer);card.hidden=true;task=null;}
    function open(id){
      hide();fill(id);book.showModal();close.focus({preventScroll:true});
    }
    close.onclick=()=>book.close();
    for(const b of document.querySelectorAll('[data-open-operator]')){
      b.hidden=!active;b.addEventListener('click',()=>open(b.dataset.openOperator));
    }
    card.firstChild.onclick=()=>open(topic);card.lastChild.onclick=hide;
    gear.onclick=()=>open('gear');
    function tell(tab,title,copy,ms=8000){
      topic=tab;clearTimeout(timer);
      card.querySelector('b').textContent=title;
      card.querySelector('span').textContent=copy;
      card.hidden=false;
      timer=setTimeout(()=>{if(!card.contains(document.activeElement))hide();},ms);
    }
    function explain(id,tab,title,text){
      if(receipts.has(id))return;
      record(id);tell(tab,title,text);
    }
    function place(){
      if(gear.hidden&&card.hidden)return;
      const top=Math.max(0,Math.ceil(document.querySelector('.bench-toolbar').getBoundingClientRect().bottom));
      document.body.style.setProperty('--note-top',Math.max(0,top)+9+'px');
    }
    const resize=new ResizeObserver(place);
    resize.observe(document.querySelector('.bench-toolbar'));
    function sync(station,blocked,run,disabled){
      if(!active)return;
      const {state:s,day}=current(),items=game.equipment(s);
      const atDesk=['setup','feed','result'].includes(station)&&!blocked;
      const owned=Object.keys(notes.tools).filter(id=>items[id]);
      const canLocate=station==='setup'&&s.order!==0;
      gear.hidden=!atDesk||(!owned.length&&day<3&&!canLocate);
      gear.textContent=canLocate?'장비·정비 ↗':owned.length?'장비 '+owned.length+'종 ↗':'장비 안내 ↗';
      const next=blocked?'':run+':'+station+':'+s.rows.length+':'+s.lastMeasured+':'+s.servicedSinceMeasure;
      if(next!==stamp){hide();stamp=next;}
      if(!atDesk||disabled){hide();place();return;}
      place();
      if(station==='feed'&&!s.rows.length){
        if(owned.length){
          const k=owned.find(k=>!receipts.has(k+items[k]));
          if(k)explain(k+items[k],'gear',notes.tools[k][0],notes.tools[k][1]+' · 장비 목록에서 사용법을 봐요.');
        }
        const c=CMPCustomers.contract(s.order,s);
        if(card.hidden&&!CMPCustomers.specialOrder(s)&&c.metric==='cost'&&!s.growthContext.final)
          explain('fee','order','측정·정비 예산',c.limit+' P는 두 행동의 합계예요. 장당 가공비는 별도예요.');
        if(card.hidden&&day>=3)
          explain('decor','gear','새 화면은 장식이에요','측정은 모니터 아래 둥근 측정대로 끌어 놓아요.');
      }
      if(station==='result'&&s.lastMeasured&&!s.recalled&&!s.servicedSinceMeasure)
        explain('wear','service','마모와 측정','사용량이 쌓이면 덜 깎일 수 있어요. 다음 예상값에 측정 결과를 반영했어요.');
      if(station==='setup'){
        const rule=CMPCustomers.specialOrder(s);
        if(s.servicedSinceMeasure)explain('recalibrate','service','교체 완료','컨디셔너만 초기화됐어요. 새로 깎은 장을 다시 재세요.');
        else if(rule)explain(rule.kind,'order','배지 조건',notes.offer(s));
        else if(!s.rows.length&&s.order!==0&&!$('service').disabled)
          explain('service','gear','정비 위치 보기','30 P와 공용 1회로 컨디셔너를 교체해요. 재측정 기회도 남겨요.');
      }
      place();
    }
    function compare(id,input,seconds){
      if(!active||!Object.hasOwn(notes.tips,id))return;
      const {state:s}=current(),{from,before:b,after:a}=notes.change(s,input,seconds);
      const shift=(k,d,u)=>{
        const before=b[k].toFixed(d),after=a[k].toFixed(d);
        return (before===after?after:before+'→'+after)+u;
      };
      const label=id==='duration'?'설정 시간':id==='pressure'?'압력':id==='slurry_c_pct'?'유량':id==='wafer_rotation_pct'?'Wafer 회전':'Stage 회전';
      const first=!receipts.has(id);
      record(id);
      const limit=a.seconds<30||a.seconds>240?' (범위 밖)':'';
      tell('work',label+' · '+from+' 대비',shift('nm',1,' nm')+'  /  목표까지 약 '+shift('seconds',0,'초')+limit+'  /  '+shift('fee',0,' P'),4600);
      if(first||task===id){
        task=id;
        card.querySelector('span').append(document.createElement('br'),notes.tips[id]);
      }else task=null;
      place();
    }
    return {sync,compare,open,hide};
  }
};
