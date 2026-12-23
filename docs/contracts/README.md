# API와 클라이언트 계약

두 예측 경로의 기본 주소와 JSON이 다르다. 포트만 바꾸면 웹 요청이 Python의 엄격한 필드 검증에서 거부된다. 새로 연결할 때 어댑터 또는 새 버전, 오류 매핑과 양쪽 계약 테스트를 먼저 합의한다.

| 소비자와 근거 | 입력과 동작 | 응답 및 보존할 특성 |
| --- | --- | --- |
| [Unity](../../unity/CmpDemo/Assets/CmpLab/CmpApiClient.cs) → [Python](../../src/cmp_ml/api.py) | 기본 `127.0.0.1:8765`, `POST /api/v1/predictions`. `stage` A/B, `scenario_id` 필수. `input_schema_version` 기본 1.0.0, `overrides` 최대 5개, `include_interval` 선택 | JSON 응답의 `request_id`, `api_version`, `status`, `data`, `error` 유지. 잘못된 필드나 비유한 값은 거부한다. 파일 내려받기와 204 응답은 별도 처리한다. |
| [웹 전문가 모드](../../ui-redesign/factory/mrr-state.js) | `CMP_MRR_API_BASE` 또는 기본 `127.0.0.1:8000`. `GET /api/v1/capabilities`, `POST /api/v1/predictions`. `mode=expert`, `wafer_id`, `recipe` A456/B456, `wafer_start_at`, `history` | `status=OK`, `result_kind=DATA_DRIVEN_STATE_FORECAST`, `result`의 ID·레시피와 양수 final_mrr 확인. `UNIT_UNVERIFIED`, 보정 비활성, 권장 연마시간 null 유지. 연결 실패는 사용자에게 표시한다. 이 서버 구현은 현재 Python 경로에서 확인되지 않는다. |
| Unity 측정 세션 → [v2](../../src/cmp_ml/measurement_api.py) | `GET /api/v2/state-scenarios`, `POST /api/v2/state-sessions`. 주기 1/5/10, 지연 0/5, 모드 separate/shared, alpha 0.05~1 | 세션별 조회, advance, reset, export, 삭제를 구분한다. 미래 정답을 클라이언트에서 받거나 미리 보내지 않는다. |
| Unity 웨이퍼와 이력 → v1 | `/predictions/trace`는 1~10,000행, `/wafer-predictions`는 dataset, width, height, pixels. `/experiments`는 prediction_id로 저장 | 기본 DB는 `data/app/experiments.sqlite3`다. 저장과 삭제, 비교, 민감도 분석은 테스트용 별도 DB에서 검사한다. |

변경 시 제공자와 소비자, 요청·응답 예제, 거부 사례, 이전 버전 호환성, 복구 수단을 갱신한다. [서비스 테스트](../../tests/test_service.py), [측정 테스트](../../tests/test_measurement_api.py)와 [웹의 MRR 테스트](../../ui-redesign/factory/tests/mrr-state.test.cjs)를 대조한다.
