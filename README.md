# CMP Virtual Lab ML

[팀원용 시작 프롬프트](docs/START_PROMPTS.md) | [팀 하네스 설정과 실습](docs/phm-team.md) | [코드 지도](docs/architecture.md) | [공통 규칙](AGENTS.md) | [다른 프로젝트에 적용](docs/REUSE.md)

[제품과 사용자](docs/project/README.md) | [구현 범위](docs/project/scope.md) | [실험 근거](docs/reports/README.md)

[측정 시점별 MRR 오차 비교](docs/mrr-metric-check.md) · [실습용 HTML](docs/reports/mrr-comparison.html)을 내려받아 브라우저에서 열면 세 모델을 비교할 수 있습니다.

## CMP Lab 교육용 웹사이트

**[웹사이트 열기](https://cmp-lab-semiholic-2026.a4991698.chatgpt.site)** · **[웹 소스와 실행 안내](ui-redesign/README.md)**

고객 주문·3D 웨이퍼 드래그·가공·측정·납품·하루 결산·공방 업그레이드를 제공하는 교육용 게임입니다. 조건별 가공비와 이어지는 운영 자금, 효과음을 반영했으며 기존 5회 도전·학습 실험실·비교·과제를 유지합니다. Blender 원본과 204개 자동 테스트가 `ui-redesign`에 포함되어 있습니다. 게임 계산은 가정 기반이며, 별도 Ridge API를 사용하는 데이터 기반 MRR 화면은 [모델 연결 안내](ui-redesign/MODEL_CONNECTION.md)를 참고하세요.

**친구 Di2017 baseline 평가 검토 (2026-10-03):** [성능 재계산·코드 검토 보고서](runs/friend_di2017_review_v1/README.md). `baseline-v1`의 저장 예측 15,800행에서 지표 720개를 재계산해 기존 결과와 일치함을 확인했습니다. 통합 모델의 무작위 CV **MSE 9.0553 / MAE 2.2899**가 해당 비교에서 가장 낮았습니다. 시간순 분할, 통합 가중치의 학습·재사용, 전용 검증 스크립트 보완이 필요하며 기존 시간순 모델과의 동일 조건 성능 비교는 아직 수행하지 않았습니다.

**측정 주기·A/B 추적·Unity 교육 화면 완료 (2026-09-29):** [측정 주기 실험](runs/phm_cmp_measurement_cycles_v1/README.md), [실행 검증과 화면](runs/measurement_demo_v1/README.md). 즉시 공개 조건에서 레시피별 추적의 MAE는 매 공정 **2.9644**, 5개마다 **3.6616**, 10개마다 **4.1740**입니다. A/B 공유는 1·5개 주기에서 악화됐고, 10개 주기에서도 모든 시작 위치 평균 개선은 **0.29%**에 그쳤습니다. 82,304개 예측을 독립 재계산했고, 같은 로직을 사용하는 API·Unity 화면에서 측정/지연/장비 기록 시기/추적 방식을 비교합니다. 전체 185개 테스트, HTTP 48조건, Windows 실행 파일 통합 검사를 통과했습니다. **MAE 2.63 모델은 소스 부재로 미비교**입니다. [실행 안내](docs/run-demo.md).

**팀 전처리·동일 조건 비교 완료 (2026-09-29):** [모델별 결과·전처리 검사](runs/phm_cmp_team_comparison_v1/README.md), [시뮬레이터 설계](docs/simulator-state-design.md). 시간순 fold 2~5와 측정 공개 조건을 맞춰 384개 seed 모델을 적합했습니다. 즉시 갱신 조건의 MAE는 기존 73특징 RF **4.0774**, 상태 추적 **2.9636**, 새 상태+RF 잔차 보정 **2.9339**입니다. 기존 RF 대비 28.05%, 상태 추적 대비 1.00% 낮지만 지연 조건에서는 상태 추적, 갱신 없는 조건에서는 기존 RF가 더 좋았습니다. 전처리 계수는 학습 구간 안에서만 계산하도록 보완했고 162개 테스트를 통과했습니다. UI는 설계까지 정리했으며 기존 모델 배포는 유지합니다.

PHM 2016 CMP 제거율 예측, WM-811K 단일 결함 분류, MixedWM38 복합 결함 분류를 학습하고 **로컬 API와 Windows Unity 데모**로 연결한 연구 프로젝트입니다. 원본 데이터는 Git에 포함하지 않고 모델·분할·평가 결과와 검증 증거를 보존합니다.

**학습·API·Unity 데모 구현 및 통합 검증은 완료됐습니다.** 제공 범위는 교육·연구 데모이며 제조 공정 배포 승인을 의미하지 않습니다. WM의 lot 간 성능 저하, Mixed의 합성 데이터 계보 부재, PHM 예측구간의 과도한 coverage 등 확인된 한계를 보고서에 명시합니다.

**특징·연마 구간·이력 순차 개선 v4 완료 (2026-09-20):** [전체 결과와 단계별 비교](runs/phm_cmp_staged_v4/README.md). 동일한 분할에서 125/73/12/33특징, 다섯 구간 집계, 다섯 이력 방식과 조건별 평균/직전값 대체를 내부 검증으로 순차 선택했습니다. 기존 완료 이력 `robust v2` 대비 그룹 RMSE는 **4.6658 → 4.3594 (6.57% 감소)**였지만, 시간순은 **3.4309 → 4.1632 (21.34% 증가)**, 기존 Test는 **2.9915 → 3.5088 (17.29% 증가)**였습니다. 새 후보는 채택하지 않고 기존 연구 모델과 API/Unity 모델을 유지합니다. 12변수안은 계산식을 명시한 검증용 정의이며 Claude 자료의 성능 재현을 주장하지 않습니다. [고정 계획](docs/staged-improvement-v4.md), [저장 모델·예측 봉인](runs/phm_cmp_staged_v4/training_complete.json), [재검증](runs/phm_cmp_staged_v4/verification.json).

**논문 모델별 최신 비교 (2026-09-20):** [발표 성능·현재 재현·staged v4 전체 비교표](runs/phm_cmp_paper_comparison_v4/README.md). P1은 Stage A의 다섯 모델 모두 발표 RMSE보다 높고, Stage B는 다섯 중 네 모델이 낮습니다. P2 통합 MSE는 **7.07 대 7.0743**으로 가깝지만 LR 단독은 큰 격차가 남습니다. P3의 보정 RF는 **7.4 대 8.6851**, GA 보완 후 **9.0837**입니다. 미구현·별도 Test 미평가 모델도 명시했으며, 평가 조건 차이로 완전 재현이나 우월성을 주장하지 않습니다.

## 세 논문 원문과 구현 성능의 최종 비교 (2026-09-19)

**누락 절차 보완 v3 완료:** [85개 특징 선택·P2 가정 비교·실제 GA 실행 결과](runs/phm_cmp_completion_v3/README.md). P1은 1,440회 기본 모델 비교와 fold 안의 특징 선택을 구현했고 ELM Test RMSE가 A **8.9624 → 7.8971**, B **4.5035 → 4.2687**로 낮아졌습니다. P2의 일반 LR 대조군은 통합 MSE **7.0743**으로 기존과 동일했습니다. P3는 45/12개 재구성 후보의 GA를 실행했지만 같은 1,977행에서 CPP 보정 MSE **8.6851 → 9.0837**로 악화됐습니다. 원문에 전체 목록이 없는 rough 47개를 정확히 복원했다고 주장하지 않습니다. 극단값 네 개의 포함 여부도 별도로 비교했습니다. 32개 모델 파일·944개 지표를 재검증했고 이전 산출물 1,171개를 보존했습니다. 전체 테스트 148개 통과. 기존 API/Unity 모델은 유지합니다.

**후속 챔버 특징 제외 비교 완료:** [학습·검증 결과](runs/phm_cmp_secondary_ablation_v1/README.md). 125개 입력에서 후속 챔버 52개만 제외하고 같은 절차로 다시 학습했습니다. 기존 Test MSE는 **7.0743 → 7.0317**, 그룹 검증은 **36.4062 → 35.6296**으로 낮아졌지만, 시간순은 **32.4365 → 36.2000**, Validation은 **6.8277 → 6.9603**으로 악화됐습니다. 시간순의 세 조건 모두 악화돼 일괄 제외 후보를 채택하지 않고 기존 모델을 유지합니다. 21개 적합·내부 420개 분할·288개 지표를 재검증하고 이전 산출물 950개를 보존했습니다. 전체 테스트 142개를 통과했습니다.

**Train 챔버 신호 확인 완료:** [원시 로그 검사 결과·실제 신호 그림](runs/phm_cmp_chamber_audit_v1/README.md). 1,981개 wafer-stage 중 738개에서 후속 챔버와 다른 웨이퍼 주 연마의 19개 센서가 같은 시각에 연속 일치했습니다. 검사 가능한 후속 챔버 행의 37.92%이며, 이전 웨이퍼로부터의 지연 복사라는 최초 가설은 이번 기준에서 확인하지 못했습니다. 강한 일치 쌍은 모두 기존의 같은 wafer/file 그룹 안에 있습니다. 새 학습 없이 신호 기록을 점검했고 전체 테스트 135개를 통과했습니다.

**논문 재검토와 다음 실험 후보:** [원문 근거·현재 구현·검증 계획](docs/paper-guided-next-experiments.md)을 정리했습니다. 우선순위는 후속 챔버 신호의 출처 확인, 재시작·소모품 상태에 맞는 이력 선택, P1의 전체 특징 선택 과정 보완입니다. 이번 추가 문서는 연구 검토이며 새 학습 결과나 성능 개선 확인을 뜻하지 않습니다.

**후속 P2 오차 진단:** [LR 영향 분석·제한된 비교](runs/phm_cmp_lr_diagnosis_v1/README.md)를 완료했습니다. 선형 모델 단독 Test MSE는 Ridge 교체로 **351.1079 → 17.6054**가 됐지만, 통합 모델은 기존 **7.0743**, LR 제거 **7.0778**, Ridge 교체 **7.1687**로 추가 개선에 실패했습니다. 기존 모델은 유지합니다. 큰 LR 오차가 발생한 Cond1의 기존 LR 가중치는 이미 약 **5.37e-7**이었고, 상위 통합 오류 10건은 LR을 제외한 네 구성 모델이 모두 같은 방향으로 틀렸습니다. 이 표본들은 제곱오차의 **31.4%**를 차지합니다. 기존 산출물 844개를 보존하고 전체 테스트 125개를 통과했습니다.

**[최종 비교 보고서](runs/phm_cmp_final_comparison/README.md)**에 P1 5종·P2 6종·P3 2종의 원문 발표값과 저장된 재현 v2의 성능을 대조했습니다. P1은 Stage A/B별 RMSE와 20회 반복을 구분하고, P2/P3는 공식 Test MSE를 비교합니다. R²·RE·S-score의 정의 차이, 미구현 DBN/NN/전체 GA, 원문과의 조건 차이도 기록했습니다. 아래 이전 실험 소개는 이력을 보존한 내용입니다.

원문과 가장 가까운 대표 결과는 **P2 통합 모델 MSE 7.07 → 7.0743**입니다. P3 보정 RF는 **7.4 → 8.6851**, P1 ELM Stage A는 **4.795 → 8.9624**, Stage B는 **4.485 → 4.5035**입니다. P1 값은 저장된 seed 0의 RMSE이며 20회 평균과는 다릅니다. P2 LR **7.32 → 351.1079**의 큰 격차도 남아 있어 **세 논문의 완전한 성능 재현으로 결론 내리지 않습니다**.

추가 시간순 선택 v4까지 학습·평가·검증을 마쳤지만, 완료된 과거 이력 조건에서 기존 robust v2보다 그룹·시간순·기존 Test 모두 악화됐습니다. 기존 연구 모델과 API/Unity 모델은 유지합니다. [후속 실험 전체 비교](runs/phm_cmp_final_comparison/improvement_comparison.csv), [원문 대비 전체 지표](runs/phm_cmp_final_comparison/paper_metric_comparison.csv).

## 추가: 사용자 제공 논문 세 편의 PHM 재현 비교

2026-09-17에 제공된 CMP 논문 세 편을 기준으로 **13개 후보를 원래 대회 분할과 기존 wafer/file 그룹 분할에서 비교**했습니다. P1은 발표된 35개 특징·RF/GBT/ERT·CART/ELM stacking과 20회 반복, P2는 과거 11개/이웃 10개 제거율·물리 통계·20회 Monte Carlo CV·오차 기반 가중식, P3는 발표된 최종 특징 목록과 RF/CPP 잔차 보정을 구현했습니다. 최종 연구 후보는 그룹 분할의 Validation MSE로 선택한 **P2_LR**입니다(Validation MSE 33.3632, Test MSE 21.7463). 원래 대회 분할의 선정 모델은 **P3_RF_CPP**입니다(Validation MSE 7.8327, Test MSE 8.6851). 분할에 따라 순위가 달라 보편적인 우월성을 주장하지 않습니다.

**명시된 조건을 구현하고 미기재 조건을 공개한 부분 재현입니다.** 원문에 없는 ELM/SVR 설정, CV 분할 비율, polishing phase 규칙은 가정으로 기록했고, P3의 GA 탐색은 전체 후보·설정 부재로 재현하지 않았습니다. 이전 Test를 재사용했으므로 새 독립 검증이라고 부르지 않습니다. 기존 API/Unity의 모델은 자동 교체하지 않았습니다.

- [논문별 결과·한계](runs/phm_cmp_papers_v1/REPORT.md)
- [원문 페이지·표와 구현 조건 대응](docs/paper-reproduction.md)
- [논문 발표 지표와 이번 실행값 비교](runs/phm_cmp_papers_v1/paper_comparison.csv)
- [35개/125개/최종 특징 번호 대응표](runs/phm_cmp_papers_v1/feature_catalog.csv)
- [선정 모델과 근거](runs/phm_cmp_papers_v1/selection.json), [실제 모델 파일 목록](runs/phm_cmp_papers_v1/final_candidate.json)

각 논문을 따로 실행하는 **[baseline 사용 안내](baselines/README.md)**도 제공합니다. [P1 5종](baselines/p1/README.md), [P2 6종](baselines/p2/README.md), [P3 2종](baselines/p3/README.md)의 설정·학습 모델·개별 결과를 연결하고 `python -m cmp_ml.baselines train/evaluate/verify/predict`로 선택 실행합니다. 논문별 결과는 기존 학습 모델을 실제 재로딩해 재평가한 것이며, 이를 새로운 학습이나 독립 Test로 표시하지 않습니다.

**원문 조건 차이 검증 v2:** 원문을 다시 확인하고 P1의 스태킹 해석·meta 설정, P2의 이상치·이웃·lag·OLS 계산, P3의 연마 구간·CPP·forest 설정을 새 실험으로 비교했습니다. 후보와 코드를 먼저 고정하고 Validation으로 선택한 뒤 같은 Test에서 비교했습니다. [v2 결과](runs/phm_cmp_reconstruction_v2/REPORT.md), [가정·대조군·실행법](docs/paper-reconstruction-v2.md), [모든 검증 후보](runs/phm_cmp_reconstruction_v2/validation_trials.csv), [선정 모델 파일·해시](runs/phm_cmp_reconstruction_v2/training_complete.json)를 확인하세요. 기존 실행은 보존하며, 이 실험도 이미 확인한 Test를 사용하는 부분 재현입니다.

## P2 제안 모델 개선 실험

논문 baseline을 고정한 상태에서 **Bagging/SVR 튜닝, Ridge 대체, 공정·이력 특징, OOF 가중 결합**을 새 실험으로 비교했습니다. 원래 Train 1,977건의 wafer/file 연결 그룹을 나눠 바깥 5fold·안쪽 3fold로 평가하고, 과거 1,551건 → 이후 166건의 시간순 진단도 수행했습니다. 기존 방식의 이웃 참조와 완료된 과거 공정만 참조하는 방식을 분리해 보고합니다. 최종 설정은 Train 안에서 정하며, 이전 공식 Validation/Test 점수는 선택이 끝난 뒤 참고용으로 산출합니다.

[개선 결과와 해석](runs/phm_cmp_improvement_v1/README.md), [사전 고정한 실험 계획](docs/p2-improvement-v1.md), [전체 지표](runs/phm_cmp_improvement_v1/metrics.csv), [조건별 최종 모델](runs/phm_cmp_improvement_v1/training_complete.json), [검증 증거](runs/phm_cmp_improvement_v1/independent_verification.json)를 확인하세요. 이 결과는 제안 모델 연구이며 논문 성능의 완전 재현이나 새 독립 Test가 아닙니다. API/Unity 모델은 자동 교체하지 않았습니다.

## P2 구간 정제와 입력 보호 후속 실험

이전 개선 실험에서 발생한 큰 음수 예측을 추적해, 같은 웨이퍼 ID 아래 반복된 활성·대기 구간과 보조 공정 기록 누락을 확인했습니다. **기록 공백을 제외한 집계, 대표 활성 구간 집계, 학습 fold에서 정한 입력 범위·결측 처리, Bagging 대체 예측, 선형 가중치 상한**을 고정한 후 같은 그룹·시간순 분할에서 비교했습니다. 문제가 된 평가 표본도 그대로 유지합니다.

완료된 과거 공정 이력만 쓰는 조건에서 기존 안정 대조군 대비 MSE가 그룹 검증 **22.4289 → 21.7694**, 시간순 검증 **12.4201 → 11.7714**, 기존 Test **9.3458 → 8.9491**로 낮아졌습니다. 다만 재표집 구간이 개선 확정을 뒷받침하지 않으며, 논문 비교용 이력 조건에서는 기존 P2의 Test **7.0743**이 새 절차 **7.2980**보다 좋았습니다.

[구간 정제·입력 보호 결과](runs/phm_cmp_robust_v2/README.md), [사전 계획](docs/p2-robust-v2.md), [원시 기록 진단](runs/phm_cmp_robust_v2/raw_failure_audit.json), [전체 지표](runs/phm_cmp_robust_v2/metrics.csv), [검증 증거](runs/phm_cmp_robust_v2/independent_verification.json)를 확인하세요. 대표 구간과 실측 제거율의 대응은 확인되지 않은 가정이며, 같은 데이터의 후속 개발 결과입니다. 기존 baseline과 API/Unity 모델은 보존했습니다.

## P2 다중 구간·CatBoost 직접/잔차 비교

상위 오차 99건의 원본 제거율과 준비된 타깃이 모두 일치함을 확인한 뒤, **기본 125개 특징과 다중 구간·품질·이력 요약을 결합한 401개 특징**으로 CatBoost 직접 예측과 이력 기준값의 잔차 보정을 비교했습니다. 학습용 이력은 웨이퍼/파일 그룹 교차 적합으로 만들고, 동일한 바깥 그룹·시간순 분할에서 기존 robust v2 모델과 비교합니다.

과거 이력 조건의 그룹 검증 MSE는 **21.7694 → 18.6431**로 줄었지만, 시간순은 **11.7714 → 14.3296**, 기존 Test는 **8.9491 → 11.3107**로 악화됐습니다. **이번 후보로 기존 모델을 교체하지 않습니다.** Cond2의 그룹 개선이 이후 시간에 이어지지 않았고, 잔차 보정과 특징 추가도 일관된 우위를 보이지 않았습니다.

[v3 결과와 해석](runs/phm_cmp_boosted_v3/README.md), [학습 전 고정 계획](docs/p2-boosted-v3.md), [99건 원시 기록 점검](runs/phm_cmp_boosted_v3/tail_audit.csv), [전체 지표](runs/phm_cmp_boosted_v3/metrics.csv), [검증 증거](runs/phm_cmp_boosted_v3/independent_verification.json)를 확인하세요. 기존 데이터를 재사용한 제안 모델 연구이며 논문 성능의 완전 재현이나 새 독립 검증이 아닙니다.

## P2 시간순 내부 선택 최종 실험

시간 경계를 넘는 웨이퍼/파일 그룹을 제외한 59개 유효 검증 창으로 CatBoost 후보와 기존 robust 절차를 비교했습니다. 21개 부모 학습 분할마다 시간순 검증 MSE로 선택한 결과, 기존 robust v2 대비 MSE가 그룹 **21.7694 → 24.4634**, 시간순 **11.7714 → 14.6734**, 기존 Test **8.9491 → 13.8081**로 높아졌습니다. **추가 오차 감소에 성공하지 못했고 이 후보로 모델을 교체하지 않습니다.**

[v4 결과·한계](runs/phm_cmp_temporal_v4/README.md), [학습 전 계획](docs/p2-temporal-v4.md), [시간순 분할 크기](runs/phm_cmp_temporal_v4/rolling_coverage.csv), [독립 재계산·모델 검증](runs/phm_cmp_temporal_v4/independent_verification.json). 이전 산출물 741개를 보존했고 전체 테스트 119개가 통과했습니다. 계획한 후속 개발 실험은 여기서 마치며, 이미 확인한 Test를 새로운 독립 검증으로 표시하지 않습니다.

## 데모 실행과 전체 결과

이 프로젝트는 `ChungA1010/SolvingProblem`의 **`feat/cmp-virtual-lab` 브랜치**에 있습니다. 새 PC에서는 이 브랜치를 내려받고 Python 3.12를 설치합니다. Windows 실행 파일은 아직 이 저장소에 별도로 게시하지 않았습니다. 포함된 Unity 프로젝트를 빌드한 뒤 `tools/start-demo.ps1 -Setup`으로 환경을 준비합니다. 설치를 마친 PC에서는 `start-demo.cmd`를 실행합니다. **[설치·실행·API 사용 안내](docs/run-demo.md)**를 참고하세요. API만 사용할 때는 Unity 빌드 없이 `tools/start-demo.ps1 -Setup -ApiOnly`를 실행할 수 있습니다.

```powershell
git clone --branch feat/cmp-virtual-lab --single-branch https://github.com/ChungA1010/SolvingProblem.git
cd SolvingProblem
```

| 작업 | 완료 결과 | 보고서 |
|---|---|---|
| PHM CMP | Stage별 13종, 총 26개 학습·추가 검증 | [기존 평가](runs/phm_cmp_v1/REPORT.md), [외부 분할](runs/phm_cmp_external_v1/REPORT.md) |
| WM-811K | Test 118,581개, macro F1 **0.7204**, 정확도 **94.93%** | [분류 보고서](runs/wm811k_v1/REPORT.md) |
| MixedWM38 | Test 7,582개, macro F1 **0.9902**, 조합 일치율 **97.94%** | [복합 결함 보고서](runs/mixedwm38_v1/REPORT.md) |
| 서비스 | 원시 시계열·시나리오·웨이퍼 추론, OOD 차단, 실험 저장·조회·내보내기 | [운영 검증](runs/service_v1/REPORT.md) |
| Unity | 전용 프로젝트·Windows 빌드·실제 HTTP 통합 검사 | [프로젝트](unity/CmpDemo), [통합 검사](runs/service_v1/smoke.json) |

![Unity 제거율 실험 화면](runs/service_v1/cmp-demo.png)

학습과 평가에 사용하지 않은 사용자 조작용 합성 맵 편집기를 포함합니다. 실제 데이터는 API로 넣을 수 있습니다. MRR 모델과 웨이퍼 분류 모델 사이에 인과 연결을 학습한 것은 아닙니다. API는 `127.0.0.1:8765`의 로컬 서비스이며 외부 공개 배포를 설정하지 않았습니다.

분류 학습 재현 명령은 아래와 같습니다. 새 디렉터리에서 시작해도 이미 공개된 Test에 맞춰 튜닝하면 새 독립 평가가 되지는 않습니다. 게시된 run은 덮어쓰지 않습니다.

```bash
python tools/fetch_wafer_data.py wm811k
python tools/fetch_wafer_data.py mixedwm38
python -m cmp_ml.wafer_data wm811k --run-dir runs/my_wm
python -m cmp_ml.wafer_train --run-dir runs/my_wm --device cuda
python -m cmp_ml.wafer_verify --run-dir runs/my_wm
python -m cmp_ml.wafer_report --run-dir runs/my_wm
# MixedWM38도 dataset=mixedwm38, 별도 run 경로로 같은 순서 실행
```

분류는 PyTorch를 추가로 사용합니다. CPU 서비스 설치는 `requirements-service.lock.txt`, GPU 학습 설치는 공식 PyTorch cu128 인덱스를 사용합니다. 저장된 CNN 가중치는 `weights_only=True`로 읽으며 API는 업로드된 pickle/joblib을 실행하지 않습니다.

## 결과 보기

- [실험 보고서](runs/phm_cmp_v1/REPORT.md)
- [선정 모델 요약](runs/phm_cmp_v1/selected_summary.csv)
- [전체 모델 비교표](runs/phm_cmp_v1/model_comparison.csv)
- [학습 데이터 검사](runs/phm_cmp_v1/data_audit.json)
- [고정 분할 목록](runs/phm_cmp_v1/split_manifest.csv)
- [선정 모델·모델 해시](runs/phm_cmp_v1/selection.json)
- [저장 모델 재현 검증](runs/phm_cmp_v1/verification.json)
- [학습된 모델 26개](runs/phm_cmp_v1/models)
- [Stage B 학습 데이터 중첩 교차검증](runs/phm_cmp_stage_b_stability_v1/REPORT.md)
- [이전에 사용하지 않은 PHM 분할 평가](runs/phm_cmp_external_v1/REPORT.md)

보고서의 선정 모델은 **Validation MAE**로 정했습니다. Test 결과를 본 뒤 모델이나 설정을 다시 선택하지 않습니다. 모든 모델의 MAE·RMSE·R², Chamber route별·그룹별 평가, 예측구간 실측 coverage를 남깁니다.

| Stage | 검증에서 선정한 모델 | Test MAE | Test RMSE | Test R² |
|---|---|---:|---:|---:|
| A | CatBoost | 2.8164 | 3.6262 | 0.9888 |
| B | Physics+CatBoost | 4.6455 | 5.6180 | 0.1774 |

**결과 해석:** 극단 제거율 4건이 모두 Train에 배치되어 이번 Test는 극단값 예측 성능을 검증하지 않습니다. Stage A의 평균 기준선은 이 값들의 영향을 크게 받습니다. Stage B는 Test에서 RandomForest 등 단독 ML이 검증 선정 Hybrid보다 낮은 오차를 냈으며, 이번 결과로 Hybrid 우월성을 주장하지 않습니다. 보정 그룹은 A 1개·B 2개로 적고, A의 예측구간 coverage 96.55%는 명세의 85–95% 범위를 벗어납니다. 다음 개선 실험에는 새 평가 설계가 필요합니다.

## Stage B 추가 안정성 검증

기존 Stage B **Train 489개 표본·31개 연결 그룹** 안에서 바깥 5개 구간, 안쪽 3개 구간의 중첩 그룹 교차검증을 완료했습니다. 8개 모델군·25개 설정 후보를 비교하며, 각 바깥 구간의 모델과 설정은 해당 구간을 제외한 내부 검증으로만 골랐습니다. 결합 모델의 잔차도 각 학습 구간 안에서 별도로 그룹 교차검증해 만들었습니다.

내부 검증으로 모델을 선택하는 절차의 **OOF MAE는 3.5636, RMSE는 4.4774, R²는 0.7182**입니다. 선택 빈도는 XGBoost 2회·CatBoost 2회·RandomForest 1회였습니다. 단독 ML 4종의 MAE는 3.3887–3.4123으로 가까웠고, 결합 모델은 4.6515–4.8101로 더 컸습니다. 이번 설정 범위에서는 결합 모델의 이점을 확인하지 못했습니다. 후보 적합 375회와 바깥 모델 적합 40회를 수행했고, 저장 체크포인트 5개 및 기존 v1 파일 보존 검증을 통과했습니다.

이 결과는 v1 결과를 본 뒤 시작한 **개발 데이터 안정성 진단**입니다. v1 Validation·Calibration·Test는 적합·선택·점수 계산에 사용하지 않고, 기존 v1 모델·평가 파일을 유지합니다. 새로운 독립 Test 성능이나 배포 모델의 성능 개선을 뜻하지 않습니다. [보고서](runs/phm_cmp_stage_b_stability_v1/REPORT.md), [전체 점수](runs/phm_cmp_stage_b_stability_v1/summary.csv), [분할·누수 검사](runs/phm_cmp_stage_b_stability_v1/partition_audit.json), [모델 선택과 실행 완료 검증](runs/phm_cmp_stage_b_stability_v1/completion.json)을 확인하세요.

```bash
python -m cmp_ml.cli stability --source-run runs/phm_cmp_v1 --output-dir runs/my_stage_b_stability --threads 4
python -m cmp_ml.stability_report --run-dir runs/my_stage_b_stability
```

실행에는 원본으로 준비한 로컬 `runs/phm_cmp_v1/features.csv.gz`가 필요합니다. 완료된 출력 폴더는 덮어쓰지 않습니다. 추가 결과의 모델 체크포인트 5개는 바깥 구간별 검증용이며 배포 모델이 아닙니다.

## 이전에 사용하지 않은 PHM 분할 평가

PHM 2016의 별도 test·validation 시계열 370개와 정답 848개를 공개 보관본에서 확보했습니다. 기존 데이터의 웨이퍼·파일 연결 그룹과 겹치는 표본을 제외하고 **test 121개, validation 140개**를 평가했습니다. 보관본의 학습 파일 186개는 기존 파일과 바이트 단위로 일치하며, 다운로드 버전과 해시를 기록했습니다.

| 새 평가 구분 | Stage | 기존 선정 모델 | 평가 표본 | MAE | RMSE | R² |
|---|---|---|---:|---:|---:|---:|
| test | A | CatBoost | 89 | 2.3131 | 3.0954 | 0.9940 |
| test | B | Physics+CatBoost | 32 | 2.7250 | 3.3803 | 0.8955 |
| validation | A | CatBoost | 72 | 2.5815 | 3.5518 | 0.9914 |
| validation | B | Physics+CatBoost | 68 | 3.0103 | 3.7650 | 0.8168 |

이 점수는 **중복을 제외한 부분집합**의 결과입니다. 모델·예측·제외 기준을 정답 조회 전에 고정했고, 기존 모델을 재학습하거나 새 점수로 다시 선정하지 않았습니다. 같은 2016 데이터의 수집 시기가 겹치는 평가이므로 새 공장이나 미래 생산 환경을 검증한 것은 아닙니다. 기존 Test 점수와의 차이를 학습에 의한 성능 개선으로 해석하지 마세요. [전체 비교·제외 내역·출처·한계](runs/phm_cmp_external_v1/REPORT.md)를 확인하세요.

재현은 아래 순서로 진행합니다. `--original-root`에는 기존 원본 CMP1 폴더를 지정하고, 출력 경로는 비어 있어야 합니다. 원본과 특징표는 `data/` 또는 Git에서 제외되는 경로에 둡니다. 정답 다운로드는 예측 고정 이후에만 허용합니다.

```bash
python -m cmp_ml.external freeze --source-run runs/phm_cmp_v1 --run-dir runs/my_external
python tools/fetch_phm_external.py index --data-dir data/phm2016_external --run-dir runs/my_external --original-root /path/to/CMP1
python tools/fetch_phm_external.py traces --data-dir data/phm2016_external --run-dir runs/my_external
python -m cmp_ml.external predict --source-run runs/phm_cmp_v1 --data-dir data/phm2016_external --run-dir runs/my_external
python tools/fetch_phm_external.py labels --data-dir data/phm2016_external --run-dir runs/my_external
python -m cmp_ml.external score --source-run runs/phm_cmp_v1 --data-dir data/phm2016_external --run-dir runs/my_external
python -m cmp_ml.external_verify --source-run runs/phm_cmp_v1 --run-dir runs/my_external
python -m cmp_ml.external_report --run-dir runs/my_external
```

## 모델

| 모델군 | 비교 모델 |
|---|---|
| 평균 기준선 | GlobalMean, StageMean |
| 선형 | Ridge, PLS |
| 기존 비교 모델 | KNN, SVR, RandomForest |
| 물리 관계 참고 모델 | PrestonInspired |
| 부스팅 | CatBoost, XGBoost, LightGBM |
| 결합 | Physics+CatBoost, Physics+LightGBM |

GlobalMean은 전체 Train의 평균이며 StageMean은 해당 Stage Train의 평균입니다. 나머지 모델은 Stage별로 독립 학습합니다. 작은 고정 탐색 범위를 쓰는 첫 실험이며, 모델군마다 탐색 횟수가 같거나 최적 성능을 보장하는 비교는 아닙니다. [탐색 결과](runs/phm_cmp_v1/candidate_trials.json)와 [선정 설정](runs/phm_cmp_v1/selected_hyperparameters.json)을 함께 확인하세요.

## 데이터와 누수 방지

입력 디렉터리 구조:

```text
CMP1/
  CMP-training-removalrate.csv
  CMP-data/
    training/
      CMP-training-000.csv
      ...
      CMP-training-184.csv
```

- 원본 시계열 185개 파일, 672,744행, 25개 컬럼과 정답 1,981건을 검사합니다.
- 원본 CSV는 수정하지 않습니다. 파생 데이터에서만 정확히 동일한 측정 행을 제거하며, 빈 파일·중복 시각·파일 간 표본 분산을 기록합니다.
- `(WAFER_ID, STAGE)`를 최종 표본 키로 사용합니다. 같은 키가 여러 파일에 있으면 장비 ID와 시간 범위를 검사하고, 출처 파일 목록을 보존합니다.
- 같은 웨이퍼의 A·B 기록 및 해당 웨이퍼들이 공유하는 파일을 전이적으로 묶습니다. **웨이퍼·파일·연결 그룹이 split 사이에 겹치지 않습니다.**
- 목표 비율은 Train 60% / Validation 15% / Calibration 10% / Test 15%입니다. seed 20260903으로 500개 그룹 배치 후보를 비교하며 제거율 값은 보지 않습니다. Stage 비율 오차는 5 percentage point 이내, 보정 표본은 Stage별 80건 이상입니다.
- 이는 그룹을 분리한 무작위 holdout입니다. 미래 생산 시점, 새로운 장비 또는 새로운 공정의 성능을 검증한 시간순 테스트는 아닙니다.
- 식별자·파일명·절대 시각·정답은 예측 특징에서 제외합니다. 시간은 표본 내부 경과량과 특징 계산에만 사용합니다.
- 각 센서의 평균·표준편차·극값·처음/끝·범위·기울기·AUC·0 비율과 Chamber별 특징을 만듭니다. 동일 시각의 센서는 평균, 상태는 안정 정렬 후 마지막 값을 사용합니다.
- 60 source timestamp units를 넘는 공백은 AUC/관측시간에 포함하지 않습니다. 공백 수와 전체 경과시간은 별도 특징입니다. 실제 초·압력·유량·회전·MRR 단위를 임의로 붙이지 않습니다.
- 특징 스키마·결측 대체값·상수 제거·정규화는 Train에서만 적합합니다. Train에 없던 Chamber는 오류로 처리합니다.
- 알려진 극단 제거율 4건을 Train이나 주 평가에서 삭제하지 않습니다. 별도 민감도 표는 진단용이며 주 성능을 대체하지 않습니다.

[v0.4.0 명세와 실제 데이터의 조정 사항](docs/protocol-decisions.md)을 참고하세요.

## 실행

Python **3.12**를 사용합니다. 아래 명령은 저장소 최상위에서 실행합니다. 운영체제에 맞게 가상환경을 활성화하세요.

```bash
python -m venv .venv
# Windows PowerShell: .venv/Scripts/Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.lock.txt
python -m pip install -e . --no-deps
python -m pytest -q
```

데이터는 사용자가 적법하게 확보한 원본을 로컬에 둡니다. 원본 데이터와 파생 전체 특징표는 Git에 포함하지 않습니다. [PHM 공식 페이지](https://phmsociety.org/conference/annual-conference-of-the-phm-society/annual-conference-of-the-prognostics-and-health-management-society-2016/phm-data-challenge-4/)를 출처로 사용하며, 포함된 파일 해시로 사용 데이터 버전을 확인할 수 있습니다.

```bash
python -m cmp_ml.cli prepare --data-root /path/to/CMP1 --run-dir runs/my_run
python -m cmp_ml.cli train --run-dir runs/my_run --threads 4
python -m cmp_ml.cli evaluate --run-dir runs/my_run
python -m cmp_ml.cli verify --run-dir runs/my_run
python -m cmp_ml.cli report --run-dir runs/my_run
```

`prepare`는 기존 분할을 덮어쓰지 않으며, `train`은 모델 선정이 끝난 실행을 덮어쓰지 않습니다. `evaluate`는 실행 시작 전에 봉인 파일을 기록하고, 같은 실행의 테스트 재평가를 차단합니다. 중단된 평가도 봉인 상태로 남습니다. 이를 삭제해 재튜닝하지 마세요. 새로운 연구 실험은 새 holdout이나 nested group evaluation을 설계해야 하며, 단순히 새 폴더 이름을 사용하는 것으로 평가 독립성이 회복되지는 않습니다.

게시된 v1은 이미 평가가 완료된 실행입니다. 원본으로 동일 분할을 다시 만드는 재현 실험은 가능하지만, 같은 Test에 대한 추가 튜닝 결과를 새로운 독립 평가로 보고하면 안 됩니다. 저장된 모델만 이용할 경우 보고서·예측 CSV를 그대로 열어볼 수 있습니다.

## 모델 불러오기

학습 환경 버전을 맞춘 뒤 이 저장소에서 생성한 모델만 읽습니다. 입력은 `prepare`가 만든 wafer-stage 특징 행입니다. Raw 센서 1행을 직접 입력하는 API는 아닙니다.

```python
from pathlib import Path
import joblib
import pandas as pd

run = Path("runs/phm_cmp_v1")
frame = pd.read_csv(run / "features.csv.gz")  # 원본 데이터로 prepare한 로컬 파일
bundle = joblib.load(run / "models" / "A_StageMean.joblib")
samples = frame[frame.STAGE.eq("A")].head(3)
prediction, lower, upper = bundle.predict_interval(samples)
```

## 해석 범위

- PrestonInspired는 wafer-load 압력·회전·슬러리·누적 사용량의 **데이터셋 지수**에 적합한 경험적 모델입니다. PRESSURIZED_CHAMBER_PRESSURE를 실제 웨이퍼 접촉 압력으로 취급하지 않습니다.
- 회전의 기하·실제 속도·물리 단위가 없으므로 진짜 상대속도나 Preston 계수를 추정했다고 주장하지 않습니다. Slurry A/B/C는 별도 항으로 유지합니다.
- Hybrid의 잔차 타깃은 Train 내부의 그룹별 out-of-fold 물리 예측으로 만듭니다. 최종 물리 모델은 전체 Train으로 적합합니다.
- 90% 예측구간은 별도 Calibration 표본의 잔차 순위로 만듭니다. 그룹 내부 상관 때문에 표본 교환가능성을 가정한 공식적인 coverage 보장은 없으며, 실제 Test coverage와 구간 폭을 보고합니다.
- 음수 예측은 주 점수 계산에서 몰래 0으로 바꾸지 않고 개수를 보고합니다. 현재 결과는 모델 비교용이며 UI 입력 반응·OOD·모든 릴리스 조건을 검증한 배포 승인이 아닙니다.
- WM-811K·MixedWM38과 PHM을 동일 웨이퍼로 연결한 근거가 없으므로 공정 조건에서 결함맵을 생성·예측하는 모델은 포함하지 않습니다.
