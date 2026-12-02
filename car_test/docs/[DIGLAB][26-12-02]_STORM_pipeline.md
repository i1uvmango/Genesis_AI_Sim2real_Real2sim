
![STORM 파이프라인](../res_wjdaksry/1202/storm_pipeline/0_pipeline.png)
- 주행 사진 몇 장을 넣으면, 장면마다 학습하지 않고 **신경망을 한 번 통과시켜** 움직이는 3D 장면(Gaussian)을 만드는 모델 조사 및 우리 데이터(알파마요) 적용

# 1. STORM

- 논문: https://arxiv.org/abs/2501.00602 (STORM: Spatio-Temporal Reconstruction Model for Large-Scale Outdoor Scenes, ICLR 2025)
- 깃허브: https://github.com/NVlabs/GaussianSTORM
- 프로젝트 페이지: https://jiawei-yang.github.io/STORM/

|방식|장면 하나 만드는 시간 (알파마요 058, 20초 주행)|
|---|---|
|장면별 3DGS (지금까지 우리 방식)|약 1.76 시간 — 장면마다 Gaussian 을 사진에 맞춰 반복 조정|
|**STORM**|**약 3초** — 학습된 신경망에 사진을 넣고 한 번 계산|

## 1. 입력: 2초 동안 찍힌 사진 20장과 카메라 정보

![입력 5방향](../res_wjdaksry/1202/storm_pipeline/1_input.png)

- 카메라 5대(뒤왼쪽·왼쪽·정면·오른쪽·뒤오른쪽) × 2초 안의 4개 시각(0, 0.5, 1.0, 1.5초) = **사진 20장**
- 사진 한 장은 240×160 으로 줄여서 넣음

|입력|어떤 정보를 담나?|쉬운 예|
|---|---|---|
|**RGB 사진**|장면의 색|도로·차·건물이 어떻게 보이는지|
|**Plücker ray**|화소마다 카메라 광선이 어디서 출발해 어느 방향으로 나가는지 (숫자 6개)|"이 화소는 왼쪽 카메라에서 앞쪽 아래를 본 것"|
|**시각**|2초 중 언제 찍었는지|0초 사진과 1.5초 사진에서 차가 얼마나 움직였나|

- RGB 3채널 + Plücker 6채널 = 화소당 **9채널**
- 깊이(거리)는 입력에 없음 — 신경망이 사진들을 비교해서 알아냄

### Plücker ray: 화소마다 "어느 광선 위에 있는지"를 숫자 6개로

![Plücker ray](../res_wjdaksry/1202/storm_pipeline/1b_plucker.png)

```
핀홀(카메라 중심) o  →  이미지 평면 240×160  →  화소 (u, v) 마다 ray 방향 d
d       = 정규화( R · K⁻¹ · [u, v, 1] )      (3개)  어느 방향을 보나
o × d   = 카메라 위치와 d 의 외적             (3개)  그 광선이 월드 원점에서 얼마나 떨어져 지나가나
Plücker = ( d , o × d )                      (6개)
```

- 그림: 맵 top view 위에서 자차의 핀홀 → 이미지 평면 → 화소마다 ray 를 쏨 (빨간 선 = 화소 하나의 d). 오른쪽은 이 카메라 240×160 화소 전체의 d, o × d 값을 색으로 칠한 것
- d 만 넣으면 방향만 알고 **어디서 출발했는지**는 모름 → o × d 가 카메라 위치(월드 원점 기준 offset)를 담음
- 카메라 5대 × 4개 시각은 위치·방향이 모두 다르므로, 같은 장면을 어디서 봤는지를 이 6개 숫자로 구분함



## 2. 사진을 토큰으로 자름

![패치 자르기](../res_wjdaksry/1202/storm_pipeline/2_patchify.png)

- 사진을 8×8 화소 조각(패치)으로 자르고, 조각 하나를 숫자 768개 묶음(**토큰**) 하나로 바꿈
- 빨간 칸 = 패치 하나 → 확대하면 8×8 화소, 화소마다 RGB + Plücker 9채널 → 토큰 1개

