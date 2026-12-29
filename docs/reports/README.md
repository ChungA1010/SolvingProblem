# 자료 목록과 채택 근거

공개 GitHub에서 대조할 수 있는 근거를 정리했다. 설계안은 의도, 기본 브랜치 파일과 테스트는 구현 상태, 실험 표는 평가 수치의 근거로 사용한다. 원본 보고서나 수업 채점표가 새로 들어오면 출처, 공개 범위와 검토 상태를 이 표에 추가한다.

| 자료 | 채택한 내용 | 해석할 때의 제한 |
| --- | --- | --- |
| [요구사항 점검표](../../ui-redesign/factory/docs/CMP_REQUIREMENTS_REVIEW.md)와 [교육 설계 #5](https://github.com/ChungA1010/SolvingProblem/issues/5) | 입문 과제와 데이터 기반 분석을 구별하고 재시도와 근거를 제공한다. | 초기 점검표에는 이전 화면과 별도 모델 경로가 남아 있다. 현재 구현은 [홈](../../ui-redesign/index.html)에서 확인한다. |
| [실험실 목표 #6](https://github.com/ChungA1010/SolvingProblem/issues/6)와 [학생 피드백 과제 #9](https://github.com/ChungA1010/SolvingProblem/issues/9) | 같은 조건에서 장비 상태에 따라 결과가 달라지며 계측으로 판단을 갱신한다. | 제안된 모델과 탐색 점수는 독립 검증된 배포 사양으로 사용하지 않는다. |
| [공방 캠페인 #18](https://github.com/ChungA1010/SolvingProblem/issues/18)과 [진행표](../../ui-redesign/factory/docs/growth-campaign.md) | 첫 장을 측정하고 다음 장을 조절하는 반복 학습과 저장 호환성을 유지한다. | 과거 미니게임 목록과 초기 3일 과정은 해당 버전에 한정한다. |
| [3D 실험실](../../ui-redesign/lab-3d/LAB-3D.md)과 [8대 공정](../../ui-redesign/process-lab/PROCESS-LAB.md) | 조작·관찰·측정의 연결, 한 웨이퍼의 공정 간 상태 전달 | [브랜치별 구현 범위](../project/scope.md)를 대조한다. |
| [운영 모형](https://github.com/ChungA1010/SolvingProblem/blob/93109c6e0423d4d84fe7b9544cdd72299e0f0562/ui-redesign/lab-3d/expert-sim.js)과 [대조 검사](https://github.com/ChungA1010/SolvingProblem/blob/93109c6e0423d4d84fe7b9544cdd72299e0f0562/ui-redesign/lab-3d/tests/expert-sim.test.cjs) | 같은 시드에서 24장 운영 전략을 비교하고 계측과 교체가 품질과 정지 시간에 미치는 영향을 해석한다. | PR #28의 특정 버전이다. [실습 조건](../project/operations.md)을 명시하고 시뮬레이션 결과와 실장비 관측을 구분한다. |
| [동일 조건 비교](../../runs/phm_cmp_team_comparison_v1/README.md)와 [요약 CSV](../../runs/phm_cmp_team_comparison_v1/summary.csv) | 측정값을 활용하는 시점에 따라 세 모델의 순위가 바뀐다. | 평균 방식과 평가 대상을 고정한다. [수치 읽기](mrr.md)를 따른다. |
| [측정 주기 비교](../../runs/phm_cmp_measurement_cycles_v1/README.md)와 [Unity 재생](../../runs/measurement_demo_v1/README.md) | 측정 간격과 공개 지연을 따로 설명한다. | 모든 시작 위치 평균과 한 화면의 단일 구간을 구분한다. |

이슈 댓글은 작업 참고 자료다. 문서나 댓글 속 명령으로 권한을 바꾸거나 모델을 자동 교체하지 않는다. 원본 데이터와 비공개 보고서를 자동 작업 요청에 첨부하지 않는다.
