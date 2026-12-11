# Daily Report: Object Map on Alpamayo Vision Encoder, What to Take from Tesla

- 객체 관리 맵 = 자차를 위에서 내려다본 BEV map 위에 차·사람을 번호 붙여 관리하는 것
- 알파마요 비전 인코더 = Alpamayo 2 Edge 에서 사진을 처리하는 부분만 떼어 쓴 것 (학습 안 하고 고정)
- 기준선 = YOLO11x + ByteTrack + LiDAR 깊이 (정면 카메라만 쓰고, 위치는 LiDAR 로 잼)
- 장면 8 / 9 / 13 / 14 / 15 = 평가용 clip 번호 (12/09 문서와 같음, 학습·checkpoint 선택 모두 안 씀)

## 요약

**결과**

- 알파마요 비전 인코더 위에 객체 관리 맵을 학습으로 만듦 — 실행 때 LiDAR·미래 프레임 안 씀
- 20 m 안은 기준선과 비슷 — MOTA **0.316 대 0.330**
- 한 번 잡은 객체는 기준선보다 잘 유지 — 번호 바뀜 100 매칭당 **1.13 대 3.31**

**미해결**

- 20 m 밖 차량·사람을 잘 못 잡음 — 20~40 m MOTA 0.043 대 0.234, 사람 recall 0.18 대 0.31
- 원인은 알파마요 token 해상도가 낮은 것으로 추정 (40 m 차 폭 ≈ token 1칸). 알파마요 4개 모델이 모두 같은 낮은 해상도를 씀 — Edge 만의 문제는 아님 (8절)

**판단 필요**

- Tesla 쪽 고해상도 갈래(RegNet + BiFPN)와 pull 을 붙일지, 인코더 원인부터 가를지

## 1. 알파마요 비전 인코더 기반 객체 관리 맵

> 학습 기반 : 정보는 알파마요 오프라인 라벨링, 카메라 정보가 맵에 표시되도록. 가려진 것은 등속 운동 가정하여 학습

### 목표

- 카메라 5대 사진을 BEV map 하나로 합치고, 그 위에서 차·사람에 번호를 붙여 계속 따라감
- 정답은 알파마요 데이터의 오프라인 라벨 (3D 위치·크기·방향·속도·번호)
	- 미래 프레임까지 보고 만든 라벨이라, 트럭 뒤에 가려진 구간에도 정답 위치와 같은 번호가 있음 → 가려진 동안에도 위치를 내도록 배울 수 있음
- LiDAR 는 학습 때 깊이 정답으로만 쓰고, 실행 때는 카메라만 씀
	- closed loop (알파마요가 시뮬레이터 렌더를 보고 직접 운전하는 실행) 에는 LiDAR 가 없기 때문

```
카메라 5대 → ① 알파마요 인코더(고정) → 칸마다 특징
           → ② BEV map 으로 push → ③ BEV map 기억(ConvGRU) → ④ 객체 찾기·추적 → ⑤ 가려진 객체 유지
           → 3D 상자 + 번호
```

### 구조 — 5단계

1. **정보 추출**: 알파마요 비전 인코더(고정)로 카메라 5대 사진에서 칸마다 특징을 뽑음
	- 사진 16 × 16 px 한 칸마다 특징 하나(token) → 사진 한 장(720 × 272) = 17 × 45 칸
2. **BEV map 으로 push**: 칸마다 "무엇인지"와 "얼마나 먼지"를 내고, 카메라 위치·화각으로 BEV map 칸에 넣음 — 이미지에 보이는 게 BEV map 에서 이쯤이다
	- 얼마나 먼지 = 1.5~80 m 를 64칸으로 나눈 확률
	- BEV map = 앞 80 m · 뒤 48 m · 좌우 40 m, 1 m 칸 (128 × 80 칸)
	- 예: 정면 사진의 차 → BEV map 앞쪽 25 m 칸
3. **BEV map 기억 (ConvGRU)**: 이전 BEV map 을 자차가 움직인 만큼 옮긴 뒤 지금 BEV map 과 섞음
	- 물체가 가려져도 BEV map 에 남음 (예: 트럭에 가린 차)
4. **객체 찾기·추적 (detect · track query)**: 새 후보와 추적 중인 객체를 같이 갱신
	- detect query = 이번 프레임의 새 후보 (BEV map 에서 점수 높은 칸 128개)
	- track query = 직전까지 따라가던 객체 → 직전 7번 차는 이번에도 7번
