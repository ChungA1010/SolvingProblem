# 구현 범위와 후속 작업

[기준 코드 62b0ecd](https://github.com/ChungA1010/SolvingProblem/tree/62b0ecd1d1425f4af6cc5887dd72d460b51c2277)에서 확인한 현황이다. 변경을 시작할 때 대상 브랜치의 현재 파일과 PR 병합 여부를 다시 확인한다.

| 상태 | 범위 | 다음 확인 |
| --- | --- | --- |
| 기본 브랜치에 있음 | 두 홈 카드와 8대 공정 탭, 팩토리 7일 캠페인, 한 장씩 직접 조작하는 3D 실험실 | 새 작업과 이어서 하기의 구분, 키보드 이동, 같은 조건에서 반복할 때의 결과 |
| 별도 경로 | Unity의 로컬 API 데모, 웹의 숨긴 예측 화면, 기존 장비 시뮬레이터 | [API 계약](../contracts/README.md)과 실제 공개 진입점 확인 |
| 실험 브랜치에 병합 | [PR #14](https://github.com/ChungA1010/SolvingProblem/pull/14)의 실험별 관찰 가이드, 4개 모듈 처리량 해설, 8대 공정에서의 세정과 컨디셔닝 분석 | 병합 대상은 `exp/eight-process-lab`이다. 기본 브랜치의 3D 세정 기능과 8대 공정의 세정 연결을 구별한다. |
| 검토 중이던 제안 | [PR #28](https://github.com/ChungA1010/SolvingProblem/pull/28)의 24장 운영 전략 비교와 전문가 콘솔 | 홈의 한 장 실험 진입 유지 여부, 기존 모델 기본 동작, 수치의 출처와 해석 범위를 검토한다. |

## 다음 작업과 검증

1. 전공자용 [24장 비교 실습](operations.md)은 핵심 학습 목표다. [PR #28](https://github.com/ChungA1010/SolvingProblem/pull/28)의 병합 상태와 실제 배포본을 각각 확인한다. [#24](https://github.com/ChungA1010/SolvingProblem/issues/24)의 경로 검사와 기존 한 장 실습의 접근 방법을 함께 검토한다.
2. 팩토리에서는 입문자가 첫 주문을 스스로 납품하는지 확인한다. [학습 피드백 #9](https://github.com/ChungA1010/SolvingProblem/issues/9)와 기존 기능을 대조한다. 사용자 관찰과 코드 테스트 결과를 분리한다.
3. [#25](https://github.com/ChungA1010/SolvingProblem/issues/25)와 [PR #30](https://github.com/ChungA1010/SolvingProblem/pull/30)의 측정값 공개 시점별 오차 비교는 보조 실습이다. 직접 계측하는 주기와 과거 측정값이 공개되는 지연을 구분한다. [#23](https://github.com/ChungA1010/SolvingProblem/issues/23)의 신규 환경 설치도 확인한다.

## 팀의 판단이 필요한 항목

사용자 평가 시 각 경로의 참가자 수, 과제와 분모를 먼저 정한다. 입문자는 첫 주문 완주율과 흥미, 전공자는 사전·사후 정답률 차이와 과업 달성률을 기록한다. 평가 계획과 측정 결과를 구분한다. 실험 모델 교체, 실장비 단위, 경제성 가정은 별도 검토한다. 개인별 역할과 리뷰 담당은 팀장이 정한다.
