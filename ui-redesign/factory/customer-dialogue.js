/* Counter dialogue: each customer speaks in their own voice and says something different on each visit.
   A visit always states the request in numbers and passes on one process tip as the customer's own story.
   Lines are picked from the visit id, so a reload repeats the same visit. Presentation only:
   it never changes calculations, payouts, decks or saved orders. */
(function(root,factory){const api=factory(typeof module==='object'?require('./game-model.js'):root.CMPFactory,typeof module==='object'?require('./customer-story.js'):root.CMPCustomers);if(typeof module==='object')module.exports=api;else root.CMPDialogue=api;})(globalThis,function(game,story){
  'use strict';
  const version='customer-dialogue-v2';
  const freeze=value=>Object.freeze(value);
  // Voices, keyed by customer-story profile id. Greetings stay to one sentence
  // because the first bubble also includes small talk or the previous visit.
  const personas=freeze({
    research:freeze({
      greet:[
        '안녕하세요, 온도 센서를 연구하는 서윤이에요.',
        '온도 센서 실험에 쓸 웨이퍼를 맡기러 왔어요.',
        '안녕하세요, 저희 연구실에서 작은 온도 센서를 만들고 있어요.',
        '안녕하세요, 온도 센서가 얼마나 정확한지 시험하고 있어요.',
        '안녕하세요, 저희 팀에서 온도 센서 실험을 준비하고 있어요.'
      ],
      returning:[
        '서윤이에요, 온도 센서 실험을 한 번 더 하게 됐어요.',
        '온도 센서 실험에 쓸 웨이퍼를 또 부탁드려요.',
        '이번에도 온도 센서 실험 때문에 찾아왔어요.'
      ],
      chat:[
        '요즘은 차 한 잔을 마셔도 몇 도쯤 될지 궁금해요.',
        '실험실에 있는 온도계마다 이름표를 붙여 뒀어요.',
        '연구실에선 제 머그잔도 실험 도구로 통해요.',
        '이번 주에 드디어 실험실 예약이 잡혔어요.',
        '연구실 막내가 벌써 실험 노트에 표를 그려 놨어요.',
        '이번엔 제가 직접 설계한 센서라 더 떨리네요.'
      ],
      handover:[
        '상자를 주시면 시편 목록과 함께 챙겨 갈게요.',
        '이쪽으로 건네주세요, 제가 받아 갈게요.',
        '상자만 챙겨서 바로 연구실로 갈게요.'
      ],
      farewell:{
        delighted:['이제 온도 센서를 만들어서 직접 비교해 볼 수 있겠어요.','센서가 완성되면 그래프도 한번 보여 드릴게요.','다음 의뢰도 여기서 상의하고 싶어요.'],
        accepted:['쓸 수 있는 시편부터 실험 목록에 넣을게요.','가져간 시편으로 먼저 확인해 볼게요.','남은 실험 순서는 연구실에서 정리할게요.'],
        retry:['실험 일정을 다시 정리해서 올게요.','필요한 시편 목록을 챙겨 다음에 들를게요.','이번 의뢰 기록은 남겨 두고 다시 준비할게요.']
      }
    }),
    startup:freeze({
      greet:[
        '안녕하세요, 걸음 수를 세는 손목 밴드를 만드는 도현이에요!',
        '저희가 손목에 차는 활동량 측정기를 만들고 있어요!',
        '운동할 때 차는 손목 밴드를 만드는 도현이에요!',
        '저희 팀이 만든 손목 밴드를 곧 사람들 앞에서 선보여요!',
        '안녕하세요, 손목 밴드에 넣을 센서 때문에 왔어요!'
      ],
      returning:[
        '도현이에요, 손목 밴드 시제품을 또 만들어요!',
        '저희 운동 밴드에 들어갈 센서, 이번에도 부탁드려요!',
        '손목 밴드 만드는 도현이에요, 또 왔어요!'
      ],
      chat:[
        '팀원 셋이 번갈아 차고 출퇴근해요.',
        '사무실에서 편의점까지 딱 몇 걸음인지 이제 외웠어요.',
        '발표 날엔 제가 직접 차고 무대를 걸어 보려고요.',
        '시험 삼아 계단을 오르내렸더니 운동은 제대로 되네요!',
        '아직은 샘플 하나 살 때도 셋이서 통장부터 봐요.',
        '첫 주문은 벌써 받았어요, 저희 엄마한테요!'
      ],
      handover:[
        '상자 이쪽으로 주세요, 두 손으로 받을게요!',
        '팀원들 기다려요, 상자부터 챙길게요.',
        '가방 자리를 만들어 뒀어요, 건네주세요!'
      ],
      farewell:{
        delighted:['이번엔 제가 직접 밴드를 차고 동네를 한 바퀴 돌아볼게요!','시제품 조립할 생각에 벌써 신나요!','다음에 올 땐 꼭 완성한 밴드를 차고 올게요!'],
        accepted:['쓸 수 있는 것부터 시제품에 써 볼게요.','오늘 받은 장수에 맞춰 계획을 다시 짤게요.','일단 팀원들이랑 가능한 시험부터 해 볼게요.'],
        retry:['예산표부터 다시 열어 봐야겠어요.','팀이랑 상의해서 다음 의뢰를 준비할게요.','시제품 발표 날짜를 다시 맞춰 볼게요.']
      }
    }),
    production:freeze({
      greet:[
        '공장 검사 장비에 들어갈 광센서를 만드는 민재입니다.',
        '안녕하십니까, 검사 장비용 광센서 생산을 맡고 있습니다.',
        '저희 공장에서 새 광센서를 시험 생산합니다.',
        '검사 장비용 광센서에 쓸 웨이퍼를 맡기러 왔습니다.',
        '안녕하십니까, 생산 라인에서 쓸 광센서를 준비 중입니다.'
      ],
      returning:[
        '민재입니다, 광센서 시험 일정이 또 잡혔습니다.',
        '이번에도 검사 장비용 광센서 때문에 왔습니다.',
        '이번 광센서 시험에 쓸 웨이퍼도 부탁드립니다.'
      ],
      chat:[
        '다음 교대조가 들어오기 전에 제가 직접 가져가기로 했습니다.',
        '검사팀에서 벌써 두 번이나 도착 시간을 물어봤습니다.',
        '오늘 마침 생산 라인이 잠깐 빕니다.',
        '이번엔 제가 현장에서 시험까지 지켜보기로 했습니다.',
        '시제품을 기다리는 쪽이 두 팀이나 됩니다.',
        '다음 주엔 옆 공장에서도 시연할 예정입니다.'
      ],
      handover:[
        '상자는 이쪽으로 주시면 제가 인수하겠습니다.',
        '두 손으로 받겠습니다, 상자를 건네주십시오.',
        '인수할 자리를 비워 뒀으니 이쪽으로 부탁드립니다.'
      ],
      farewell:{
        delighted:['새 광센서로 상자가 지나가는 속도를 바꿔 가며 시험하겠습니다.','시편을 확보했으니 후속 작업을 잡겠습니다.','오늘 납품 기록과 함께 팀에 전달하겠습니다.'],
        accepted:['사용 가능한 시편부터 다음 작업에 넘기겠습니다.','받은 장수에 맞춰 작업 순서를 조정하겠습니다.','나머지 물량 일정은 제가 다시 확인하겠습니다.'],
        retry:['다음 작업 시간을 다시 확보하겠습니다.','일정을 조정한 뒤 재의뢰하겠습니다.','이번 기록을 남기고 후속 계획을 세우겠습니다.']
      }
    }),
    mirae:freeze({
      greet:[
        '안녕하세요, 마이크를 고치는 미래예요.',
        '스테레오 마이크 한 대를 살려 보려고 왔어요.',
        '수리점에 오래된 마이크가 한 대 들어왔어요.',
        '낡은 마이크에 쓸 센서 때문에 찾아왔어요.',
        '안녕하세요, 다시소리에서 마이크 수리를 맡고 있어요.'
      ],
      returning:[
        '미래예요, 마이크에 맞는 센서를 더 시험해 보려고요.',
        '이번에도 마이크 수리 때문에 들렀어요.',
        '마이크 고치는 미래예요, 또 왔어요.'
      ],
      chat:[
        '이번 손님은 첫 월급으로 산 거라 꼭 살려 달라시네요.',
        '주인분은 새로 사는 것보다 이걸 고쳐 쓰고 싶대요.',
        '케이스에 옛날 공연 포스터 조각이 붙어 있더라고요.',
        '요즘은 이런 모델에 맞는 부품 구하기가 참 힘들어요.',
        '주인분이 예전에 녹음해 둔 소리까지 들려주셨어요.',
        '수리가 끝나면 주인분이 직접 노래를 불러 보신대요.'
      ],
      handover:[
        '상자는 제가 받을게요, 수리대까지 잘 가져갈게요.',
        '두 손 비워 뒀어요, 이쪽으로 건네주세요.',
        '상자 주세요, 오늘은 자전거를 끌고 갈게요.'
      ],
      farewell:{
        delighted:['이제 그 마이크로 다시 노래를 녹음해 볼 수 있겠어요.','마이크 주인에게 반가운 소식부터 전할게요.','가게로 돌아가는 발걸음이 한결 가볍겠어요.'],
        accepted:['쓸 수 있는 시편끼리 먼저 짝을 찾아볼게요.','받은 것부터 차근차근 시험해 볼게요.','수리 순서를 조금 바꿔서 시작할게요.'],
        retry:['수리 맡긴 분께 일정부터 다시 말씀드릴게요.','마이크는 안전하게 두고 다음에 다시 올게요.','오늘 기록을 챙겨서 재의뢰를 준비할게요.']
      }
    }),
    nuru:freeze({
      greet:[
        '새잎온실에서 왔어요, 습도계 때문에 좀 애를 먹고 있어요.',
        '안녕하세요, 온실 습도 센서를 손보려는 누리예요.',
        '모종 키우는 온실에 새 습도계를 달려고요.',
        '저희 온실에 쓸 습도 센서가 필요해서 왔어요.',
        '안녕하세요, 온실 습도계를 다시 맞춰 보려고 해요.'
      ],
      returning:[
        '누리예요, 이번에도 온실 습도계 때문에 왔어요.',
        '다른 온실에 달 습도 센서도 준비하려고요.',
        '새잎온실이에요, 습도 센서를 더 시험해 보려고요.'
      ],
      chat:[
        '새로 들인 모종들이 물기에 예민하거든요.',
        '아침마다 잎에 맺힌 물방울부터 살펴봐요.',
        '비가 올 땐 온실 창문을 언제 열지 더 고민돼요.',
        '올해 처음으로 토마토 모종을 들였거든요.',
        '요즘은 새벽에도 온실에 한 번씩 가 봐요.',
        '모종을 옮겨 심는 날이 코앞이거든요.'
      ],
      handover:[
        '상자는 이쪽으로 주세요, 바구니에 넣어 갈게요.',
        '두 손으로 받을게요, 길에서는 흔들리지 않게 둘게요.',
        '바구니 자리를 비웠어요, 상자를 건네주세요.'
      ],
      farewell:{
        delighted:['온실 센서 시험을 시작할 수 있겠어요!','다음엔 온실에서 키운 토마토도 좀 가져올게요.','이제 온실 양쪽 습도를 제대로 비교해 볼 수 있겠어요.'],
        accepted:['받은 시편으로 한 동부터 확인해 볼게요.','쓸 수 있는 장수에 맞춰 시험을 나눠 볼게요.','우선 준비된 것부터 온실에 가져갈게요.'],
        retry:['온실 일을 조금 미뤄 두고 다시 준비할게요.','이번 기록을 챙겨 다음에 다시 찾아올게요.','오늘은 기존 습도계로 기록하면서 기다릴게요.']
      }
    }),
    taeo:freeze({
      greet:[
        '안녕하세요, 천문대에서 별빛을 기록하는 태오예요.',
        '별마루천문대에서 왔어요, 새 별빛 검출기를 준비 중이에요.',
        '저희 천문대에서 희미한 별을 찍을 장비를 시험해요.',
        '망원경에 달 별빛 검출기 때문에 내려왔어요.',
        '안녕하세요, 밤하늘을 촬영하는 관측팀에서 왔어요.'
      ],
      returning:[
        '태오예요, 별빛 검출기를 다시 시험할 날이 잡혔어요.',
        '이번에도 천문대 관측에 쓸 웨이퍼를 부탁드려요.',
        '별마루천문대예요, 새 검출기를 또 시험해 보려고요.'
      ],
      chat:[
        '이번 주에 하늘이 맑은 날은 오늘뿐이래요.',
        '달이 뜨기 전에 잠깐 틈이 나거든요.',
        '어젯밤엔 구름만 실컷 보고 내려왔어요.',
        '오늘 밤 당번은 커피까지 미리 내려 놨대요.',
        '며칠 만에 구름이 걷혀서 다들 들떠 있어요.',
        '오늘은 제가 올라가면 바로 관측 준비에 들어가요.'
      ],
      handover:[
        '상자 이쪽으로 주세요, 산길에서 잘 고정해 둘게요.',
        '제가 받을게요, 해 지기 전에 올라가려고요.',
        '두 손 비웠어요, 상자부터 챙겨 갈게요.'
      ],
      farewell:{
        delighted:['별 사진이 잘 나오면 한 장 보내 드릴게요!','관측팀에 시편이 준비됐다고 연락할게요.','하늘만 맑으면 기다리던 시험을 시작하겠어요.'],
        accepted:['받은 시편으로 예비 시험부터 해 볼게요.','오늘 가능한 시험 순서를 다시 적어 볼게요.','남은 준비는 천문대에 올라가서 이어 갈게요.'],
        retry:['다음 관측 시간에 맞춰 다시 준비할게요.','관측팀과 시험 날짜를 다시 맞춰 볼게요.','이번 기록은 챙겨 두고 다음 맑은 밤을 기다릴게요.']
      }
    }),
    gradlab:freeze({
      greet:[
        '안녕하세요, 졸업 논문에 쓸 웨이퍼 실험을 준비하는 하은이에요.',
        '졸업 연구로 웨이퍼 제작 조건을 비교하고 있어요.',
        '석사 논문에 넣을 비교 실험 때문에 왔어요.'
      ],
      returning:[
        '하은이에요, 논문에 실을 실험을 한 번 더 하려고요.',
        '졸업 연구에 쓸 웨이퍼를 또 부탁드려요.'
      ],
      chat:[
        '교수님이 그래프를 딱 하나만 더 보자고 하셨어요.',
        '다음 주가 논문 심사인데 아직 표 하나가 비었어요.',
        '실험실 예약이 딱 하루 남았어요.'
      ],
      handover:[
        '상자 주세요, 빈 실험 가방에 넣어 갈게요.',
        '두 손으로 받을게요, 노트는 잠깐 내려놓고요.'
      ],
      farewell:{
        delighted:['이제 실험 노트의 빈칸을 채울 수 있겠어요!','오늘은 연구실에 반가운 소식을 들고 가네요.'],
        accepted:['받은 시편부터 실험 순서에 넣을게요.','가능한 비교부터 차근차근 해 볼게요.'],
        retry:['예약표랑 예산을 다시 확인해 볼게요.','의뢰 기록을 챙겨서 다음에 다시 올게요.']
      }
    }),
    equipment:freeze({
      greet:[
        '안녕하십니까, 고객사에서 장비 시연을 맡은 정호입니다.',
        '고객사에 저희 장비가 작동하는 모습을 보여 드리러 갑니다.',
        '새 장비를 시연할 때 쓸 웨이퍼가 필요합니다.'
      ],
      returning:[
        '정호입니다, 다음 장비 시연도 제가 맡게 됐습니다.',
        '이번 시연에 쓸 웨이퍼도 부탁드립니다.'
      ],
      chat:[
        '현장 기사님들도 직접 한번 써 보고 싶다고 하셨습니다.',
        '이번엔 공장 두 곳에서 함께 보러 오십니다.',
        '고객사에서 영상만 보고 결정하기는 어렵다고 하셨습니다.'
      ],
      handover:[
        '상자는 제가 받겠습니다, 차에 자리도 비워 뒀습니다.',
        '두 손으로 인수하겠습니다, 이쪽으로 주십시오.'
      ],
      farewell:{
        delighted:['덕분에 시연 준비를 마무리하겠습니다.','오늘은 고객사에 먼저 연락할 수 있겠습니다.'],
        accepted:['받은 시료로 가능한 시연부터 진행하겠습니다.','후속 일정은 담당자와 조정하겠습니다.'],
        retry:['다음 시연 시간을 확보하고 다시 오겠습니다.','오늘 기록을 챙겨 재의뢰를 준비하겠습니다.']
      }
    }),
    teacher:freeze({
      greet:[
        '안녕하세요, 고등학교 반도체 동아리를 맡은 소라예요.',
        '저희 동아리 학생들한테 진짜 웨이퍼를 보여 주려고요.',
        '고등학교에서 반도체 수업을 하고 있어요.'
      ],
      returning:[
        '소라예요, 동아리에서 웨이퍼를 한 번 더 살펴보려고요.',
        '이번 반도체 수업에도 웨이퍼가 필요해요.'
      ],
      chat:[
        '아이들이 사진만 봐서는 크기도 잘 모르겠대요.',
        '다음 시간에 실물을 가져오겠다고 약속했거든요.',
        '아이들이 벌써 관찰 일지에 그릴 칸까지 비워 놨어요.'
      ],
      handover:[
        '상자는 제가 받을게요, 학교까지 잘 가져갈게요.',
        '교재 가방 옆에 자리를 비웠어요, 건네주세요.'
      ],
      farewell:{
        delighted:['이제 아이들과 볼 준비가 됐어요, 고마워요.','다음 동아리 시간이 기다려지네요!'],
        accepted:['받은 시편으로 수업 순서를 맞춰 볼게요.','모둠끼리 돌아가며 살펴보도록 할게요.'],
        retry:['수업 계획을 다시 정리하고 올게요.','이번엔 자료부터 보고 시편은 다음에 준비할게요.']
      }
    }),
    quality:freeze({
      greet:[
        '안녕하십니까, 자동차 전자 부품을 시험하는 지훈입니다.',
        '자동차 전장 부품 개발팀에서 시험을 맡고 있습니다.',
        '차에 들어갈 전자 부품을 개발하는 회사에서 왔습니다.'
      ],
      returning:[
        '지훈입니다, 자동차 부품 시험을 한 차례 더 진행합니다.',
        '자동차 전장 부품 시험에 쓸 웨이퍼를 다시 부탁드립니다.'
      ],
      chat:[
        '다음 주에 개발팀과 시험 결과를 검토합니다.',
        '이번에는 두 가지 설계를 놓고 검토 중입니다.',
        '시제품을 만들기 전에 확인할 게 몇 가지 있습니다.'
      ],
      handover:[
        '상자를 건네주시면 목록과 함께 인수하겠습니다.',
        '시편 받을 자리를 비웠습니다, 이쪽으로 부탁드립니다.'
      ],
      farewell:{
        delighted:['시험 준비 목록에 인수 완료로 기록하겠습니다.','개발팀에 시편 준비가 끝났다고 전달하겠습니다.'],
        accepted:['사용 가능한 시편부터 시험 일정에 넣겠습니다.','오늘 인수한 수량을 기록하고 돌아가겠습니다.'],
        retry:['재의뢰에 필요한 내용을 정리하겠습니다.','시험 준비 일정을 조정한 뒤 다시 방문하겠습니다.']
      }
    })
  });
  // Shared small talk stays about neighborhood life, not process instruction.
  const reputation=[
    {from:1,lines:[
      '소량도 받아 주는 공방이 새로 열렸다고 들었어요.',
      '몇 장만 필요해서 소량으로 맡길 곳을 찾았어요.',
      '게시판에서 몇 장만 맡겨도 된다는 글을 봤어요.',
      '동료한테 골목에 새로 연 공방 이야기를 들었어요.'
    ]},
    {from:3,lines:[
      '시험용 웨이퍼를 맡기려면 여기로 오라고 들었어요.',
      '동료도 여기서 몇 장만 따로 주문했다고 들었어요.',
      '여섯 장만 맡겼다는 후기를 보고 찾아왔어요.',
      '원하는 만큼 깎아 주는 곳이 있다고 소개받았어요.'
    ]},
    {from:6,lines:[
      '다른 연구실에서도 여기 이야기를 들었어요.',
      '공방이 꽤 유명해졌다는 말을 들었어요.',
      '여기서 만든 시제품 이야기를 여러 번 들었어요.',
      '몇 장만 맡겨도 꼼꼼히 봐 주신다고 들었어요.'
    ]}
  ];
  // Job context and budget reasons stay separate from process anecdotes.
  // Tips describe this teaching game's rules, never new physical claims.
  const orders=freeze([
    {
      scenes:[
        '이 웨이퍼로 시험용 온도 센서를 만들 거예요. 물이 식는 동안 각 센서에 몇 도로 표시되는지 비교해 보려고요.',
        '물 한 컵에 온도계 두 개를 넣었더니 숫자가 다르더라고요. 이 웨이퍼로 만든 센서도 함께 비교해 볼 거예요.',
        '뜨거운 물에 담갔을 때 어느 센서가 먼저 반응하는지 볼 거예요. 그때 쓸 센서를 이 웨이퍼로 만들어요.'
      ],
      goalWhy:'어느 한 장만 많이 깎여도 실험 결과를 비교하기 어려워요.',
      tips:[
        '예전에 화면 예상만 믿었다가 첫 장이 덜 깎였어요. 예상에는 컨디셔너·패드 사용량이 안 들어간대요.',
        '선배는 첫 장 측정값으로 다음 장 예상을 보정했대요. 그 값을 보고 시간을 정하더라고요.',
        '예전에 시간을 넉넉히 잡았다가 한 장을 너무 깎았어요. 깎인 양은 되돌릴 수 없다는 걸 그때 알았어요.'
      ]
    },
    {
      scenes:[
        '버스에 가만히 앉아 있는데도 걸음 수가 올라가요! 이 웨이퍼로 밴드에 넣을 새 센서를 만들려고요.',
        '유모차를 밀면 걸음이 잘 안 잡히더라고요. 이번 웨이퍼로 만든 센서를 밴드에 넣고 다시 걸어 보려고요.',
        '박수만 쳤는데 열 걸음 걸었다고 뜨더라고요! 이번 웨이퍼로 새 동작 센서를 시험해 보려고요.'
      ],
      goalWhy:'다음 주 발표 때 쓸 밴드도 하나 더 만들어야 하거든요.',
      tips:[
        '전에 30 P로 컨디셔너를 정비했더니 사용량이 0이 됐어요. 제거율도 올라가서 시간을 다시 잡았어요.',
        '한번은 정비 전에 잰 값으로 계속 계산했어요. 정비 뒤 깎은 장을 다시 재니 값이 달랐어요.',
        '전에 측정 두 번 하고 나니 정비할 기회가 없었어요. 기본으로는 둘을 합쳐 두 번이래요.'
      ]
    },
    {
      scenes:[
        '벨트 위로 상자가 지나가면 하나씩 세는 장치입니다. 이 웨이퍼로 시제품에 넣을 광센서를 만듭니다.',
        '상자 두 개가 붙어 오면 가끔 하나로 셉니다. 이 웨이퍼로 새 광센서를 만들어 같은 시험을 해 볼 겁니다.',
        '포장 상자가 빠르게 지나가도 빠짐없이 세는지 보려 합니다. 그때 쓸 광센서를 이 웨이퍼로 만듭니다.'
      ],
      goalWhy:'생산 라인을 빌린 시간이 정해져 있습니다.',
      tips:[
        '이 장비를 재시작했을 때 첫 장만 덜 깎였습니다. 두 번째 장부터는 재시작 영향이 없었습니다.',
        '예전에 재시작 첫 장을 기준으로 시간을 늘렸습니다. 그러자 정상으로 돌아온 두 번째 장이 너무 많이 깎였습니다.',
        '재시작 첫 장과 두 번째 장을 같은 시간으로 가공했습니다. 두 번째 장은 첫 장보다 더 깎였습니다.',
        '전에 회전·유량을 올려 같은 제거량을 더 빨리 맞췄습니다. 바꾼 조건에서는 한 장을 다시 측정했습니다.'
      ]
    },
    {
      scenes:[
        '이번 웨이퍼로 제작 조건이 다른 온도 센서를 만들 거예요. 같은 물이 식을 때 두 그래프가 어떻게 다른지 보려고요.',
        '센서를 만드는 방법을 두 가지로 나눠 봤어요. 이번 웨이퍼로 둘 다 만들어서 반응 시간을 비교할 거예요.',
        '이번엔 같은 온도를 여러 번 재 볼 거예요. 이 웨이퍼로 만든 센서가 매번 비슷한 값을 내는지 보려고요.'
      ],
      goalWhy:'제작 방법에 따른 작은 차이까지 보고 싶거든요.',
      tips:[
        '예전엔 같은 시간으로 여섯 장을 깎았어요. 사용량이 쌓이니 뒤 장의 제거율이 내려갔어요.',
        '선배는 첫 장을 잰 뒤 중간에도 한 장을 쟀대요. 다음 장 예상치가 새 측정값으로 바뀌었대요.',
        '지난번엔 시간을 고쳤더니 다음 장이 목표에 가까워졌어요. 측정한 제거율을 참고한 결과였어요.'
      ]
    },
    {
      scenes:[
        '밴드가 두껍다는 얘기가 많았어요. 이번 웨이퍼로 더 작은 센서를 만들어 얇은 밴드에 넣어 보려고요.',
        '손목이 가는 분들한텐 밴드가 좀 크대요. 작은 모델에 넣을 동작 센서를 이 웨이퍼로 시험해 보려고요.',
        '이번엔 밴드를 더 얇게 만들고 있어요. 이 웨이퍼로 만든 작은 센서도 걸음을 잘 세는지 보려고요.'
      ],
      goalWhy:'작은 밴드에 맞는 케이스도 새로 주문해야 해요.',
      tips:[
        '예전에 측정에 5 P를 쓰니 그 장의 실제 값이 보였어요. 다음 장 예상치도 함께 보정됐어요.',
        '한번은 압력·회전·유량을 바꿨는데 예전 측정값을 썼어요. 새 조건에서 다시 재니 제거율이 달랐어요.',
        '전에 두 번째 장은 시간을 늘려서 목표에 딱 맞았어요. 첫 장을 재 둔 덕에 얼마나 늘릴지 감이 오더라고요.'
      ]
    },
    {
      scenes:[
        '이 웨이퍼를 두 묶음으로 나눠 서로 다른 조건에서 가공할 거예요. 논문에 두 결과를 나란히 실으려고요.',
        '이 웨이퍼 중 절반만 다음 공정에서 조건을 바꿀 거예요. 나머지 절반은 비교할 때 기준으로 쓰고요.'
      ],
      goalWhy:'처음부터 웨이퍼마다 차이가 크면 비교가 어려워요.',
      tips:[
        '예전에 같은 시간으로 여섯 장을 깎았어요. 사용량이 쌓여 뒤 장이 조금 덜 깎였어요.',
        '처음에는 화면 예상만 믿고 실험을 잡았어요. 화면엔 패드 사용량이 반영되지 않아서 첫 장은 보통 덜 깎인대요.'
      ]
    },
    {
      scenes:[
        '이 웨이퍼를 한 장씩 장비에 넣어 볼 겁니다. 고객사 직원들이 직접 조작하고 결과를 확인하는 자리입니다.',
        '이번 웨이퍼는 장비 시연용입니다. 한 장을 올리는 순간부터 결과가 나올 때까지 전 과정을 보여 드릴 겁니다.'
      ],
      goalWhy:'다음 팀이 곧바로 같은 장비를 씁니다.',
      tips:[
        '지난 시연 때 회전과 유량을 바꿔 봤습니다. 이전 측정값과 맞지 않아 새로 깎은 장을 다시 쟀습니다.',
        '전에 시간을 너무 길게 잡아 과하게 깎았습니다. 이미 깎인 양을 되돌릴 수는 없었습니다.'
      ]
    },
    {
      scenes:[
        '마이크로 노래를 녹음하면 목소리가 왼쪽으로 쏠려요. 이 웨이퍼로 만든 센서를 양쪽에 달아 비교해 보려고요.',
        '오른쪽 소리만 유난히 작아요. 이 웨이퍼로 만든 센서를 좌우에 바꿔 달아 보면서 원인을 찾으려고요.',
        '가운데서 손뼉을 쳐도 한쪽 소리만 크게 잡혀요. 이번 웨이퍼로 마이크에 쓸 센서 한 쌍을 시험해 볼 거예요.'
      ],
      goalWhy:'좌우에 쓸 센서를 비슷한 조건에서 비교하고 싶어요.',
      tips:[
        '예전에 같은 시간으로 깎은 장들을 차례로 쟀어요. 뒤 장은 사용량이 쌓여 조금씩 덜 깎였어요.',
        '전에 뒤쪽 장을 다시 재니 다음 장 예상치가 달라졌어요. 악기 조율처럼 중간 확인이 도움이 됐어요.',
        '한번 너무 깎인 장은 되돌릴 수 없었어요. 소리 줄이듯 다시 낮출 수 있는 값이 아니더라고요.'
      ]
    },
    {
      scenes:[
        '온실 입구랑 안쪽 습도계가 영 딴소리를 해요. 이 웨이퍼로 만든 습도 센서를 나란히 놓고 비교해 보려고요.',
        '습도계를 나란히 뒀는데도 숫자가 달라요. 이번 웨이퍼로 새 센서를 만들어서 기준 습도계에 맞춰 보려고요.',
        '밤새 어느 쪽 모종에 습기가 더 차는지 알고 싶어요. 이 웨이퍼로 만든 센서를 온실 양쪽에 달아 보려고요.'
      ],
      goalWhy:'이번 달엔 모종값이 올라서 여윳돈이 별로 없어요.',
      tips:[
        '전에 첫 장에 측정비 5 P를 썼어요. 실제 값이 보이니 다음 장은 시간을 얼마나 늘릴지 감이 왔어요.',
        '예전에 컨디셔너 정비에 30 P가 들었어요. 기본 두 번 중 한 번을 정비에 쓰니 측정은 한 번만 할 수 있었어요.',
        '처음에는 화면 예상이 실제와 같을 줄 알았어요. 화면엔 패드 사용량이 반영되지 않아서 첫 장은 보통 덜 깎인대요.'
      ]
    },
    {
      scenes:[
        '이번 웨이퍼는 별빛 검출기 시험에 써요. 맨눈으론 안 보이는 별까지 사진에 찍히는지 보려고요.',
        '저희가 찍는 별 옆에 아주 희미한 별이 하나 더 있대요. 이 웨이퍼로 만든 검출기로 두 별을 구분해 보려고요.',
        '같은 밤하늘을 검출기 두 대로 찍어 볼 거예요. 이번 웨이퍼는 그중 새 검출기를 시험하는 데 써요.'
      ],
      goalWhy:'오늘 밤 관측 시간에 맞춰 산에 올라가야 해요.',
      tips:[
        '예전에 회전을 바꾸니 같은 시간에도 깎이는 양이 달랐어요. 새 조건에서 한 장을 다시 쟀어요.',
        '한번은 유량을 바꾸고 이전 측정값으로 시간을 정했어요. 달라진 제거율과 맞지 않더라고요.',
        '전에 같은 시간으로 계속 깎다가 뒤 장이 덜 깎였어요. 사용량이 쌓이면 제거율도 조금씩 내려간대요.',
        '전에 회전·유량을 올리니 같은 양을 더 빨리 깎았어요. 조건이 바뀌어 한 장을 다시 재고 시간을 잡았어요.'
      ]
    },
    {
      scenes:[
        '이 웨이퍼로 검사 장비용 광센서를 두 방식으로 만들어 볼 겁니다. 어느 쪽이 상자를 더 정확히 세는지 비교합니다.',
        '이번 웨이퍼는 광센서 비교 시험에 씁니다. 상자 간격을 좁혀 가며 어느 쪽이 먼저 놓치는지 확인할 겁니다.',
        '검사 라인에 올릴 광센서 후보가 두 가지입니다. 이 웨이퍼로 두 종류를 만들어 같은 조건에서 시험합니다.'
      ],
      finalScenes:[
        '이번 웨이퍼로 만든 광센서는 실제 포장 라인에서 시험합니다. 잘되면 앞으로도 여기서 정기적으로 받고 싶습니다.',
        '이번 웨이퍼는 상자를 세는 광센서의 마지막 비교 시험에 씁니다. 잘 나오면 다음 물량도 여기 맡기고 싶습니다.',
        '새 검사 라인에 달 광센서가 정해졌습니다. 이 웨이퍼로 마지막 시험을 마치면 장기 계약을 논의할 예정입니다.'
      ],
      goalWhy:'검사 라인을 오래 비워 둘 수가 없습니다.',
      tips:[
        '예전에 정비하고 나서도 옛 측정값을 그대로 썼습니다. 같은 시간에 더 많이 깎여서 다시 측정했습니다.',
        '지난번에는 회전을 바꾼 뒤에도 예전 측정값을 썼습니다. 바꾼 조건에서 다시 재 보니 제거율이 달랐습니다.',
        '예전에 첫 장이 잘 나와서 끝까지 같은 시간으로 돌렸습니다. 패드 사용량이 쌓이니 뒤로 갈수록 덜 깎였습니다.'
      ]
    },
    {
      scenes:[
        '이 웨이퍼를 모둠마다 나눠 주려고 해요. 먼저 표면을 관찰하고 그다음엔 직접 측정해 보는 수업이에요.',
        '아이들이 이 웨이퍼들을 직접 관찰할 거예요. 겉보기엔 비슷한 두 장도 측정값이 같은지 살펴보려고요.'
      ],
      goalWhy:'남은 동아리 예산으로 다음 수업도 준비해야 하거든요.',
      tips:[
        '전에 측정비 5 P를 쓰니 그 장의 실제 값이 보였어요. 다음 장 예상치도 함께 보정됐어요.',
        '아이들이 첫 장을 재고 두 번째 장의 시간을 바꿔 봤어요. 목표에 더 가까워지니까 다들 신이 났죠.'
      ]
    },
    {
      scenes:[
        '이번 웨이퍼로 자동차 전자 부품의 신뢰성 시험에 쓸 시편을 만듭니다. 시험 결과에 따라 설계가 달라질 수 있습니다.',
        '자동차 전장 부품이 오래 써도 잘 작동하는지 확인하려 합니다. 그 시험에 쓸 시편을 이 웨이퍼로 만듭니다.'
      ],
      goalWhy:'목표와 얼마나 차이가 나는지도 개발팀에 전달해야 합니다.',
      tips:[
        '전에 컨디셔너 정비에 30 P를 썼습니다. 사용량이 0이 되고 제거율이 올라 다시 측정했습니다.',
        '예전에 조건을 바꾼 뒤에도 이전 측정값을 썼습니다. 새로 깎은 장을 재니 제거율이 달랐습니다.'
      ]
    }
  ].map(o=>freeze(o)));
  function hash(text){let h=2166136261;for(const ch of String(text))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
  function pick(list,seed,slot){return list[hash(seed+'|'+slot)%list.length];}
  // Presentation only: shared sentences use each formal-speaking customer's endings.
  // Candidate lists, hash/slot selection, numbers and judgement branches are unchanged.
  const formalEndings=freeze({
    '들었어요.':'들었습니다.','찾았어요.':'찾았습니다.','들어야 해요.':'들어야 합니다.','부탁드려요.':'부탁드립니다.',
    '찾아왔어요.':'찾아왔습니다.','소개받았어요.':'소개받았습니다.','봤어요.':'보았습니다.','반가워했어요.':'반가워했습니다.',
    '잘 썼어요.':'잘 썼습니다.','다시 잡았어요.':'다시 잡았습니다.',
    '깎아 주세요.':'깎아 주십시오.','써요.':'씁니다.','맞춰 주세요.':'맞춰 주십시오.',
    '확인할게요.':'확인하겠습니다.','없네요.':'없습니다.',
    '다를 수 있어요.':'다를 수 있습니다.','깎였네요.':'깎였습니다.',
    '넘었어요.':'넘었습니다.','맞지 않아요.':'맞지 않습니다.',
    '내려가요.':'내려갑니다.','주셨네요.':'주셨습니다.',
    '들어왔어요.':'들어왔습니다.','하더라고요.':'했습니다.','궁금해했어요.':'궁금해했습니다.',
    '깎여요.':'깎입니다.','보정돼요.':'보정됩니다.','바꿨네요.':'바꾸셨습니다.',
    '넘어갔어요.':'넘어갔습니다.','깎였어요.':'깎였습니다.',
    '있었어요.':'있었습니다.','쟀어요.':'쟀습니다.'
  });
  function voiceText(id,text){
    if(!['production','equipment','quality'].includes(id))return text;
    return Object.entries(formalEndings).reduce((line,[from,to])=>line.replaceAll(from,to),text);
  }
  function persona(c){return personas[c.profile.id]||personas.research;}
  function script(state){const s=orders[state.order];if(!s)throw new Error('지원하지 않는 주문입니다.');return s;}
  function requiredGood(state){return state.growthContext?.final?4:3;}
  // history: settled sessions in play order. Only the latest visit of the same customer is used.
  function recall(state,history=[]){
    const c=story.contract(state.order,state);
    const previous=[...history].reverse().find(s=>s&&s.phase==='settled'&&story.contracts[s.order]?.customer===c.customer);
    if(!previous)return null;
    if(previous.growthContext?.final&&!game.finalInspection(previous).eligible)return voiceText(c.profile.id,'지난번에는 계약에 필요한 조건을 다 채우지 못했습니다.');
    const sum=game.summary(previous);
    if(!sum.good)return voiceText(c.profile.id,'지난번엔 쓸 수 있는 웨이퍼가 없어서 일정을 다시 잡았어요.');
    return voiceText(c.profile.id,sum.good>=3?`지난번에 보내 주신 ${sum.total}장 중 ${sum.good}장을 잘 썼어요.`:`지난번엔 ${sum.good}장만 쓸 수 있어서 일정을 다시 잡았어요.`);
  }
  // Five bubbles: greeting and small talk, the job, the request in numbers, the extra goal and why, a tip.
  const firstVisitTip='패드랑 컨디셔너 사용량이 빠져서 첫 장은 보통 예상보다 덜 깎이더라고요. 첫 장을 재면 다음 장 예상치가 보정돼요.';
  function briefing(state,{history=[],seed='',day=1}={}){
    const c=story.contract(state.order,state),o=c.order,s=script(state),voice=persona(c),final=!!state.growthContext?.final;
    const {low,high}=game.orderBounds(o);
    const special=story.specialOrder(state),goal=final?null:story.goalLabel(state.order,state);
    const memory=recall(state,history);
    const talk=[...voice.chat,...reputation.filter(r=>day>=r.from).at(-1).lines];
    const hello=memory?pick(voice.returning,seed,'returning')+' '+memory:pick(voice.greet,seed,'greet')+' '+pick(talk,seed,'chat');
    const lines=[
      hello,
      pick(final&&s.finalScenes?s.finalScenes:s.scenes,seed,'scene'),
      `한 장에 ${o.target} nm씩, ${low}~${high} nm 사이로 깎아 주세요. 원판 ${o.count}장 중 ${requiredGood(state)}장 이상은 이 범위에 들어야 해요.`,
      final?'최종 조건에서 깎은 웨이퍼를 측정한 기록도 필요합니다. 조건을 바꾸거나 정비했다면 마지막 변경 이후의 기록을 부탁드립니다.':
        special?special.reason+' '+({
          rush:`규격에 맞는 세 장은 한 장에 ${special.limit}초 안으로 부탁드려요.`,
          budget:`규격품 세 장은 가공비를 한 장에 ${special.limit} P 안으로 맞춰 주세요.`,
          precision:`세 장은 ${special.duration}초로 설정하고 제거량 차이는 ${special.limit} nm 안으로 맞춰 주세요.`
        })[special.kind]:`${s.goalWhy} 가능하면 ‘${goal}’로 부탁드려요.`,
      state.growthContext?.sequence===0?firstVisitTip:special?({
        rush:'전에 시간만 줄이니 덜 깎였어요. 회전과 유량을 올리니 같은 양을 더 빨리 깎을 수 있었어요.',
        budget:'전에 유량을 낮췄더니 가공비가 줄었어요. 압력과 회전도 바꿔 가며 목표량에 맞췄어요.',
        precision:'같은 시간으로 깎아도 뒤쪽 시편이 조금 덜 깎였어요. 압력을 조금 높인 뒤 새 시편을 다시 쟀어요.'
      })[special.kind]:pick(s.tips,seed,'tip')
    ].map(line=>voiceText(c.profile.id,line));
    return {version,order:state.order,lines,text:lines.join(' '),
      request:{target:o.target,low,high,count:o.count,needed:requiredGood(state),goal}};
  }
  function handover(state,seed=''){return pick(persona(story.contract(state.order,state)).handover,seed,'handover');}
  function farewell(state,mood,seed=''){const f=persona(story.contract(state.order,state)).farewell;return pick(f[mood]||f.accepted,seed,'farewell');}
  // Keep serial numbers for the event timeline. Only compare inspected deliveries.
  function debrief(state){
    if(state.phase!=='settled')return null;
    const rows=game.visibleRows(state),lot=rows.filter(row=>!row.discarded);
    const measures=state.events.filter(e=>e.type==='measure');
    const serviced=state.events.some(e=>e.type==='service');
    if(!lot.length)return null;
    const say=text=>voiceText(story.contract(state.order,state).profile.id,text);
    if(!measures.length)return say('측정 기록이 하나도 없네요. 화면 예상은 사용량을 몰라, 실제 값과 다를 수 있어요.');
    let n=0,measuredRow=null,serviceAfterMeasure=false,remeasuredAfterService=false,servicesSeen=0;
    const followups=[];
    for(const event of state.events){
      if(event.type==='service'){servicesSeen++;if(measuredRow)serviceAfterMeasure=true;}
      if(event.type==='run'){
        const row=rows[n++];
        if(measuredRow&&!measuredRow.discarded&&!row.discarded&&row.number===measuredRow.number+1&&game.sameConditions(measuredRow.input,row.input)&&row.duration!==measuredRow.duration)followups.push({from:measuredRow,to:row});
      }
      if(event.type==='measure'){
        const row=rows[(event.wafer??n)-1];
        if(row){measuredRow=row;if(servicesSeen>0&&(row.servicesAtRun||0)===servicesSeen)remeasuredAfterService=true;}
      }
    }
    if(state.order===2&&rows[0]?.measured&&!rows[0].discarded&&rows[1]&&!rows[1].discarded&&rows[1].quality==='over'&&rows[1].duration>rows[0].duration)
      return say('첫 장은 재시작 영향으로 덜 깎였네요. 시간을 늘린 두 번째 장은 범위를 넘었어요.');
    if(serviced&&serviceAfterMeasure&&!remeasuredAfterService)
      return say('정비 뒤 가공한 장의 측정 기록이 없네요. 정비 전 측정값은 지금 상태와 맞지 않아요.');
    if(lot.length>=4&&lot.slice(-2).every(r=>r.quality==='under')&&measures.length<2)
      return say('마지막 두 장이 덜 깎였네요. 같은 조건에서는 사용량이 쌓일수록 제거율이 내려가요.');
    const good=followups.find(f=>f.to.quality==='good');
    if(good)return say(`${good.from.number}번 장을 재고 시간을 ${good.to.duration>good.from.duration?'늘려':'줄여'} 주셨네요. ${good.to.number}번 장이 범위에 들어왔어요.`);
    const overshoot=followups.find(f=>f.to.quality!=='good'&&f.from.quality!=='good'&&f.to.quality!==f.from.quality);
    if(overshoot)return say(`${overshoot.from.number}번 장을 잰 뒤 시간을 바꿨네요. ${overshoot.to.number}번 장은 목표 범위의 반대쪽으로 넘어갔어요.`);
    const discarded=measuredRow&&rows[measuredRow.number];
    if(measuredRow&&!measuredRow.discarded&&discarded?.discarded&&!discarded.measured)
      return say(`${measuredRow.number}번 장은 측정하셨네요. ${discarded.number}번 장은 재지 않고 폐기해서 두 장을 비교할 수 없어요.`);
    return null;
  }
  return Object.freeze({version,personas,orders,briefing,handover,farewell,debrief,recall});
});