```
사진 1장   → 8×8 패치 → 토큰 600개 (가로 30 × 세로 20)
사진 20장  → 토큰 12,000개
+ 특수 토큰: motion 16 / 노출 5 (카메라마다 1) / 하늘 1
= 총 12,022 토큰
```

## 3. Transformer 가 모든 토큰을 한 번에 봄

![self-attention](../res_wjdaksry/1202/storm_pipeline/3_attention.png)
- 개념도 — 빨간 토큰 하나가 20장 모든 사진의 토큰과 관련도를 계산함 (연결선은 예시)

![실제 attention map](../res_wjdaksry/1202/storm_pipeline/3b_attention_real.png)
- 실제 attention map (11/27, 공개 Waymo 가중치). 흰 차 위 토큰 하나를 골랐을 때 1층은 화면 전체에 넓게 퍼지고, 6·12층으로 갈수록 그 차 주변에 모임

- ViT-B (Transformer 12층) 하나가 12,022개 토큰을 **한꺼번에** 처리함
- 토큰끼리 서로 정보를 주고받으면서 "다른 카메라·다른 시각의 사진에서 같은 물체가 어디 있는지"를 찾음 → 이 차이로 **깊이**와 **움직임**을 알아냄
- 모델 전체 약 1억 파라미터 중 85% 가 이 Transformer

```
같은 주차 차가
  정면 0초 사진에서는 화면 오른쪽 아래
  정면 1.5초 사진에서는 더 크게, 더 오른쪽   → 가까이 있음 (깊이)
  오른쪽 카메라 사진에도 보임                → 위치를 더 정확히
```

- 출력 = 토큰 12,022 × 768 (이게 12/01 리포트 4절에서 말한 **STORM latent**)

## 4. 토큰을 Gaussian 으로 펼침

![Gaussian 배치](../res_wjdaksry/1202/storm_pipeline/4a_placement.png)

- 영상 토큰 하나를 다시 8×8 화소로 펼치고, **화소마다 Gaussian 하나**를 만듦 → 사진 20장 × 240×160 = Gaussian **76.8만 개**
- 화소마다 아래 12개 값을 냄

|값|의미|쉬운 예|
|---|---|---|
|**깊이** 1|그 화소가 카메라에서 얼마나 먼지|10 m 앞 주차 차|
|**크기** 3|Gaussian(작은 타원체)의 크기|도로 면은 넓고 납작하게|
|**회전** 4|타원체가 놓인 방향|벽은 세워서, 바닥은 눕혀서|
|**불투명도** 1|얼마나 진하게 보이는지|유리창은 연하게|
|**색** 3|RGB|도로는 회색|

```
Gaussian 위치 = 카메라 위치 + 화소 광선 방향 × 깊이
```

![Gaussian 렌더와 깊이](../res_wjdaksry/1202/storm_pipeline/4b_gaussian.png)

- 왼쪽 실제 사진 / 가운데 Gaussian 으로 다시 그린 화면 / 오른쪽 Gaussian 깊이 (알파마요 058, 학습에 안 쓴 장면)

## 5. 움직이는 물체: motion 토큰이 속도를 만듦

![scene flow와 motion mask](../res_wjdaksry/1202/storm_pipeline/5a_paper_motion_mask.png)
- 출처: STORM 논문 Fig. — 위부터 렌더 화면 / 화소별 속도(scene flow) / motion mask. 움직이는 차만 색이 칠해지고, 같은 색 = 같은 대표 속도를 쓰는 화소 묶음

![Gaussian 이동 궤적](../res_wjdaksry/1202/storm_pipeline/5b_paper_trajectory.png)
- 출처: STORM 논문 Fig. — 아래 줄의 선 = Gaussian 이 2초 동안 속도만큼 움직인 궤적. 서 있는 건물·도로에는 선이 없고 달리는 차에서만 뻗음

