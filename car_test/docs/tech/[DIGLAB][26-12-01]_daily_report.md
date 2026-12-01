# Daily Report: STORM Fine-tune Gain, Novel View, Difix3D+ vs ArtiFixer, Latent

> 12/01 데일리. 알파마요 fine-tune 이 STORM 에 실제로 효과가 있었는지, STORM 맵의 novel view(top view), Difix3D+ 와 ArtiFixer 비교, latent 를 학습에 넣을지에 대한 질문

## 용어

| 용어 | 설명 |
|---|---|
| STORM | feed-forward 3DGS 모델 (ICLR 2025). 2초 구간 사진 20장(4개 시각 × 카메라 5대)을 한 번 통과시켜 화소마다 Gaussian 과 속도(flow)를 냄. 약 100M 파라미터 |
| Waymo 가중치 | 공개 STORM-B/8 가중치. Waymo 정면 쪽 카메라 3대로 학습 |
| ft50 | 1차 fine-tune (11/27~28). 알파마요 clip 50개, 마스크 없음 |
| ft229 | 2차 fine-tune (11/29). clip 250개를 받아 날씨 검수 후 229개 사용. 렌즈 밖·자차·하늘 마스크. 11/30 문서의 v1 |
| ft456 | 3차 fine-tune (11/30). ft229 + 새 clip 227개. 11/30 문서의 v2 |
| full fine-tune | 일부 층을 고정(freeze)하지 않고 모델 전체 파라미터를 학습. ft50·ft229·ft456 모두 이 방식 |
| clip | 알파마요(NVIDIA PhysicalAI-AV) 데이터의 20초 주행 단위 |
| 평가 PSNR | 평가 clip 6개, 카메라 5대에서 렌즈 안·자차 아님·하늘 아님 화소만 채점한 PSNR (240×160) |
| 주행 PSNR | 학습 안 한 장면을 기록 경로에서 렌더해 입력이 아닌 160장과 비교한 PSNR (720×270, 하늘·자차 제외) |
| AbsRel | 렌더 깊이와 LiDAR 깊이의 상대 오차. 낮을수록 좋음 |
| 맵 | 2초 window 들의 Gaussian 을 한 좌표계에 합쳐 저장한 3DGS 파일(.ply) |
| novel view | 입력 카메라가 지나가지 않은 시점 |
| chase 시점 | 정면 카메라 뒤 8 m·위 4 m, 15° 아래로 기울인 시점 |
| top view | 경로 중심 위 300 m 에서 수직으로 내려다본 시점 |
| Difix3D+ | 렌더를 1-step image diffusion(nvidia/difix_ref)으로 한 장씩 고치는 후처리. 참조 사진 1장 |
| ArtiFixer | Wan 2.1 1.3B 기반 video diffusion. 렌더 영상을 덩어리 단위로 고침. 이번에는 STORM 렌더에 바로 씌움 (ArtiFixer3D+ 아님, 3절) |
| ArtiFixer 기본 / opacity 1 | 기본 = 렌더가 빈 곳은 새로 생성 / opacity 1 = 모든 화소를 렌더가 있다고 보고 다듬기만 함 |
| Plücker | 카메라 광선(원점·방향)을 화소마다 6개 값으로 적은 것 |
| latent | 모델이 입력을 압축해 낸 중간 표현 |
| Alpamayo 2 Edge | NVIDIA 주행 VLA (2B). 카메라 6대 사진 22장 → 언어 모델 28층 → 추론 문장(CoT) + 궤적 |
| DrivingForward | 카메라 6대 사진을 한 번 통과시켜 화소마다 Gaussian 을 내는 feed-forward 모델 (AAAI 2025). 재원 학생이 latent 를 넣은 모델 |
| 장면 1~12 | 알파마요 clip 에 붙인 번호. 장면 1~6 = 학습에 안 썼지만 checkpoint 선택에 쓴 평가 장면, 장면 7~12 = 학습·선택 모두 안 쓴 처음 보는 장면 |

## 요약

**결과**

