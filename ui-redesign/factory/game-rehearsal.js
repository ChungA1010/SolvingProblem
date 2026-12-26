/* Five saved chapters. The example advances on its own, never the customer's order. */
window.CMPWalkthrough=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const chapters=['주문','투입','가공','측정','납품'];
  // Actual 1200×760 workshop captures. Pointer coordinates are percentages of the image.
  const frames=[
    [0,'order','계속 듣기를 눌러 대화를 마치고 주문을 받아요. 첫 의뢰는 원판 6장 중 3장 이상을 규격에 맞추는 거예요.',89,63],
    [0,'book','개념서에서 질문을 읽고 그림의 번호를 눌러요. 작업을 처음 할 때마다 관련 개념을 확인해요.',58,25],
    [0,'confirm','그림을 맞힌 다음 오른쪽 아래 ‘확인했어요’를 눌러야 학습이 저장되고 작업이 열려요.',83,93],
    [1,'load','왼쪽 맨 위 웨이퍼를 꾹 잡고, 점선을 따라 둥근 패드 위에 놓아요.',23,58,68,50],
    [2,'polish','예상 제거량이 낮으면 ＋, 높으면 −를 눌러요. 길게 누르면 시간이 계속 바뀌어요.',19,93],
    [2,'start','바늘이 초록 띠에 들어오면 오른쪽 아래 버튼을 눌러요. 웨이퍼마다 미니게임 7종 중 하나가 나와요.',92,91],
    [2,'task','헤드 안착이 나오면 ‘접근 시작’을 누르고 바늘이 초록 띠에 올 때 감속해요. 통과한 다음 ‘연마 시작’을 눌러요.',79,81],
    [3,'measure','첫 장은 측정기로 끌어 실제 제거량을 확인해 봐요. 한 번에 5 P와 추가 행동 1회를 써요.',36,34,53,37],
    [3,'store','측정한 장을 오른쪽 보관 슬롯으로 옮겨요. 다음 원판을 올리고 보정된 예상값에 맞춰 시간을 다시 정해요.',53,36,68,44],
    [4,'finish','보관한 장만 납품할 수 있어요. 작업이 끝나면 아래 ‘납품 준비’를 눌러 검사해요.',56,97],
    [4,'ship','검사가 끝나면 규격 안에 든 장수를 확인하고 ‘상자 들고 카운터로’를 눌러요.',85,80],
    [4,'delivery','상자를 손님 앞으로 끌어 놓고 인사를 마쳐요. 세 번째 손님 뒤에는 작업 일지를 확인하고 하루를 마쳐요.',61,70,30,54]
  ];
  function bind({checkpoint,closed}){
    const dialog=$('game-help'),picture=$('lesson-film'),cursor=$('lesson-cursor'),play=$('lesson-play');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let index=0,timer=null,paused=true,finished=false;
    const buttons=chapters.map((name,i)=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=name;
      button.addEventListener('click',()=>show(frames.findIndex(f=>f[0]===i)));
      $('lesson-chapters').append(button);
      return button;
    });
    function schedule(){
      clearTimeout(timer);
      play.textContent=finished?'처음부터':paused?'자동 재생':'일시정지';
      dialog.classList.toggle('lesson-paused',paused);
      if(!dialog.open||paused||document.hidden)return;
      timer=setTimeout(()=>{
        if(index+1<frames.length)show(index+1);
        else {finished=paused=true;schedule();}
      },4500);
    }
    function show(i){
      index=i;finished=false;
      const [chapter,name,text,x,y,toX=x,toY=y]=frames[i];
      buttons.forEach((button,n)=>{
        if(n===chapter)button.setAttribute('aria-current','step');
        else button.removeAttribute('aria-current');
      });
      $('lesson-prev').disabled=i===0;$('lesson-next').disabled=i===frames.length-1;
      $('lesson-time').textContent=(i+1)+' / '+frames.length;
      $('lesson-copy').textContent=text;
      picture.alt=chapters[chapter]+' 단계의 실제 공방 화면';
      picture.src=`./media/workshop-guide/day-one/${name}.webp`;
      cursor.style.cssText='--x:'+x+'%;--y:'+y+'%;--to-x:'+toX+'%;--to-y:'+toY+'%';
      for(const animation of cursor.getAnimations())animation.currentTime=0;
      checkpoint(chapter);schedule();
    }
    function onMedia(){$('lesson-media-note').hidden=!!picture.naturalWidth;cursor.hidden=!picture.naturalWidth;}
    picture.addEventListener('load',onMedia);
    picture.addEventListener('error',onMedia);
    play.addEventListener('click',()=>{
      if(finished){paused=reduced.matches;show(0);}
      else {paused=!paused;schedule();}
    });
    $('lesson-prev').addEventListener('click',()=>{paused=true;show(index-1);});
    $('lesson-next').addEventListener('click',()=>{paused=true;show(index+1);});
    document.addEventListener('visibilitychange',schedule);
    for(const id of ['lesson-done','close-help'])$(id).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{clearTimeout(timer);closed();});
    return {open(chapter,initial){
      if(dialog.open)return;
      dialog.classList.toggle('first-preview',initial);
      $('first-day-intro').hidden=!document.body.hasAttribute('data-day-guide');
      $('manual-title').textContent=initial?'첫 주문 미리보기':'플레이 방법';
      $('lesson-done').textContent=initial?'바로 따라 하기 →':'게임으로 돌아가기';
      dialog.showModal();dialog.scrollTop=0;
      paused=reduced.matches;
      show(Math.max(0,frames.findIndex(f=>f[0]===chapter)));
      $('lesson-done').focus({preventScroll:true});
    }};
  }

  // Track the game's existing hit areas, including the positions projected from 3D.
  // The cue itself never handles pointer events or moves keyboard focus.
  function createGuide(){
    const tip=$('next-move'),copy=tip.querySelector('span');
    const targets={
      talk:'#dialogue-next',accept:'#accept-order',parcel:'#shipping-carrier [data-pickup]',
      load:'#physical-feed [data-pickup],.feed-fallback [data-pickup]',
      plus:'[data-duration-step="1"]',minus:'[data-duration-step="-1"]',
      budget:'#return-blank',invalid:'#game-form input:invalid',flow:'#g-slurry_c_pct-slider',run:'#process',
      measure:'#physical-finished,#finished-wafer',store:'#physical-finished,#finished-wafer',
      finish:'#finish-lot',ship:'#ship'
    };
    let active=null,step=null,request=0;
    const resize=new ResizeObserver(position);
    const projection=new MutationObserver(position);
    function position(){
      if(request||!step)return;
      request=requestAnimationFrame(()=>{
        request=0;
        if(!step)return;
        const el=Array.from(document.querySelectorAll(targets[step.target])).find(node=>
          !node.disabled&&node.getClientRects().length&&!node.classList.contains('outside-view'));
        if(el!==active){
          clear();active=el;
          if(el){
            el.dataset.teach=step.target;
            resize.observe(el);
            projection.observe(el,{attributes:true,attributeFilter:['style','class','hidden']});
          }
        }
        if(!el){tip.hidden=true;return;}
        const r=el.getBoundingClientRect(),x=r.left+r.width/2;
        const below=step.target==='talk'||step.target==='accept'||step.target==='ship';
        tip.hidden=false;
        const w=tip.offsetWidth,h=tip.offsetHeight;
        const left=Math.max(10,Math.min(innerWidth-w-10,x-w/2));
        // Keep the whole control panel (including pressure and time labels) readable.
        const panel=el.closest('#game-form')?.getBoundingClientRect();
        // On a phone the dialogue actions sit at the very bottom of the bubble.
        // Never place the instruction on top of its order slip.
        const bubble=el.closest('.shop-bubble')?.getBoundingClientRect();
        let top=bubble?.top??r.top;
        if(panel?.top>h+28)top=Math.min(top,panel.top);
        if(panel){
          for(const control of document.querySelectorAll('.scene-zoom,.scene-tools summary')){
            const rect=control.getBoundingClientRect();
            if(rect.width&&left+w>rect.left&&left<rect.right&&rect.top<top&&rect.top>h+24)top=rect.top;
          }
        }
        const under=((below||step.target==='parcel')&&r.bottom+h+23<innerHeight)||top<h+24;
        const y=under?r.bottom+16:top-h-16;
        const outside=r.bottom<0||r.top>innerHeight;
        tip.style.left=left+'px';
        tip.style.top=Math.max(8,Math.min(innerHeight-h-8,y))+'px';
        tip.style.setProperty('--point',Math.min(w-18,Math.max(18,x-left))+'px');
        tip.dataset.side=under?'below':'above';
        tip.dataset.offscreen=String(outside);
      });
    }
    function clear(){
      if(active)delete active.dataset.teach;
      active=null;resize.disconnect();projection.disconnect();
    }
    window.addEventListener('resize',position);
    document.addEventListener('scroll',position,true);
    document.addEventListener('close',position,true);
    document.addEventListener('transitionend',position,true);
    return {position,update(next){
      if(step?.target!==next?.target)clear();
      step=next;
      if(!step){tip.hidden=true;copy.textContent='';return;}
      if(copy.textContent!==step.text)copy.textContent=step.text;
      position();
    }};
  }
  return Object.freeze({bind,createGuide});
})();
