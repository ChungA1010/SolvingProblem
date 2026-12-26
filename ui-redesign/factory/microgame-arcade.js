(function (root, make) {
  const arcade = make(root);
  if (typeof module === 'object' && module.exports) module.exports = arcade;
  else root.CMPArcade = arcade;
})(globalThis, function (root) {
  'use strict';

  const games = [
    {id:'pressure', name:'접촉 압력', control:'다음 목표 예고', hint:'다가오는 목표를 보고 미리 눌렀다 떼며 압력을 맞춰요.'},
    {id:'surface', name:'표면 가공', control:'돌출부와 마감', hint:'굵은 패드로 돌출부를 깎고, 마감 패드로 광택을 내요.'},
    {id:'slurry', name:'슬러리 공급', control:'Slurry C 유량', hint:'밸브를 밀고 유량이 설정 눈금에 닿는지 봐요.'},
    {id:'condition', name:'패드 컨디셔닝', control:'구간 손질', hint:'마모된 세 구간을 찾아 컨디셔닝 디스크로 한 번에서 세 번씩 손질해요.'},
    {id:'rinse', name:'웨이퍼 세정', control:'세정 노즐', hint:'회전하는 웨이퍼 위로 물줄기를 움직여 남은 슬러리를 씻어 내요.'},
    {id:'landing', name:'헤드 안착', control:'접촉 타이밍', hint:'왕복하는 바늘이 초록 띠 안에 올 때 눌러요.'},
    {id:'endpoint', name:'종점 검출', control:'신호 관찰과 정지', hint:'짧은 잡음과 지속 하강을 구분해요. 0.40 아래에서 약 0.6초 유지되면 정지해요.'}
  ];
  const ids = games.map(game => game.id);
  // Only the gestures change. These tolerances are game controls, not recipe values.
  const levels = [
    {day:1,name:'기본',days:'1–2일',sweep:2.35,band:.078,pressure:.12,pace:1,flow:.031,rinseTime:16,rinseSpots:5,shift:0,passes:[1,2,3],limit:17,finish:82,over:5,dips:0,stop:.48},
    {day:3,name:'숙련',days:'3–4일',sweep:2.15,band:.066,pressure:.107,pace:1.06,flow:.026,rinseTime:15,rinseSpots:6,shift:.09,passes:[1,2,3],limit:15,finish:86,over:5,dips:1,stop:.42},
    {day:5,name:'정밀',days:'5–6일',sweep:1.95,band:.056,pressure:.094,pace:1.12,flow:.021,rinseTime:14,rinseSpots:7,shift:.12,passes:[2,2,3],limit:14,finish:89,over:4,dips:1,stop:.36},
    {day:7,name:'도전',days:'7일+',sweep:1.8,band:.047,pressure:.082,pace:1.18,flow:.016,rinseTime:13,rinseSpots:8,shift:.15,passes:[2,3,3],limit:13,finish:92,over:3,dips:2,stop:.31}
  ].map(level=>{Object.freeze(level.passes);return Object.freeze(level);});
  function challenge(day){
    return levels.findLast(level=>day>=level.day)??null;
  }
  function practiceHint(game,level){
    switch(game.id){
      case 'surface':return '돌출부 3곳 제거 · 마감 '+level.finish+'% 이상 · 과연마 '+level.over+'% 이하';
      case 'condition':return level.limit+'초 안에 세 구간을 각각 '+level.passes.join('·')+'번 손질해요.';
      case 'landing':return '초록 띠를 지나는 약 '+(level.sweep*level.band*2).toFixed(2)+'초 안에 감속해요.';
      case 'endpoint':return '0.40 아래에서 0.6초 유지된 뒤 '+level.stop.toFixed(2)+'초 안에 멈춰요.';
      case 'rinse':return level.rinseTime+'초 안에 잔여물 '+level.rinseSpots+'곳을 씻어 내요. 짙은 곳은 조금 더 오래 씻어요.';
      case 'slurry':if(level.shift)return '밸브가 한 번 밀려요. 다시 맞춰 유지하세요.';
    }
    return game.hint;
  }
  const taskName = id => games.find(game => game.id === id).name;

  function shuffle(values, random) {
    const shuffled = [...values];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
  function newDeck(first, previous, random = Math.random) {
    if (first) return [...ids.slice(0, 2), ...shuffle(ids.slice(2), random)];
    const deck = shuffle(ids, random);
    if (deck[0] === previous) {
      const other = 1 + Math.floor(random() * (deck.length - 1));
      [deck[0], deck[other]] = [deck[other], deck[0]];
    }
    return deck;
  }
  function advance(deck, random = Math.random, recent = []) {
    if (deck.length > 1) return deck.slice(1);
    const next = newDeck(false, deck[0], random);
    // Keep all seven cards. Across a bag boundary, defer cards played in the
    // previous three slots. A retry never draws a card or updates this list.
    const tail = recent.slice(-3);
    for (let i = 0; i < tail.length; i++) {
      const blocked = tail.slice(i);
      const j = next.findIndex((id, index) => index >= i && !blocked.includes(id));
      [next[i], next[j]] = [next[j], next[i]];
    }
    return next;
  }
  // Translate only unplayed cards. Completed operations retain their original IDs.
  const currentCard=id=>id==='rotation'?'rinse':id;
  function restore(saved, first, processed, legacyFive = false, legacySix = false) {
    if(Array.isArray(saved))saved=saved.map(currentCard);
    if (Array.isArray(saved) && saved.length && saved.length <= ids.length &&
        new Set(saved).size === saved.length && saved.every(id => ids.includes(id))) {
      // Keep the pending wafer and order. The new instrument joins the end of the existing bag once.
      const deck=[...saved];
      if(legacyFive&&!deck.includes('landing'))deck.push('landing');
      if((legacyFive||legacySix)&&!deck.includes('endpoint'))deck.push('endpoint');
      return deck;
    }
    // Older campaigns have no deck. Resume at the upcoming wafer without changing their process records.
    let deck = newDeck(first);
    for (let i = 0; i < processed; i++) deck = advance(deck);
    return deck;
  }
  let learningGate=null;
  function setLearningGate(gate){learningGate=gate;}
  function play(kind, options) {
    if(learningGate){learningGate(kind==='rinse'?'slurry':kind,options.opener,()=>openGame(kind,options));return;}
    openGame(kind,options);
  }
  function openGame(kind, options) {
    if(options.day)options={...options,challenge:challenge(options.day)};
    root.CMPMiniResults?.setOperation(options.operation,options.orderNote);
    if (kind === 'pressure') root.CMPPolishControl.open(options);
    else if (kind === 'surface') root.CMPSurfacePractice.openRound(options);
    else if (kind === 'landing') root.CMPHeadLanding.open(options);
    else if (kind === 'rinse') root.CMPWaferRinse.open(options);
    else if (kind === 'endpoint') root.CMPEndpoint.open(options);
    else if (ids.includes(kind)) root.CMPPolishMicrogames.open({...options, kind});
  }
  function closeGame() {
    root.CMPPolishControl.close();
    root.CMPSurfacePractice.closeRound();
    root.CMPHeadLanding.close();
    root.CMPEndpoint?.close();
    root.CMPWaferRinse?.close();
    root.CMPPolishMicrogames.close();
  }
  function isRoute(hash) {
    return hash === '#microgames/rotation' || hash === '#microgames' || ids.some(id => hash === '#microgames/' + id);
  }
  let gallery;
  function build(host, exit) {
    host.classList.add('mg-gallery');
    host.setAttribute('aria-labelledby', 'mg-title');
    host.innerHTML = `<header class="mg-head">
      <div><h1 id="mg-title">연마 미니게임</h1><p>연습은 공방 자금과 주문 기록에 영향을 주지 않아요.</p></div>
      <button type="button" class="mg-history">조작 기록</button>
      <button type="button" class="mg-exit"></button>
    </header><div class="mg-grid"></div>`;
    const back = host.querySelector('.mg-exit');
    back.textContent = host.tagName === 'DIALOG' ? '닫기' : '공방으로';
    back.addEventListener('click', exit);
    const history=host.querySelector('.mg-history');
    history.addEventListener('click',()=>root.CMPMiniResults?.showHistory(history));
    const grid = host.querySelector('.mg-grid');
    const picker=document.createElement('div');
    picker.className='mg-levels';
    picker.setAttribute('role','group');picker.setAttribute('aria-label','연습 난이도');
    let selected=levels[0];
    function choose(level){
      selected=level;
      for(const button of picker.children)button.setAttribute('aria-pressed',String(button.dataset.day===String(level.day)));
      for(const game of games)grid.querySelector('[data-play-microgame="'+game.id+'"] .mg-copy > span').textContent=practiceHint(game,level);
    }
    for(const level of levels){
      const button=document.createElement('button');button.type='button';button.dataset.day=level.day;
      button.innerHTML='<b>'+level.name+'</b><span>'+level.days+'</span>';
      button.addEventListener('click',()=>choose(level));picker.append(button);
    }
    grid.before(picker);
    for (const game of games) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mg-card';
      button.dataset.playMicrogame = game.id;
      button.setAttribute('aria-haspopup', 'dialog');
      button.innerHTML = `<span class="mg-preview" aria-hidden="true"></span>
        <span class="mg-copy"><small>${game.control}</small><strong>${game.name}</strong><span>${game.hint}</span></span>
        <span class="mg-arrow" aria-hidden="true"></span>`;
      button.addEventListener('click', () => play(game.id, {opener:button, practiceLabel:'종목 선택으로',challenge:selected}));
      grid.append(button);
    }
    choose(selected);
    host.selectDay=day=>choose(challenge(day)||levels[0]);
    return host;
  }
  function openGallery(opener,day) {
    if (!gallery) {
      gallery = document.createElement('dialog');
      build(gallery, () => gallery.close());
      document.body.append(gallery);
    }
    if (!gallery.open) {
      if(day)gallery.selectDay(day);
      gallery.addEventListener('close', () => {
        if (opener?.isConnected && !opener.disabled) opener.focus({preventScroll:true});
      }, {once:true});
      gallery.showModal();
      gallery.querySelector('.mg-card').focus({preventScroll:true});
    }
  }
  function practicePage(exit) {
    document.title = '연마 미니게임 · CMP 팩토리';
    document.body.className = 'mg-practice-page';
    const main = build(document.createElement('main'), exit);
    const practiceDay=Number(new URLSearchParams(root.location.search).get('practiceDay'));
    if(Number.isSafeInteger(practiceDay)&&practiceDay>0)main.selectDay(practiceDay);
    const book=document.getElementById('cmp-handbook');
    document.body.replaceChildren(main,book);
    // Independent practice keeps its own learning record and never writes a campaign.
    const key='cmp-factory-practice-learning-v1';
    let learned=root.CMPConcepts.restore();
    try{learned=root.CMPConcepts.restore(JSON.parse(localStorage.getItem(key)));}catch{}
    const handbook=root.CMPHandbook.create(book,{
      getLearning:()=>learned,
      onComplete(id,selected){
        learned=root.CMPConcepts.complete(learned,id,selected);
        try{localStorage.setItem(key,JSON.stringify(learned));}
        catch{book.querySelector('[data-hb-answer]').textContent='현재 탭에서 학습을 이어갈 수 있어요. 브라우저 저장을 사용할 수 없어 탭을 닫으면 기록이 사라집니다.';}
        return true;
      }
    });
    setLearningGate((id,trigger,action)=>handbook.require(['overview',id],trigger,action));
    let routedDialog;
    function route() {
      const hash = root.location.hash;
      if (!isRoute(hash)) { exit(); return; }
      routedDialog = null;
      handbook.cancel();
      closeGame();
      const id = currentCard(hash.split('/')[1]);
      if (id) {
        main.querySelector('[data-play-microgame="' + id + '"]').click();
        routedDialog = document.querySelector('dialog[open]');
      }
    }
    document.addEventListener('close', event => {
      const closing=event.target;
      if(closing!==routedDialog||closing.open)return;
      // The book's target listener opens the requested game after its own close.
      setTimeout(()=>{
        if(routedDialog!==closing||closing.open)return;
        if(closing===book){
          routedDialog=document.querySelector('dialog[open]');
          if(routedDialog)return;
        }
        routedDialog=null;
        try{root.history.replaceState(root.history.state,'','#microgames');}
        catch{root.location.hash='microgames';}
      },0);
    }, true);
    root.addEventListener('hashchange', route);
    root.addEventListener('pagehide', closeGame);
    route();
  }
  return Object.freeze({currentCard,challenge,newDeck, advance, restore, taskName, setLearningGate, play, closeGame, openGallery, practicePage, isRoute});
});
