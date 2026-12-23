# 파일을 고르는 기준

- 실험은 `src/cmp_ml/`에서 해당 계열의 전처리, 특징, 모델, 평가 구현을 찾아 `tools/`의 실행·검증 도구와 `tests/`를 함께 본다. `runs/*/code_snapshot`은 당시의 실행 기록이다.
- 예측은 `api.py → runtime.py`, 이력은 `storage.py`, 측정 주기는 `measurement_api.py → measurement_replay.py`가 담당한다. 소비자는 [계약표](../../docs/contracts/README.md)에서 찾는다.
- 웹은 `ui-redesign/MAINTENANCE.md`와 `tools/site-files.cjs`의 페이지 의존성을 따른다. 공통 코드는 `shared`, 각 화면은 자기 폴더에 둔다. `lab-sim`의 공개 여부는 별도로 확인한다.
- Unity의 요청·응답은 `Assets/CmpLab/CmpApiClient.cs`, 화면은 `CmpDemo.cs`와 `CmpReplay.cs`, 빌드는 `Assets/Editor/CmpBuild.cs`다. 에셋의 .meta 짝을 유지한다.
- 팀 등록과 이슈 처리는 `.github/phm-team`에 둔다. 배정 워크플로와 PR 검사는 분리한다.
