# ArtiFixer Stage-1 Fine-tune: Box-hole Actor Insertion
> 움직이는 사람·차 자리를 비워 두고(opacity 0) ArtiFixer 1단계 teacher 가 조건 map 을 보고 그 자리에 객체를 그리도록 fine-tune 한 결과

## 용어

| 용어 | 정의 |
|---|---|
| ArtiFixer 1단계 teacher | Wan2.1 1.3B bidirectional video diffusion. 망가진 렌더 + opacity + 참조 사진 → 깨끗한 영상. 공개 가중치에서 시작 |
| 공개 ArtiFixer | fine-tune 하지 않은 공개 1단계 teacher (비교 기준) |
| box-hole | 움직이는 객체의 3D 상자를 화면에 투영한 영역을 opacity 0 으로 비운 것. 상자 앞을 가리는 정적 물체는 남김 |
| condition map (조건 map) | 4채널 그림 — R 사람 상자, G 차량 상자, B 속도(m/s × 20), A 골격(다리 255, 팔 180, 몸통 120) |
| condition adapter | transformer block 마다 붙인 zero-init Linear(256 → 1536). opacity 와 같은 자리에 더함 |
| LoRA | self-attention q/k/v/out 에 붙인 rank 16 저차 행렬. 나머지 가중치는 고정 |
| 참조 사진 (reference) | STORM 이 입력으로 본 시각의 실제 사진. clip 당 39장, 학습 때 그중 1~12장 무작위 |
| 물체 보이는 참조 | 해당 구간의 사람·차가 크게 보이는 참조 사진을 우선 넣는 방식 |
| big-actor window | 21 프레임 중 절반 이상에 큰 객체가 있는 학습 구간 |
| ego mask | 자차 보닛 영역. 30% 이상 보닛인 latent 칸은 loss 0 |
| hole PSNR | 비운 영역 안에서만 잰 실제 사진 대비 PSNR |
| 상자 안 검출률 (rate_seen) | 상자 안에 실제로 사람·차가 그려졌는지. 실제 사진에서 보이는 상자만 분모 |
| 조건 끔 | 같은 checkpoint 에 조건 map 을 전부 0 으로 넣고 추론 |
| 최종 모델 (s1c) / 중간 모델 (s1b) | 최종 = "최종 학습 구성" 전부. 중간 = ego mask·물체 보이는 참조를 넣기 전 (그림 비교용) |

## 요약

**쉽게 말하면** 영상 생성 AI(ArtiFixer)를 우리 주행 데이터로 추가 학습시켜, 3D 거리 장면에서 사람과 차가 있어야 할 자리를 비워 두면 AI가 그 자리에 사람과 차를 새로 그려 넣게 만들었음. 사람 다리 움직임은 기존보다 자연스러워졌지만, 약 2초마다 옷 색이 바뀌는 문제가 남음.

**결과**
1. ArtiFixer는 세 단계로 만들어짐 — 1단계 teacher(양방향, 50 step) → 2단계 causal 변환(앞 프레임만 보고 이어서 생성) → 3단계 DMD 증류(4 step). 보통 쓰는 공개 모델은 3단계 DMD 모델이고, 1단계 teacher 가중치도 함께 공개되어 있음.
2. 3단계 모델을 우리 task에 맞추려면 그 task를 아는 teacher가 먼저 있어야 함. 공개 teacher는 정적 장면 복원만 배워 동적 객체를 다룰 줄 모름 → 공개 1단계 teacher를 우리 데이터로 직접 fine-tune함. 논문은 세 단계를 GPU 128개로 학습했고 우리는 RTX 4090 1대라 1단계만 시험함.
3. 구조는 adapter 형태 — raymap·opacity가 들어가는 방식과 같게, 조건 map을 토큰 칸마다 묶어 transformer block마다 zero-init Linear로 projection해 더함. attention에는 LoRA. 학습하는 것은 합쳐 17.7M이고 본체 1.3B는 고정.
   * zero-init 효과: 학습 첫 step에는 adapter 출력이 0이라 공개 모델과 결과가 똑같음 → 공개 모델 능력을 망가뜨리지 않고 새 조건의 영향만 조금씩 키움 (ControlNet의 zero convolution과 같은 원리)
