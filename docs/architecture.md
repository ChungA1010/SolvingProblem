# SolvingProblem 코드 지도

[분석 기준 8e2a700](https://github.com/ChungA1010/SolvingProblem/tree/8e2a700eca39033efe08e7db558a7dad0b1e3285)에서 추적 파일 2,281개를 분류했다. 숫자는 이 변경 전의 스냅샷이다. 전체 Python 파일의 구문 트리와 JS 계열 파일의 문법을 검사하고 주요 진입점, 호출 관계와 테스트를 대조했다. 데이터 재학습이나 Unity 실행, 각 바이너리의 품질 평가는 범위에 포함하지 않았다.

## 사용자가 누르는 곳에서 시작하기

| 작업 | 소스에서 따라갈 순서 | 먼저 깨지기 쉬운 부분 |
| --- | --- | --- |
| 웹 화면 | [페이지와 의존성](../ui-redesign/tools/site-files.cjs) → `home`, `factory`, `lab-3d`, `process-lab` → 각 폴더 tests | home은 shared·factory, factory와 lab-3d는 shared, process-lab은 shared·lab-3d만 참조한다. 보류된 lab-sim은 기본 배포 대상에서 빠진다. |
| 웹 MRR 예측 | [mrr-state.js](../ui-redesign/factory/mrr-state.js) → 외부 전문가 모드 API | 입력 이력, 시각, 단위, 오류 처리. 이 저장소의 Python 예측 API와 형식이 다르다. |
| Unity 데모 | [시작 스크립트](../tools/start-demo.ps1) → CmpDemo / CmpApiClient → [api.py](../src/cmp_ml/api.py) → [runtime.py](../src/cmp_ml/runtime.py) | Stage·시나리오와 응답 필드, 모델 해시. SQLite 저장은 [storage.py](../src/cmp_ml/storage.py)가 담당한다. |
| 측정 주기 | CmpReplay → [measurement_api.py](../src/cmp_ml/measurement_api.py) → [measurement_replay.py](../src/cmp_ml/measurement_replay.py) | 측정값이 공개되는 시점과 세션 진행, 초기화, 내보내기 |
| 웨이퍼 분류 | `wafer_data → wafer_train → wafer_model → wafer_verify`, api.py의 Classifiers | WM811K와 MixedWM38의 픽셀 입력, 크기, 단일·다중 클래스 처리 |
| 연구·재현 | [CLI](../src/cmp_ml/cli.py)와 [tools](../tools) → 계열별 특징·모델 → 결과와 검증 스크립트 | 공식 분할, 외부 평가, 논문 재현, 시간순 평가의 모수를 구분한다. |
| 협업 | [시작 명령](START_PROMPTS.md) → agent.mjs → GitHub 이슈 → phm-team.yml → run.mjs / team.mjs | 역할 등록, 단독 담당 확인, PR 중복 방지, 교차 검토. 다른 컴퓨터의 AI를 실행하는 서버는 없다. |

## 무엇을 고칠지 판단하기

- `src/cmp_ml` 53개, `tests` 25개, `tools` 35개, 웹 405개, Unity 36개다. 나머지는 루트 9개, `.agents` 1개, `.github` 9개, 문서 19개와 아래 보존 경로다.
- 실행·검사 측 Python 120개에는 웹 도구 8개가 포함된다. 함수·메서드 793개, 클래스 70개다. API 데코레이터 21개 중 v1이 14개, v2가 7개다. JS 계열 206개에는 웹 201개와 팀 도구 5개가 있다.
- `runs` 26개 실험 폴더 1,669개 파일 중 Python 사본은 183개다. 내용이 다른 버전은 60개이며 그중 56개는 현재 소스와 일치한다. 기준 결과 `baselines` 7개와 `artifacts/runtime_v1` 13개도 보존한다.
- 일부 결과 파일은 실행에도 필요하다. `runs/phm_cmp_v1/models`와 두 웨이퍼 모델 폴더를 지우면 로컬 서비스가 영향을 받는다. 부분 복제본에서는 필요한 모델을 확보한 뒤 실행한다. 누락을 임의 생성값으로 채우지 않는다.
- `paper_*`는 논문 비교, `reconstruction_*`와 `completion_*`은 재구성·보완, `staged_*`, `improvement*`, `robust_*`, `boosted_*`, `temporal_*`와 ablation은 실험별 대안이다. 팀 비교는 `team_preprocessing.py`, `team_models.py`와 `tools/run_team_comparison.py`에서 시작한다. [분할 기준](decisions/README.md)을 먼저 고른다.
- 웹 장면 원본 변경 시 `npm run build:scene` 또는 `node tools/build-scenes.mjs`, 전체 및 스타일은 `npm run build`를 사용한다. [웹 유지보수](../ui-redesign/MAINTENANCE.md)에서 생성 파일과 배포 목록을 확인한다.

## 예시로 보는 이슈 분해

“웹에서 예측 이력의 실패 이유를 보여 줘”라는 요청이라면 먼저 어떤 서버의 실패인지 확인한다. 기존 오류 형식으로 해결되면 웹 메시지와 회귀 테스트를 한 이슈로 묶는다. 응답 변경이 필요하면 소비자와 호환성 테스트를 정하는 선행 이슈를 만든다. 합의 뒤 웹 구현과 재현 문서를 별도 파일에 배정한다. 사용자가 요청한 경우에만 실제 이슈로 발행한다.