- **storm** fine-tune 은 유의미했음 — 평가 PSNR **18.83(Waymo) → 22.01(ft50) → 23.01(ft229)**, 뒤쪽 카메라 +7~9 dB
- 다른 데이터셋 ADI 골목에서도 Waymo → ft50 정면 PSNR **15.98 → 17.83**, 깊이 AbsRel **0.883 → 0.35**
- ft50 → ft229 에서 학습 안 한 장면 주행 PSNR 이 다섯 경우 중 넷에서 오름. 최대 **+2.44 dB** (장면 1 왼쪽 카메라)
- 맵을 입력에 없던 chase 시점·top view 에서 렌더해도 도로·차선이 3D 로 섬. 보정 후처리 전 맵 PSNR 20.31, 만드는 데 20.1 s (RTX 4090 실측)
- 처음 보는 6장면에서 Difix3D+ 는 기록 경로 **+0.44 dB**, ArtiFixer 는 입력에 없던 방향 **+1.81 dB**
- 프레임당 평균은 ArtiFixer 112 ms 로 더 빠르지만 첫 프레임까지 약 3 s — 알파마요 입력에는 Difix3D+ (139 ms, 3.8 GB)

**미해결**

- clip 229 → 456 의 이득은 평가 +0.20, 주행 +0.03~0.15 dB 로 작음 — 데이터를 더 넣어도 이득이 클지 미확인
- 1.2절 두 장면은 학습에 안 썼지만 checkpoint 선택에는 쓰여 완전 held-out 은 아님
- top view 에서 길가 물체가 도로 바깥쪽으로 퍼지고, 나무가 하얗게 뜸
- ArtiFixer 가 채운 내용은 실제와 다름 (열린 도로에 건물). flicker 는 정량으로 안 잼
- Alpamayo latent 를 STORM 에 넣었을 때 효과는 아직 시험 안 함 (형태는 확인: 약 3,236 토큰 × 2048, 4절)

**판단 필요**

- latent 를 학습에 추가할지, 한다면 어느 방향인지 (4절)

## 1. storm fine-tune 은 유의미했음(with 알파마요 데이터)

| 평가 PSNR | Waymo 가중치 | ft50 | ft229 | ft456 |
|---|---|---|---|---|
| 전체 (평가 clip 6개) | 18.83 | 22.01 | 23.01 | **23.21** |
| 뒤왼쪽 카메라 | 14.61† | 21.66 | **23.33** | — |
| 뒤오른쪽 카메라 | 14.58† | 20.29 | **21.78** | — |
| 학습 clip | — | 50 | 229 | 456 |
| 학습 iter | — | 20,000 (고정, 조기 종료 없음) | 5,500 (조기 종료) | 8,500 (조기 종료, 최고 7,000) |
| 학습 시간 (RTX 4090 실측) | — | ≈20 h | ≈5.5 h | 9.4 h |

<sub>† 11/28 마스크 없는 기준 값이라 참고용. — = 같은 조건으로 재지 않음. 학습 시간은 clip 수가 아니라 iter 수로 정해짐 (iter 당 3.6~4.0 s). ft50 은 3,000 iter 이후 평가 PSNR 이 거의 안 올라(22.09 → 22.27) 조기 종료였다면 약 3 h.</sub>

**Waymo → ft50 +3.2 dB, ft50 → ft229 +1.0 dB, ft229 → ft456 +0.2 dB**

* 세 번 모두 Waymo 가중치에서 새로 시작 — 앞 학습을 이어받지 않음
* ft229 는 마스크도 같이 바뀌어 +1.0 dB 가 전부 데이터 효과는 아님
* fine-tune 에 안 쓴 nuScenes 에서도 PSNR 20.55 → 22.04 (ft50, 11/28 문서)

<details>
<summary><b>학습 설정</b> — ft50 / ft229 / ft456 (펼치기)</summary>

| 항목 | ft50 | ft229 | ft456 |
|---|---|---|---|
| 시작 가중치 | Waymo | Waymo | Waymo |
| 학습 clip | 50 | 229 | 455~456 |
| 입력 | 4개 시각 × 5대 = 20장, 240×160 | 같음 | 같음 |
| 마스크 | 없음 | 렌즈 밖·자차·하늘 (입력·손실), 뒤쪽 카메라 렌즈 중심 crop | 같음 |
| 손실 | 색 MSE + 0.05 LPIPS + LiDAR 깊이 L1 + flow 규제 0.005 | + 색 손실은 마스크 안만, 하늘 opacity 손실 0.1 | 같음 |
| lr | 5e-5 고정 (warmup 300) | 5e-5, warmup 300 후 cosine 으로 10% 까지 | 같음 |
| 배치 | 실효 8 (1 × gradient 누적 8), gradient checkpointing | 같음 | 같음 |
| 학습량 | 20,000 step 고정 | 5500 step (조기 종료) | 8500 step 조기 종료, 최고 7000 |
| 조기 종료 | 없음 | 500 step 마다 평가, +0.05 dB 개선이 4번 연속 없으면 | 같음 |
| freeze | 없음 — 전체 약 100M | 없음 | 없음 |
| 시간 | 3.6 s/step, ≈20 h | 3.6 s/step, ≈5.5 h | 4.0 s/step, 9.4 h |