4. 움직이는 객체의 3D moving box를 화면에 투영해 그 자리를 opacity 0으로 비움 → ArtiFixer가 그 자리를 명시적으로 새로 그림. 나머지 배경의 prior는 STORM이 만든 Gaussian 렌더(움직이는 Gaussian 제외). box 자리에는 사람·차 구분, 속도, 골격 그림(조건 map)을 줌.
5. 비운 자리에 사람을 그리는 비율이 공개 1단계 teacher 8.3% → fine-tune 91.7%. 같은 STORM 렌더에 공개 3단계 모델을 쓴 기존 방식(80.6%)보다도 높음. 영상으로 보면 사람 다리·골격 움직임이 3단계 모델보다 자연스러움 (영상으로 본 판단, 다리 관절 정량은 아직 안 잼).

**미해결**
* **일관성 — 1단계 모델이라 21 프레임(2.1초) 구간을 따로 생성 → 구간 경계에서 옷·차 색이 바뀜.** 경계 변화량 비(경계 / 구간 안)가 실제 1.20, 우리 2.24. 3단계 모델은 causal이라 clip 전체를 이어서 생성해 이 문제가 적음 → 2단계 causal 변환이 필요한 이유
* 상자 안 색은 기존 방식이 더 실제에 가까움 (상자 PSNR 18.80 대 17.44) — 기존 방식은 STORM이 복원한 색을 남기고, 우리는 비운 자리를 새로 지어냄. 참조 사진에서도 겉모습을 못 가져옴 → 12/07 STORM 객체 색을 opacity 0~0.6으로 섞어 넣는 재학습 진행 중
* 다리가 흐릿함 → 사람 한 명이 모델 안에서 token 4개 높이라 표현할 자리가 부족한 것으로 보임
* **한계 — Alpamayo 데이터에 3D box 라벨(track 포함)이 있어서 가능했음.** ADI 데이터는 우리가 직접 라벨링하거나 검출·추적 모델로 만들어야 함


---

## 원리

### 1. 무엇을 학습하나 — 비운 자리를 조건 map 을 보고 채움

```
STORM 렌더 (움직이는 Gaussian 제거)
  → 움직이는 사람·차의 3D 상자 자리를 opacity 0 으로 비움 (box-hole)
  + 조건 map  (그 자리에 무엇이, 어떤 자세로)
  + 참조 사진 (실제 사진 1~12장 — 겉모습 힌트)
  → ArtiFixer 1단계 teacher → 정답: 같은 시각 실제 사진
```

| 입력 | 내용 | 쉬운 예 |
|---|---|---|
| 망가진 렌더 | 움직이는 객체를 뺀 STORM 렌더 | 사람을 지운 배경 사진 |
| opacity | 렌더를 믿을 만한 정도. 상자 자리는 0 | "여기는 새로 그려라" 표시 |
| 조건 map | 사람 상자 / 차량 상자 / 속도 / 골격 4채널 | "여기 사람, 이런 자세, 이쪽으로 걸음" 메모 |
| 참조 사진 | 같은 clip 의 실제 사진 | "이 사람은 갈색 재킷" 사진 |

**모델은 opacity 0 자리를 조건 map 의 위치·자세대로, 참조 사진의 겉모습으로 그려야 함**

* 학습 코드는 ArtiFixer 공식 그대로, adapter·loss·참조 선택만 바깥에서 덧붙임

### 2. 조건 map 을 넣는 자리 — opacity 와 같은 ⊕

> ArtiFixer 는 이미 화소 단위 조건 두 개(opacity, 카메라 raymap)를 받고 있음 → 조건 map 도 같은 길로 넣음

