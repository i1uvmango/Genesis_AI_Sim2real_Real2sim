# STORM for Map Building: From Waymo Weights to Alpamayo Fine-tune and Unseen Drives

> 장면마다 최적화하지 않고 사진을 한 번 통과시켜 맵을 얻는 STORM 을 찾았고, 공개 Waymo 가중치로는 맵에 필요한 측면·뒤쪽 시점이 부족해 알파마요 데이터로 fine-tune 했고, 학습에 안 쓴 환경(알파마요 다른 장면, ADI 골목)에서 추론해 주행 영상으로 확인한 기록

## 용어

| 용어 | 설명 |
|---|---|
| STORM | feed-forward 3DGS 모델 (ICLR 2025). 2초 구간의 사진 20장(4개 시각, 카메라 5대)을 한 번 통과시켜 화소마다 Gaussian 하나와 속도(flow)를 냄 |
| feed-forward | 장면마다 최적화하지 않고, 미리 학습한 신경망을 한 번 통과시켜 장면을 얻는 방식 |
| Waymo 가중치 | 공개 STORM-B/8 가중치. Waymo 정면 쪽 카메라 3대로 학습 |
| 1차 fine-tune | 11/27~28 학습. 알파마요 clip 50개, 마스크 없음 |
| 2차 fine-tune = finetuning (ours) | 11/29 학습. clip 229개, 렌즈 밖·차체·하늘 마스크, 뒤쪽 카메라 렌즈 중심 crop. 이 문서의 최종 모델. 영상 캡션에서는 finetuning (ours) |
| FF 시간 | STORM 을 한 번 통과시키는 시간 (2초 구간 하나, 사진 20장). 영상 캡션 옆 빨간 글씨 |
| clip | 알파마요(NVIDIA PhysicalAI-AV) 데이터의 20초 주행 단위. 장소·시간·차량이 서로 다름 |
| 학습 안 한 환경 | 알파마요 058, 평가 clip 33a03a15(시내 거리, 흐림)·ae590fb9(나무 많은 주택가, 역광)·58034bc0(상가 거리, 맑음), 그리고 다른 데이터셋인 ADI 골목 |
| 입력 마스크 | 입력 화소 중 렌즈 밖, 자기 차 차체, 하늘(시험에서는 동적 객체도)에서 나온 Gaussian 의 불투명도를 0으로 만드는 처리 |
| 구간 합치기 (Gaussian merge) | 0.5초(ADI 1초)마다 시작하는 2초 구간들의 Gaussian 을 한 좌표계로 옮겨 불투명도 가중치로 섞어 렌더하는 방식 |
| 평가 PSNR | 평가 clip 6개에서 렌즈 안, 차체 아님, 하늘 아님 화소만 채점한 PSNR (240×160 입력 화각) |
| 주행 PSNR | 90° 화면(720×270)에서 하늘·차체를 뺀 화소의 PSNR. 알파마요는 입력이 아닌 160장, ADI 는 전체 178장 평균 |
| AbsRel | 정면 렌더 깊이와 LiDAR 깊이의 상대 오차. 낮을수록 좋음 |
| Difix3D+ | 렌더 결과를 diffusion 모델(nvidia/difix_ref)로 한 번 더 고치는 후처리. 참조 사진 필요. 이번 비교에서만 사용 |

## 요약

**결과**

- STORM 은 20초 주행 하나를 약 10초에 맵으로 만듦 (구간당 78 ms, 렌더 장당 3~4 ms, RTX 4090 실측)
- Waymo 가중치는 정면 위주라 뒤쪽 카메라 PSNR 13.65~15.44 — 맵에 필요한 측면·뒤쪽이 안 됨
- 알파마요로 2단계 fine-tune → 평가 PSNR **17.16(Waymo) → 22.01(1차) → 23.01(2차)**, 뒤쪽 카메라 21.78~23.33
- 학습 안 한 장면 5개(알파마요 4, ADI 1) 주행 PSNR 이 Waymo 공개 가중치보다 모두 **+1.9~4.2 dB** 높음. 시내 거리 정면 **17.00(Waymo) → 19.69(1차) → 21.21(ours)**
- FF 는 구간당 74 ms 로 Waymo 와 같음. Difix3D+ 는 화면 한 장당 292~300 ms 추가
- 다른 데이터셋 ADI 골목에서도 주행 PSNR **16.69 → 17.13**. 건물 사이 하늘이 하얀 Gaussian 덩어리에서 파란 하늘로 바뀜
- 자기 차 보닛과 렌즈 밖 검은 덩어리가 맵에서 사라짐. 하늘은 Gaussian 없이 비우고 파란 그라데이션으로 채움

