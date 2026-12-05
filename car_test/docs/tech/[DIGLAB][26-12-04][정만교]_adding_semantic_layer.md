# Adding Semantic Latent layer to our pipeline
> semantic layer 추가하여 artifix 학습 계획

## 요약

**결과**
* 사실적인 동적 객체(걷는 다리 등)는 ArtiFixer 쪽에서만 나올 수 있음 — STORM 은 240×160·등속 직선이라 위치 보조만 가능
* 공개 ArtiFixer 는 걷는 사람의 다리 움직임을 오히려 지움 → 원인은 정적 데이터셋(DL3DV)으로 학습해 "참조와 안 맞으면 artifact" 로 배운 것
* semantic 후보 8개 비교: 동적 객체에는 3D 상자 track 이 가장 맞고, 모양은 class map(EoMT 6장 29 ms), 판단 정보는 Alpamayo latent 가 보완

**미해결**
* 데이터 문제인지 먼저 검증: STORM v3 렌더 ↔ 실제 사진 쌍(clip 392개)으로 공개 1단계 teacher 를 fine-tune (3,000 step × 16, 논문과 같은 코드)
* 대조 A 공개판 / B fine-tune / C B + 3D 상자 조건 — 아직 학습 전, 학습 시간은 추정치

---
목표 : semantic layer를 나누어서 **동적 객체 움직임** 관리를 realistic 하게 함
> 사람의 다리 움직임, 움직이는 차량 관리 , 자전거 등..


![](../../res_wjdaksry/1203/semantic/semantic_injection.png)


## ways to add Semantic Layers

### 1. STORM예서 semantic 미리 분할 후 Artifixer 보정
- 전제 : artifixer의 보정 성능이 동적 객체를 처리할 만큼 준수 하다 

### 2. STORM 은 gaussian 생성 및 맵 생성만, **Artifixer에 semantic latent 추가**
- 전제 : artifixer의 보정에 명시적으로 동적객체관리 layer를 추가하겠다 

### 3. STORM & Artifixer 모두 semantic latent 추가
- gaussian 의 map에도 동적 객체, 보정 후처리에도 동적 객체 관리를 모두 하겠다

## Semantic Latent 모델 조사

| 후보 | 파라미터 / 크기 | 출력 | 속도 (4090) | 장점 | 단점 |
|---|---|---|---|---|---|
| Alpamayo vision encoder (SigLIP2) | 0.41B / 0.8 GB | token feature | 6장 33 ms | 주행 데이터로 학습 | class 없음 |
| Alpamayo 8층 latent | 약 1.0B / 5.0 GB (전체) | hidden state | 22장 125 ms + α | 주행 판단 정보 | 위치가 흐림, 가장 무거움 |
| EoMT (DINOv2 ViT-L) | 319M / 1.3 GB | class map (19) | 6장 29 ms | 명시적 class, 단순 구조 | 밤에 약함 |
| Mask2Former (DINOv2) | 약 0.35B | class map | 미공개 | NuRec 이 실제로 씀 | 느림, 가중치 비공개 |
| SegFormer (TAO) | 3.7M ~ 85M | class map (19) | T4 9.4 FPS (B5) | 가장 가벼움 | 정확도 낮음 |
| SAM3 | 860M / 3.4 GB | instance mask | 장당 86 ms | 사람 하나하나 분리 | 느림, 실시간 불가 |
| Instant NuRec | 182.5M / 0.73 GB | Gaussian 별 class (4) | 장면 1.5 s | 재구성과 class 동시 | 관절 못 함 |
| 3D 상자 track | 라벨 (모델 아님) | 상자 + ID, 10 Hz | 공짜 | 새 시점·밤에도 유효 | 모양·관절 없음 |

**동적 객체에는 3D 상자 track 이 가장 맞음. 모양은 class map, 판단 정보는 Alpamayo latent 가 보완**

* 속도는 같은 구조·무작위 가중치로 실측 (Mask2Former·SegFormer·Instant NuRec 은 공개값)

## 비용 측면

| 관점 | 1. STORM 분할 | **2. ArtiFixer 에 추가** | 3. 둘 다 |
|---|---|---|---|
| 학습 | head 만: 수 시간 / 입력: 5~10 h | teacher LoRA: 수일 (GPU 1~2대) | 둘의 합 |
| 추론 | +5 ms 수준 | 112 ms/프레임 + α | 지금과 비슷 |
| 해상도 | 240×160 (다리 표현 불가) | 720×270 이상 | fixer 를 따름 |
| 움직임 | 등속 직선만 | 걷는 동작 생성 가능 | 경로 + 동작 |
| 맵에 남음 | O | X | 위치만 O |