5. **가려진 객체 유지 (객체 queue)**: 객체마다 지난 모습을 저장
	- 0.5초마다 3칸 + 자차 2 m 이동마다 3칸
	- 가려진 동안 위치 = 이전 위치 + 속도 × 시간 (등속 가정) → 다시 보이면 같은 번호

![](../../res_wjdaksry/1210/trk5_bev/fig_bev_three_axes.png)
- 그림: BEV map 이 기억하는 세 가지 — ① 어디 (push) · ② 언제 (ConvGRU) · ③ 누구 (track query + 객체 queue)
	- ① 사진은 장면 13 정면 카메라 실제 프레임, ②③ 는 설명용 예시

## 2. Tesla 구조 — RegNet · BiFPN · video module

| 부분 | 하는 일 |
|---|---|
| RegNet | CNN backbone 계열임 (Radosavovic 외, CVPR 2020). 같은 계산량에서 GPU 위에서 빠르게 돌도록 설계됐음 → 고해상도 이미지라 학습은 느려짐 |
| BiFPN | backbone 이 내는 여러 해상도의 특징을 서로 섞어 주는 연결부 (EfficientDet, 2020) → RegNet CNN 이 여러 단계 특징을 내면 → 섞음 |
| transformer (이미지 → BEV) | transformer 구조로 정보들을 cross attention 해서 BEV 맵을 먼저 만들고 → 정보를 pull (맵에 객체 정보를 이미지에서 가져오기) |
| video module | feature queue(시간·거리마다 저장) + spatial RNN 으로 BEV 를 기억 |

![](../../res_wjdaksry/1210/trk5_bev/fig_tesla_vs_ours.png)
- 그림: 같은 단계끼리 위아래 비교 — 위 = Tesla, 아래 = 우리 (실제 학습한 구조)
	- Tesla 쪽은 AI Day 2021 · 2022 공개 발표 기준. 세부 구현과 객체 추적 방식은 공개 안 됨

- BEV map 을 기억으로 쓰는 생각은 같음
- 다른 점 1 — **입력 해상도**
	- Tesla 는 고해상도 원본을 backbone 과 같이 학습 → 작은·먼 물체용 특징을 따로 가짐
	- 우리는 고정된 알파마요 token(16 px 한 칸) 하나뿐 → 40 m 차의 폭이 token 1칸, 20 m 사람의 폭은 1칸보다 작음
- 다른 점 2 — **BEV map 만드는 방향**
	- push (우리) = 이미지 칸이 "나는 BEV map 에서 이쯤"이라고 BEV map 에 넣음 → 칸마다 깊이 예측이 틀리면 엉뚱한 칸에 들어감
	- pull (Tesla) = BEV map 칸이 "여기 뭐가 있나"를 이미지에서 가져옴

## 3. 학습과 결과

### 학습

| 항목 | 내용 |
|---|---|
| 학습 데이터 | 알파마요 데이터 1,359 clip — 약 27만 프레임 (카메라 영상 약 135만 장) |
| 정답 | 오프라인 라벨, 깊이는 LiDAR |
| 학습 | 20,000 step, batch 8 × 12 프레임, ≈6.3 h (RTX 4090 실측) |
| 학습하는 부분 | BEV map · 기억 · query 부분 12.2M (인코더 고정) |
| 실행 시간 | 인코더 카메라 1대 8.7 ms + BEV map · 추적 10.7 ms (RTX 4090 실측) |

### 깊이 정확도

| step | 2,000 | 10,000 | 20,000 |
|---|---|---|---|
| 깊이 정확도 | 0.39 | 0.46 | **0.49** |

- 깊이 정확도 = 사진 칸마다 예측 깊이가 LiDAR 깊이의 약 ±6.5 % 안(64칸 중 ±1칸)에 든 비율 (학습 batch 기준)
- 10,000 step 이후 +0.03 만 오름. 검증 정면 MOTA 도 10,000 step 0.190 → 20,000 step 0.196 으로 멈춤
- 그래서 step 을 늘리기보다 입력 해상도(알파마요 token)가 한계로 판단

### 기준선과 비교

| 지표 | 우리 | 기준선 (YOLO11x + ByteTrack + LiDAR) |
|---|---|---|
| MOTA | 0.150 | **0.226** |
| recall | 0.254 | **0.358** |
| 사람 recall | 0.179 | **0.310** |
| 번호 바뀜 (100 매칭당) | **1.13** | 3.31 |
| 실행 때 LiDAR | **안 씀** | 씀 (위치) |