**미해결**

- 구간 합치기에서 가까운 주차 차·건물이 두 겹으로 보임 — 구간마다 추정 깊이가 다른 것으로 추정됨
- 측면과 뒤쪽 입력 사이 약 26° 는 어떤 입력에도 없음
- 움직이는 차가 반투명하게 번짐. 동적 객체 입력 마스크로 재학습 없이 빠지는 것을 확인했고, 차가 가렸던 한 번도 안 보인 바닥은 채워야 함 (6절)
- Difix3D+ 의 hallucination

**판단 필요**

- 맵 만들 때 주차된 차도 뺄지 (6절)
- 두 겹 문제 해결 순서 (5절)

## 1. STORM 을 찾음 — 사진 한 번 통과로 맵

| 항목 | 장면별 3DGS (지금까지) | STORM |
|---|---|---|
| 방식 | 장면마다 Gaussian 을 직접 최적화 | 학습된 신경망을 한 번 통과 |
| 058 한 장면 | 1.76 h 학습 (v4 맵) | 구간 36개 × 78 ms ≈ 3 s |
| 출력 | 정적 Gaussian | 화소마다 Gaussian + 속도(flow), 하늘 토큰, 노출 보정 |
| 단위 | 장면 전체 | 2초 구간 (사진 20장) |

**장면별 학습 없이 수 초 안에 맵을 얻을 수 있다는 점이 핵심**

* 품질은 장면별 3DGS 보다 낮음 (11/28 문서: 058 PSNR 21.85 대 22.56)
* 11/27 에 STORM 결과를 장면별 학습의 시작점으로 쓰면 LiDAR 시작보다 나았음 (22.30 대 22.19)

## 2. Waymo 가중치로는 맵에 필요한 시점이 부족함

| 058 (Waymo 가중치) | 뒤왼쪽 | 왼쪽 | 정면 | 오른쪽 | 뒤오른쪽 |
|---|---|---|---|---|---|
| PSNR | 15.44 | 17.92 | 19.37 | 15.91 | **13.65** |

**정면만 쓸 만하고 측면·뒤쪽은 무너짐**

* Waymo 가중치는 정면 쪽 3대로만 학습 — 맵은 사방이 필요하고 시뮬레이터 차가 어느 방향을 봐도 장면이 있어야 함
* 깊이도 실제보다 약 1.7배 멀게 봄 (AbsRel 0.73)

![](../../res_wjdaksry/1128/storm5cam_ft_compare_058.mp4)

https://github.com/user-attachments/assets/e691cdae-7a02-47f3-8497-39bf38e80ca3

* 11/28 영상. 위부터 실제 사진 / Waymo 가중치 / 1차 fine-tune / 깊이 두 줄. 열은 뒤왼쪽, 왼쪽, 정면, 오른쪽, 뒤오른쪽

## 3. 알파마요 데이터로 fine-tune

### 3.1 1차 (11/27~28, clip 50개) — 사방은 되었지만 데이터 준비에서 놓친 것이 나옴

| 문제 | 원인 | 2차에서 바꾼 것 |
|---|---|---|
| 뒤쪽 화면 26~29% 가 렌즈 밖 검정 | 뒤쪽 crop 을 바깥쪽으로 잘라 씀 | 렌즈 중심 crop + 렌즈 밖 마스크 |
| 보닛·차체가 장면에 Gaussian 으로 남음 | 마스크 없음 | 데이터 ego mask 로 입력·손실 마스크 |
| 하늘을 Gaussian 이 칠함 (하늘 불투명도 0.77~0.88) | 하늘 마스크 없음 | Depth Anything V2 하늘 마스크 + 하늘 Gaussian 제거 |
| 3000 step 이후 평가가 거의 안 오름, 학습 24.9 대 평가 22.3 | clip 50개로 과적합 | clip 229개 + 조기 종료 |