**사실적인 동적 객체는 ArtiFixer 쪽에서만 나옴. STORM 은 위치 보조**
> 선행 연구 확인 결과 STORM 등 gaussian 생성에서 동적 객체의 움직임 한계를 보였음 
> * STORM (Yang et al., ICLR 2025) — Gaussian 마다 속도(공유 velocity basis 의 가중합)로 이동만 표현 → 관절 움직임 없음 ([arXiv 2501.00602](https://arxiv.org/abs/2501.00602))
> * Street Gaussians (Yan et al., ECCV 2024) — 차량을 rigid 로만 모델링, "걷는 보행자 같은 non-rigid 객체는 재구성 불가"를 논문이 직접 한계로 명시 ([arXiv 2401.01339](https://arxiv.org/abs/2401.01339))
> * OmniRe (Chen et al., ICLR 2025) — 기존 Gaussian·NeRF 방법이 차량에만 집중했다고 지적, 보행자 다리는 SMPL 템플릿을 따로 붙여야 표현됨 ([arXiv 2408.16760](https://arxiv.org/abs/2408.16760))
> * Instant NuRec (NVIDIA) — 동적 객체를 3 keyframe 궤적으로만 이동, 보행자 관절(articulation)은 표현 못 한다고 문서에 명시

* ArtiFixer 3단계 학습 코드와 1단계 teacher·최종 가중치는 공개됨 (2단계 가중치만 없음)
* 학습 시간은 추정치

### 확인 : semantic 학습 없는 artifixer 

![](../../res_wjdaksry/1203/adi_alley_artifixer/adi_alley_gt_storm_artifixer_rows.mp4)

* 증상 : artifixer가 사람 다리의 움직임을 오히려 없앴음
* 원인 : Artifixer는 DL3DV 라는 **정적 데이터셋으로 학습된 모델**
* 방법 : Storm의 noisy한 렌더링과 ground-truth의 쌍을 데이터 삼아서 artifixer finetune(`difix3d+`의 **model underfitting** 아이디어 착안 )

## Artifixer Fine-tune 방법

### 왜 fine-tune 이 필요한가

| | DL3DV (공개 ArtiFixer 학습 데이터) | 우리 주행 데이터 |
|---|---|---|
| 장면 | 정지 (카메라만 움직임) | 차·사람이 움직임 |
| 참조 사진 | 같은 물체가 같은 자리 | 같은 차가 다른 자리 |
| 배우는 규칙 | 참조와 안 맞으면 artifact → 지움 | 움직이는 물체를 정답 자리에 그림 |

**프레임 단위 학습 방식은 같지만 데이터가 달라 배우는 규칙이 달라짐. 공개 ArtiFixer 가 걷는 사람을 지운 이유**

### 학습 데이터

| 항목 | 내용 |
|---|---|
| 입력 (망가진 화면) | STORM v3 렌더 + opacity |
| 정답 | 같은 시각의 실제 사진 |
| 참조 사진 | STORM 이 입력으로 본 시각의 실제 사진 (학습 때 0~12장 무작위) |
| clip | STORM 학습에 안 쓴 clip 392개 학습 / 4개 평가 (걷는 사람이 많은 clip) |
| 형식 | ArtiFixer 학습 형식(DL3DV 형식)으로 변환, clip 당 24 MB |

* STORM 학습 clip 은 렌더가 너무 깨끗해서 제외함
* 10 Hz 주행은 프레임당 1~3 m 를 움직여 원래 loader 가 자세 오류로 버림 → 기준만 1 m → 6 m 로 올림 (ArtiFixer 코드는 안 고침)

### 학습 설정

| 항목 | 논문 (ArtiFixer) | 우리 |
|---|---|---|
| 시작 가중치 | Wan 2.1 원본 | 공개 1단계 teacher (1.3B) |
| 학습 코드 | 공식 | 같은 공식 코드 (opacity mixing, 뒤쪽 프레임 지우기 포함) |
| 프레임 / 해상도 | 81 | 81 / 720×272 |
| lr | 1e-5 | 1e-5 |
| step × 묶음 | 15,000 × 128 (H100 128대) | 3,000 × 16 |
| 단계 | 1단계 → 2단계 → 3단계 (약 15,000 GPU 시간) | 1단계만 먼저 (효과 확인 후 2·3단계) |

**학습 방식은 논문 그대로, 데이터만 바꿈 → 공개판과 비교하면 데이터 효과가 바로 보임**

* 공개 teacher 에서 이어 학습하는 방법은 공식 문서에 없음 (".pt teacher 는 학습 시작점으로 못 넣음"). 형식을 학습용(DCP)으로 바꿔 넣음
* 3,000 step 과 묶음 16 은 정한 값. 4090 점검에서 step 당 시간을 재고 GPU 시간을 추정

### 대조 실험

| | 내용 | 확인하는 것 |
|---|---|---|
| A | 공개 ArtiFixer | 기준 |
| B | 우리 데이터로 fine-tune | 데이터 문제였는가 |
| C | B + 3D 상자 map 조건 | 상자 조건이 필요한가 |

* 평가: 처음 보는 장면에서 움직이는 차·사람의 수와 위치 일치 (SAM3), 사람 영역 PSNR, 다리 골격
* 이후: 카메라 하나를 입력에서 뺀 렌더 추가 (빈 곳이 큰 망가짐), 걷는 사람 clip 과 골격 조건

> 우선 로컬로 실제로 데이터 문제인지 검증

## ArtiFixer 에 semantic 을 넣는 구조 4가지

> 정보의 생김새가 넣는 자리를 정함 — 화소 위치가 있으면 opacity 처럼 토큰에 더하고, 없으면 attention 으로 넣어야 함

![](../../res_wjdaksry/1205/af_stage1/fig3_compare_4.png)
* 출처: ArtiFixer 논문 Fig. 3 (Transformer block) 위에 각 방식을 더해 다시 그림 (GPT 이미지 생성). 빨강 = 추가되는 부분, 빨강 점선 = 가능하지만 학습 안 한 부분
* (a) 만 실제로 학습함 → [ArtiFixer Stage-1 결과](%5BDIGLAB%5D%5B26-12-05%5D%5B정만교%5D_artifixer_stage1_결과.md)

| 방식 | 넣는 자리 | 구조 변경 | 새 parameter | 시간 비용 | 쉬운 예 |
|---|---|---|---|---|---|
| **(a) condition adapter** (3D 상자·골격) | opacity 와 같은 ⊕ | 없음 — block 마다 Linear 1개 | 11.84M (1.3B 의 0.9%) | 학습 step 차이 없음, 추론 +1.9% (실측) | 이미 있는 콘센트에 플러그 하나 더 |
| (b) ControlNet | block 출력 | block 을 복사한 branch 추가 | 복사한 block 만큼 (수십 %) | SD 논문 +34%/step·메모리 +23%. Wan 에 절반 복사 시 ≈ +50% (추정) | 조건만 처리하는 공장을 하나 더 지음 |
| (c) class map | (a) 와 같은 ⊕ (채널 concat) | 없음 — Linear 입력만 256 → 256 + 64C | class 채널당 +2.95M | (a) 수준 + segmentation 6장 29 ms | 같은 플러그에 선 몇 가닥 추가 |
| (d) Alpamayo latent | 새 Cross-Attention 층 | block 마다 attention 층 추가 | ≈ 280M (block 당 1536² × 4, 추정) | latent 22장 125 ms + α + attention 계산 증가 | 통역사를 새로 고용 |

**화소 위치가 있는 정보(a·c)는 구조를 안 바꾸고 넣을 수 있음. (b)·(d)는 층을 새로 붙여야 해서 비용이 큼**

* ControlNet 은 복잡한 조건(edge·depth 영상)을 branch 가 해석함. 상자·골격처럼 단순한 map 은 (a) 로 충분한지가 12/05 시험의 질문
* (c) 는 상자(위치·종류) + 골격(모양)과 정보가 겹쳐 후순위, (d) 는 효과 근거 없이 구조 변경·학습 비용이 들어 보류

### 정보별 의존성

| 정보 | 무엇에 의존하나 | 새 시점 (novel view) | 다른 데이터 (ADI 등) | 추가 시간 |
|---|---|---|---|---|
| **3D 상자 track** | NVIDIA 가 미리 단 오프라인 라벨 + 카메라 자세 | O — 3D 라 어느 카메라로도 투영 | X — 라벨 없음, 3D 검출·추적기 필요 | 0 (라벨 읽기) |
| 골격 | ViTPose 를 **실제 사진** 에 돌린 결과 | X — 실제 사진이 없는 시점은 골격도 없음 | O | 사진마다 추론 |
| class map | 2D segmentation 을 실제 사진에 돌린 결과 | X — STORM 이 class 를 같이 렌더해야 함 | O | 6장 29 ms (EoMT) |
| Alpamayo latent | Alpamayo 2 Edge + 알파마요 카메라 6대 배치 22장 | X — 실제 사진 입력 | 카메라 배치가 다르면 불확실 | 22장 125 ms + α |

**novel view 와 다른 데이터에 모두 쓸 수 있는 정보는 없음 — 3D 상자는 데이터에, 나머지는 실제 사진에 묶임**

* 3D 상자가 지금 잘 되는 이유는 알파마요에 NVIDIA 라벨이 있어서임. ADI·실시간 주행에서는 3D 검출기 비용·오차가 새로 생김
* 골격은 novel view 에서 따로 만들어야 함 (미해결)