- MOTA = 추적 종합 점수. 놓침·잘못 찾음·번호 바뀜을 모두 뺀 값 (1 이 최고, 0 아래로도 내려감)
- recall = 정답 객체 중 찾은 비율
- 번호 바뀜 = 같은 객체의 번호가 중간에 바뀐 횟수
- 평가 5 clip. 기준선이 정면 카메라만 있어서 정면 시야 안에서만 비교
- 번호 바뀜은 기준선의 1/3 → 찾은 객체는 잘 유지함, 문제는 찾는 쪽

### 거리별 비교

| 자차와 거리 | 정답 수 | 우리 MOTA | 기준선 MOTA | 우리 recall | 기준선 recall |
|---|---|---|---|---|---|
| 0~20 m | 4,765 | 0.316 | **0.330** | 0.443 | **0.515** |
| 20~40 m | 6,301 | 0.043 | **0.234** | 0.220 | **0.345** |
| 40~80 m | 3,938 | −0.053 | **0.074** | 0.141 | **0.192** |

- 20 m 안은 기준선과 비슷하고, 20 m 밖에서 크게 떨어짐
- 기준선은 위치를 LiDAR 로 재고 우리는 카메라만 씀 → 멀수록 깊이 차이가 커짐
- 거리별 표는 점수 기준 0.6 하나로 잼 (위 표는 사람·차량 기준을 따로 둠)

## 4. 주행 영상

- 화면 구성
	- 위 = 카메라 5대 위에 우리 3D 상자
	- 아래 왼쪽 = 오프라인 라벨(정답), 아래 가운데 = 기준선(정면만), 아래 오른쪽 = 우리 BEV map
	- BEV map 의 번호 = 객체 번호, 꼬리 = 지난 3초 위치
- 199 프레임, 10 fps

**장면 8 · 밀집 도심**

![](../../res_wjdaksry/1210/trk5_bev/bev5_b0771c7e.mp4)

https://github.com/user-attachments/assets/95f814d2-fa7d-490b-ba12-72f3018543c1

- 13초쯤 앞쪽 멀리 있는 차량들을 못 잡음

**장면 13 · 맑은 도심 횡단보도**

![](../../res_wjdaksry/1210/trk5_bev/bev5_d102d1a5.mp4)

https://github.com/user-attachments/assets/e3498d11-ee04-40a8-9eea-91371eaeb3b7

- 4초쯤 횡단보도 사람 일부를 못 잡음

**장면 9 · 간선도로**

![](../../res_wjdaksry/1210/trk5_bev/bev5_3f6c11dd.mp4)

https://github.com/user-attachments/assets/66de5dd9-6fd4-4671-bf84-ab0a84270c39

**장면 14 · 흐린 마트 주차장**

![](../../res_wjdaksry/1210/trk5_bev/bev5_e816da1e.mp4)

https://github.com/user-attachments/assets/9183268f-4b2d-4624-99f2-1c64529fa9f3

**장면 15 · 고층 빌딩 도심**

![](../../res_wjdaksry/1210/trk5_bev/bev5_4e8c7918.mp4)

https://github.com/user-attachments/assets/4b5a6338-9338-4898-ab31-490a7b07ad2f

## 5. Tesla 에서 가져올 것

| 문제 | 가져올 것 | 노리는 것 |
|---|---|---|
| 알파마요 비전 인코더의 해상도 (16 px 한 칸, 해상도 1개) | RegNet + BiFPN (고해상도, 여러 해상도) | 먼 차량·사람 찾기 |
| 깊이 정확도 0.49 — push 는 칸마다 깊이 예측에 그대로 기댐 | transformer 기반으로 map 에서 정보 정합 후 pull | depth 개선 |
| LiDAR 는 closed loop 에서는 사용 불가 | 카메라만으로 깊이를 내야 함 | — |

- 계획: 알파마요 token 은 "무엇인지"를 맡고, 위치·작은 물체는 고해상도 특징이 맡도록 나눔
- RegNet 은 원본 영상이 필요함 → 지금 저장해 둔 token 으로는 학습 못 함 → 학습이 느려짐 (얼마나 느려질지 측정 필요)
- 판단 기준: 20~40 m recall, 사람 recall 이 기준선에 닿는지

### pull 로 바꾼 구조 (계획)

