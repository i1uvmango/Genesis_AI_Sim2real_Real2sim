# ArtiFixer Stage-1 Fine-tune: Box-hole Actor Insertion
> 움직이는 사람·차 자리를 비워 두고(opacity 0) ArtiFixer 1단계 teacher 가 조건 map 을 보고 그 자리에 객체를 그리도록 fine-tune 한 1~3차 결과

## 용어

| 용어 | 정의 |
|---|---|
| ArtiFixer 1단계 teacher | Wan2.1 1.3B bidirectional video diffusion. 망가진 렌더 + opacity + 참조 사진 → 깨끗한 영상. 공개 가중치에서 시작 |
| 공개 ArtiFixer | fine-tune 하지 않은 공개 1단계 teacher (비교 기준) |
| box-hole | 움직이는 객체의 3D 상자를 화면에 투영한 영역. opacity 0 으로 비워 모델이 그 자리를 새로 그리게 함. 상자 앞을 가리는 정적 물체는 남김 |
| condition map (조건 map) | 4채널 그림 — R 사람 상자, G 차량 상자, B 속도(m/s × 20), A 골격(다리 255, 팔 180, 몸통 120). 학습 골격은 실제 사진의 ViTPose |
| condition adapter | transformer block 마다 붙인 zero-init Linear(256 → hidden). opacity 가 들어가는 같은 자리에 더함 — 첫 step 은 공개판과 동일 |
| LoRA | self-attention q/k/v/out 에 붙인 rank 16 저차 행렬. 나머지 가중치는 고정 |
| box loss weight | 상자 안 latent 의 loss 가중치. 1 = 일반 MSE |
| ego mask | 자차 보닛 영역. 30% 이상 보닛인 latent 칸은 loss 0 |
| 참조 사진 (reference) | STORM 이 입력으로 본 시각의 실제 사진. clip 당 39장(5 프레임마다), 학습 때 그중 1~12장 무작위 |
| 물체 보이는 참조 (actor refs) | 해당 구간의 사람·차가 크게 보이는 참조 사진을 우선 넣는 방식 |
| big-actor window | 21 프레임 중 절반 이상에 큰 객체가 있는 학습 구간 — 사람 상자 높이 15% 이상 + 골격 30 px 이상, 또는 차량 상자 면적 3% 이상 |
| hole PSNR | 비운 영역(구멍) 안에서만 잰 실제 사진 대비 PSNR |
| in-box detection rate (상자 안 검출률) | 상자 안에 실제로 사람·차가 그려졌는지. 평가 방법 절 참조 |
| 조건 끔 | 같은 checkpoint 에 조건 map 을 전부 0 으로 넣고 추론 |
| 1차 a / b / c | 학습 부위만 다른 500 step 시험 — a = LoRA 만, b = condition adapter 만, c = adapter + LoRA |
| 2차 (s1b) | c 구성에 학습 데이터·loss·조건 입력을 고친 1,500 step 학습 |
| 3차 (s1c) | 2차에 ego mask 와 물체 보이는 참조를 더한 3,000 step 학습 |

## 요약

**결과**
* 3차(s1c) 사람 상자 안 검출률 **91.7%** — 공개 ArtiFixer 8.3%, 1차 c 9.0%. 차량 94.8% (공개 44.8%)
* hole PSNR 9.14 → **18.43 dB** (공개 → 3차, 평가 장면 4개 × 252 프레임)
* 조건 map 을 끄면 사람 검출률 91.7% → 41.0% — 사람을 그리게 만드는 것은 조건 map
* 2차가 모든 장면에 그리던 자차 보닛은 ego mask 로 사라짐

**미해결**
* 겉모습이 실제와 다름 — 갈색 재킷 → 어두운 적갈색, 검은 차 → 은색
* 물체 보이는 참조를 넣어도 검출률 +0.7%p, 색 변화 없음 → 참조 사진에서 겉모습을 가져오지 못하는 것으로 보임
* 21 프레임 · 학습 clip 50개 · 4090 1대 규모 시험. 81 프레임, 2·3단계(causal 변환·DMD)는 아직 안 함
* **판단 필요**: 색 문제의 두 가설(조건 map 빨강이 옷 색으로 샘 / 참조 겉모습 전달 실패) 중 어느 쪽을 먼저 확인할지

---

## 실험 설정