</details>

### 1.1 Waymo 가중치 vs fine-tune (50개 알파마요 시퀀스)

| ADI 골목 (unseen) | Waymo 가중치 | ft50 |
|---|---|---|
| 평균 PSNR (5방향) | 15.08 | **16.32** |
| 정면 PSNR | 15.98 | **17.83** |
| 정면 깊이 AbsRel | 0.883 | **0.35** |

**알파마요로만 학습했는데 카메라·나라가 다른 ADI 에서도 오름**

* ADI 는 360° 영상을 알파마요 카메라 방향으로 잘라 가상 카메라 5대를 만듦 (각 240×160, 화각 58.7°)
* Waymo 는 깊이를 실제보다 멀게 봄 — ft50 에서 오차가 1/2.5 로 줄어듦

![](../../res_wjdaksry/1201/report/storm5cam_ft_adi_alley_compare.mp4)

https://github.com/user-attachments/assets/fc0f860b-bf62-45eb-bb0d-30b764cfd56f

* 위부터 실제 사진 / Waymo 가중치 / ft50 / Waymo 깊이 / ft50 깊이. 열은 뒤왼쪽, 왼쪽, 정면, 오른쪽, 뒤오른쪽
* Waymo 는 다섯 방향 모두 번짐이 심하고 깊이를 실제보다 멀게 봄 (LiDAR / 예측 깊이 0.60). ft50 은 건물·트럭 윤곽이 서고 깊이 비가 1.08 로 거의 맞음

### 1.2 ft50 → ft229 — clip 을 늘리니 더 잘 나옴

| 주행 PSNR (학습 안 한 장면) | Waymo 가중치 | ft50 | ft229 | ft229 + Difix3D+ |
|---|---|---|---|---|
| 장면 1 정면 (시내 거리, 흐림) | 17.00 | 19.69 | 21.21 | **21.51** |
| 장면 1 왼쪽 카메라 | 15.96 | 16.08 | **18.52** | 18.01 |
| 장면 2 정면 (나무 많은 주택가, 역광) | 14.70 | 17.48 | 17.44 | **18.04** |
| 장면 2 왼쪽 카메라 | 14.40 | 15.11 | 16.33 | **16.76** |
| ADI 골목 정면 (다른 데이터셋) | 14.81 | 16.69 | 17.13 | **17.18** |

**ft50 → ft229 에서 다섯 경우 중 넷이 오름 (+0.44~2.44). 장면 2 정면만 그대로 (−0.04)**

* 왼쪽 카메라 차이가 가장 큼 — ft50 은 화면 왼쪽 1/5 이 검은 덩어리 (뒤쪽 카메라의 렌즈 밖·차체가 Gaussian 으로 남음)
* 두 알파마요 장면은 학습에 안 썼지만 평가 clip 6개에 들어 있어 조기 종료 판단에는 쓰임 — 완전 held-out 은 아님

![](../../res_wjdaksry/1201/report/drive_ae590fb9_on_ft50_ft229_difixplus.mp4)

https://github.com/user-attachments/assets/1142e378-540d-4fe4-a740-2d285b06a4c0

* 장면 2. 위부터 실제 사진 / ft50 / **ft229** / ft229 + Difix3D+. 정면, 기록 경로
* ft50 은 하늘에 얼룩과 화면 위쪽 번짐. ft229 는 하늘이 비고 집·전봇대 윤곽이 섬

![](../../res_wjdaksry/1201/report/drive_33a03a15_on_ft50_ft229_difixplus.mp4)

https://github.com/user-attachments/assets/c3655125-9f4d-4613-befe-98957097b4f8

* 장면 1. 줄 순서 같음

### 1.3 다음 — 데이터를 최대한 넣어 다시 full fine-tune 예정

> 지금 학습도 이미 freeze 없는 full fine-tune 임. 다음은 같은 방식에 데이터만 최대한 늘림