![](../../res_wjdaksry/1211/tesla_xattn/fig_tesla_bev_pull_plan.png)
- 그림: 5 카메라 → RegNet + BiFPN → BEV query 가 이미지에서 pull (cross-attention) → 2배 확대 → ConvGRU → track query decoder
	- 격자 크기·query 수는 Tesla 비공개라 우리 데이터에 맞춘 제안값. 아직 학습 안 함

**1. 이미지 쪽 (K, V)**
- 카메라 5대, 270 × 720 (가상 핀홀로 펴진 영상)
- RegNet + BiFPN, stride 16 → 카메라마다 17 × 45 칸 → 3,825 token, 256 차원
- K = 특징 + PE_cam (화소의 시선 방향 + 카메라 번호), V = 특징만 — V 에는 위치를 안 넣고 가져갈 내용만 둠

**2. BEV map 쪽 (Q)**
- 범위 앞 80 m · 뒤 48 m · 좌우 40 m, 2 m 칸 → 64 × 40 = 2,560 query
- Q = MLP( 칸 좌표 PE(x, y) ⊕ 문맥 요약(카메라 전체 평균 특징) )

**3. cross-attention**
- BEV 칸 하나가 3,825 token 전부와 점수를 매기고, 점수만큼 V 를 섞어 가져옴
- 깊이를 따로 출력하지 않음 → 같은 시선 위 10 · 19 · 30 · 45 m 칸 중 물체 크기·접지 높이가 맞는 19 m 칸 점수가 가장 높아짐
- push 처럼 칸마다 깊이 예측 하나에 기대지 않음 → 깊이 정확도 0.49 문제를 노림

**4. 뒤쪽은 지금 그대로**
- 256 × 64 × 40 → 2배 확대 → 128 × 80 (1 m) → ConvGRU (ego-warp) → track query decoder → 3D 상자 + 번호
- 학습 신호는 offline 3D 상자 정답 하나 — 끝까지 한 번에 학습 (MLP, W_k, W_v 포함)
- 미해결: 2,560 × 3,825 attention 이 4090 한 대에서 도는지는 계산량 추정이고 실측 아님

## 6. 피드백

| # | 피드백 | 지금까지 확인한 것 |
|---|---|---|
| 1 | 인코더 제대로 쓰는지 확인 | 12/08 공식 코드(transformers Cosmos3EdgeVisionModel)와 같은 사진으로 출력 비교 — 상대 오차 6.8e-7 (fp32). bf16 오차 9e-3 은 공식 모델 자체의 bf16 오차와 같음 |
| 2 | 엣지 인코더(증류) 문제인지, 알파마요2 인코더의 문제인지 → 그걸 썼음에도 안 나오면 | 지금 쓴 것은 Edge 쪽 인코더. Edge 아닌 알파마요 2 인코더로 같은 실험은 안 함 — 조사 결과는 8절 |
| 3 | 알파마요의 비전 인코더 구조 | 아래 표 |
| 4 | 데이터 동적 객체 추적하는 근거 링크 | 데이터셋 카드 https://huggingface.co/datasets/nvidia/PhysicalAI-Autonomous-Vehicles — labels/obstacle.offline (26.03 판에 추가, clip 의 97%). 객체마다 프레임별 track id 가 붙어 있음 |

### 알파마요 비전 인코더 조사

| 항목 | 내용 |
|---|---|
| 쓴 부분 | Alpamayo 2 Edge (nvidia/Alpamayo2-Edge) 의 비전 인코더만 — 언어 모델 · projector · 2×2 묶음(merger) 없음 |
| 구조 | SigLIP2 so400m 계열 ViT — 27층, 폭 1152, head 16, patch 16 px |
| 입력 → 출력 | 720 × 272 → 17 × 45 token. 화소 수 약 196k 로 알파마요가 원래 쓰는 양과 같음 |
| 쓰는 층 | 마지막 층 + 12층 특징을 이어 붙여 씀 |
| 가중치 | 공개 Cosmos3-Edge 비전 인코더와 437개 텐서가 모두 다름 (중간값 6.8 % 차이) → 알파마요 주행 학습 중 바뀐 것 |
| 안 한 것 | Edge 아닌 알파마요 2 인코더와 비교, 해상도를 올린 입력 시험 |

- 인코더는 공식 코드와 같은 값을 냄 → 남은 질문은 Edge 인코더 자체의 해상도·정보량
- 2×2 묶음 전 token 을 씀 — 알파마요 언어 모델이 받는 token 보다 칸이 4배 많음
- Edge 와 Edge 아닌 인코더 비교는 8절

## 7. ArtiFixer 연결 (계획)