**1차 결과 058 PSNR 16.46 → 21.85, 뒤쪽 +7 dB. 하지만 맵으로 쓰기엔 위 네 가지가 걸림**

* 세부는 11/28 문서 6절

### 3.2 데이터 준비 (256 clip)

| 단계 | 처리 | 결과 |
|---|---|---|
| clip 선택 | 미국, 낮 9~16시, 카메라 5대 + LiDAR + 보정값 있는 train split | 기존 50 + 새로 200, 평가 5, 058 |
| 다운로드·변환 | clip 당 199장 (LiDAR 10 Hz). 어안 → 가상 pinhole 720×270 | 256개, 55 GB, 실패 0 |
| 렌즈·차체 마스크 | 데이터 ego mask. 뒤쪽 마스크가 8% 넘으면 가장 흔한 뒤쪽 마스크로 교체 | 4개 교체, 1개(마스크 빔) 제외 |
| 하늘 마스크 | Depth Anything V2 Large, 깊이 0 = 하늘. SAM3 와 IoU 0.92~0.97 | 256개 × 5대 × 199장 |
| 날씨 제외 | 256개를 눈으로 전수 판정 | 비 11, 눈 2, 밤 5, 유리 얼룩 2 제외 |
| **최종** | | **학습 229, 평가 5 + 058** |

![](../../res_wjdaksry/1129/alpamayo250_clip_examples_front.jpg)

* 무작위 24개 clip 정면 (왼쪽 2초, 오른쪽 17초). 장소·계절·차량이 모두 다름

#### 데이터에 날씨 정보가 없어 비·밤 clip 이 섞여 있었음

![](../../res_wjdaksry/1129/alpamayo250_weather_exclude.jpg)

* 위 4줄 = 제외 20개, 아래 초록 라벨 = 젖은 노면·해질녘이라 유지한 9개

**선명도 순위로는 비 clip 이 안 걸러짐**

* 물방울이 오히려 경계를 만듦 — 물방울이 가장 심한 clip 이 256개 중 86위
* 메타데이터에 날씨 열이 없음 → 눈으로 판정. 1차 50개 중 4개가 제외 대상이었음

#### 카메라 이름과 실제 방향 확인

| 학습 이름 | 원본 카메라 | 정면 기준 방향 (256개, 왼쪽 +) |
|---|---|---|
| left | camera_cross_left_120fov | +65.2 ~ +68.5° |
| right | camera_cross_right_120fov | −63.8 ~ −68.4° |
| rl | camera_rear_left_70fov | +145.7 ~ +165.8° |
| rr | camera_rear_right_70fov | −147.8 ~ −160.6° |

**뒤바뀐 clip 없음. 다만 측면 입력(±38~97°)과 뒤쪽 입력(±123~181°) 사이 약 26° 가 빔**

![](../../res_wjdaksry/1129/storm_cam_order_33a03a15.jpg)

* 왼쪽부터 rl, left, front, right, rr. 좌우가 맞게 이어짐

### 3.3 2차 학습 (11/29, clip 229개)

| 항목 | 1차 | 2차 |
|---|---|---|
| 데이터 | 50 clip | **229 clip** |
| 입력 마스크 | 없음 | **렌즈 밖·차체·하늘 Gaussian 불투명도 0** |
| 색 손실 | 전체 화소 | 렌즈 안, 차체 아님, 하늘 아님 |
| 하늘 손실 | 없음 | 하늘 위치 렌더 불투명도 → 0 |
| 학습률 | 5e-5 고정 | 5e-5, cosine 으로 10% 까지 |
| 멈춤 | 20,000 step 고정 | 평가로 판단 (0.05 dB 이상 안 오르면 종료) |
| 시작 | Waymo 가중치 | Waymo 가중치 (1차를 이어받지 않음) |

![](../../res_wjdaksry/1129/storm229_train_curve.png)

