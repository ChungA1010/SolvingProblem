/* One decision belongs to a specific order, blank and recipe. A failed attempt
   never dispatches a run until the operator resolves it. */
(function(root){
  'use strict';
  const rules=root.CMPOperationRisk;
  const pick=(node,sel)=>node.querySelector(sel);
  const continueSelector='#rinse-continue,#pm-continue,#hl-continue,#ep-continue,#polish-control-continue,#surface-round-continue';
  function create({session,valid,remember,apply,play}){
    let current=null,board=null,strip=null,gameDialog=null,closing=null,limits=null;
    const policy=()=>rules.policy(session(),current.kind);
    const fee=()=>root.CMPFactory.processingQuote(session(),current.run.input,current.run.duration).total;
    const wafer=()=>current.number;
    const quote=op=>rules.resolve(session(),fee(),op);
    function choice(action,retries=current.retries){
      return {kind:current.kind,action,retries,
        ...(action==='manual'&&current.repairVersion===2?{repairVersion:2}:{}),
        ...(['pass','manual'].includes(action)?{score:current.score??0,assisted:!!current.assisted}:{})};
    }
    function save(stage){current.stage=stage;remember(current);}
    function closeGame(){
      if(gameDialog&&closing)gameDialog.removeEventListener('close',closing);
      if(gameDialog?.open)root.CMPArcade.closeGame();
      gameDialog=null;closing=null;
    }
    function dispose(){
      closeGame();
      if(board?.open)board.close();
      current=null;
    }
    function commit(action){
      if(!current||!valid(current))return;
      const op=choice(action),bill=quote(op);
      if(bill.fee>session().wallet)return;
      const attempt=current;
      dispose();
      remember(null,false);
      try{apply({...attempt.run,operation:op},bill.discarded);}
      catch(error){
        if(!valid(attempt))throw error;
        current=attempt;save(attempt.stage);show(error.message);
      }
    }
    function passAction(){return current.retries?'manual':'pass';}
    function proceed(){
      if(current?.stage==='passed')commit(passAction());
    }
    function info(){
      const p=limits,retry=current.retries>0;
      const limit=current.kind==='surface'&&p.day>=6?'과연마 '+p.over+'% 시 폐기':
        current.kind==='endpoint'&&p.day>=6?'종점 +'+p.late+'초 시 폐기':'';
      const rule=retry?(current.kind==='surface'?'패드 도움 · ':'')+(p.single?'복구 중 · 실패 시 폐기':'직접 복구 중'):
        p.free?'첫 직접 복구 무료':p.single&&current.repairVersion===2?'직접 복구 성공 5 P · 실패 '+p.price+' P + 폐기':p.repair+' '+p.price+' P';
      return p.day+'일차 · '+rule+(limit?' · '+limit:'');
    }
    function prepare(dialog,starting){
      if(!current||!valid(current))return;
      if(gameDialog!==dialog){
        gameDialog=dialog;
        closing=()=>{
          if(!current||dialog.open||!valid(current))return;
          if(current.stage==='running')abort();
          else if(current.stage==='passed')show();
          else if(current.stage==='retry'){
            current.retries--;save('choice');show();
          }else if(current.stage==='ready')dispose();
        };
        dialog.addEventListener('close',closing);
      }
      strip=document.createElement('div');strip.className='op-strip';
      const controls=pick(dialog,'.mini-instrument-controls');
      if(controls)controls.prepend(strip);
      else pick(dialog,'.surface-practice-nav').after(strip);
      limits=policy();
      strip.textContent=info();
      if(!starting||current.kind==='surface')strip.textContent+=' · 시작 후 중단 시 실패';
      strip.title='주문 조작 S −3 P(도움 제외) · A 기본 · B +5 P · C +10 P. 복구 시에는 복구비만 적용해요.';
      dialog.dataset.risk=starting?'active':'ready';
      if(starting&&current.kind!=='surface')save('running');
    }
    function watch(dialog,r){
      if(!current||dialog!==gameDialog||!strip||!['running','ready','retry'].includes(current.stage))return false;
      if(current.stage!=='running')save('running');
      const p=limits,kind=current.kind;
      let warning='';
      if(kind==='surface'&&r.over>=(r.overLimit??5)-1){
        warning='과연마 '+r.over+'% · 허용 '+(r.overLimit??5)+'%'+(p.day>=6?' · '+p.over+'% 도달 시 폐기':'');
      }else if(kind==='endpoint'&&r.elapsed>r.decisionAt+r.tolerance){
        const left=p.late-(r.elapsed-r.decisionAt);
        warning=p.day>=6?'정지 지연 · 폐기까지 '+Math.max(0,left).toFixed(1)+'초':'정지 지연 · 지금 정지하세요';
      }else if(!r.assisted&&r.timeLimit-r.elapsed<=3){
        warning='제한 시간 '+Math.ceil(r.timeLimit-r.elapsed)+'초 남음';
      }
      if(warning){
        if(strip.textContent!==warning)strip.textContent=warning;
        if(dialog.dataset.risk!=='danger')dialog.dataset.risk='danger';
      }
      return rules.critical(p,kind,r);
    }
    function complete(dialog,r,result){
      if(!current||gameDialog!==dialog||!valid(current))return;
      current.metric=result.metric;
      current.tip=result.next;
      current.score=result.score;
      current.assisted=result.assisted;
      dialog.dataset.lockedResult='true';
      if(result.success){
        save('passed');
        const bill=quote(choice(passAction()));
        dialog.dataset.risk='passed';
        const delta=bill.delta;
        strip.textContent=(current.retries?'복구 성공':result.grade+'등급')+' · '+
          (delta>0?'추가 '+delta+' P':delta<0?'소모품 '+(-delta)+' P 절약':'추가 비용 없음');
        const request=root.CMPCustomers?.specialOrder(session());
        if(request?.kind==='budget')strip.textContent+=' · '+bill.fee+' / '+request.limit+' P '+(bill.fee<=request.limit?'이내':'초과');
        pick(dialog,continueSelector).textContent=(current.kind==='rinse'?'세정 완료':'연마 시작')+' · −'+bill.fee+' P';
      }else{
        const next=rules.critical(policy(),current.kind,r)?'critical':current.retries&&policy().single?'lost':'choice';
        save(next);
        dialog.dataset.risk='danger';
        strip.textContent=policy().fault;
        queueMicrotask(()=>{if(current?.stage===next&&valid(current))show();});
      }
    }
    function abort(){
      current.metric='진행 중 조작을 중단했어요.';
      current.tip='다음 작업 전에는 미니게임 골라 하기에서 무료로 연습할 수 있어요.';
      save(current.retries&&policy().single?'lost':'choice');
      show();
    }
    function build(){
      const el=document.createElement('dialog');el.id='operation-stop';
      el.setAttribute('aria-labelledby','op-title');
      el.innerHTML='<header><span class="op-light" aria-hidden="true"></span><b id="op-stamp"></b><span id="op-number"></span></header>'+
        '<div class="op-body"><div class="op-head"><img width="52" height="52" alt=""><h2 id="op-title" tabindex="-1"></h2></div>'+
        '<p id="op-detail"></p><p id="op-tip"></p><div class="op-stock"></div>'+
        '<div class="op-options"></div><div class="op-dispose" hidden>'+
        '<button type="button" id="op-wafer" aria-label="손상된 웨이퍼 집기"></button><span aria-hidden="true">→</span>'+
        '<button type="button" id="op-bin"><img src="./media/workshop-ui/trash.svg" alt="" width="34" height="34">폐기함</button></div>'+
        '<p id="op-cost"></p><p id="op-error" role="status"></p></div>';
      el.addEventListener('cancel',e=>e.preventDefault());
      document.body.append(el);
      const disc=pick(el,'#op-wafer'),bin=pick(el,'#op-bin');
      let grip=null;
      function release(e){
        if(!grip||grip.id!==e.pointerId)return;
        const drop=e.type==='pointerup'&&bin.matches('[data-over]');
        grip=null;disc.style.transform='';delete bin.dataset.over;
        if(drop)discard();
      }
      disc.onpointerdown=e=>{
        if(e.button!==0||!e.isPrimary)return;
        disc.setPointerCapture(e.pointerId);
        grip={id:e.pointerId,x:e.clientX,y:e.clientY};
      };
      disc.onpointermove=e=>{
        if(grip?.id!==e.pointerId)return;
        disc.style.transform='translate('+(e.clientX-grip.x)+'px,'+(e.clientY-grip.y)+'px)';
        const b=bin.getBoundingClientRect();
        bin.toggleAttribute('data-over',e.clientX>=b.left-8&&e.clientX<=b.right+8&&e.clientY>=b.top-8&&e.clientY<=b.bottom+8);
      };
      disc.onpointerup=disc.onpointercancel=disc.onlostpointercapture=release;
      disc.onclick=()=>{if(el.open)bin.focus();};
      bin.onclick=discard;
      return el;
    }
    function discard(){
      if(!current||!['lost','critical','scrap'].includes(current.stage))return;
      commit(current.stage);
    }
    function retry(){
      if(!current||current.stage!=='choice'||!valid(current))return;
      board.close();closeGame();
      current.retries++;
      save('retry');
      play(current,handler,proceed);
    }
    function show(error=''){
      if(!current||!valid(current))return;
      board??=build();
      const $=sel=>pick(board,sel),s=session(),p=policy();
      const {stage,kind,retries}=current;
      const passed=stage==='passed',choiceOpen=stage==='choice',forced=stage==='critical'||stage==='lost';
      const canDiscard=forced||stage==='scrap';
      board.dataset.status=passed?'ok':forced?'danger':'caution';
      $('#op-stamp').textContent=passed?'조작 완료':forced?'긴급 정지':canDiscard?'폐기 확인':'작업 일시 정지';
      $('#op-number').textContent=p.day+'일차 · W'+wafer()+' / 6';
      $('.op-head img').src='./media/workshop-ui/'+(passed?'tick':canDiscard?'trash':'wrench')+'.svg';
      $('#op-title').textContent=passed?(kind==='rinse'?'세정이 끝났어요':'연마를 시작할 수 있어요'):stage==='critical'?
        (kind==='surface'?'과연마 한계 도달':'종점 정지 지연'):stage==='lost'?'직접 복구 실패':canDiscard?'이 장을 폐기할까요?':p.fault;
      $('#op-detail').textContent=current.metric;
      $('#op-tip').textContent=forced?'재사용할 수 없는 장이에요. 웨이퍼를 폐기함으로 옮기세요.':
        canDiscard?'아래 웨이퍼를 폐기함으로 옮기면 되돌릴 수 없어요.':passed?'측정 또는 최종 검사에서 제거량을 확인하세요.':current.tip;
      const left=root.CMPFactory.orderSpec(s).count-wafer(),kept=root.CMPFactory.lotRows(s).length;
      const needed=s.growthContext.final?4:3,stock=$('.op-stock');
      stock.textContent='남은 원판 '+left+'장 · 보관 '+kept+'장 · 규격품 '+needed+'장 필요';
      if(!passed&&left+kept<needed&&left+kept+1===needed){
        const lastChance=document.createElement('strong');
        lastChance.textContent=forced?'이번 주문의 필요 수량을 채울 수 없어요.':'이 장을 폐기하면 필요 수량을 채울 수 없어요.';
        stock.append(lastChance);
      }
      const options=$('.op-options');options.replaceChildren();
      const button=(id,label,detail,click,disabled=false)=>{
        const btn=document.createElement('button'),desc=document.createElement('small');
        btn.id='op-'+id;btn.type='button';btn.textContent=label;btn.disabled=disabled;
        desc.textContent=detail;btn.append(desc);btn.onclick=click;options.append(btn);
      };
      if(choiceOpen){
        const direct=retries<100?quote(choice('manual',retries+1)):null;
        const auto=quote(choice('auto'));
        const cost=direct?direct.fee-quote(choice('scrap')).fee:0;
        const loss=p.single?quote(choice('lost',1)):null;
        const retryTotal=direct?Math.max(direct.fee,loss?.fee||0):0;
        if(direct)button('retry','직접 복구 · '+(p.single?'성공 시 ':'')+(cost?cost+' P':'무료'),
          p.repair+' · '+(p.single?'실패 시 '+(loss.fee-fee())+' P + 폐기':!cost?'주문당 1회':'같은 종목 재도전'),retry,retryTotal>s.wallet);
        const budget=root.CMPCustomers?.specialOrder(s);
        const caution=budget?.kind==='budget'&&auto.fee>budget.limit?' · 예산 초과':'';
        button('auto','자동 복구 · '+p.automatic+' P','재도전 생략 · 총 '+auto.fee+' P'+caution,()=>commit('auto'),auto.fee>s.wallet);
        button('discard','폐기하기','현재 원판 1장 포기',()=>{save('scrap');show();});
      }else if(passed){
        button('proceed',kind==='rinse'?'세정 완료':'연마 시작','총 '+quote(choice(passAction())).fee+' P',proceed);
      }else if(!forced)button('back','선택으로 돌아가기','복구 방법 다시 보기',()=>{save('choice');show();});
      $('.op-dispose').hidden=!canDiscard;
      const base=fee(),prior=retries?quote(choice(passed?'manual':forced?stage:'scrap')).fee-base:0;
      $('#op-cost').textContent='잔액 '+s.wallet+' P · 가공비 '+base+' P'+(prior?' + 복구비 '+prior+' P':'')+
        (passed?'': ' · 폐기해도 차감');
      $('#op-error').textContent=error||((choiceOpen&&s.wallet<base+prior+p.automatic)?'잔액이 부족한 복구 방법은 선택할 수 없어요.':'');
      if(!board.open)board.showModal();
      board.scrollTop=0;
      $('#op-title').focus({preventScroll:true});
    }
    const handler={prepare,watch,complete};
    function start(spec){
      current={...spec,retries:0,stage:'ready',...(rules.dayOf(session())>=4?{repairVersion:2}:{})};
      play(current,handler,proceed);
    }
    function restore(saved){
      if(!saved||!valid(saved)||!['running','retry','passed','choice','lost','critical','scrap'].includes(saved.stage))return;
      current=saved;
      if(saved.stage==='running')abort();
      else if(saved.stage==='retry')play(current,handler,proceed);
      else show();
    }
    return {start,restore,dispose};
  }
  root.CMPOperationView={create};
})(globalThis);
