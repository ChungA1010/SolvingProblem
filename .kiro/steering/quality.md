# 완료 확인

수정한 영역의 항목만 실행하고 넓은 영향은 전체 검사로 확인한다. 실행 환경이 부족하면 실행하지 못한 검사를 구체적으로 남긴다.

| 대상 | 검사 |
| --- | --- |
| 팀 도구 | 루트에서 `node .github/phm-team/doctor.mjs --offline`, `node --test .github/phm-team/*.test.mjs`, `node .github/phm-team/demo.mjs`, 스테이징 후 `node .github/phm-team/policy.mjs --staged` |
| 웹 | `ui-redesign`에서 `npm ci` 후 `npm test`. 장면·스타일 수정 시 `npm run build` 후 변경 내역을 확인한다. 화면은 `npm run preview`로 데스크톱·모바일, 키보드와 실패 상태를 확인한다. |
| 모델·API | `.github/workflows/tests.yml`과 같은 환경에서 `python -m pytest -q`. 계약 변경은 `tests/test_service.py`, `tests/test_measurement_api.py`, `tests/test_measurement_replay.py`, 전처리는 `tests/test_team_comparison.py` 등 해당 계열부터 실행한다. |
| Unity | `docs/run-demo.md`에 따라 상태 확인, 예측, 저장·불러오기와 측정 주기 진행·초기화, 서버 중단 시 오류를 확인한다. Unity 실행 여부를 따로 적는다. |
| 문서 | 명령과 링크를 원본 파일에 대조한다. 성능 수치는 실험명, 평가 집합, 단위와 갱신 조건을 함께 적는다. |

검사 통과만으로 배포 또는 모델 교체를 승인하지 않는다.