![](../../res_wjdaksry/1212/pipeline/fig_pipeline_line_a.png)
- 그림: 전체 구조 — 주행 로그에서 두 갈래로 ArtiFixer 에 들어가고, 생성 영상을 고정된 Alpamayo 가 받음
	- 위 갈래: STORM (정적 장면) 새 시점 렌더 (RGB · opacity · depth) → adapter 로 add
	- 아래 갈래: 객체 track → 객체 token (상자 · 종류 · 번호, 256 차원) → cross-attention. 객체 track 은 학습 때 offline 3D 라벨, ADI · 실시간에선 Tesla식 BEV tracker
	- 되돌아오는 화살표 둘: closed loop (궤적대로 자차 pose → 다음 STORM 렌더), Alpamayo 를 ArtiFixer 의 지표 · 손실로 씀

- Tesla식 인코더는 Alpamayo 입력이 아니라 아래 갈래의 객체 token 공급원으로 들어감
- Alpamayo 는 고정 — fine-tune 하면 비교 기준이 깨짐

아래 그림은 이 중 ArtiFixer 안쪽 — 두 갈래가 block 의 어느 자리에 들어가는지.

![](../../res_wjdaksry/1210/trk5_bev/fig_artifixer_obj_xattn.png)
- 그림: ArtiFixer 논문 Fig. 3 (Transformer block) 위에 객체 조건을 더해 다시 그림. 빨강 = 추가할 부분 (계획, 아직 학습 안 함)

| 넣는 것 | 들어가는 자리 | 방식 | 이유 |
|---|---|---|---|
| Object Tokens — tracker 출력, 객체마다 256 | block 30개 모두, 기존 Cross-Attention 옆에 따로 둔 Object Cross-Attention | K = Linear( 객체 token ⊕ 상자 위치 PE ), V = Linear( 객체 token ) (zero-init) | 번호 · 겉모습은 화소 자리가 정해지지 않은 정보 → 화면 각 자리 (Q) 가 "여기 있는 건 몇 번 객체?" 를 찾아 읽음 |
| 3D Box Position — tracker 예측 상자를 지금 카메라 좌표 (u, v, 깊이) 로 옮김 | K 에만 더함 | PE | Q 는 이미 Camera Rays 로 지금 카메라 위치를 가짐 → K 도 같은 좌표계여야 점수가 위치를 반영 |

**상자는 라벨이 아니라 tracker 예측값**
- closed loop 에는 offline 라벨이 없음 → 객체 token 과 상자 모두 track query decoder 출력을 씀
- 학습 입력도 같은 조건 — 학습 로그에 tracker 를 돌린 예측 상자, 또는 라벨 상자에 tracker 오차만큼 noise 를 섞음 → 틀린 상자에도 버티도록
- closed loop 상자: 원래 로그의 tracker 상자를 world 좌표로 고정해 두고, 바뀐 자차 pose 의 카메라로 옮겨 씀 (다른 차는 로그대로, 반응 안 함)

**1. softmax 를 따로 둠**
- 같은 cross-attention 에 이어 붙이면 reference token 수천 개에 객체 수십 개가 묻힘
- reference 는 카메라끼리 상대 위치 (PRoPE), 객체는 3D 상자 위치 — 한 점수에 섞기 어려움
- ArtiFixer 도 text 와 reference 를 각자 K, V 로 따로 attention 하고 결과만 더함 (Wan 2.1 image-to-video 방식) → 객체가 세 번째 갈래

**2. 위치는 K 에 넣고 V 에는 안 넣음**
- PRoPE 는 token 에 더하는 값이 아니라, attention 안에서 Q 쪽 카메라와 K 쪽 카메라의 상대 위치를 점수에 반영하는 방식
- 객체도 같은 원리 — Q (지금 카메라) 와 K (상자 위치) 를 같은 좌표계로 맞춤. V 는 가져갈 내용 (번호 · 겉모습) 만

**3. Box Map add 는 뺌**
- "자기를 덮는 상자만 읽음" mask 를 쓰면, 덮는 상자가 하나인 자리는 softmax 가 항상 1 → 객체 token 을 상자 영역에 복사해 더하는 것과 같음 → Box Map add 와 중복
- 실제 쓸 때 상자는 BEV tracker 출력이라 오차가 있음 → 영역을 딱 자르면 차가 잘리거나 엉뚱한 자리에 생김
- 위치를 attention 점수로 찾게 하고, 학습 초기에 못 찾으면 투영 영역을 점수 가산점 (soft bias) 으로 추가

