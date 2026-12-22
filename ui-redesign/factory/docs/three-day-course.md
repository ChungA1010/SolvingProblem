# 사흘 캠페인과 학습 확인

이 문서는 기존 저장용 규칙이다. 신규 공방에는 [7일 성장 캠페인](growth-campaign.md)을 적용한다.

하루 3개 주문, 총 9개를 마친 뒤 엔딩으로 종료한다. 성적이 낮아도 같은 주문을 무한 반복시키지 않는다. 가공비·측정비·공유 운영금·종점 판정·무작위 미니게임 규칙은 그대로 사용한다.

| 날짜 | 순서별 기존 주문 ID | 허용 오차 | 학습 마감 범위 |
| --- | --- | --- | --- |
| 1일차 | 0, 8, 1 | ±8%, ±6%, ±6% | 평탄화 목적, 앞뒤 접촉 방향, 압력, 슬러리, 상대 운동, 제거량과 MRR |
| 2일차 | 7, 9, 2 | ±5%, ±5%, ±5% | 표면 높낮이, 패드 컨디셔닝, 측정 기반 시간 조정 |
| 3일차 | 3, 4, 10 | ±4%, ±3%, ±2.5% | 종점 신호 관찰, 세정·측정, 평균과 균일도 구분, 조건 변경 후 확인, 과다 제거 대응 |

처음 하는 작업에서는 그림 개념서를 먼저 확인한다. 주문 시작 때 슬러리·회전·표면·컨디셔닝 등 해당 순서의 개념을 추가로 소개한다. 게임을 일찍 마감하거나 미니게임이 무작위로 배정되어도 각 날짜의 마감 때 미확인 개념을 반드시 다룬다. 2일차 마감까지 그림 개념 8개, 3일차 마감까지 종점 검출을 포함한 9개를 확인한다.

하루 마감에는 3개, 3개, 4개의 적용 확인을 푼다. 틀린 답은 돈이나 행동을 소모하지 않으며 해설을 보고 재시도한다. 2일차에는 숫자 입력·슬라이더로 다음 장의 시간을 직접 정한다. 해당 연습은 조건과 제거율을 고정한 **예시**이며 실제 게임 측정값으로 오인하지 않도록 표시한다. 개념서와 적용 확인 완료 기록을 각각 저장한다. 모든 확인 뒤에만 다음 날과 최종 엔딩을 연다.

8/8, 10/10 표시는 학습 활동 완료 이력이다. 공정 숙련, 학습자의 장기 기억, 실제 장비 운전 자격의 검증을 뜻하지 않는다. 실제 교육 효과 검증에는 사전·사후 평가와 학생 사용성 관찰이 추가로 필요하다.

## 저장과 이전 기록

- 과거 주문 0–9의 수치와 저널 재생 규칙은 변경하지 않았다. 마지막 주문은 ID 10으로 추가했다.
- `course.version=1`에 `offset`, `answers`, `endingFrame`, `finished`를 저장한다.
- 3일 이내 진행 중인 기존 저장은 현재 주문의 계산을 보존하고 남은 일정부터 새 순서로 이어진다.
- 이전 무한 영업으로 이미 4일차 이상인 저장은 현재 금융 영업일을 새 캠페인의 1일차로 삼는다. 과거 자금·측정 기록을 재계산하거나 삭제하지 않는다.
- 3일차 마지막 정산이 끝나면 새 주문을 만들지 않는다. 학습 창을 잠시 닫으면 대화 버튼으로 다시 열 수 있다. 엔딩은 컷 단위로 저장되며 새로고침과 다시 보기에 대금이 중복 지급되지 않는다.
- 첫 화면·새 공방과 개념서 열람은 종료 화면에서 가능하다. 새 공방은 새 저장 ID를 사용한다.

## 교육 내용의 참고 자료