* 회색 점선 = 1차 fine-tune 을 같은 기준으로 잰 값

| step | 평가 PSNR | 학습 PSNR | AbsRel |
|---|---|---|---|
| 0 | 18.83 | | 0.750 |
| 1000 | 22.27 | 22.87 | 0.181 |
| 3000 | 22.77 | 23.57 | 0.179 |
| 4500 | 22.91 | 23.87 | **0.175** |
| 5500 (최종) | **23.01** | 23.94 | 0.181 |
| 1차 fine-tune | 22.01 | | 0.202 |

**step 1000 에 1차를 넘었고, 4500 이후 0.1 dB 안에서 멈춰 5500 에서 종료**

* 1차는 3000 이후 멈췄는데 2차는 3000 이후에도 500 step 당 0.05~0.10 dB 오름 — 데이터 5배 효과로 보임
* 3.6 s/step, 약 5.5 h (RTX 4090 실측)

| 카메라 | 뒤왼쪽 | 왼쪽 | 정면 | 오른쪽 | 뒤오른쪽 |
|---|---|---|---|---|---|
| Waymo 가중치 | 14.61 | 18.82 | 20.21 | 17.56 | 14.58 |
| 1차 fine-tune | 21.66 | 22.72 | 24.25 | 21.14 | 20.29 |
| **2차 fine-tune** | **23.33** | **23.47** | **24.70** | **21.78** | **21.78** |

**뒤쪽 카메라가 Waymo 대비 +7~9 dB, 1차 대비 +1.5~1.7 dB**

* Waymo 행은 11/28 문서의 step 0 값 (마스크 없는 기준이라 직접 비교는 참고용)

## 4. 학습 안 한 환경에서 추론

> 하늘은 Gaussian 없이 파란 그라데이션. 영상 줄 순서 = Ground Truth, Waymo 공개 가중치, finetuning (ours, 2차 fine-tune), finetuning + Difix3D+

| 주행 PSNR | Waymo 공개 가중치 | 1차 fine-tune | **finetuning (ours)** | ours + Difix3D+ |
|---|---|---|---|---|
| 알파마요 33a03a15 정면 (시내 거리, 흐림) | 17.00 | 19.69 | **21.21** | **21.51** |
| 알파마요 ae590fb9 정면 (나무 많은 주택가, 역광) | 14.70 | 17.48 | 17.44 | **18.04** |
| 알파마요 058 정면 (주택가) | 15.10 | — | **19.27** | **19.78** |
| 알파마요 58034bc0 정면 (상가 거리, 맑음) | 13.40 | — | **16.31** | **16.89** |
| ADI 골목 정면 (다른 데이터셋) | 14.81 | 16.69 | **17.13** | **17.18** |
| 알파마요 33a03a15 왼쪽 카메라 | 15.96 | 16.08 | **18.52** | 18.01 |
| 알파마요 ae590fb9 왼쪽 카메라 | 14.40 | 15.11 | **16.33** | **16.76** |

<sub>— = 같은 조건으로 재지 않음. 058 은 11/29 표의 20.1 에서 19.27 로 바뀜 — 하늘을 STORM sky head 대신 다른 장면과 같은 파란 그라데이션으로 채운 조건으로 다시 잼.</sub>

**ours 가 Waymo 공개 가중치보다 일곱 경우 모두 +1.9~4.2 dB 높음**

* 장면 5개는 모두 학습에 안 쓴 곳 — 알파마요 평가 clip 3개(33a03a15, ae590fb9, 58034bc0) + 058 + 다른 데이터셋 ADI
* Waymo 가중치는 자기 차 보닛을 노면 위 Gaussian 으로 그리고, 신호등·가로등이 위로 길게 번짐
* 왼쪽 카메라에서 1차 대비 차이가 가장 큼 — 1차는 화면 왼쪽 1/5 이 검은 덩어리 (뒤쪽 카메라에 찍힌 차체·렌즈 밖이 Gaussian 으로 남은 것)
* ADI 골목은 카메라 배치·화각·차량이 모두 알파마요와 다름 (360° 영상에서 잘라낸 시점)

