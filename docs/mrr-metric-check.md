# 측정값을 언제 알 수 있는지에 따른 MRR 오차

**즉시 공개에서는 잔차 보정, 후속 5건이 끝난 뒤에는 이동평균, 갱신이 없으면 기존 RF의 오차가 가장 작았다.** A456과 B456의 과거 공정 기록 1,286건을 같은 조건에서 비교했다. [오차 비교 화면](reports/mrr-comparison.html)을 내려받아 브라우저에서 열면 공개 시점과 평균 기준을 바꿔 볼 수 있다.

## 재현

저장소 루트에서 Python 3.12로 실행한다. 추가 패키지, 원본 웨이퍼 데이터, 모델 파일이 필요 없다.

```sh
python3 tools/verify_mrr_comparison.py
python3 -m unittest discover -s tests -p 'test_mrr_comparison.py'
```

검증기는 [구간별 표](../runs/phm_cmp_team_comparison_v1/metrics.csv)에서 `sensor_all`을 읽고 [요약 표](../runs/phm_cmp_team_comparison_v1/summary.csv), 아래 9행과 화면용 수치를 대조한다. 희소 체크아웃에서 표가 없으면 같은 커밋의 파일을 `git show`로 읽는다. 이때 최초 한 번은 네트워크가 필요할 수 있다. 정상 실행은 표 아래 `OK`를 출력한다. 누락, 중복, 잘못된 표본 수나 값, 반올림 결과 차이가 있으면 실패한다.

## 계산과 결과

- MRR은 단위 시간당 제거량이다. 평균 절대 오차(MAE)는 관측값과 추정값 차이의 절댓값을 평균한 값으로, 원자료 MRR과 단위가 같다. 작은 값이 관측값에 가깝다.
- 시간순 평가 구간(fold) 2·3·4·5의 표본 수는 차례로 314·313·332·327건이다. 각 조합에 네 구간이 한 번씩 있어야 한다.
- 구간 평균은 네 MAE를 더해 4로 나눈다. 전체 평균은 각 구간 MAE에 표본 수를 곱해 더하고 1,286으로 나눈다. 각 기록에 같은 비중을 주는 방식이다. 원본 정밀도로 계산한 뒤 마지막에 반올림한다.

| 공개 조건 | 모델 | 구간 평균 MAE | 전체 평균 MAE |
| --- | --- | ---: | ---: |
| online | legacy_primary73_rf | 4.0774 | 4.0520 |
| online | ewma | 2.9636 | 2.9661 |
| online | new_state_residual_rf | 2.9339 | 2.9340 |
| delay5 | legacy_primary73_rf | 4.8620 | 4.8400 |
| delay5 | ewma | 3.8991 | 3.9016 |
| delay5 | new_state_residual_rf | 4.1649 | 4.1614 |
| frozen | legacy_primary73_rf | 5.4578 | 5.4268 |
| frozen | ewma | 7.6784 | 7.6818 |
| frozen | new_state_residual_rf | 7.7026 | 7.7004 |

9개 조합의 MAE 18개 모두 소수점 넷째 자리까지 일치했다. 검증 범위는 저장된 구간 지표의 재집계다. 개별 예측이나 학습 모델은 재생성하지 않았다.

## 해석 범위

- `online`은 앞선 공정이 끝나자마자 측정값을 공개한다. `delay5`는 기록상 후속 5건이 더 끝난 뒤 공개한다. 측정 주기를 5장으로 바꾸는 실험과 구분한다. `frozen`은 평가 중 새 정답을 이력에 넣지 않는다.
- `legacy_primary73_rf`는 기존 73개 특징을 쓰는 랜덤 포레스트로 교육용 입력 제한이 적용되지 않았다. `ewma`는 지수 가중 이동평균이다. `new_state_residual_rf`는 이 평균에 랜덤 포레스트가 예측한 잔차를 더한다.
- 각 공정의 시작 시점에 이용 가능한 이력을 쓰고, 센서 요약은 종료 후 얻는다. 공개 시점은 가정이다. 평가 중 모델은 재학습하지 않는다. 이 결과로 투입 전 성능이나 장비 설정 변경 효과를 판단하지 않는다.

[평가 규칙](team-comparison-protocol.md) · [실험 기록](../runs/phm_cmp_team_comparison_v1/README.md) · [측정 주기 실험과의 차이](reports/mrr.md)