| 항목 | 값 |
|---|---|
| 조건(미국·낮·카메라 5대 + LiDAR) 통과 후보 | 33,019 clip |
| 날씨 검수 제외율 | 약 15% (ft456 때 268개 중 41개) |
| clip 당 디스크 | ≈0.21 GB (250개에 55 GB) |
| 지금 디스크 여유 | ≈369 GB → 추가 ≈1,500 clip 이 한계로 추정 |
| 학습 속도 | 3.6~4.0 s/step — clip 수와 거의 무관 |
| 예상 학습 시간 | 10~20 h 로 추정 — 데이터가 늘면 조기 종료가 늦어짐 (229개 5500 step, 456개 8500 step) |
| GPU | RTX 4090 1장 (24 GB), 배치 1 + gradient checkpointing. peak VRAM 은 기록 안 함 |

**지금 디스크로는 약 2,000 clip (현재의 약 4배) 까지로 추정**

| 단계 | clip 배수 | 평가 PSNR | 주행 PSNR |
|---|---|---|---|
| ft50 → ft229 | ×4.6 | +1.00 | −0.04 ~ +2.44 |
| ft229 → ft456 | ×2.0 | +0.20 | +0.03 ~ +0.15 |

**clip 을 늘릴수록 이득이 줄어드는 중**

* ADI 골목은 ft229 → ft456 에서 그대로 (17.13) — ADI 품질은 알파마요 데이터를 더 넣어서는 안 오름 (11/30 문서)

## 2. STORM novel view — top view·chase 시점

> 동적 객체를 뺀 맵(ft229 가중치)을 입력 카메라가 지나가지 않은 시점에서 렌더. 보정 후처리(window 간 깊이 정합·노출 보정) 전

![](../../res_wjdaksry/1130/map/map_33a03a15_storm_ft_v1_top.jpg)

* top view. 장면 1 (학습 안 함) 맵 전체, 경로 중심 위 300 m 에서 수직으로 봄. 가운데 가로 띠가 도로, 위아래가 길가 나무·건물

![](../../res_wjdaksry/1201/report/map_33a03a15_storm_ft_v1.mp4)

https://github.com/user-attachments/assets/3b14669b-7153-42c3-8c93-9f324aa21d14

* 위부터 실제 사진 / 맵 정면 카메라 시점 / **맵 chase 시점**
* Gaussian 476만 개 (309 MB), 맵 PSNR 20.31 (정면, 입력 아닌 159장), 만드는 데 20.1 s (RTX 4090 실측)

| 맵에서 뺀 것 | 기준 |
|---|---|
| 움직이는 차·사람 | STORM 이 낸 Gaussian 속도 1 m/s 이상 — 별도 검출 모델 없음 |
| 자기 차·앞차 잔상 | 경로에서 수평 1.3 m 안, 높이 0.2~3.5 m |
| 렌즈 앞 덩어리·먼 곳 | 깊이 1 m 미만, 50 m 초과 |
| 안 보이는 것·하늘 경계 원판 | opacity 0.02 이하, 크기 2 m 이상 |
| 주차 차 | **남음** |

**chase 시점에서도 도로·차선·가드레일이 섬 — 화소마다 낸 Gaussian 이 3D 위치를 가짐**

* top view 에서 길가 나무·건물이 도로 바깥쪽으로 길게 퍼짐 — 옆 카메라 시선 방향으로 window 마다 깊이가 흩어진 것으로 보임
* 왼쪽 나무가 하얗게 뜸 — 하늘 마스크 경계의 나뭇가지가 하늘색 Gaussian 이 됨

## 3. Difix3D+ vs ArtiFixer (렌더 후처리)

> 이번에 돌린 것은 ArtiFixer3D+ (보정 결과를 3D 로 증류한 뒤 다시 보정)가 아님. STORM 렌더 영상에 ArtiFixer 1.3B 를 바로 씌워, Difix3D+ 와 같은 위치에서 비교함

![](../../res_wjdaksry/1201/report/artifixer_vs_difix_058.jpg)

* 장면 3, 정면 기록 경로의 두 시각. 위부터 실제 사진 / STORM (ft456) / Difix3D+ / ArtiFixer. 주행 PSNR 19.38 / 19.96 (141 ms) / 19.11 (112 ms)