- motion 토큰 16개가 각각 **대표 속도** 하나씩을 냄
- 화소마다 "16개 대표 속도를 어떤 비율로 섞을지"를 정함 → 그 화소의 **속도**
- 다른 시각을 그릴 때는 Gaussian 을 속도만큼 옮겨서 그림
- **가정: 2초 동안 모든 Gaussian 은 등속직선운동** — 속도가 Gaussian 마다 하나(방향·크기 고정)라 가속·회전은 표현 못 함. 입력 window 를 2초로 짧게 자르는 이유

```
1.0초 화면을 그릴 때
  서 있는 건물 Gaussian  → 속도 0  → 그대로
  달리는 차 Gaussian     → 속도 v  → 원래 위치 + v × (1.0 − 찍힌 시각)
```

- 사람이 달아 준 3D 상자나 물체 추적 정답 **없이** 학습함 — 다음 절의 사진 맞히기만으로 속도를 배움
- 나머지 특수 토큰: **하늘 토큰** = 광선 방향마다 하늘 색 / **노출 토큰** = 카메라마다 밝기·색감 차이 보정
- 우리 파이프라인은 하늘을 마스크로 비우고 하늘 head 출력을 안 씀. 하늘 토큰 자체는 지우지 않고 그대로 둠 (토큰 1개라 계산 차이 없음, 공개 가중치 구조 유지)

## 6. 학습: 입력에 안 넣은 시각의 사진을 맞히게 함

- 같은 2초 안에서 입력으로 안 쓴 시각의 사진을 Gaussian 으로 그려 보고, 실제 사진과 비교해서 채점

```
색 차이 (MSE) + 사람 눈 기준 비슷함 (LPIPS) + LiDAR 깊이 차이 + 속도가 너무 크지 않게 (규제)
```

- 공개 가중치는 Waymo 정면 쪽 카메라 3대로 학습 → 맵에 필요한 측면·뒤쪽이 약함
- 그래서 우리 알파마요 데이터(카메라 5대)로 다시 학습(fine-tune) 함

|단계|데이터|
|---|---|
|1차 fine-tune (11/28)|알파마요 clip 50개|
|2차 fine-tune (11/29)|229개 + 렌즈 밖·자기 차·하늘 마스크|
|3차 fine-tune (11/30)|456개|

## 7. 결과 영상 (우리 데이터, 학습에 안 쓴 장면)

| 알파마요 시내 거리 · 정면 (위부터 실제 / Waymo 공개 가중치 / fine-tune / fine-tune + Difix3D+) |
| :---: |
| [영상 보기](https://github.com/user-attachments/assets/8ceb64c7-3aa0-4008-9357-b8cfa31cc8e7) |
| 알파마요 주택가 · 정면 (같은 순서) |
| [영상 보기](https://github.com/user-attachments/assets/e41560f7-0c25-4e0b-b8a7-b8fb703e3301) |
| 알파마요 역광 주택가 · 정면 (위부터 실제 / 1차 50 clip / 2차 229 clip / 2차 + Difix3D+) |
| [영상 보기](https://github.com/user-attachments/assets/04fea53c-3ecb-42cb-b6da-2dbd01dd898d) |
| ADI 골목 · 정면 (다른 데이터셋, 위부터 실제 / Waymo 공개 가중치 / fine-tune / fine-tune + Difix3D+) |
| [영상 보기](https://github.com/user-attachments/assets/37f1e577-3564-4007-b396-8f7de5c5a416) |
| 알파마요 시내 거리 · 맵 (2초 구간들을 합친 맵, 위부터 실제 / 정면 시점 / 차 뒤 위에서 본 시점) |
| [영상 보기](https://github.com/user-attachments/assets/97ae0c3f-da94-42c6-ace1-9ce15dfc8d99) |

## 8. 비슷한 계열: DrivingForward

- 깃허브: https://github.com/fangzhou2000/DrivingForward
- STORM 처럼 주행 사진을 한 번 통과시켜 화소마다 Gaussian 을 만드는 feed-forward 모델 (AAAI 2025)
- 재원 학생이 이 모델에 알파마요 latent 를 넣어 차량 위치 오차를 줄였다고 함 → STORM 에도 넣어 볼지 검토 중 (12/01 리포트 4절)