- [Entegris CMP 공정도](https://www.entegris.com/content/dam/web/resources/pictograms/pictogram-finding-cmp-synergies-11677.pdf) — 평탄화 목적, 슬러리 구성, 연마 후 세정, 헤드·웨이퍼·패드 배치.
- [3M 다이아몬드 패드 컨디셔너 자료](https://multimedia.3m.com/mws/media/464441O/3m-diamond-pad-conditioner-a165.pdf) — 패드 표면 요철·기공·슬러리 수송 관리.
- [MIT CMP 연구 논문](https://web.mit.edu/cmp/publications/papers/jwmimece02.pdf) — Preston 근사의 압력·속도 관계와 단순 비례 모형의 한계.

기하 정보가 없는 회전 %를 실제 상대속도나 물리 단위로 변환하지 않는다. 평균 제거량만으로 위치별 균일도와 결함을 확정하지 않는다. 미니게임 조작·행동 제한·비용·장비 효과는 교육용 가정이다.

## 엔딩 그림

내장 image_gen 도구 사용. 원본은 별도로 보존하고 프로젝트에 복사했다.

- 현재 자산 `factory/media/counter-art/ink-company-ending-v4.png`
- v4는 v2 원본의 팔·손 위치와 자세를 기준으로 상자만 제거했다. v3에서 추가된 아래로 내려온 팔과 손은 사용하지 않는다.
- 이전 버전 `ink-company-ending-v2.png`는 로컬에 보존
- 두 번째 컷에서 손님이 들던 운반 상자 네 개를 제거해 의뢰서만 들도록 수정했다. 첫 번째·세 번째 장면의 구성과 그림체는 유지한다.
- 이전 원화 `ink-three-day-ending.png`는 로컬에 보존
- 스타일 참고 `ink-arrival-door.webp`, `ink-purchase.webp`
- 세 장면을 한 페이지에 배치한 크림색·올리브색 잉크 만화. 사흘간 장비 사용에 익숙해지는 모습 → 손님이 줄 서는 소량 맞춤 공방 → 몇 년 후 확장한 회사의 대표가 된 주인공으로 이어진다.
- 마지막 컷에는 시간 표기를 “몇 년 후”로 바꾼다. 사장실 책상 위의 첫 작업 일지로 학습·기록과 성장 서사를 연결한다.
- 성장 서사는 공통 엔딩이고, 바로 뒤의 결과 화면에는 첫 사흘의 실제 가공·납품·자금·학습 기록을 그대로 표시한다. 미래 회사의 실적을 계산한 것으로 표시하지 않는다.

## 로컬 검증

- Node 자동 검사 443개 통과. 기존 계산·재무 저널·드래그·미니게임 관련 검사를 포함한다.
- 공개 시간 추천과 주문당 측정 2회를 사용하는 9개 로트, 총 54장 모델 진행을 검증했다. 재시작 주문은 첫 장의 조건 차이를 고려하여 두 번째 장을 측정한다. 각 주문에서 3장 이상 규격을 만족했다.
- 별도 브라우저에서 압력·표면 가공 미니게임을 실제 입력으로 완료하고, 유료 가공 2회·측정·보관·상자 드래그 납품·저장 복원을 확인했다.
- 별도 브라우저에서 무납품 9개 주문의 종료 경로를 클릭해, 낮은 성적에도 3일을 마칠 수 있음과 8개 개념/10개 적용 확인의 필수 통과를 검증했다.
- 모델로 준비한 마지막 유료 주문을 브라우저에서 드래그 납품하고, 성적을 반영한 엔딩·새로고침·다시 보기·새 공방·다른 탭 저장 변경을 확인했다.
- 390×844 세로 화면, 844×390 가로 화면, 1280×800 데스크톱에서 자막과 조작 접근성을 확인했다. 가로 화면의 만화 영역은 내부 스크롤을 지원한다.
- 단일 HTML 실행본에서도 저장된 마지막 날과 내장 PNG 그림이 오프라인으로 복원되며 실행 오류가 없음을 확인했다.
- 학생 대상 학습 효과 검증은 수행하지 않았다.

### 현재 v4 수정 프롬프트

내장 image_gen 편집 도구 사용. v2 원본을 편집해 손 위치와 자세를 유지하고 상자만 제거했다.

Use case: precise-object-edit.
Input: original 3-panel comic page, edit target.
This is a MINIMAL object removal edit. Work directly from this original image. In the upper-right panel only, erase the four rectangular carrying CASES at the customers' waists, including each case's visible handle/loop. Fill the exact erased case silhouettes with continuation of the clothing already immediately behind them (coat/skirt/trousers outlines and flat same-color areas), without designing new body poses.
CRITICAL: keep every existing arm and hand exactly in its current original position and orientation. Keep the original bent elbows and original hands holding the request papers. DO NOT redraw the customers' arms. DO NOT add dangling arms or hanging hands along their sides. DO NOT add extra hands. If a hand is obscured by another person or by the counter, leave it obscured. Do not reveal new anatomy where a box used to be; only continue cloth. Keep the first customer's sheet exchange with the shopkeeper EXACTLY the same.
The only objects removed are the four customers' carried cases in the upper-right panel. Keep the order papers, queue, faces, head positions, clothing colors, original folds outside the erased box footprints, shopkeeper, countertop and background unchanged. No substitute bags/props.
DO NOT change the top-left panel (including the box on that worktable) or the bottom panoramic company-president panel. Preserve all panel boundaries/gutters, full framing, dimensions, and 3:2 aspect ratio. Retain the exact existing cream paper texture, charcoal hand-inked lines and olive green fills.
Output the entire same comic page with only those four carried cases removed. No other cleanup, reinterpretation, restyling, retouching, anatomy additions, text, or changes.

### 이전 v3 수정 프롬프트

내장 image_gen 편집 도구를 사용해 v2 원화의 두 번째 컷을 수정했다.

Use case: precise-object-edit.
Edit target: the attached three-panel ink comic page.
Make one narrowly scoped edit ONLY inside the TOP-RIGHT SECOND PANEL (customers queuing at the small workshop).
Remove the FOUR portable rectangular wafer carrier boxes carried at the waists of the four customers, and remove their handles/straps. Reconstruct the clothing underneath, with natural folds and relaxed hands, so that each customer now carries ONLY a plain order request sheet. Keep the existing order papers in their hands, and preserve the front customer's gesture handing their request paper to the shopkeeper. Do not replace the boxes with bags, purses, briefcases, clipboards, or any other objects. No customer carries any box.
Preserve the four customers' identities, number, positions, hairstyles, faces, expressions, order in the queue, clothing design, and the shopkeeper. Preserve the second panel's room, green door, counter, plant, shelving, lighting, and all other scenery.
STRICT INVARIANTS: The entire TOP-LEFT FIRST PANEL, including its box on the worktable, must remain identical. The entire wide BOTTOM THIRD PANEL must remain identical. Preserve all panel borders, gutters, image framing and exact 3:2 aspect ratio. Preserve the original warm ivory paper, muted olive green accents, charcoal black uneven hand ink lines, texture, proportions, and resolution. No new text or speech bubbles. Change only the four carried boxes and the small clothing/hand areas they obscured in the second panel. Deliver the complete three-panel page, not a crop.

### 회사 성장 원화 생성 프롬프트

내장 image_gen으로 생성하고 기존 원화는 보존했다.

Use case: illustration-story. Asset type: replacement three-panel ending comic for an educational CMP polishing workshop game.
Reference image 1 is the previous ending page: retain its hand-inked style, palette, main character identity and panel layout, but replace ALL THREE narrative scenes as specified below. References 2 and 3 establish the same young founder, small green-door workshop and original compact polishing machine. They are style and character references, not scenes to copy.
One landscape comic page, exact aspect ratio 3:2. Exactly three panels: two panels across the top 49 percent of the page, divided at 48 percent of page width; one panoramic panel across the bottom 51 percent. Narrow cream gutters and bold irregular black ink panel borders, matching the reference. The third panel is the climactic ending.
Panel 1: after three days of practicing, the young Korean founder with messy black hair, round glasses and rolled-sleeve olive overshirt is competently operating his compact CMP machine. He stands next to the control knob adjusting it carefully, checks his handwritten work notebook with a confident focused expression. A wafer stays fixed beneath the machine head against its large circular polishing pad; do not show a bare hand touching the spinning pad or exposed wafer. Include the notebook and measuring station nearby. Quiet sense of growing skill.
Panel 2: the same modest shop's green door and welcoming counter now have a small queue of FOUR distinct customers waiting with wafer transport boxes and order papers. A woman researcher in a simple pale lab coat, a young developer in a hoodie, and two other varied clients. Founder behind counter accepting an order with a friendly smile. Make the busy queue and shop's growing popularity immediately readable.
Panel 3: SEVERAL YEARS LATER. The SAME recognizable man, now a confident young company president in his early-to-mid thirties, still round glasses and characteristic dark hair, now wearing a tasteful olive suit jacket and cream shirt, seated or standing at a broad executive desk in a spacious office. He has one hand resting on his worn original notebook. Through the huge office window show a substantial modern multi-building semiconductor processing company campus, long industrial buildings and a few small employee figures to establish scale. Another employee stands at the desk sharing a report, the founder warmly looking toward them, relaxed proud smile. An inspiring successful entrepreneur ending that visually shows a major business expansion, not merely the same little workshop. Do NOT put him at an operating machine in this final panel.
Style: handcrafted Korean indie comic, irregular charcoal-black pen contour lines, simple expressive faces, natural hands, minimal hatch shadows, textured warm ivory paper, LIMITED flat muted OLIVE GREEN accent color only, same restrained colors as references. No photorealism, 3D rendering, glossy gradients, gold, neon, corporate stock clipart or photoreal manga shine.
Absolutely NO text, letters, speech bubbles, numerical markings, logos, watermarks or printed signage. The app adds Korean narration and the time jump caption. Frames should fill the page with strong visual storytelling. Keep character identity consistent across all panels; large heads do not become chibi.

### 이전 원화 프롬프트

Use case: illustration-story. Asset type: ending comic artwork for a small CMP wafer polishing workshop educational game. Generate a single landscape comic PAGE, aspect ratio 3:2, with exactly three panels in an asymmetrical clear layout: two smaller panels across the upper half, separated at x=48 percent, and one wide panel across the entire lower half. Bold hand-inked frames and narrow cream gutters. Reference images are only for consistent character, workshop, and visual style; do not repeat their scenes. Main character is the same young Korean man with messy black hair, round glasses, olive overshirt and light t-shirt. First panel: seated at a tidy workbench after his third day, he is writing in an open notebook, measuring tool and closed wafer transport box beside him, the familiar small CMP machine idle in background. Second panel: thoughtful close-up of his face and gloved hands closing the plain transport box, no exposed wafer touched by bare hands. Last wide panoramic panel: evening at the same modest shop with green framed glass door, protagonist now OUTSIDE having finished work, backpack on one shoulder, locking the door with a key, calm tired but determined expression, no celebration. Practical modest self-employment, closing of the first chapter, not overnight riches. Style: match references closely, irregular charcoal black hand drawn pen lines, minimal hatching and rough paper texture, flat muted olive green accents only on warm ivory paper, generously simplified illustration, natural anatomy and correct door hinge/handle geometry. No glossy render, no gradients, no photography, no dramatic lighting, no corporate graphics. ABSOLUTELY NO WORDS, LETTERS, speech bubbles, numbers or captions anywhere. Captions will be added by the application. Compose each panel so captions at the bottom won't obscure faces. It must feel like three different purposeful moments, not a collage of stock clipart.