| 항목 | Difix3D+ | ArtiFixer 1.3B |
|---|---|---|
| 모델 | 1-step image diffusion | Wan 2.1 1.3B 기반 video diffusion, 4 step |
| 방식 | 이미지 → 이미지, 1장씩 | 영상 → 영상, 덩어리 단위 autoregressive 생성 |
| 참조 사진 | 1장 (가장 가까운 STORM 입력 시각) | 같은 방향 카메라 사진 12장 (시각을 고르게, 20초 전체에 같은 12장) — neighbor cross-attention 으로 목표 프레임이 참조 토큰을 봄 |
| 렌더 사용 | 렌더를 다듬음 | 렌더 latent 를 opacity 로 noise 와 섞음 → 렌더가 빈 곳은 새로 생성 |
| 카메라 조건 | 없음 | 프레임마다 Plücker |

* 참조 구성에 거의 둔감 — 정면 기준 같은 방향 12장 16.94, 여러 카메라 12장 16.77, 1장 16.72
* 여러 카메라 12장은 뽑는 간격(195/12 = 16.25) 때문에 뒤오른쪽 카메라가 한 장도 안 들어감 — 실제로는 카메라 4대 참조. 재실험 안 함

#### 품질 (처음 보는 6장면 × 2 시점)

| 주행 PSNR | STORM | Difix3D+ | ArtiFixer 기본 | ArtiFixer opacity 1 |
|---|---|---|---|---|
| 정면 기록 경로 | 19.03 | **19.47** | 16.94 | 19.11 |
| 왼쪽 입력을 뺀 왼쪽 시점 | 9.45 | 9.74 | **11.26** | — |
| 정면, 하늘 경계·STORM 빈 영역까지 제외 | **22.23** | 21.48 | 21.63 | 22.19 |

<sub>6장면은 학습·checkpoint 선택 모두 안 씀. 위 두 줄은 사진 하늘만 뺀 채점.</sub>

**기록 경로에서는 Difix3D+, 입력에 없던 방향에서는 ArtiFixer 가 높음**

* ArtiFixer 기본의 정면 손실(−2.09)은 약 3/4 이 하늘을 새로 그린 탓. Difix3D+ 는 형태는 선명하지만 참조 사진의 색·노출을 가져와 점수를 잃음 — 프레임별 톤을 맞추면 Difix3D+ +1.04 (6/6), ArtiFixer −0.36
* ArtiFixer 는 STORM 이 비운 곳에 건물·나무를 채움 (6/6 상승). 다만 내용이 실제와 다름 — 장면 4 열린 도로에 큰 건물, 장면 11 없는 나무. STORM 이 이미 그린 영역은 덮어써서 그 영역만 보면 −2.63
* 프레임 사이 흔들림은 video 모델인 ArtiFixer 가 눈으로 볼 때 더 매끈함 — flicker 는 정량으로 안 잼

#### 시간 비용 (RTX 4090 실측, bf16, 720×272)

| 항목 | Difix3D+ | ArtiFixer 1.3B |
|---|---|---|
| 프레임당 평균 처리 | 139 ms | **112 ms** |
| 첫 프레임 지연 | **139 ms** | 약 3 s (덩어리 약 28장) |
| 처리 단위 | 1장씩 | 덩어리 단위 |
| GPU 메모리 | **3.8 GB** | 10 GB |

<sub>프레임당 시간은 장면 3·장면 1 기준 (처음 보는 6장면 × 2 시점 평균은 140 / 116 ms). ArtiFixer 프레임당 시간은 199장을 한 번에 처리한 시간(장면 3: 생성 15.4 s + decode 6.9 s)을 장 수로 나눈 값. 첫 프레임 지연 약 3 s 는 28장 × 112 ms 로 계산한 값. 모델 로딩·사진 읽기는 둘 다 제외.</sub>

**평균은 ArtiFixer 가 19% 빠르지만, 첫 프레임은 Difix3D+ 가 약 20배 빠름**

* 알파마요 closed loop 는 매 프레임 렌더를 받아 다음 행동을 정함 → 덩어리 대기 약 3 s 가 그대로 반응 지연 → 알파마요 입력으로는 Difix3D+
* 게다가 ArtiFixer 덩어리 하나는 렌더 28장(10 Hz 기준 2.8초 분량)이 미리 있어야 함 — closed loop 에서는 아직 달리지 않은 구간이라 바로 쓸 수 없음
* GPU 메모리도 Difix3D+ 가 1/2.6 — STORM·시뮬레이터와 한 GPU(24 GB)를 나눠 쓸 때 여유

![](../../res_wjdaksry/1201/artifixer/onpath_front_33a03a15.mp4)

https://github.com/user-attachments/assets/4abf10aa-a5f3-4885-8f69-c0645d41014d