![](../../res_wjdaksry/1205/af_stage1/fig3_cond_adapter.png)
* 출처: ArtiFixer 논문 Fig. 3 (Transformer block) 위에 우리 adapter 를 더해 다시 그림 (GPT 이미지 생성). 빨강 = 우리가 추가한 부분
* Camera Rays·Opacity 는 논문 그대로 block 마다 Linear → ⊕ 로 토큰에 더함. Condition Map 은 Opacity 와 **같은 ⊕** 에 더해짐

| 입력 | ArtiFixer 가 넣는 방법 | 우리 |
|---|---|---|
| 망가진 렌더 | VAE latent → patch embedding (본류) | 그대로 |
| opacity | 토큰 칸(16×16 px × 4 프레임)마다 묶어 → block 마다 Linear → 토큰에 더함 | 그대로 |
| 카메라 raymap | 화소별 광선을 토큰 칸마다 묶어 → block 마다 Linear → 토큰에 더함 | 그대로 |
| 참조 사진 카메라 | attention 의 위치 인코딩(PRoPE) | 그대로 |
| **조건 map (추가)** | — | 토큰 칸마다 pooling → 256 값 → block 마다 **zero-init Linear(256 → 1536)** → opacity 와 같은 자리에 더함 |

```
조건 map 4채널 → 토큰 칸 (4 프레임 × 16×16 px) → pooling 4×4 → 4 × 4×4 × 4ch = 256
→ block 30개 각각 Linear(256 → 1536) → opacity 토큰에 더함
```

**새 구조가 아니라 opacity·raymap 이 들어가는 자리에 입력 하나를 더 꽂은 것**

* zero-init → 학습 첫 step 은 공개판과 출력이 같음
* 학습 중 10% 는 조건 map 을 0 으로 넣음 (condition dropout) → "조건 끔" 평가가 가능한 이유

### 3. 비용 — ControlNet 과 비교

| | ControlNet (Cosmos-Transfer1 등) | 우리 condition adapter |
|---|---|---|
| 구조 | base block 일부를 **복사한 branch** 가 조건을 해석 → base 에 더함 | branch 없음. block 마다 **Linear 1개** |
| 새 parameter | 복사한 block 만큼 (base 의 수십 %) | 11.84M (1.3B 의 0.9%) |
| 학습 시간 | SD 논문 +34%/step, 메모리 +23% | 3.52~3.58 s/step — LoRA 만(3.56)과 차이 없음 (실측) |
| 추론 시간 | 복사한 층만큼 증가 (Wan 절반 복사 시 ≈ +50%, 추정) | 33.0 → 33.6 s (**+1.9%**, 실측) |
| 공통 | zero-init 로 base 와 같은 출력에서 시작 | 같음 |

**base 를 지키는 원리(zero-init)는 같고, 차이는 조건을 해석하는 층의 깊이 → 비용 차이**

* 실측: RTX 4090. 학습은 진행 막대의 마지막 s/it, 추론은 21 프레임 구간 하나 × 50 step (평가 구간 12개 평균, LoRA 몫 포함)
* 상자·골격처럼 단순한 map 은 Linear 로 충분한지가 이번 시험의 질문. 색이 틀리는 문제가 adapter 표현력 탓인지는 미검증
* class map · Alpamayo latent 를 넣는 구조와 정보별 의존성은 [Adding Semantic Layer](%5BDIGLAB%5D%5B26-12-04%5D%5B정만교%5D_adding_semantic_layer.md) 문서의 "ArtiFixer 에 semantic 을 넣는 구조 4가지"

---

## 실험

### 설정과 평가

| 항목 | 내용 |
|---|---|
| clip | Alpamayo 54개 — 학습 50 / 평가 4 (걷는 사람·차가 많은 clip, STORM 학습에도 안 쓴 clip) |
| 길이 / 해상도 | 21 프레임 / 720×270 출력 |
| 평가 | 장면 4개 × 구간 3개 × 21 프레임 = **252 프레임**, 50 step, 참조 12장 균등 |
| 장비 | RTX 4090 1대, 3.6 s/step 실측 |
| hole PSNR | 구멍 픽셀만, 프레임별 PSNR 평균 |
| 상자 안 검출률 | SAM3 (`person` / `car`·`truck`·`bus`, 임계 0.4) 검출 bbox 의 60% 이상이 상자 안 + 높이가 상자의 40% 이상이면 "그려짐" |