| 항목 | 내용 |
|---|---|
| 입력 | STORM v3 주행 렌더(움직이는 Gaussian 제거) + box-hole opacity + 조건 map |
| 정답 | 같은 시각 전방 카메라 실제 사진 |
| clip | Alpamayo 54개 — 학습 50 / 평가 4 (걷는 사람·차가 많은 clip, STORM 학습에도 안 쓴 clip) |
| 길이 / 해상도 | 21 프레임 / 720×270 출력 |
| 평가 | 장면 4개 × 구간 3개 × 21 프레임 = **252 프레임**, 50 step, 참조 12장 균등 |
| 장비 | RTX 4090 1대, **3.6 s/step 실측** (500 step 30분, 3,000 step 2시간 59분) |
| 묶음 | 1 clip × gradient accumulation 2 |

**학습 코드는 ArtiFixer 공식 그대로, adapter·loss·참조 선택만 바깥에서 덧붙임**

* 공개 teacher 는 학습 시작점 형식(DCP)으로 바꿔 넣음
* 10 Hz 주행 로그의 자세 이동 기준만 1 m → 6 m 로 올림 (12/04 문서와 같음)

## 조건 map 주입 구조 — ArtiFixer 의 opacity·raymap 방식을 따라 넣어 봄

> ArtiFixer 는 이미 화소 단위 조건 두 개(opacity, 카메라 raymap)를 받고 있음 → 조건 map 도 같은 길로 넣어 봄

![](../../res_wjdaksry/1205/af_stage1/fig3_cond_adapter.png)
* 출처: ArtiFixer 논문 Fig. 3 (Transformer block) 위에 우리 adapter 를 더해 다시 그림 (GPT 이미지 생성). 빨강 = 우리가 추가한 부분
* Camera Rays·Opacity 는 논문 그대로 block 마다 Linear → ⊕ 로 토큰에 더함. Condition Map 은 Opacity 와 **같은 ⊕** 에 더해짐

| 입력 | ArtiFixer 가 넣는 방법 | 우리 |
|---|---|---|
| 망가진 렌더 | VAE latent → patch embedding (본류) | 그대로 |
| **opacity** | 토큰 칸(16×16 px × 4 프레임)마다 묶어 → block 마다 Linear → 토큰에 더함 | 그대로 |
| **카메라 raymap** | 화소별 광선을 토큰 칸마다 묶어 → block 마다 Linear → 토큰에 더함 | 그대로 |
| 참조 사진 카메라 | attention 의 위치 인코딩(PRoPE)으로 | 그대로 |
| **조건 map (추가)** | — | 토큰 칸마다 pooling 해 256 값 → block 마다 **zero-init Linear(256 → hidden)** → opacity 와 같은 자리에 더함 |

```
조건 map 4채널 (사람 상자 / 차량 상자 / 속도 / 골격)
→ 토큰 칸 = 4 프레임 × 16×16 px → pooling 4×4 → 4 × 4×4 × 4ch = 256
→ block 30개 각각 Linear(256 → hidden) → opacity 토큰에 더함
```

**새로 만든 구조가 아니라 opacity·raymap 이 들어가는 자리에 채널 하나를 더 꽂은 것**

* zero-init → 학습 첫 step 은 공개판과 출력이 같음
* 학습 중 10% 는 조건 map 을 0 으로 넣음 (condition dropout) → "조건 끔" 평가가 가능한 이유

### ControlNet 과 다른 점

![](../../res_wjdaksry/1205/af_stage1/fig3_controlnet.png)
* 비교용 그림 (학습 안 함): 같은 Fig. 3 에 ControlNet 식 branch 를 붙인 경우. 출처: ArtiFixer 논문 Fig. 3 위에 다시 그림 (GPT 이미지 생성). 빨강 = 추가되는 부분
* 조건 map → Patch Embed → **block 을 복사한 branch** (Self-Attention·Cross-Attention·FFN) → zero-init Linear → block 출력에 더함. 위 우리 그림은 이 branch 없이 Linear 하나뿐

| | ControlNet (원본, Cosmos-Transfer1 등) | 우리 condition adapter |
|---|---|---|
| 구조 | base 모델 block 일부를 **복사한 별도 branch** 가 조건을 처리 → 출력을 base 에 더함 | 별도 branch 없음. block 마다 **Linear 1개** 를 opacity 옆에 둠 |
| 조건 처리 깊이 | 복사한 transformer/conv 층을 여러 개 거침 — 조건끼리·영상과 섞어서 봄 | 토큰 칸 하나의 값을 선형 변환만 함 — 이웃 칸은 base 의 attention 이 대신 봄 |
| 새 parameter | 복사한 block 만큼 (base 의 수십 %) | 11.84M (base 1.3B 의 0.9%) |
| 학습 시작 | zero conv / zero linear 로 base 와 같은 출력에서 시작 | 같음 (zero-init) |
| 모달리티 추가 | 모달리티마다 branch 하나 (Cosmos-Transfer1) | 채널만 늘림 |

