# 구현 범위와 후속 작업

[기준 코드 cf9060d](https://github.com/ChungA1010/SolvingProblem/tree/cf9060d3b98346d3bc365ee633334c4c58d2ce1e)에서 확인한 현황이다. 변경을 시작할 때 대상 브랜치의 현재 파일과 PR 병합 여부를 다시 확인한다.

| 상태 | 범위 | 다음 확인 |
| --- | --- | --- |
| 기본 브랜치에 있음 | 두 홈 카드와 8대 공정 탭, 팩토리 7일 캠페인, 한 장씩 직접 조작하는 3D 실험실 | 새 작업과 이어서 하기의 구분, 키보드 이동, 같은 조건에서 반복할 때의 결과 |
| 별도 경로 | Unity의 로컬 API 데모, 웹의 숨긴 예측 화면, 기존 장비 시뮬레이터 | [API 계약](../contracts/README.md)과 실제 공개 진입점 확인 |
| 실험 브랜치에 병합 | [PR #14](https://github.com/ChungA1010/SolvingProblem/pull/14)의 실험별 관찰 가이드, 4개 모듈 처리량 해설, 8대 공정에서의 세정과 컨디셔닝 분석 | 병합 대상은 `exp/eight-process-lab`이다. 기본 브랜치의 3D 세정 기능과 8대 공정의 세정 연결을 구별한다. |
| 검토 중이던 제안 | [PR #28](https://github.com/ChungA1010/SolvingProblem/pull/28)의 24장 운영 전략 비교와 전문가 콘솔 | 홈의 한 장 실험 진입 유지 여부, 기존 모델 기본 동작, 수치의 출처와 해석 범위를 검토한다. |

## 개발 순서 제안

1. [#25](https://github.com/ChungA1010/SolvingProblem/issues/25)의 측정 시점별 오차를 원본 표에서 재현한다. 숫자를 보여 주는 화면은 조건과 표본 수, 출처를 함께 표시한다.
2. [#24](https://github.com/ChungA1010/SolvingProblem/issues/24)의 세 진입 경로와 [#23](https://github.com/ChungA1010/SolvingProblem/issues/23)의 신규 환경 테스트 설치를 확인한다. 전문가 콘솔로 링크를 바꿀 경우 기존 학습 경로를 어떻게 유지할지 먼저 합의한다.
3. [학습 피드백 #9](https://github.com/ChungA1010/SolvingProblem/issues/9)와 위 두 PR의 차이를 대조해 한 기능씩 통합한다. 같은 변경을 다시 만들지 않는다.

## 팀의 판단이 필요한 항목

공식 채점표와 실사용 학습 결과는 현재 근거에 없다. 발표 자료가 추가되면 확인한다. 기존 한 장 실습과 24장 운영 과제의 우선순위, 실험 모델의 제품 교체, 소모품 교체 권고와 실장비 단위는 별도 결정으로 남긴다. 개인별 역할과 리뷰 담당은 팀장이 정한다.