* 판정 대상: 사람은 화면 높이 15% 이상, 차량은 면적 1% 이상. 실제 사진에서 보이는 상자 사람 144 / 차량 134 개가 분모

### 최종 학습 구성

| 항목 | 쉽게 말하면 | 노린 것 |
|---|---|---|
| adapter + LoRA 만 학습 (17.74M) | 조건 map 입구 + 기존 attention 에 작은 보정. 나머지 1.3B 는 고정 | 공개판 능력은 지키고 조건만 배우게 |
| big-actor window | 사람·차가 크게 나오는 구간만 골라 학습 (1,133 구간) | 사람 나오는 문제를 많이 풀게 |
| 상자 loss ×10 | 상자 안 오차를 10배로 크게 채점 | 배경으로 메우면 크게 틀리게 |
| 골격 5 px + max pooling | 골격 선을 두껍게, 칸을 줄일 때 평균 대신 최댓값 | 가는 골격 선이 입력에서 사라지지 않게 |
| LR 1e-4 | 공개판 학습(1e-5)의 10배 보폭 | zero-init 새 층이 빨리 움직이게 |
| ego mask | 자차 보닛 칸은 채점 안 함 | 보닛 그리기를 배우지 않게 |
| 물체 보이는 참조 3장 | 사람·차가 잘 보이는 실제 사진을 참고자료로 우선 넣음 | 옷·차 색을 참고 사진에서 가져오게 |

**시행착오 세 번 끝에 모은 구성 — 항목별 기여는 분리하지 않음 (ego mask 만 예외, 아래)**

* 3,000 step, 2시간 59분 (RTX 4090). 중간 경위는 맨 아래 접은 칸

### 결과

| run | hole PSNR (dB) | 사람 검출률 (/144) | 차량 검출률 (/134) |
|---|---|---|---|
| 공개 ArtiFixer | 9.14 | 8.3% | 44.8% |
| 최종 모델 조건 끔 | 17.55 | 41.0% | 88.1% |
| **최종 모델** | **18.43** | **91.7%** | **94.8%** |

**비운 자리에 사람·차를 그림 (사람 8.3% → 91.7%). 위치·크기·차로는 맞고 색은 틀림**

* 차량은 공개판도 44.8% 로 일부 그림 — 차량 검출률은 차이를 잘 못 가름, 영상으로 판단

![](../../res_wjdaksry/1204/af_stage1c/stage1c_e816da1e_mid.png)
* 위 줄: 실제 / 입력 / 공개 / 중간 모델(ego mask 전) — 중간 모델은 화면 아래에 보닛을 그림
* 아래 줄: 최종 조건 끔(사람 없음) / 최종 / 최종 + 물체 보이는 참조 / 조건 map

![](../../res_wjdaksry/1204/af_stage1c/stage1c_e816da1e.mp4)

https://github.com/user-attachments/assets/97f0c09d-9cc8-499f-af1f-3b2d69e2afda

* e816da1e 전체 비교 영상 — 위 그림과 같은 칸 배치

![](../../res_wjdaksry/1204/af_stage1c/stage1c_key.mp4)

https://github.com/user-attachments/assets/f5b98d92-b854-4575-91ba-235d2d9cb4c6

* 칸 배치: 위 실제 사진 | 입력, 아래 중간 모델 | 최종 모델
* 장면 순서: e816da1e(주차장 보행자) → 2dde95eb(앞 차량 3대) → d102d1a5

![](../../res_wjdaksry/1204/af_stage1c/stage1c_2dde95eb_mid.png)
* 실제 왼쪽 앞 차는 검정 → 중간 모델 파랑, 최종 은색. 위치·크기·차로는 맞음