**zero-init 로 base 를 지키는 원리는 같고, 차이는 조건을 처리하는 층의 깊이**

* ControlNet 은 조건 map 이 복잡해도(edge·depth·segmentation 영상) branch 가 해석함. 우리는 상자·골격처럼 단순한 map 이라 Linear 로 충분한지 시험한 것
* 색이 틀리는 문제(재검토 절)가 adapter 표현력 부족 탓인지는 미검증

### 시간 비용

| 구성 | 학습 (s/step) | 추론 (21 프레임 구간 하나, 50 step) | 출처 |
|---|---|---|---|
| 공개 ArtiFixer (조건 없음) | – | 33.0 s | 실측 |
| 1차 a — LoRA 만 | 3.56 | – | 실측 |
| 1차 b — adapter 만 | 3.52 | – | 실측 |
| 1차 c / 3차 s1c — adapter + LoRA | 3.58 / 3.57 | 33.6 s (**+1.9%**) | 실측 |
| ControlNet (SD 원본 논문) | +34% / step, 메모리 +23% | 복사한 층만큼 증가 | 논문 값 |
| ControlNet 을 Wan 1.3B 에 붙인다면 | 복사 block 수 ÷ 30 만큼 증가 (절반 복사 시 ≈ +50%) | 같은 비율 | 추정 |

**adapter 추가 비용은 학습 측정 오차 수준, 추론 +0.6 s (+1.9%)**

* 학습: RTX 4090, 진행 막대의 마지막 s/it. a·b·c 차이 0.06 s 이내 → adapter 를 붙여도 step 시간이 안 늘어남
* 추론: RTX 4090, 평가 구간 12개의 출력 파일 저장 간격 평균 (저장 시간 포함). +1.9% 에는 LoRA 몫도 들어 있음
* 공개 ArtiFixer 의 112 ms/프레임은 3단계 증류(4 step) 모델 수치 — 여기 50 step 1단계 teacher 와 비교하면 안 됨

## 조건 정보별 의존성

조건으로 쓸 수 있는 정보 세 가지 — 지금 s1b·s1c 가 쓰는 것은 **3D 상자 + 골격** 뿐

| 정보 | 무엇에 의존하나 | 새 시점 (novel view) | 다른 데이터 (ADI 등) | 추가 시간 | s1b·s1c |
|---|---|---|---|---|---|
| **3D 상자 track** (R·G·B 채널) | NVIDIA 가 미리 단 오프라인 라벨(알파마요 `obstacle.offline`) + 카메라 자세 | O — 3D 라 어느 카메라로도 투영 | X — 라벨 없음. 3D 검출·추적기를 따로 돌려야 함 | 0 (라벨 읽기) | 사용 |
| 골격 (A 채널) | ViTPose 를 **실제 사진** 에 돌린 결과 | X — 실제 사진이 없는 시점은 골격도 없음 | O — 사진만 있으면 됨 | 사진마다 추론 | 사용 |
| class map | 2D segmentation 모델(SegFormer·EoMT 등)을 실제 사진에 돌린 결과 | X — 실제 사진에만. 새 시점은 STORM 이 class 를 같이 렌더해야 함 | O | 6장 29 ms (EoMT, 12/04 표) | 안 씀 |
| Alpamayo latent | Alpamayo 2 Edge 모델 (SigLIP2 + 언어 모델) + 알파마요 카메라 6대 배치의 22장 | X — 실제 사진 입력 | 카메라 배치가 다르면 불확실 | 22장 125 ms + α (12/04 표) | 안 씀 |

**novel view 와 다른 데이터에 모두 쓸 수 있는 정보는 없음 — 3D 상자는 데이터에, 나머지는 실제 사진에 묶임**

* 3D 상자가 지금 잘 되는 이유는 알파마요에 NVIDIA 라벨이 있어서임. ADI·실시간 주행으로 가면 3D 검출기 비용과 오차가 새로 생김
* 골격은 평가에서도 실제 사진의 ViTPose 를 씀 → 실제 사진이 없는 novel view 에서는 골격을 따로 만들어야 함 (미해결)
* class map·Alpamayo latent 는 화소 위치 정렬 여부가 다름 — class map 은 같은 adapter 길로 넣을 수 있고, Alpamayo latent 는 위치가 없어 cross-attention 이 필요

