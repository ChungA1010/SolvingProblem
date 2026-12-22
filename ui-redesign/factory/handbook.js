/* Illustrations are local, qualitative cross sections. No game state is written here. */
(function (root) {
  'use strict';
  const general = ['Entegris · CMP 공정도', 'https://www.entegris.com/content/dam/web/resources/pictograms/pictogram-finding-cmp-synergies-11677.pdf'];
  const padSource = ['3M · 패드 컨디셔닝', 'https://multimedia.3m.com/mws/media/464441O/3m-diamond-pad-conditioner-a165.pdf'];
  const pages = [
    {
      id:'overview', label:'CMP 한눈에', title:'왜 표면을 평평하게 만들까?',
      concept:'얇은 막을 입히면 아래 회로의 높낮이가 표면에 남아요. CMP(화학적 기계적 평탄화)는 슬러리의 화학 작용과 패드의 마찰로 **다음 층을 쌓을 바탕**을 고르게 만들어요.',
      caption:'구리색 회로는 그대로예요. 그 위를 덮은 초록색 막의 윗면을 비교해 보세요.',
      practice:'원판을 올리고 조건을 정한 뒤 연마하고 측정해요. 주문서의 목표 제거량은 **한 장에서 깎아낼 평균 두께**예요.',
      art:'beforeAfter'
    },{
      id:'landing', label:'헤드 안착', title:'웨이퍼의 어느 면이 닿을까?',
      concept:'헤드가 웨이퍼 뒷면을 받치고, **연마할 앞면은 패드를 향해요.** 헤드가 내려오면 앞면과 패드 사이에 슬러리가 있는 접촉부가 생겨요.',
      caption:'앞뒷면을 구별하기 쉽게 웨이퍼 두께를 확대해 그렸어요.',
      practice:'바늘이 **목표 띠**에 들어올 때 눌러요. 장비가 웨이퍼를 패드에 안착시키는 순간을 타이밍으로 표현했어요.',
      art:'head'
    },{
      id:'pressure', label:'접촉 압력', title:'압력은 어디에 작용할까?',
      concept:'헤드는 웨이퍼를 패드 쪽으로 눌러요. 패드와 슬러리, 상대속도가 비슷할 때 **접촉 압력**이 달라지면 제거율도 달라져요.',
      caption:'화살표는 힘의 방향을 비교하기 위한 표시예요. 길이는 압력의 크기를 뜻하지 않아요.',
      practice:'미니게임에서는 바늘을 목표 범위에 유지해요. 다른 조건을 고정하고 **Main outer 압력**만 최소에서 최대로 올리면 예상 제거량이 약 5% 늘어요. 게임 안의 수치예요.',
      art:'force'
    },{
      id:'slurry', label:'슬러리 공급', title:'슬러리는 어디까지 흘러갈까?',
      concept:'슬러리는 접촉면에 **화학 성분과 미세한 연마 입자**를 공급해요. 막에 따라 쓰는 성분이 다르고, 유량을 두 배로 늘려도 제거율이 두 배가 된다는 보장은 없어요.',
      caption:'노즐에서 떨어진 파란 액체가 패드에 실려 가는 길을 따라가 보세요.',
      practice:'밸브로 **Slurry C 유량**을 목표 눈금에 맞춰요. 100%는 이 게임에서 정한 기준 유량이에요.',
      art:'liquid'
    },{
      id:'rotation', label:'상대 운동', title:'두 원판을 왜 함께 돌릴까?',
      concept:'두 원판은 서로 다른 중심을 기준으로 돌아요. 접촉한 곳에서 두 표면이 스쳐 가는 속도가 **상대속도**예요. 회전수만으로는 각 위치의 상대속도를 알 수 없어요.',
      caption:'위에서 본 모습이에요. 작은 원은 웨이퍼, 큰 원은 패드예요.',
      practice:'**Wafer 회전**은 웨이퍼, **Stage 회전**은 패드를 받치는 회전판을 조절해요. 한쪽 비율만 바꿔서 예상 제거량을 비교해 보세요.',
      art:'spin'
    },{
      id:'surface', label:'표면 가공', title:'단차는 어떻게 줄어들까?',
      concept:'튀어나온 곳과 낮은 곳은 패드에 닿는 정도가 달라요. 막과 패드에 맞는 조건으로 연마하면 두 곳의 **높이 차이인 단차**를 줄일 수 있어요.',
      caption:'갈색 점선이 가공 전, 초록색 실선이 가공 후예요. 두 선 사이만큼 막이 제거됐어요.',
      practice:'표면 가공에서는 **돌출부와 마감 상태**를 살펴보세요. 실제 웨이퍼는 헤드에 고정돼요. 게임의 자국은 위치별 측정값을 나타내지 않아요.',
      art:'profile'
    },{
      id:'condition', label:'패드 컨디셔닝', title:'컨디셔너가 손질하는 것은?',
      concept:'여러 장을 가공하면 패드의 미세한 돌기가 닳고 부산물이 쌓여요. 컨디셔닝 디스크는 표면을 손질해 **요철과 슬러리 통로**를 유지해요.',
      caption:'디스크에 박힌 다이아몬드 입자가 패드 윗면에 닿는 부분을 확대한 그림이에요.',
      practice:'미니게임은 **패드 표면 손질**을 다뤄요. 작업대의 **컨디셔너 교체**는 컨디셔너 사용량만 0으로 돌려요. 패드 사용량은 그대로예요.',
      art:'dress',source:padSource
    },{
      id:'endpoint', label:'종점 검출', title:'언제 연마를 멈출까?',
      concept:'막이 제거되면 광학 신호가 달라질 수 있어요. 한 번의 하강보다 **변화가 얼마나 이어지는지** 살펴봐요. 실제 공정에서는 막과 장비에 맞춘 보정과 최종 두께 검사가 필요해요.',
      caption:'시간은 왼쪽에서 오른쪽으로 흘러요. 기준선을 지난 뒤 다시 올라오는지 살펴보세요.',
      practice:'이 연습에선 신호가 **0.40 미만으로 약 0.6초** 이어지면 정지해요. 두 수치는 교육용 가정이며 조작 결과는 주문의 제거량을 바꾸지 않아요.',
      art:'endpoint',source:['CMP 광학 종점 검출 연구','https://www.mdpi.com/2072-666X/14/11/2053']
    },{
      id:'measure', label:'측정과 보정', title:'다음 장의 시간은 어떻게 정할까?',
      concept:'연마 전후의 막 두께 차이가 **제거량(nm)**이에요. 제거량을 유효 연마 시간(분)으로 나누면 **평균 제거율(MRR, nm/min)**을 구할 수 있어요. 연마 뒤에는 잔여 입자와 슬러리를 씻어 내고 결과를 확인해요.',
      caption:'500 − 350 = 150 nm를 제거했어요. 120초는 2분이므로 평균 MRR은 150 ÷ 2 = 75 nm/min이에요.',
      practice:'같은 조건에서 덜 깎였다면 시간을 조금 늘려 봐요. **재시작 첫 장**은 덜 깎여 시간을 바로 늘리면 과하게 깎일 수 있어요. 정상 장을 다시 재고, 조건 변경이나 정비 뒤에도 새 장을 측정해요.',
      art:'gauge'
    }
  ];
  const diagram=type=>root.CMPHandbookArt.diagram(type);
  function writeCopy(element,copy){
    element.replaceChildren();
    copy.split('**').forEach((part,i)=>{
      if(i%2===0)element.append(part);
      else{const strong=document.createElement('strong');strong.textContent=part;element.append(strong);}
    });
  }
  function create(dialog,{getLearning=()=>CMPConcepts.restore(),onComplete=()=>true,notebook='practice'}={}){
    const el=selector=>dialog.querySelector(selector);
    let current=0,opener,pending=null,selected=[],continueAfterClose=null;
    const touch=el('.hb-touch-choices'),answer=el('[data-hb-answer]'),next=el('[data-hb-unlock]');
    const index=el('[data-hb-index]'),menu=el('[data-hb-menu]'),zoom=el('[data-hb-zoom]');
    const number=n=>String(n).padStart(2,'0');
    const done=id=>getLearning().completed.includes(id);
    const required=()=>pending&&CMPConcepts.missing(getLearning(),pending.ids)[0];
    const canConfirm=id=>!pending||pending.ids.includes(id)&&!done(id);

    // Observations live outside the campaign and never count as confirmed concepts.
    const memo=el('.hb-memo'),field=el('.hb-memo textarea'),status=el('[data-memo-state]');
    const drafts=new Map();
    const noteKey=id=>'cmp-factory-notes-v1:'+notebook+':'+id;
    function displayNote(id){
      const draft=drafts.has(id),page=topics[current];
      let text=drafts.get(id)||'';
      if(!draft)try{text=localStorage.getItem(noteKey(id))||'';}catch{}
      field.value=text;
      memo.open=false;
      page.dataset.noted=String(!!text);
      status.textContent=draft?'저장 실패 · 이 탭에만 유지':text?'메모 있음':'이 브라우저에 자동 저장';
    }
    field.addEventListener('input',()=>{
      const id=pages[current].id, text=field.value;
      topics[current].dataset.noted=String(!!text);
      try{
        if(text)localStorage.setItem(noteKey(id),text);
        else localStorage.removeItem(noteKey(id));
        drafts.delete(id);
        status.textContent=text?'이 브라우저에 저장됨':'메모 없음';
      }catch{
        drafts.set(id,text);status.textContent='저장 실패 · 이 탭에만 유지';
      }
    });
    memo.addEventListener('toggle',()=>{
      if(memo.open&&!dialog.matches('[data-expanded=true]'))memo.scrollIntoView({block:'nearest'});
    });

    const topics=pages.map((page,i)=>{
      const button=document.createElement('button');
      button.type='button';
      const num=document.createElement('span');num.textContent=number(i+1);
      try{button.dataset.noted=String(!!localStorage.getItem(noteKey(page.id)));}catch{}
      button.append(num,page.label);
      button.addEventListener('click',()=>show(i));
      index.append(button);
      return button;
    });
    function contents(open){
      dialog.dataset.indexOpen=String(open);
      menu.setAttribute('aria-expanded',String(open));
      if(open)topics[current].focus();
    }
    function magnify(open){
      dialog.dataset.expanded=String(open);
      zoom.setAttribute('aria-pressed',String(open));
      zoom.setAttribute('aria-label',open?'그림 원래 크기로':'그림 확대');
      zoom.querySelector('path').setAttribute('d',open?'M8 3v5H3m14 0h-5V3m0 14v-5h5M3 12h5v5':'M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5');
      const drawing=el('.hb-drawing');
      const center=['landing','rotation','condition','surface'].includes(pages[current].id);
      drawing.scrollLeft=open&&center?(drawing.scrollWidth-drawing.clientWidth)/2:0;
      el('.hb-page').scrollTop=0;
    }
    function updateCheck(){
      const id=pages[current].id,check=CMPConcepts.checks[id],passed=done(id)||CMPConcepts.answered(id,selected);
      const needed=required(),ids=pending?.ids??CMPConcepts.ids;
      const remaining=CMPConcepts.missing(getLearning(),ids).length;
      topics.forEach((button,i)=>{
        const key=pages[i].id,isRequired=!!pending&&canConfirm(key);
        button.dataset.learned=String(done(key));
        button.dataset.required=String(isRequired);
        button.setAttribute('aria-label',pages[i].label+(done(key)?' · 확인 완료':isRequired?' · 작업 전 필수':''));
      });
      el('[data-hb-key]').hidden=!pending;
      el('[data-hb-progress-label]').textContent=pending?'작업 전 확인':'확인한 개념';
      el('[data-hb-progress]').textContent=(ids.length-remaining)+' / '+ids.length;
      el('[data-hb-meter]').style.setProperty('--read',(ids.length-remaining)/ids.length*100+'%');
      el('[data-hb-required]').hidden=!pending;
      el('[data-hb-required]').textContent=pending?(ids.length-remaining)+' / '+ids.length+' 확인':'';
      next.hidden=!pending&&done(id);
      next.disabled=canConfirm(id)&&!passed;
      next.textContent=!canConfirm(id)?'필수 개념으로 돌아가기':!passed?'그림에서 선택해 주세요':
        !pending?'확인했어요':remaining===1?'확인했어요 · '+(pending.step?.next||'작업으로'):'확인했어요 · 계속하기';
      if(passed&&!done(id)){answer.textContent=check.feedback;answer.dataset.correct='true';}
      answer.hidden=!answer.textContent;
      el('[data-hb-caption]').hidden=!answer.hidden;
      for(const button of [...el('[data-hb-hotspots]').children,...touch.children]){
        const key=button.dataset.choice??button.dataset.touchChoice;
        const checked=selected.includes(key)||done(id)&&check.correct.includes(key);
        button.setAttribute('aria-pressed',String(checked));
        button.disabled=done(id);
      }
    }
    function choose(page,check,key){
      if(done(page.id))return;
      for(const button of el('[data-hb-hotspots]').children){
        button.dataset.missed=String(button.dataset.choice===key&&!check.correct.includes(key)&&!CMPConcepts.answered(page.id,selected));
      }
      if(check.correct.includes(key)){
        if(!selected.includes(key))selected.push(key);
        answer.textContent=CMPConcepts.answered(page.id,selected)?check.feedback:'맞아요. 다른 회전 중심도 눌러보세요.';
        answer.dataset.correct='true';
      }else{
        answer.textContent=check.hint;answer.dataset.correct='false';
      }
      updateCheck();
    }
    function show(i){
      if(i<0||i>=pages.length)return;
      current=i;selected=[];
      contents(false);magnify(false);
      const page=pages[i],source=page.source||general,check=CMPConcepts.checks[page.id];
      topics.forEach((button,index)=>{if(index===i)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
      dialog.dataset.topic=page.id;
      displayNote(page.id);
      el('[data-hb-chapter]').textContent=number(i+1);
      el('[data-hb-topic-label]').textContent=page.label;
      el('#hb-topic').textContent=page.title;
      el('[data-hb-art]').innerHTML=diagram(page.art);
      const spots=document.createElement('div');
      spots.dataset.hbHotspots='';spots.setAttribute('role','group');spots.setAttribute('aria-labelledby','hb-question');
      touch.replaceChildren();
      check.spots.forEach(([key,label,x,y,w,h],index)=>{
        const button=document.createElement('button');button.type='button';button.dataset.choice=key;
        button.setAttribute('aria-label',label);
        const marker=document.createElement('span');marker.textContent=String(index+1);button.append(marker);
        Object.assign(button.style,{left:x/3.2+'%',top:y/1.65+'%',width:w/3.2+'%',height:h/1.65+'%'});
        button.addEventListener('click',()=>choose(page,check,key));
        spots.append(button);
        if(page.id==='landing'||page.id==='slurry'){
          const alternative=document.createElement('button');alternative.type='button';
          alternative.dataset.touchChoice=key;
          alternative.textContent=(index+1)+'번 · '+(index===0?'위쪽':'아래쪽')+' 영역';
          alternative.addEventListener('click',()=>button.click());
          touch.append(alternative);
        }
      });
      el('[data-hb-art]').append(spots);
      el('[data-hb-question]').textContent=check.question;
      answer.textContent='';delete answer.dataset.correct;
      writeCopy(el('[data-hb-concept]'),page.concept);
      el('[data-hb-caption]').textContent=page.caption;
      const placing=pending?.step?.placement&&page.id==='landing';
      writeCopy(el('[data-hb-practice]'),placing?
        '확인하면 방금 옮긴 웨이퍼가 **연마 패드**에 놓여요. 다시 끌 필요 없이 연마 시간을 정하면 돼요.':page.practice);
      const link=el('[data-hb-source]');
      link.textContent=source[0]+' ↗';link.href=source[1];link.setAttribute('aria-label','참고 자료 · '+source[0]+' 새 창에서 열기');
      el('[data-hb-page]').textContent=(i+1)+' / '+pages.length;
      el('[data-hb-prev]').disabled=i===0;el('[data-hb-next]').disabled=i===pages.length-1;
      updateCheck();
      if(dialog.open)el('#hb-topic').focus({preventScroll:true});
    }
    function open(id,trigger){
      opener=trigger;show(Math.max(0,pages.findIndex(p=>p.id===id)));
      if(!dialog.open)dialog.showModal();
      el('#hb-topic').focus({preventScroll:true});
    }
    menu.addEventListener('click',()=>contents(menu.getAttribute('aria-expanded')!=='true'));
    zoom.addEventListener('click',()=>magnify(dialog.dataset.expanded!=='true'));
    dialog.addEventListener('cancel',event=>{
      if(dialog.dataset.indexOpen==='true'){event.preventDefault();contents(false);menu.focus();}
      else if(dialog.dataset.expanded==='true'){event.preventDefault();magnify(false);zoom.focus();}
    });
    next.addEventListener('click',()=>{
      const id=pages[current].id,needed=required();
      if(needed&&!canConfirm(id)){show(pages.findIndex(p=>p.id===needed));return;}
      // A correct diagram selection only enables confirmation. Never write on navigation.
      if(!done(id)&&(!CMPConcepts.answered(id,selected)||onComplete(id,selected)!==true))return;
      const following=required();
      if(following){show(pages.findIndex(p=>p.id===following));return;}
      if(pending){continueAfterClose=pending.onReady;pending=null;dialog.close();}
      else updateCheck();
    });
    el('[data-hb-prev]').addEventListener('click',()=>show(current-1));
    el('[data-hb-next]').addEventListener('click',()=>show(current+1));
    el('[data-hb-close]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      const next=continueAfterClose;continueAfterClose=null;pending=null;
      if(opener?.isConnected&&!opener.disabled)opener.focus({preventScroll:true});
      next?.();
    });
    return {
      open(id,trigger){pending=null;open(id,trigger);},
      require(ids,trigger,onReady,step){
        const first=CMPConcepts.missing(getLearning(),ids)[0];
        if(!first){onReady();return false;}
        pending={ids:[...new Set(ids)],onReady,step};open(first,trigger);return true;
      },
      cancel(){pending=null;continueAfterClose=null;if(dialog.open)dialog.close();}
    };
  }
  root.CMPHandbook={create,illustration:id=>diagram(pages.find(p=>p.id===id)?.art||'beforeAfter')};
})(globalThis);