| 시간 (RTX 4090 실측, 중앙값) | Waymo 공개 가중치 | finetuning (ours) | ours + Difix3D+ |
|---|---|---|---|
| FF (STORM 한 번, 2초 구간 사진 20장) | 75 ms (ADI 78 ms) | 74 ms (ADI 78 ms) | 74 ms (ADI 78 ms) |
| 구간 합치기 + 렌더 | 장당 3.8~4.2 ms | 장당 4.7~5.0 ms | 장당 4.7~5.0 ms |
| Difix3D+ 보정 (1024×384, 1 step) | | | **장당 292~300 ms** |

**구조가 같아 FF 시간은 Waymo 와 ours 가 같음. Difix3D+ 를 붙이면 장당 비용이 약 60배로 늘어남**

* 영상 캡션 옆 빨간 글씨가 이 표의 값 — FF 는 구간당, Difix3D+ 는 화면 한 장당
* FF 는 사진을 GPU 에 올린 뒤 STORM 계산만 잰 값. 사진 읽기까지 넣으면 구간당 약 110~118 ms

## 5. 결과 영상

> 줄 순서 = Ground Truth / Waymo 공개 가중치 / finetuning (ours) / finetuning + Difix3D+. 캡션 옆 빨간 글씨 = 시간 비용 (4절 시간 표)

### 5.1 알파마요 33a03a15 (시내 거리, 흐림)