### 왜 3D 상자만 넣었나

| 정보 | 생김새 | 지금 adapter 로 넣을 수 있나 | 넣지 않은 이유 | 쉬운 예 |
|---|---|---|---|---|
| **3D 상자** | 3D 공간의 상자 + ID → 화면에 투영하면 "여기 사람" 칸 | O (채널 추가) | — (넣음) | 지도 위에 "여기 사람 있음" 핀 |
| class map | 화소마다 종류(도로·차·사람). 같은 종류끼리는 구분 안 됨 | **O** (채널 추가, 구조 그대로) | 상자(위치·종류) + 골격(모양)과 정보가 겹쳐 후순위 | 사진 위에 종류별로 색칠 |
| Alpamayo latent | 장면 전체를 요약한 숫자 묶음. 화소 위치 없음 | **X** — cross-attention 층을 새로 붙여야 함 | 구조 변경 + 22장 125 ms + α + 효과 근거 없음 | 사진에 대한 한 줄 설명문 |

**3D 상자를 먼저 넣어 검증함. class map 은 넣을 수 있지만 겹쳐서 미룸, Alpamayo latent 는 구조를 바꿔야 해서 뺌**

* "같은 자리에 더하기" (adapter) 는 화소 위치가 있는 정보만 가능 — 상자·골격·class map
* 위치 없는 정보 (Alpamayo latent) 는 텍스트 조건처럼 attention 으로 넣어야 해서 새 층·새 학습이 필요

![](../../res_wjdaksry/1205/af_stage1/fig3_classmap.png)
* class map 을 넣는다면 (학습 안 함): 조건 map 4채널에 class map C채널을 이어 붙여(concat) **같은 Linear·같은 ⊕** 로 들어감. Linear 입력만 256 → 256 + 64C 로 늘어남 (채널 하나 = 4 프레임 × 4×4 = 64 값). 점선 = 가능하지만 학습 안 한 부분
* 구조 변경 없음 — 시간 비용도 우리 adapter 와 같은 수준 (+ segmentation 추론 시간)

![](../../res_wjdaksry/1205/af_stage1/fig3_alpamayo_latent.png)
* Alpamayo latent 를 넣는다면 (학습 안 함): 화소 위치가 없어 ⊕ 에 더할 수 없음 → block 마다 **새 Cross-Attention 층** 을 끼움. 영상 토큰이 Q, latent (SigLIP2 토큰, 이미지당 약 90~180개 × 22장) 를 Linear projection 한 것이 K·V. zero-init gate 로 처음엔 출력 0. 점선 = 구조 변경이 필요한 부분
* 새 attention 층 30개 + 그 학습이 필요하고, 토큰 수만큼 attention 계산이 늘어남 → 이 비용 때문에 이번 단계에서 뺌
* 두 그림 모두 출처: ArtiFixer 논문 Fig. 3 위에 다시 그림 (GPT 이미지 생성)

## 평가 방법

| 지표 | 계산 | 보는 것 |
|---|---|---|
| hole PSNR | 구멍 픽셀만, 프레임별 PSNR 평균 | 실제 사진과의 픽셀 차이 |
| 상자 안 검출률 | SAM3 문장 prompt(`person` / `car`·`truck`·`bus`, 임계 0.4)로 검출 → 검출 bbox 의 60% 이상이 상자 안 + 높이가 상자의 40% 이상이면 "그려짐" | 상자에 객체가 실제로 있는가 |
| rate_seen | 실제 사진에서 SAM3 가 찾은 상자만 분모 (가려지거나 잘린 객체 제외) | 위와 같음, 공정 비교용 |

> hole PSNR 은 구멍을 배경으로 채워도 오른다 — 1차에서 이것 때문에 검출률을 따로 만듦

* 판정 대상 상자: 사람은 화면 높이 15% 이상(41 px), 차량은 면적 1% 이상
* 실제 사진 기준 사람 144 / 177, 차량 134 / 170 이 검출됨 → rate_seen 분모

## 학습 경과

