# Research Flow: Semantic Layer, Object Memory Token, and Why a Tracker



## 요약
* 지난 문제 : 알파마요 vison encoder로 만든 tracker 에서 원거리 객체 탐지 저조, 근거리도 가끔씩 tracking이 꺼짐
* 피드백 : 알파마요 인코더 원래 저해상도 인지 조사
* 현재 : 알파마요 저해상도 + 망원 렌즈 정보(원거리) &rarr; LLM 의 입력(정보정합 공간)으로 들어감


#### 흐름

1. 문제: 우리가 만든 씬에서 사람·차(동적 객체)가 사실적으로 안 나옴.
2. 가설: 생성형 보정(ArtiFixer)에 "어디에·무엇이·같은 물체인가"를 명시적으로 주면 더 잘 그림. 이것이 semantic layer임.
3. 확인된 사실: bounding box(opacity처럼 add)를 주니 사람 생성이 41% → 92%로 올랐음.
4. tracker : 객체를 추적, ID 유지하는 **tracker**가 필요(BEV Map)
5. 정보 정합 공간 자체에 문제가 있음 : tesla는 transformer 모델 기반, 알파마요는 LLM 기반 &rarr; 이 부분 설계에 판단이 필요
6. 다만 이렇게 되면 인코더 자체를 설계해버리는 것이니 원래 semantic map과 좀 취지가 어긋나지 않나


### 1. 문제 정의

- 우리가 만든 3D 거리에서 사람 · 차가 사실적으로 안 나옴
- STORM 은 정적 장면만 복원 → 동적 객체에선 한계 → 이를 Artifixer(vid-diffusion model) 로 해결한다
- 이 구간에서 Artifixer가 새로운 씬 생성하는 것처럼 **동적객체**에 대한 consistency issue가 생김
- 동적 객체에 대해서 STORM이 학습되지 않았기 때문에 FF한 gaussian이 불안정 → Artifixer가 제대로 못그림 
- 명시적으로 detect 하고 **tracking** 해줘야함

### 2. 해법 가설 — semantic layer

- 생성형 보정 (ArtiFixer) 에 "어디에 · 무엇이 · 같은 물체인가" 를 명시적으로 주면 더 잘 그림
- 이것이 semantic layer 임

### 3. 확인된 사실 — Bounding Box : 명시적으로 동적객체의 정보를 주었더니 Artifixer 정확도 상승

![](../../res_wjdaksry/1204/af_stage1c/stage1c_e816da1e_mid.png)
- 그림: 위 줄 실제 / 입력 / 공개 ArtiFixer / 중간 모델, 아래 줄 조건 끔 (사람 없음) / 조건 켬 / 조건 켬 + 참조 사진 / 조건 map

- 사람 검출률 41.0% → 91.7% (사람 144명 기준)
	- 같은 모델에서 조건을 켜고 끈 비교임
- 위치 · 크기 · 차로는 맞음. 색은 틀림 (실제 검정 차 → 은색)

### 4. semantic map을 cross-attention으로

![](../../res_wjdaksry/1212/s3x_trk/fig_hypo_obj_xattn_v2.png)
- 그림: ArtiFixer 논문 Fig. 3 위에 객체 cross-attention 을 따로 더한 계획. 빨강 = 추가할 부분

- cross attention layer가 2개인 이유 : 
- 객체별 기억 token 을 cross-attention 으로 주면 색 바뀜이 줄어듦
- 가려졌다 다시 나와도 같은 번호 → 같은 token → 같은 겉모습이 목표
- 계획 단계, 아직 학습 안 함

#### 4-1. 비교 영상
* GT 
* STORM + Artifixer
* STORM + Artifixer + bounding box 
* STORM + Artifixer + bounding box + semantic layer(알파마요)
* STORM + Artifixer + bounding box + semantic layer(알파마요 + 고해상도) 

![](../../res_wjdaksry/1212/s3x_trk/1_compare_5.mp4)

https://github.com/user-attachments/assets/91fcd934-03b9-4c08-8d05-e712a6a5a21f

> 빨간 테두리 = 사람 상자, 초록 = 차량 상자

![](../../res_wjdaksry/1212/s3x_trk/fig_artifixer_trkfeat_xattn_v5.png)

> 구조에 대해서는 ablation 필요


### 5. tracker가 필요한 이유 — 라벨이 없는 곳(closed loop sim)

- 아티픽서는 28프레임 블록마다 영상 처리
  - 28프레임 이상 가려졌다 다시 나오는 이 경계구간에서 일관성에 문제가 생길 수 있음
  - KV cache 가 연결되지 않으면 새로운 객체로 인식

- 라벨이 없는 곳 (ADI, 실시간) 에서도 그 token 을 만들어야 하기 때문임


### 6. 객체 토큰 정보 — tracker (테슬라 BEV Map)

![](../../res_wjdaksry/1212/pipeline/fig_pipeline_line_a.png)
- 그림: 전체 구조. 아래 갈래 (객체 track → 객체 token) 가 tracker 자리

#### 6-1. tracker 현황 — 가까운 곳은 보고 먼 곳은 못 봄