### 따로 확인된 것 4가지

| 확인한 것 | 비교 | 결과 | 의미 |
|---|---|---|---|
| **조건 map 이 효과가 있나** | 같은 모델, 조건 map 켬 / 끔 | 사람 91.7% / **41.0%** | 사람을 그리게 만드는 것은 조건 map |
| **ego mask 가 보닛을 막나** | ego mask 전 / 후 | 보닛 4장면 모두 / **0장면** | 정답 사진에만 있는 보닛을 배우던 것 — 채점에서 빼면 사라짐 |
| **참조 사진이 색을 주나** | 물체 보이는 참조 없음 / 있음 (추론 때) | 사람 91.7% → 92.4%, 색 그대로 | 참조에 사람이 보여도 색을 안 가져옴 → 아래 재검토 |
| **hole PSNR 을 믿을 수 있나** | 첫 시도 (구멍을 배경으로 메운 모델) | PSNR 9.14 → 16.01 (+7 dB), 사람 9.0% | 배경으로 메워도 PSNR 은 오름 → 검출률을 따로 만든 이유 |

**한 가지만 바꿔 비교한 것은 이 네 가지 — 나머지 구성 항목의 효과는 모름**

* 조건 끔에도 41% 인 것은 "구멍 = 객체 자리" 를 데이터에서 배운 몫으로 보임

![](../../res_wjdaksry/1204/af_stage1/stage1_e816da1e_mid.png)
* hole PSNR 함정의 예 — 첫 시도 모델들은 사람 자리(빨강 상자)를 빈 주차장으로 채움. 위 줄: 실제 / 입력(검정 = 구멍, 노랑 = 골격) / 공개 / 조건 끔, 아래 줄: LoRA 만 / adapter 만 / 둘 다 / 조건 map

![](../../res_wjdaksry/1204/af_stage1/stage1_e816da1e.mp4)

https://github.com/user-attachments/assets/f6d96063-6253-472a-8c02-40d3b2a24058

### 재검토 — 겉모습은 참조 사진에서 오지 않는다

| 비교 | 사람 검출률 | hole PSNR | 색 |
|---|---|---|---|
| 중간 모델 → + 물체 보이는 참조 | 90.3% → 91.0% | – | 그대로 |
| 최종 모델 → + 물체 보이는 참조 | 91.7% → 92.4% | 18.43 → 18.43 | 그대로 |

**추론 때 사람 보이는 참조 4장을 넣어도 결과가 거의 안 바뀜 — "참조에 사람이 보이면 옷 색을 가져올 것" 가설 기각**

* 남은 가설 1: 조건 map 의 빨강(사람 채널)이 옷 색으로 샘 — 중간 모델의 붉은 옷이 이쪽을 가리킴
* 남은 가설 2: teacher 가 참조에서 겉모습을 옮기지 못함 — 공개판 학습 데이터(DL3DV)는 정적 장면이라 참조 속 물체가 같은 자리에 있음. 우리 데이터는 객체가 자리를 옮김
* 12/07 추론 시험으로 확인 → 아래 표

> 평가 장면 4개 · 252 프레임 규모라 1%p 차이는 상자 2개 수준

#### 12/07 추론 시험 — 학습 없이 최종 모델 입력만 바꿈

| 시험 | 바꾼 입력 | hole PSNR | 사람 검출률 | 차량 검출률 | 겉모습 |
|---|---|---|---|---|---|
| 최종 모델 | – (실제 사진 골격) | 18.43 | 91.7% | 94.8% | 기준 |
| 걷기 골격 | 골격 → 3D 상자 track 으로 만든 walk prior | 18.41 | **95.1%** | 94.8% | 기준과 같음 |
| 빨강 채널 끔 | 사람 상자(R) 0, 골격은 유지 | 18.30 | 84.7% | 94.8% | 조금 바뀜, 여전히 틀림 |
| 참조 교체 | 참조 사진 12장을 다른 평가 장면 것으로 | 18.38 | 91.7% | 94.0% | **그대로** (배경만 다른 장면 것이 섞임) |

