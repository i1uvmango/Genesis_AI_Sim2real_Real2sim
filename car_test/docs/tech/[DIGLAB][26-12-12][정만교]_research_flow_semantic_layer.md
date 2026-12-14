# Research Flow: Semantic Layer, Object Memory Token, and Why a Tracker



## 요약
* 지난 문제 : 알파마요 vison encoder로 만든 tracker 에서 원거리 객체 탐지 저조, 근거리도 가끔씩 tracking이 꺼짐
* 피드백 : 알파마요 인코더 원래 저해상도 인지 조사
* 현재 : 알파마요 저해상도 + 망원 렌즈 정보(원거리) &rarr; LLM(정보정합 공간) 의 입력으로 들어감


#### 흐름

1. 문제: 우리가 만든 씬에서 사람·차(동적 객체)가 사실적으로 안 나옴.
2. 가설: 생성형 보정(ArtiFixer)에 "어디에·무엇이·같은 물체인가"를 명시적으로 주면 더 잘 그림. 이것이 semantic layer임.
3. 확인된 사실: bounding box(opacity처럼 add)를 주니 사람 생성이 41% → 92%로 올랐음.
4. tracker : 객체를 추적, ID 유지하는 **tracker**가 필요(BEV Map)
5. 정보 정합 공간 자체에 문제가 있음 : tesla는 transformer 모델 기반, 알파마요는 LLM 기반 &rarr; 이 부분 설계에 판단이 필요
6. 다만 이렇게 되면 인코더 자체를 설계해버리는 것이니 원래 semantic map과 좀 취지가 어긋나지 않나


### 1. 객체 토큰 정보 — tracker

![](../../res_wjdaksry/1212/pipeline/fig_pipeline_line_a.png)
- 그림: 전체 구조. 아래 갈래 (객체 track → 객체 token) 가 tracker 자리

#### 1-1. tracker 현황 — 가까운 곳은 보고 먼 곳은 못 봄

| 자차와 거리 | 우리 recall | 기준선 recall (LiDAR) |
|---|---|---|
| 0~20 m | 0.443 | 0.515 |
| 20~40 m | 0.220 | 0.345 |
| 40~80 m | 0.141 | 0.192 |

- 20 m 안은 기준선에 가깝고, 20 m 밖에서 크게 떨어짐
- 원인은 깊이임 — 기준선은 위치를 LiDAR 로 재고 우리는 카메라만 씀. 깊이 정확도 0.49 에서 멈춤
- backbone 을 **RegNet + BiFPN (고해상도)** 으로 바꿔도 같은 경향 — 정면 MOTA 0~20 m 0.316 → 0.379 로 오르고, 20~40 m 0.043 → −0.009 로 그대로 낮음


### 2. 지난 BEV map tracker 영상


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

### 3. 가설 : Tracking 문제는 알파마요의 낮은 비전 인코더 출력 때문일 것이다


#### 3-1. 고해상도 정보를 더해주면 원거리 정보도 잡을 수 있는가?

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

#### 3-2. semantic layer 영상 — tracker 갈래가 읽는 특징

![](../../res_wjdaksry/1212/s3x_trk/2_semantic_layer.mp4)

https://github.com/user-attachments/assets/8b3f64f1-92c5-4ee1-bfc3-1df0d80a1b9b

- 영상: 위 줄 실제 사진 / 상자 조건 map, 아래 줄 bev (17 × 45) / bev_a (34 × 90). 특징을 PCA 로 3색, 장면마다 색 기준 고정
- 색이 주로 나누는 것은 바닥 · 가까운 큰 차 · 트럭 → 깊이와 큰 물체 위주
- 먼 객체 상자 안은 주변과 거의 구분이 안 되고, 가까운 사람 · 차만 약하게 구분됨 → 객체 겉모습 정보가 약함. swap 결과와 맞음
- PCA 3색은 가장 큰 변화 3개만 보여 줌 → 작은 객체 정보는 화면에 덜 드러날 수 있음 (5-2 의 같은 객체 비율 수치와 같이 봐야 함)ㄱ


#### 3-3. 고해상도 semantic layer 의미
* 기존 알파마요 비전 인코더 구조는 해상도가 낮음 &rarr; RegNet+BiFPN 으로 고해상도 정보를 학습된 비율로 weighted sum
* 의미 분할은 비슷한 수준, **근거리 Depth 정보는 개선**
* 알파마요 + RegNet + BiFPN 을 12000 step 학습했지만, 알파마요 비전 인코더가 출력이 낮아서 대부분의 loss를 가져감(보정값 수준)


#### 3-4. 비교 영상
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