| 자차와 거리 | 우리 recall | 기준선 recall (LiDAR) |
|---|---|---|
| 0~20 m | 0.443 | 0.515 |
| 20~40 m | 0.220 | 0.345 |
| 40~80 m | 0.141 | 0.192 |

- 20 m 안은 기준선에 가깝고, 20 m 밖에서 크게 떨어짐
- 원인은 깊이임 — 기준선은 위치를 LiDAR 로 재고 우리는 카메라만 씀. 깊이 정확도 0.49 에서 멈춤
- backbone 을 **RegNet + BiFPN (고해상도)** 으로 바꿔도 같은 경향 — 정면 MOTA 0~20 m 0.316 → 0.379 로 오르고, 20~40 m 0.043 → −0.009 로 그대로 낮음


#### 6-2. 고해상도 정보를 더해주면 원거리 정보도 잡을 수 있는가?

* 기존 가설 : 고해상도 이미지를 넘겨주면 더 결과가 좋을 것이다
* 확인 결과 : depth는 상승 , 의미 분할은 **차이 없음**

| GT | alpamayo(17 × 45) | alpamayo + RegNet + BiFPN(34 × 90) |
| --- | --- | --- |
| ![](../../res_wjdaksry/1212/encoder_view/depth_gt_lidar.png) | ![](../../res_wjdaksry/1212/encoder_view/depth_alpamayo.png) | ![](../../res_wjdaksry/1212/encoder_view/depth_regnet_bifpn.png) |

- 아래 줄: LiDAR 깊이, 노랑 = 가까움, 보라 = 멂
- 깊이: RegNet+BiFPN 우수

| GT | alpamayo(17 × 45) | alpamayo + RegNet + BiFPN(34 × 90) |
| --- | --- | --- |
| ![](../../res_wjdaksry/1212/encoder_view/photo_query.png) | ![](../../res_wjdaksry/1212/encoder_view/sim_alpamayo.png) | ![](../../res_wjdaksry/1212/encoder_view/sim_fused_nopos.png) |

- 위 줄: 특징 PCA로 색으로 표현
- 물체 의미 정보 : 알파마요가 분할 더 잘됨, 해상도는 낮음

#### semantic layer 영상 — tracker 갈래가 읽는 특징

![](../../res_wjdaksry/1212/s3x_trk/2_semantic_layer.mp4)

https://github.com/user-attachments/assets/8b3f64f1-92c5-4ee1-bfc3-1df0d80a1b9b

- 영상: 위 줄 실제 사진 / 상자 조건 map, 아래 줄 bev (17 × 45) / bev_a (34 × 90). 특징을 PCA 로 3색, 장면마다 색 기준 고정
- 색이 주로 나누는 것은 바닥 · 가까운 큰 차 · 트럭 → 깊이와 큰 물체 위주
- 먼 객체 상자 안은 주변과 거의 구분이 안 되고, 가까운 사람 · 차만 약하게 구분됨 → 객체 겉모습 정보가 약함. swap 결과와 맞음
- PCA 3색은 가장 큰 변화 3개만 보여 줌 → 작은 객체 정보는 화면에 덜 드러날 수 있음 (5-2 의 같은 객체 비율 수치와 같이 봐야 함)


#### 고해상도 semantic layer 의미
* 기존 알파마요 비전 인코더 구조는 해상도가 낮음 &rarr; RegNet+BiFPN 으로 고해상도 정보를 학습된 비율로 weighted sum
* 의미 분할은 비슷한 수준, **근거리 Depth 정보는 개선**
* 알파마요 + RegNet + BiFPN 을 12000 step 학습했지만, 알파마요 비전 인코더가 출력이 낮아서 대부분의 loss를 가져감(보정값 수준)


### 7. 찾아보니 알파마요는 원거리 망원 정보를 따로 넘겨줌
* 알파마요 인코더는 **LLM 입력용**으로 token 을 적게 쓰도록 설계됨 &rarr; **정보정합 공간**
  * 경로 계획에 필요한 정보 위주, 픽셀 단위 위치 · 깊이는 우선순위가 아님



| before: 정면 90° 카메라 (같은 범위 13 × 6 칸) | after: 정면 망원 30° 카메라 (45 × 17 칸) |
| --- | --- |
| ![](../../res_wjdaksry/1213/tele_view/front_sim_crop.png) | ![](../../res_wjdaksry/1213/tele_view/tele_sim.png) |
| ![](../../res_wjdaksry/1213/tele_view/far/front_sim_crop.png) | ![](../../res_wjdaksry/1213/tele_view/far/tele_sim.png) |

![](../../res_wjdaksry/1213/tele_video/tele_view_3f6c11dd.mp4)


### 8. 정보 정합(현재 막혀있는 부분)
- 알파마요 : LLM
- tesla : BEV map &rarr; 현재는 endtoend(Model 구조)
- 우리 : **판단 필요** , 정보정합을 테슬라 방식처럼 bev map에 해버리면 이거 자체가 하나의 encoder, LLM에 해버리면 알파마요의 출력을 가져다 쓰는 것


## next step
