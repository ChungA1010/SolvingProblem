# 학습 흐름과 완료 조건

## 홈에서 시작하기

[홈 화면](../../ui-redesign/index.html)의 두 카드와 상단 탭을 확인한다. 팩토리는 `factory/game.html#new-workshop`, 학습 실험실은 `lab-3d/lab-3d.html`, 8대 공정은 `process-lab/process-lab.html`로 연결된다. 숨긴 메뉴나 예전 5회 도전으로 링크 검사를 통과시키지 않는다. 키보드 포커스, 좁은 화면과 기존 저장의 이어서 하기를 확인한다.

## 팩토리에서 첫 장을 보고 다음 장을 결정한다

1. 의뢰에서 목표 두께와 허용 오차를 찾는다.
2. 첫 장을 연마하고 측정해 목표보다 많이 깎았는지 적게 깎았는지 판단한다.
3. 같은 의뢰에서 다음 장의 시간이나 조건을 조절하고 결과를 대조한다. 목표에 못 미쳐도 이유와 다음 행동을 볼 수 있어야 한다.

[7일 캠페인](../../ui-redesign/factory/docs/growth-campaign.md)은 새 진행 기준이다. 과거 저장의 가격과 주문표를 강제로 바꾸지 않는다. 진행·학습·납품을 [플레이 테스트](../../ui-redesign/factory/tests/campaign-playthrough.test.cjs)와 [개념 학습 테스트](../../ui-redesign/factory/tests/concept-learning.test.cjs)로 확인한다.

## 3D 실험실에서 조건의 효과와 장비 변동을 구분한다

같은 시드와 초기 상태에서 압력만 바꾼 경우와 동일 설정을 여러 장 반복한 경우를 비교한다. 연마 후 목표 두께, 불균일도와 세정 결과를 해석한다. 계측을 건너뛰면 다음 장을 예측하는 정보가 달라진다. 추정한 값이 실제 가상 장비의 상태를 강제로 바꾸지 않게 한다.

- [공정식](../../ui-redesign/lab-3d/process-model.js)은 압력·상대속도·슬러리 등으로 위치별 제거율을 계산한다.
- [장비 모델](../../ui-redesign/lab-3d/tool-model.js)은 PHM의 A456 학습 구간에서 추정한 변동을 사용한다. 장비 상태 생성과 계측 후 추정 갱신은 별도 과정이다.
- [장비 테스트](../../ui-redesign/lab-3d/tests/lab-3d-tool.test.cjs)로 같은 시드에서의 재현과 계측 반영을 확인한다. 연구용 RF 오차 표의 숫자를 장비 배율로 사용하지 않는다.

## 한 웨이퍼로 앞뒤 공정을 잇는다

[8대 공정](../../ui-redesign/process-lab/PROCESS-LAB.md)의 금속배선에서 도금 후 구리 분포를 바꿔 CMP 결과에 이어지는지 확인한다. 일찍 멈췄을 때 구리가 남는 사례와 목표 시점에서 멈춘 사례를 [CMP 검사](../../ui-redesign/process-lab/tests/process-lab-cmp.test.cjs)로 비교한다. 기존 실험 브랜치와 기본 브랜치의 차이는 [구현 범위](scope.md)에서 확인한다.

테스트 통과는 동작 검증이다. 학생이 이유를 설명할 수 있는지 실제 사용자를 대상으로 확인하기 전까지 교육 효과의 크기를 주장하지 않는다.