* 장면 1 정면, 기록 경로. 위부터 실제 사진 / STORM / Difix3D+ / ArtiFixer

![](../../res_wjdaksry/1201/artifixer/novel_left_heldout_058bf960.mp4)

https://github.com/user-attachments/assets/330aa368-4d80-4497-a1eb-5ff42717f095

* 장면 3 왼쪽 카메라 — STORM 입력에서 왼쪽을 빼고 렌더. 위부터 실제 사진 / STORM / Difix3D+ / ArtiFixer
* Difix3D+ 는 회색 벽을 그대로 두고 하늘에 전선 같은 선을 그림. ArtiFixer 는 왼쪽 건물을 채우지만 흐림

![](../../res_wjdaksry/1201/artifixer/unseen_shift2m_b0771c7e.mp4)

https://github.com/user-attachments/assets/29d70819-0372-4b89-92cc-0f870d2b0d3e

* 처음 보는 장면 8, 정면을 왼쪽으로 2 m 옮긴 시점 (실제 사진 없음). 위부터 STORM / Difix3D+ / ArtiFixer
* 차선·간판은 Difix3D+ 가 가장 선명. ArtiFixer 는 STORM 번짐을 매끈하게 지움

## 4. latent — 학습에 추가할지 피드백 필요

> 같은 "latent" 를 서로 다른 것으로 쓰고 있었음 — 우리 = STORM encoder 출력, 재원 = Alpamayo encoder 출력

* 우리 latent : 동영상/이미지의 latent (STORM encoder output)
* 재원학생 Latent : 알파마요의 판단 latent (알파마요 encoder output)

**STORM latent 는 장면 복원(기하·색·속도)용 — Alpamayo latent 는 semantic(의미론적 정보)**

> 알파마요의 latent를 STORM의 토큰 임베딩 부분에 넣으면 좋지않을까? 라는 생각


| 선택지 | 내용 | 필요한 것 | 예상 STORM 추론시간(window당) |
|---|---|---|---|
| A. 기존 STORM 학습 | STORM 은 맵만 만들고, Alpamayo 는 렌더된 사진을 입력으로 받음 (지금 방식) | 없음 | **74 ms** (실측) |
| B. 알파마요 latent도 포함한 학습 | 같은 2초 구간의 두 latent reference mixing layer처럼 self attention에 들어가도록 | 같은 구간의 쌍 데이터, 별도 학습 | ≈ 260 ms (STORM ≈ 110 + 알파마요 encoder 150) |
| C. 알파마요 Latent - ArtiFixer식 별도 cross-attention 층 추가 | ViT 층마다 STORM 토큰이 알파마요 토큰을 보는 경로를 추가하고, 출력은 0에서 시작 → 학습 시작 시점에 지금 STORM 과 똑같음 | 같은 구간의 쌍 데이터, 추가한 경로 학습 | ≈ 245 ms (STORM ≈ 95 + 알파마요 encoder 150) |

<sub>RTX 4090 기준. B·C 는 연산량 비율로 추정 — B 는 토큰 12,022 → 15,258 로 STORM 연산 약 1.5배, C 는 cross-attention 추가로 약 1.25배. 150 ms 는 재원 측 수치 (encoder 만의 시간인지 확인 필요). 20초 주행 맵 하나(window 10개)로는 A 20.1 s → B·C 약 21.8~22.0 s.</sub>

> 아이디어: ArtiFixer 가 참조 사진을 토큰으로 바꿔 attention 에 섞듯(3절), Alpamayo latent 를 STORM attention 에 토큰으로 섞음


### 4.1 근거 — DrivingForward(STORM 계열)에서 차량 위치 오차 24% 감소 (재원학생)

| 항목 | 기준 모델 | + Alpamayo latent |
|---|---|---|
| 모델 | DrivingForward (사진 → 화소별 Gaussian, STORM 과 같은 계열) | 같음 |
| 깊이 학습 | LiDAR 깊이 — 우리 STORM 과 같은 조건 | 같음 |
| 차량 위치 오차 | 기준 | **24% 감소** |

**LiDAR 깊이 학습만으로 안 채워지는 부분을 latent 가 채움 → STORM 에도 적용 가능한지가 질문**

* 두 모델 모두 사진을 한 번 통과시켜 화소마다 Gaussian 을 내는 구조
* 24% 는 재원 학생 실험 수치. 우리 쪽에서는 재현하지 않음