| 차수 | 바꾼 것 | 학습 parameter | LR | step | 학습 구간 | 시간 |
|---|---|---|---|---|---|---|
| 1차 a | LoRA 만 | 5.90M | 1e-5 | 500 | 전체 구간 | 30분 |
| 1차 b | condition adapter 만 | 11.84M | 1e-5 | 500 | 전체 구간 | 30분 |
| 1차 c | adapter + LoRA | 17.74M | 1e-5 | 500 | 전체 구간 | 30분 |
| 2차 s1b | c + big-actor window, box loss ×10, 골격 5 px, max pooling | 17.74M | **1e-4** | 1,500 | 1,133개 (사람 883 / 차량 250) | 1시간 30분 |
| 3차 s1c | s1b + ego mask, 물체 보이는 참조 3장 | 17.74M | 1e-4 | 3,000 | 1,133개 | 2시간 59분 |

**나머지 1.3B 가중치는 전부 고정 — 매 차수 새로 붙인 adapter·LoRA 만 학습**

* checkpoint 는 전체 모델 6.5 GB (마지막 것만 저장)

### 1차 실패 — 상자를 배경으로 채움

| run | hole PSNR (dB) | 사람 rate_seen |
|---|---|---|
| 공개 ArtiFixer | 9.14 | 8.3% |
| a (LoRA) | 15.05 | – |
| b (adapter) | 13.44 | – |
| c (adapter + LoRA) | **16.01** | **9.0%** |
| c 조건 끔 | 14.75 | – |

**PSNR 은 7 dB 올랐지만 사람은 거의 안 그림 — 구멍을 주변 배경으로 메운 것**

![](../../res_wjdaksry/1204/af_stage1/stage1_e816da1e_mid.png)
* 위 줄: 실제 사진 / 입력(검정 = 구멍, 노랑 = 골격) / 공개 ArtiFixer / c 조건 끔
* 아래 줄: a / b / c / 조건 map — 사람 자리(빨강 상자)가 셋 다 빈 주차장

![](../../res_wjdaksry/1204/af_stage1/stage1_e816da1e.mp4)

<!-- github URL: ~/Downloads/ISSUE_1205/1_artifixer_1단계1차_e816da1e.mp4 업로드 후 붙일 것 -->

#### 원인 → 2차에서 고친 것

| 원인 (가설) | 고친 것 |
|---|---|
| 큰 사람이 있는 구간이 적음 → 평균 loss 에서 객체 비중 미미 | big-actor window 만 학습 |
| 상자는 화면의 일부 → 배경으로 메워도 loss 가 작음 | 상자 안 loss ×10 |
| 골격 선 1~2 px → 16×16 평균 pooling 에서 거의 0 | 골격 5 px 로 두껍게, max pooling |
| zero-init 새 층에 공개판 LR 1e-5 → 500 step 동안 거의 안 움직임 | LR 1e-4 |

* 네 가지를 한꺼번에 바꿔서 각각의 기여는 분리하지 않음

### 2차 s1b — 사람은 그리지만 보닛과 색이 틀림

| run | hole PSNR (dB) | 사람 rate_seen | 차량 rate_seen |
|---|---|---|---|
| 1차 c | 16.01 | 9.0% | 86.6% |
| 2차 조건 끔 | 16.94 | – | – |
| 2차 s1b | **17.92** | **90.3%** | **94.8%** |

**사람 검출률 9.0% → 90.3%. 대신 새 문제 2개**

* 보닛: 평가 장면 4개 모두에 자차 보닛을 그림 — 입력 렌더에는 보닛이 없고 정답 사진에는 있음 → 보닛 그리기를 학습
* 겉모습: 갈색 재킷 → 붉은 옷, 검은 차 → 파란 차. 학습 표본의 참조 1~12장이 무작위라 사람이 안 보이는 경우가 많음 → 색을 지어냄 (가설)

## 결과 — 3차 s1c

| run | hole PSNR (dB) | 사람 rate_seen (/144) | 차량 rate_seen (/134) |
|---|---|---|---|
| 공개 ArtiFixer | 9.14 | 8.3% | 44.8% |
| 1차 c | 16.01 | 9.0% | 86.6% |
| 2차 s1b | 17.92 | 90.3% | 94.8% |
| 2차 + 물체 보이는 참조 | – | 91.0% | 94.8% |
| 3차 조건 끔 | 17.55 | 41.0% | 88.1% |
| 3차 s1c | **18.43** | 91.7% | 94.8% |
| 3차 + 물체 보이는 참조 | **18.43** | **92.4%** | 94.8% |

**3차가 전 지표 최고. 다만 2차 대비 차이는 PSNR +0.51 dB, 사람 +1.4%p**