### 4. 찾아보니 알파마요는 원거리 망원 정보를 따로 넘겨줌
* 알파마요 인코더는 **LLM 입력용**으로 token 을 적게 쓰도록 설계됨 &rarr; **정보정합 공간**
  * 경로 계획에 필요한 정보 위주, 픽셀 단위 위치 · 깊이는 우선순위가 아님



| before: 정면 90° 카메라 (같은 범위 13 × 6 칸) | after: 정면 망원 30° 카메라 (45 × 17 칸) |
| --- | --- |
| ![](../../res_wjdaksry/1213/tele_view/front_sim_crop.png) | ![](../../res_wjdaksry/1213/tele_view/tele_sim.png) |
| ![](../../res_wjdaksry/1213/tele_view/far/front_sim_crop.png) | ![](../../res_wjdaksry/1213/tele_view/far/tele_sim.png) |

![](../../res_wjdaksry/1213/tele_video/tele_view_3f6c11dd.mp4)


#### 4-1. 망원을 tracker 에 넣으니 먼 차를 잡음

```
before: 카메라 5대 → 알파마요 인코더 → BEV map → tracker
after : 카메라 5대 + 망원 30° → 알파마요 인코더 → BEV map (망원도 같이 올림) → tracker
```

| 망원 시야 거리 | recall before → after | 차량 recall | 사람 recall |
|---|---|---|---|
| 0~20 m | 0.623 → 0.592 | 0.658 → 0.590 | 0.482 → **0.602** |
| 20~40 m | 0.483 → 0.457 | 0.691 → 0.652 | 0.152 → 0.146 |
| 40~80 m | 0.045 → **0.133** | 0.095 → **0.279** | 0.001 → 0.004 |

- 먼 차량을 약 3배 더 찾음 (40~80 m 차량 recall 0.095 → 0.279)
- 먼 사람은 망원을 써도 거의 못 찾음
- 40~80 m MOTA 는 −0.105 → −0.122 — 찾는 수가 늘어난 만큼 오검출도 늘어남
- 같은 학습 step·데이터로 두 모델을 1번씩 학습, 평가 장면 5개 기준

**장면 8 · 밀집 도심** — 12/10 영상에서 13초쯤 앞쪽 먼 차량을 못 잡던 장면

![](../../res_wjdaksry/1214/tele_trk/tele_trk_b0771c7e.mp4)

https://github.com/user-attachments/assets/32e349c5-077e-4c5a-8b37-b7cf0dd92da5

- 위 줄: 정면 + before 상자 / 정면 + after 상자 / 망원 + after 상자
- 아래 줄: 정답 라벨 / before / after BEV, 주황 선 = 망원 시야, 호 = 40 m · 80 m
- 13초쯤 before 는 앞쪽 먼 차량 줄이 비어 있고, after 는 망원 시야 안의 차들을 잡음
- 망원 시야 40~80 m 라벨 누적 1589개 중 before 120 / after 374

**장면 9 · 간선도로**

![](../../res_wjdaksry/1214/tele_trk/tele_trk_3f6c11dd.mp4)

https://github.com/user-attachments/assets/817ddf13-d079-45ad-8796-46944a3c657d

- 망원 시야 40~80 m 라벨 누적 164개 중 before 19 / after 44

<details>
<summary><b>나머지 장면 3개</b> — 먼 라벨을 before · after 모두 거의 못 찾음 (펼치기)</summary>

**장면 13 · 맑은 도심 횡단보도** — 139개 중 before 0 / after 0

![](../../res_wjdaksry/1214/tele_trk/tele_trk_d102d1a5.mp4)

https://github.com/user-attachments/assets/b1be7571-5b46-4cd7-99ab-76f17e592f1d

**장면 14 · 흐린 마트 주차장** — 358개 중 before 0 / after 0

![](../../res_wjdaksry/1214/tele_trk/tele_trk_e816da1e.mp4)

https://github.com/user-attachments/assets/26c55915-7ef3-4397-b283-f1a83ffcb81e

**장면 15 · 고층 빌딩 도심** — 868개 중 before 2 / after 1

![](../../res_wjdaksry/1214/tele_trk/tele_trk_4e8c7918.mp4)

https://github.com/user-attachments/assets/f8432987-0ccd-4aa6-8aa3-75251f5a9434

</details>


### 5. 정보 정합(현재 막혀있는 부분)
- 알파마요 : LLM
- tesla : BEV map &rarr; 현재는 endtoend(Model 구조)
- 우리 : **판단 필요** , 정보정합을 테슬라 방식처럼 bev map에 해버리면 이거 자체가 하나의 encoder, LLM에 해버리면 알파마요의 출력을 가져다 쓰는 것