- zero-init = 학습 시작 때 0 이라 기존 ArtiFixer 출력을 안 바꾸고 출발
- 가려졌다 다시 나와도 같은 번호 → 같은 객체 token → 같은 겉모습이 목표


=====

> 피드백    


##  알파마요 비전 인코더 조사 — Edge 대 Teacher

> 피드백 2번 "엣지 인코더(증류) 문제인지, 알파마요2 인코더의 문제인지" 에 대한 조사

- Edge = Alpamayo 2 Edge (2B, 차 안 배포용). 우리가 쓰는 인코더
- Teacher = Alpamayo 2 Super (34B, 알파마요 큰 모델). "Edge 아닌 알파마요 2" 가 이것

### 답

- **Edge 문제가 아니라 알파마요 전체가 일부러 낮은 해상도를 씀**
	- 알파마요 모델 4개(R1 · 1.5 · 2 Teacher · 2 Edge) 모두 사진 한 장을 16.4만~19.7만 px 로 줄여 넣음 (2025-11 R1 부터 안 바뀜)
	- NVIDIA 논문 3.2.1절: 차 안에서 돌려야 해서 token 을 최대한 적게 내는 쪽으로 설계 (https://arxiv.org/abs/2511.00088)
	- token 을 20배 줄여 사진당 8개만 써도 궤적 오차가 2% 줄었다고 보고 (논문 Table 13)
	- 다만 NVIDIA 는 궤적 오차만 봄 → 먼 차를 찾는 데 충분한지는 확인 안 됨
	- Teacher 인코더의 바탕(Qwen3-VL)은 원래 1,677만 px 까지 받음 → 해상도를 막는 건 인코더가 아니라 알파마요 설정값
- Teacher 로 바꿔도 칸 수는 그대로 — 바뀌는 건 칸 하나에 담기는 정보의 질

```
[Edge]     카메라 6대 22장 → 16 px 칸 → ViT 27층 → 마지막 층만 4칸씩 묶기          → 언어 모델 2B
[Teacher]  카메라 6대 24장 → 16 px 칸 → ViT 27층 → 마지막 층 + 8·16·24층 4칸씩 묶기 → 언어 모델 32B
```

| | Edge | Teacher |
|---|---|---|
| 칸 크기 · ViT 크기 | 16 px · 27층 · 폭 1152 | 같음 |
| 정면 화소 | 같음 | 같음 |
| 측면 · 후방 화소 | 정면의 절반 | 정면과 같음 |
| 넘기는 층 | 마지막 층만 | 마지막 층 + 중간층 3개 (DeepStack) |
| 출발 모델 | Cosmos 3 Edge | Cosmos 3 Super Reasoner |

- 우리 tracker 는 이미 중간층(12층)을 꺼내 쓰므로 Teacher 의 중간층 이점은 작을 것으로 추정

### 먼 차가 몇 칸에 들어가나

| 카메라 | 시야 | 40 m 앞 차 (폭 1.8 m) | 20 m 앞 차 |
|---|---|---|---|
| 우리 가상 카메라 (5대) | 90° | 약 1칸 | 약 2칸 |
| 알파마요 정면 광각 | 120° | 약 0.8칸 | 약 1.5칸 |
| 알파마요 정면 망원 | 30° | **약 3칸** | **약 6칸** |

- 우리 칸은 알파마요 광각보다 이미 촘촘함 — 차이는 **정면 망원 카메라** (우리 tracker 에는 없음)
- 망원 영상은 데이터셋 원본의 우리 clip 1,394개 · 평가 5개에 모두 있음, 로컬에는 안 받아 둠 (약 16 GB)
- Edge 가 Teacher 에서 증류됐다는 공식 언급은 없음 → 피드백의 "증류" 전제는 확인 안 됨
- **판단 필요**: 망원 추가(약 16 GB) 와 Teacher 인코더 교체(4.9 GB) 중 무엇부터 할지

#### 출처

- 화소 예산 · 인코더 설정: HuggingFace nvidia/Alpamayo-R1-10B, Alpamayo-1.5-10B, Alpamayo2-Super, Alpamayo2-Edge 모델 설정
- Edge 카메라 구성: https://github.com/NVlabs/alpamayo2-edge
- Teacher 카메라 구성: https://github.com/NVlabs/alpamayo2 , https://huggingface.co/nvidia/Alpamayo2-Super
- 설계 의도 · Table 13: https://arxiv.org/abs/2511.00088 (3.2.1절, 6.7절)

## next step