* 조건 끔 41.0% 대 91.7% → 사람 생성은 조건 map 이 끌고 감. 끄고도 41% 인 것은 "구멍 = 객체 자리" 를 데이터에서 배운 몫으로 보임
* 차량은 1차 c 도 86.6% — 차량 검출률은 run 차이를 잘 못 가름, 차량은 영상으로 판단

### 주요 장면

![](../../res_wjdaksry/1204/af_stage1c/stage1c_key.mp4)

<!-- github URL: ~/Downloads/ISSUE_1205/2_artifixer_1단계_주요장면_s1b_s1c.mp4 업로드 후 붙일 것 -->

* 칸 배치: 위 실제 사진 | 입력, 아래 2차 s1b | 3차 s1c
* 장면 순서: e816da1e(주차장 보행자) → 2dde95eb(앞 차량 3대) → d102d1a5

![](../../res_wjdaksry/1204/af_stage1c/stage1c_e816da1e_mid.png)
* 위 줄: 실제 / 입력 / 공개 / 2차 — 2차는 화면 아래에 보닛을 그림
* 아래 줄: 3차 조건 끔(사람 없음) / 3차 / 3차 + 물체 보이는 참조 / 조건 map

![](../../res_wjdaksry/1204/af_stage1c/stage1c_2dde95eb_mid.png)
* 실제 왼쪽 앞 차는 검정 → 2차 파랑, 3차 은색. 위치·크기·차로는 맞음

| 확인 항목 | 2차 s1b | 3차 s1c |
|---|---|---|
| 상자 자리에 객체 | O | O |
| 자차 보닛 | 4장면 모두 그림 | **안 그림** |
| e816da1e 재킷 (실제 갈색) | 붉은색 | 어두운 적갈색 |
| 2dde95eb 앞 차 (실제 검정) | 파랑 | 은색 |

**보닛은 해결, 색은 가까워졌지만 여전히 틀림**

## 재검토 — 겉모습은 참조 사진에서 오지 않는다

3차의 물체 보이는 참조는 "참조에 사람이 보이면 옷 색을 가져올 것" 이라는 가설로 넣은 것.

| 비교 | 사람 rate_seen | hole PSNR | 색 |
|---|---|---|---|
| 2차 → 2차 + 물체 보이는 참조 | 90.3% → 91.0% | – | 그대로 |
| 3차 → 3차 + 물체 보이는 참조 | 91.7% → 92.4% | 18.43 → 18.43 | 그대로 |

**추론 때 사람 보이는 참조 4장을 넣어도 결과가 거의 안 바뀜 — 가설 기각**

* 남은 가설 1: 조건 map 의 빨강(사람 채널)이 옷 색으로 샘 — 2차의 붉은 옷이 이쪽을 가리킴
* 남은 가설 2: teacher 가 참조에서 겉모습을 옮기지 못함 — 공개판 학습 데이터(DL3DV)는 정적 장면이라 참조 속 물체가 같은 자리에 있음. 우리 데이터는 객체가 자리를 옮김
* 둘 다 미검증. 3차 학습 중 참조 3장을 넣었는데도 색이 안 맞은 점은 가설 2 쪽에 가까운 것으로 보임

> 평가 장면 4개 · 252 프레임 규모라 1%p 차이는 상자 2개 수준 — 2차 ↔ 3차 검출률 차이는 오차 범위로 봐야 함

<details>
<summary><b>재현 경로</b> — 스크립트·checkpoint·결과 위치 (펼치기)</summary>

| 항목 | 경로 (instant_nurec 기준) |
|---|---|
| 1차 실행 | `research/storm/ft/run_af_stage1_chain.sh` |
| 2차 실행 | `research/storm/ft/run_af_s1b.sh` |
| 3차 실행 | `research/storm/ft/run_af_s1c.sh` |
| 조건 adapter · loss | `research/storm/ft/af_cond_adapter.py` |
| 데이터 (1차 / 2차 / 3차) | `af_stage1_data.py` / `af_stage1b_data.py` / `af_stage1c_data.py` |
| 평가 추론 · 검출률 | `af_stage1_infer.py` / `af_stage1_detrate.py` |
| checkpoint | `results/alpamayo/af_stage1/runs/s1b`, `runs/s1c` (1차 a·b·c 는 12/05 삭제) |
| 평가 출력 | `results/alpamayo/af_stage1/eval`, `eval_s1b`, `eval_s1c` |
| 수치 | `res_wjdaksry/1204/af_stage1*/` 의 holepsnr · detrate json |

</details>

## next step