![](../../res_wjdaksry/1130/drive_33a03a15_front_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/8ceb64c7-3aa0-4008-9357-b8cfa31cc8e7

* 정면. Waymo 는 보닛 자리가 회색 얼룩으로 노면에 남고 왼쪽 차들이 사라짐. ours 는 차선·가로수·표지판이 또렷함

![](../../res_wjdaksry/1130/drive_33a03a15_left_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/c615a67d-7051-48d3-b3dc-af90a80e5769

* 왼쪽 카메라. 지나가는 검은 승용차가 ours 에서 반투명하게 번짐

### 5.2 알파마요 ae590fb9 (나무 많은 주택가, 역광)

![](../../res_wjdaksry/1130/drive_ae590fb9_front_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/8d35ef49-1d1f-4ae7-a77d-485e03002e2f

* 정면. 해 쪽 나무 그늘은 ours 도 뭉개짐

![](../../res_wjdaksry/1130/drive_ae590fb9_left_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/f59e8da8-b148-493d-a329-26044304a944

* 왼쪽 카메라. 화면 왼쪽 끝(차 뒤쪽 방향)이 흐림 — 측면·뒤쪽 입력 사이 빈 각도

### 5.3 알파마요 058 (주택가)

![](../../res_wjdaksry/1130/drive_058bf960_front_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/e41560f7-0c25-4e0b-b8a7-b8fb703e3301

* 정면. 11/28 장면별 3DGS 와 STORM 비교에 쓴 장면

### 5.4 알파마요 58034bc0 (상가 거리, 맑음)

* 정면. Waymo 는 신호등이 위로 길게 번지고 보닛이 노면에 남음. ours 는 신호등 위치가 맞지만 오른쪽에서 달려오는 흰 차가 번짐

![](../../res_wjdaksry/1130/drive_58034bc0_front_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/38d73b27-9458-42fb-aed9-de15f88283e4

### 5.5 ADI 골목 (다른 데이터셋)

![](../../res_wjdaksry/1130/drive_adi_alley_waymo_ours_difixplus.mp4)

https://github.com/user-attachments/assets/37f1e577-3564-4007-b396-8f7de5c5a416

* 정면 90°, 15 fps. ours 는 건물 사이 하늘이 파랗게 비고 노면 표시가 조금 더 또렷함. 가까운 화물차와 오른쪽 건물은 두 모델 모두 번짐
* Difix3D+ 는 오른쪽 건물 창문 무늬를 새로 그려 넣음 — 실제 사진과 다른 질감 (점수 +0.05 dB)

### 정지 화면 모음

<table>
<tr><th><sub>알파마요 33a03a15 정면</sub></th><th><sub>알파마요 33a03a15 왼쪽</sub></th><th><sub>알파마요 ae590fb9 정면</sub></th><th><sub>알파마요 ae590fb9 왼쪽</sub></th><th><sub>알파마요 058 정면</sub></th><th><sub>알파마요 58034bc0 정면</sub></th><th><sub>ADI 골목 정면</sub></th></tr>
<tr><td><a href="../../res_wjdaksry/1130/drive_33a03a15_front_waymo_ours_difixplus_f100.jpg"><img src="../../res_wjdaksry/1130/drive_33a03a15_front_waymo_ours_difixplus_f100.jpg" width="120"/></a></td><td><a href="../../res_wjdaksry/1130/drive_33a03a15_left_waymo_ours_difixplus_f100.jpg"><img src="../../res_wjdaksry/1130/drive_33a03a15_left_waymo_ours_difixplus_f100.jpg" width="120"/></a></td><td><a href="../../res_wjdaksry/1130/drive_ae590fb9_front_waymo_ours_difixplus_f100.jpg"><img src="../../res_wjdaksry/1130/drive_ae590fb9_front_waymo_ours_difixplus_f100.jpg" width="120"/></a></td><td><a href="../../res_wjdaksry/1130/drive_ae590fb9_left_waymo_ours_difixplus_f100.jpg"><img src="../../res_wjdaksry/1130/drive_ae590fb9_left_waymo_ours_difixplus_f100.jpg" width="120"/></a></td><td><a href="../../res_wjdaksry/1130/drive_058bf960_front_waymo_ours_difixplus_f100.jpg"><img src="../../res_wjdaksry/1130/drive_058bf960_front_waymo_ours_difixplus_f100.jpg" width="120"/></a></td><td><a href="../../res_wjdaksry/1130/drive_58034bc0_front_waymo_ours_difixplus_f100.jpg"><img src="../../res_wjdaksry/1130/drive_58034bc0_front_waymo_ours_difixplus_f100.jpg" width="120"/></a></td><td><a href="../../res_wjdaksry/1130/drive_adi_alley_waymo_ours_difixplus_f099.jpg"><img src="../../res_wjdaksry/1130/drive_adi_alley_waymo_ours_difixplus_f099.jpg" width="120"/></a></td></tr>
</table>

* 각 열 위부터 Ground Truth / Waymo 공개 가중치 / finetuning (ours) / finetuning + Difix3D+. 알파마요 10초, ADI 6.6초. 사진을 누르면 원본 크기

### 5.6 Difix3D+ 는 사진처럼 보이지만 내용이 틀릴 수 있음

| 항목 | 관찰 |
|---|---|
| 겉보기 | 번진 주차 차, 나무, 빈 각도 흐림이 실제 사진처럼 복원됨 |
| 점수 | +0.3~0.6 dB. 33a03a15 왼쪽 카메라는 **−0.5 dB** |
| 하늘 | 참조 사진의 하늘을 가져옴 — 파란 그라데이션이 회색 하늘로 바뀜 |
| 움직이는 차 | 참조 사진 시각의 차를 가져와 현재 위치와 어긋남 |
| 시간 | 장당 약 285 ms — STORM 렌더(3~4 ms)의 약 80배 |

**경로를 벗어나 달리는 시뮬레이터에서는 참조 사진과 멀어져 틀린 내용이 늘어날 것으로 예상됨**

## 6. 남은 문제 — 맵으로 쓰기 전에 풀어야 할 것

### 6.1 구간 합치기에서 두 겹이 생김

현상: 구간마다 같은 물체를 다른 깊이에 만듦 → 불투명도 가중치로 섞으면 반투명 사본 두 개

* 근거: AbsRel 0.18 → 10 m 앞 물체를 구간마다 약 ±1.8 m 다르게 놓을 수 있음
* 미확인: 같은 프레임을 구간 하나씩 렌더해 깊이 차이를 직접 잰 것은 아님

| 방법 | 내용 | 비용 | 재학습 |
|---|---|---|---|
| A. 영역마다 한 구간만 | 그 지점을 가장 가까이서 본 구간 하나가 맡음 | 렌더 코드만 | 없음 |
| B. LiDAR 로 깊이 맞추기 | 화소마다 생긴 Gaussian 을 광선 방향으로 LiDAR 깊이에 맞춤 | 구간당 수십 ms | 없음 |
| C. 합친 뒤 짧게 최적화 | STORM 결과를 시작점으로 사진에 맞춰 수백~수천 step | 장면마다 수 분~수십 분 | 장면별 |
| D. 구간 사이 일관성 학습 | 한 구간 Gaussian 을 다른 구간 시점에서도 채점 | 재학습 수 h | 필요 |

**B → A → C 순서를 제안함**

* B 는 원인을 직접 고치고 알파마요·ADI 모두 LiDAR 가 있음

### 6.2 동적 객체

> 맵에서는 차량을 Gaussian 에서 빼고 시뮬레이터 차량 메시로 넣는다 — ADI 맵 방침과 같음

| 대상 | 문제 | 처리 |
|---|---|---|
| 움직이는 차·사람 | 구간마다 위치가 달라 번짐 | 입력 마스크로 제거 → 다른 시각 사진이 본 배경이 채움 |
| 주차 차 | 충돌 메시 없는 유령 물체 | 제거 후 바닥 prior 로 채움 (**판단 필요**) |
| 차 그림자 | 노면에 남음 | 그림자 제거는 일부만 됨 |

**STORM 재학습은 지금 필요 없다고 판단함**

* 입력 마스크는 출력 Gaussian 만 지우고 네트워크 입력은 그대로라 학습과 조건이 같음
* 학습에서 차를 빼면 flow 를 안 배움 → 마스크가 놓친 차가 더 심하게 번짐

#### 동적 객체 입력 마스크 시험 (재학습 없음)

> 33a03a15 에서 SAM3 로 차·트럭·버스·사람·자전거·오토바이를 찾아(4 px 넓힘) 그 입력 화소의 Gaussian 불투명도를 0으로 함. 학습한 가중치 그대로

| 주행 PSNR (입력 아닌 160장) | 전체 (하늘 제외) | 배경만 (하늘·동적 객체 제외) |
|---|---|---|
| 정면 · 2차 fine-tune | 21.21 | 21.22 |
| 정면 · 2차 + 동적 객체 입력 마스크 | 20.23 | 21.18 |
| 왼쪽 카메라 · 2차 fine-tune | 18.52 | 19.16 |
| 왼쪽 카메라 · 2차 + 동적 객체 입력 마스크 | 17.58 | 18.99 |

**차는 깔끔하게 빠지고 배경 점수는 −0.04 / −0.17 dB 로 거의 그대로**

* 전체 점수가 1 dB 내려간 것은 실제 사진에 있는 차를 일부러 지웠기 때문 — 배경만 보면 차이가 작음
* 움직이는 차 뒤 노면은 다른 시각 사진이 채움. 주차 차 뒤처럼 한 번도 안 보인 곳은 회색으로 뭉개진 띠가 남음 → 바닥 prior 채우기 필요
* 차를 지운 자리에 엉뚱한 배경이 생기지 않았으므로 **동적 객체를 빼는 재학습은 지금 필요 없음**

![](../../res_wjdaksry/1129/cartest_33a03a15_front_on.mp4)

https://github.com/user-attachments/assets/ad9604db-32c6-48c0-8fdc-52df503fd26e

* 정면. 위부터 실제 사진 / 2차 fine-tune / 2차 + 동적 객체 입력 마스크

![](../../res_wjdaksry/1129/cartest_33a03a15_left_on.mp4)

* 왼쪽 카메라. 지나가던 검은 승용차와 번진 잔상이 사라짐

![](../../res_wjdaksry/1129/cartest_33a03a15_front_off.mp4)

https://github.com/user-attachments/assets/48d89948-f1c3-47e5-9205-4dbcd765c5ae

* 정면을 왼쪽으로 2 m 옮긴 시점. 앞서 가던 트럭이 빠지고 노면이 이어짐

![](../../res_wjdaksry/1129/cartest_33a03a15_front_on_10s.jpg)

* 10초 정지 화면. 왼쪽 주차 차 3대가 빠진 자리에 회색 띠가 남음 (한 번도 안 보인 배경)

## next step