**참조 사진은 정적 배경에만 쓰이고 움직이는 객체의 겉모습에는 안 쓰임 → 가설 2 지지, 가설 1 약함**

* 걷기 골격만으로도 사람을 그림 — 새 시점에서 쓸 입력이 동작함. 전체 상자 기준 89.3% 로 실제 사진(81.4%)보다 높은 것은 가려진 사람까지 온전한 몸으로 그리기 때문으로 보임
* 빨강 채널 끔은 학습에 없던 입력이라 검출률 하락은 그 몫으로 보임

![](../../res_wjdaksry/1207/af_stage1_tests/window_boundary_e816da1e.png)
* e816da1e 보행자를 상자 기준으로 잘라 붙인 것 — 위 숫자는 프레임 번호, 빨강 21·42 = 추론 구간(21 프레임 = 2.1초) 경계
* 구간 안에서는 겉모습이 유지되고, **경계에서만 바뀜** — 검은 재킷(0~20) → 붉은 체크 셔츠(21~41) → 어두운 옷 + 이륜차처럼 보이는 형상(42~)
* 실제는 내내 갈색 재킷 + 청바지. 참조 교체 줄이 최종 모델 줄과 거의 같음 → 겉모습은 참조가 아니라 구간마다 새로 지어낸 것

<details>
<summary><b>시행착오 기록</b> — 최종 구성에 이른 경위 (펼치기)</summary>

| 시도 | 바꾼 것 | step (시간) | 사람 검출률 | hole PSNR | 문제 |
|---|---|---|---|---|---|
| 첫 시도 | LoRA 만 / adapter 만 / 둘 다, LR 1e-5 | 500 (30분) | 9.0% (둘 다) | 16.01 | 구멍을 배경으로 메움 |
| 중간 모델 (s1b) | + big-actor window, 상자 loss ×10, 골격 5 px + max pooling, LR 1e-4 | 1,500 (1시간 30분) | 90.3% | 17.92 | 보닛을 그림, 색 틀림 |
| 최종 모델 (s1c) | + ego mask, 물체 보이는 참조 3장 | 3,000 (2시간 59분) | 91.7% | 18.43 | 색 틀림 |

* 첫 시도 원인 가설: 큰 사람 구간이 적음 / 상자가 화면 일부라 배경으로 메워도 loss 가 작음 / 1~2 px 골격이 평균 pooling 에서 사라짐 / LR 1e-5 로는 새 층이 거의 안 움직임 → 넷을 한꺼번에 고침
* 학습 parameter: LoRA 5.90M, adapter 11.84M, 합 17.74M

</details>

<details>
<summary><b>재현 경로</b> — 스크립트·checkpoint·결과 위치 (펼치기)</summary>

| 항목 | 경로 (instant_nurec 기준) |
|---|---|
| 첫 시도 실행 | `research/storm/ft/run_af_stage1_chain.sh` |
| 중간 모델 실행 | `research/storm/ft/run_af_s1b.sh` |
| 최종 모델 실행 | `research/storm/ft/run_af_s1c.sh` |
| 조건 adapter · loss | `research/storm/ft/af_cond_adapter.py` |
| 데이터 (첫 시도 / 중간 / 최종) | `af_stage1_data.py` / `af_stage1b_data.py` / `af_stage1c_data.py` |
| 평가 추론 · 검출률 | `af_stage1_infer.py` / `af_stage1_detrate.py` |
| checkpoint | `results/alpamayo/af_stage1/runs/s1b`, `runs/s1c` (첫 시도 것은 12/05 삭제), 전체 모델 6.5 GB |
| 평가 출력 | `results/alpamayo/af_stage1/eval`, `eval_s1b`, `eval_s1c` |
| 수치 | `res_wjdaksry/1204/af_stage1*/` 의 holepsnr · detrate json |

</details>

## next step
