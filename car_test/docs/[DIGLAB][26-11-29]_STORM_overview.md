# STORM Overview: Feed-forward Dynamic 3D Reconstruction for Driving Scenes

> 주행 사진을 신경망에 한 번 통과시켜 몇 초 만에 3D 장면을 만드는 STORM 이 어떤 배경에서 나왔고, 어떻게 생겼고, 우리 시뮬레이터 맵 작업에 왜 중요한지 정리함

## 용어

| 용어 | 설명 |
|---|---|
| 3D reconstruction | 사진(그리고 LiDAR)으로 장면의 3차원 모양과 색을 복원하는 것. 여기서는 시뮬레이터 맵을 만드는 일 |
| 3DGS (3D Gaussian Splatting) | 장면을 작은 반투명 타원체(Gaussian) 수백만 개로 표현하는 방식. 렌더가 빨라 실시간으로 볼 수 있음 |
| 장면별 최적화 (per-scene optimization) | 장면 하나마다 Gaussian 값을 그 장면 사진에 맞춰 수만 번 반복 조정하는 방식. 지금까지 우리 맵 방식 |
| feed-forward | 미리 학습해 둔 신경망에 사진을 넣고 한 번 계산해서 바로 결과를 얻는 방식. 장면마다 학습하지 않음 |
| STORM | Spatio-Temporal Reconstruction Model. NVIDIA 등이 ICLR 2025 에 발표한 feed-forward 동적 장면 복원 모델 |
| ViT (Vision Transformer) | 사진을 작은 조각으로 잘라 토큰으로 바꾸고 Transformer 로 처리하는 신경망 구조 |
| 토큰 | Transformer 가 다루는 단위. STORM 은 8 화소 크기의 정사각 조각 하나를 768 개 숫자 묶음 하나로 바꿈 |
| Plücker 좌표 | 화소가 3차원의 어느 광선 위에 있는지를 숫자 6개로 적은 것. 카메라 위치와 방향을 신경망에 알려 주는 방법 |
| scene flow (속도) | 장면 안 각 점이 시간에 따라 어느 방향으로 얼마나 움직이는지. STORM 은 Gaussian 마다 속도를 함께 냄 |
| self-supervised | 사람이 단 정답(3D 상자, 물체 추적) 없이 사진과 LiDAR 만으로 학습하는 것 |
| PSNR | 렌더와 실제 사진의 화소 차이. 높을수록 좋음 |

## 요약

**결과**

- STORM 은 2초 구간의 여러 카메라 사진을 한 번 계산해서 Gaussian 과 그 속도를 함께 냄. 우리 설정(카메라 5대, 2초)에서 구간 하나에 78 ms, 20초 주행 하나에 약 3초임 (RTX 4090 실측)
- 같은 장면을 장면별 최적화로 만들면 약 1.76 시간이 걸렸음 (알파마요 058). 처리 시간이 약 2000분의 1 로 줄어듦
- 사람이 단 정답 없이 사진과 LiDAR 만으로 학습하고, 움직이는 차도 속도로 표현함
- 공개 가중치는 Waymo 정면 쪽 카메라 3대로 학습되어 측면과 뒤쪽이 약함. 그래서 우리 알파마요 데이터로 다시 학습했음 (11/29 문서)

**미해결**

- 화소 하나에서 Gaussian 하나만 만들기 때문에, 어느 사진에도 안 보인 곳(주차 차 뒤 등)은 채우지 못함
- 2초 구간 단위라 긴 주행은 구간을 이어 붙여야 하고, 이어 붙인 곳에서 두 겹이 생김
- 장면별 최적화보다 화질은 아직 낮음

## 1. 배경: 왜 실시간 3D reconstruction 인가

### 1.1 장면별 최적화는 데이터 규모를 따라가지 못함

| 항목 | 장면별 최적화 (지금까지 우리 방식) | feed-forward (STORM) |
|---|---|---|
| 만드는 방법 | 장면마다 Gaussian 값을 사진에 맞춰 반복 조정 | 학습된 신경망에 사진을 넣고 한 번 계산 |
| 알파마요 058 한 장면 (20초) | 약 1.76 시간 | 약 3초 |
| 알파마요 전체 306,151 clip 에 적용하면 | 약 54만 GPU 시간 (약 61년, 추정) | 약 240 GPU 시간 (약 10일, 추정) |
| 처음 보는 장면 | 그 장면을 처음부터 다시 학습 | 바로 추론 |
| 화질 | 높음 (058 PSNR 22.6) | 아직 낮음 (058 PSNR 약 20 에서 22) |

**주행 데이터는 계속 쌓이는데, 장면별 최적화로는 그중 일부만 맵으로 만들 수 있음**

- 전체 적용 시간은 058 한 장면 시간을 clip 수만큼 곱해 계산한 추정임
- 시뮬레이터에서 다양한 장소를 쓰려면 장면 하나를 만드는 비용이 초 단위로 내려와야 함

### 1.2 시뮬레이터 맵 관점에서 실시간이 주는 것

| 쓰임 | 장면별 최적화 | 실시간 reconstruction |
|---|---|---|
| 새 주행 로그를 맵으로 | 로그마다 몇 시간 대기 | 로그를 받자마자 맵 |
| 장소 다양성 | 손으로 고른 몇 개 장면 | 수천에서 수만 장면 |
| 장면별 학습의 시작점 | LiDAR 점이나 빈 상태에서 시작 | STORM 결과에서 시작해 짧게 다듬기 (11/27 시험에서 LiDAR 시작보다 PSNR 0.11 높음) |
| 움직이는 물체 | 따로 분리하는 과정이 필요 | 속도가 같이 나와 움직이는 차를 구분하기 쉬움 |

**맵 제작이 장면마다 하는 수작업에서, 데이터를 넣으면 나오는 처리 단계로 바뀜**

- 업계도 같은 방향임. 대규모 주행 로그를 그대로 시뮬레이션 장면으로 바꾸는 흐름이 커지고 있음 (11/24 Tesla 조사 문서 참고)

### 1.3 기술 흐름

| 시기 | 방법 | 장면별 학습 | 움직이는 물체 | 규모 |
|---|---|---|---|---|
| 2020 | NeRF | 필요 (수 시간에서 수일) | 없음 | 작은 장면 |
| 2023 | 3DGS | 필요 (수십 분에서 수 시간). 렌더는 실시간 | 없음 | 장면 |
| 2024 | EmerNeRF, Street Gaussians 등 주행용 장면별 방법 | 필요 | 있음 (장면별로 분리) | 주행 구간 |
| 2024 | pixelSplat, MVSplat, GS-LRM 등 feed-forward 방법 | 불필요 | 없음 | 사진 몇 장, 작은 장면이나 물체 |
| 2025 | **STORM** | **불필요** | **있음 (속도로 표현)** | **주행 구간, 여러 카메라** |

**STORM 은 feed-forward 의 속도와 주행 장면의 움직이는 물체 처리를 처음으로 함께 갖춘 모델임**

- STORM 1저자는 EmerNeRF 저자와 같음. 장면별 방법에서 배운 동적 장면 분해를 feed-forward 로 옮긴 셈임
- 논문 수치: 움직이는 영역에서 장면별 최적화보다 PSNR 4.3 에서 6.6 높고, 다른 feed-forward 방법보다 2.1 에서 4.7 높다고 보고함 (Waymo 기준)

## 2. STORM 모델 구조

### 2.1 전체 흐름

```mermaid
flowchart TB
    A["<b>Input</b><br/>multi-view images 20장<br/>(카메라 5대 x timestep 4개, 240x160 RGB)<br/>+ camera pose, intrinsics, timestamp"]
    A --> B["<b>Plücker ray embedding</b><br/>화소마다 6D ray (d, o x d)<br/>RGB 와 concat, 9 channel"]
    B --> C["<b>Patch embedding</b><br/>Conv2d 8x8, stride 8<br/>9 channel 패치를 768-d token 으로<br/>(사진당 600 token, 합계 12,000)"]
    C --> D["<b>Positional embedding</b> (learnable)<br/>+ <b>Timestep embedding</b><br/>(sinusoidal encoding + MLP)"]
    D --> E["<b>Learnable special tokens</b> concat<br/>sky token 1, affine token 5, motion token 16<br/>(합계 12,022 token)"]
    E --> F["<b>Transformer encoder</b> (ViT-Base)<br/>Transformer block x 12<br/>LayerNorm, Multi-Head Self-Attention (12 head),<br/>LayerNorm, MLP (768-3072-768), residual<br/>모든 사진의 token 이 서로 attention (global)"]
    F --> G["<b>Final LayerNorm</b>"]
    G --> H["<b>Gaussian head</b><br/>Linear 768 to 8x8x12, unpatchify<br/>depth (sigmoid, 0.2 to 400 m), scale (exp),<br/>rotation (quaternion), opacity (sigmoid), RGB"]
    G --> I["<b>Motion head</b><br/>ConvTranspose2d x3 로 화소 해상도 upsampling<br/>motion token query 와 pixel key 의 dot product<br/>softmax 로 velocity basis 16개를 가중합"]
    G --> J["<b>Sky head</b><br/>ModulatedLinear<br/>ray direction 에서 sky RGB"]
    G --> K["<b>Affine head</b><br/>Linear, 카메라별 3x4 color transform<br/>(exposure 보정)"]
    H --> L["<b>Pixel-aligned 3D Gaussians</b><br/>768,000 개 (화소마다 1개)<br/>위치 = ray origin + depth x direction"]
    I --> L
    L --> M["<b>Differentiable rasterizer</b> (gsplat)<br/>target time 위치 = 위치 + velocity x 시간 차<br/>렌더 3에서 4 ms / frame"]
    J --> M
    K --> M
```

**사진 20장을 한 번에 넣고, Transformer 가 사진들 사이의 관계에서 거리와 움직임을 알아냄**

- 같은 물체가 여러 카메라와 여러 시각에 어떻게 보이는지를 비교해 깊이와 속도를 추정함
- 계산의 대부분은 Transformer 이고, 파라미터는 약 1억 개임 (그중 Transformer 가 85%)

### 2.2 입력

| 항목 | 값 (우리 설정) | 의미 |
|---|---|---|
| 카메라 | 5대 (뒤왼쪽, 왼쪽, 정면, 오른쪽, 뒤오른쪽) | 공개 가중치는 정면 쪽 3대 |
| 시각 | 2초 구간 안의 4개 시각 (0, 0.5, 1.0, 1.5초) | 시간 정보로 움직임을 알아냄 |
| 사진 크기 | 240x160, 가로 화각 58.7도 | 작은 크기라 빠름 |
| 카메라 정보 | 화소마다 Plücker 좌표 6개 | 이 화소가 어느 광선 위에 있는지 알려 줌. 깊이는 신경망이 알아냄 |
| 토큰 수 | 사진 토큰 12,000개와 특수 토큰 22개 | |

### 2.3 출력: 화소마다 Gaussian 하나

| 출력 | 만드는 방법 |
|---|---|
| 위치 | 카메라 위치에서 그 화소의 광선 방향으로, 신경망이 낸 깊이만큼 간 곳. 깊이는 0.2 m 에서 400 m 사이 |
| 크기, 회전, 불투명도, 색 | 화소마다 바로 냄 |
| 속도 | 움직임 토큰 16개가 각각 대표 속도 하나를 냄. 화소마다 어느 토큰에 속하는지 비율을 정하고, 그 비율로 섞은 값이 그 화소의 속도 |
| 원하는 시각의 위치 | 원래 위치에 속도와 시간 차를 곱한 만큼 더함. 2초 안 아무 시각이나 렌더할 수 있음 |
| 하늘 | 하늘 토큰으로 광선 방향마다 하늘 색을 냄. Gaussian 이 비어 있는 곳에 칠함 |
| 노출 보정 | 카메라마다 노출 토큰 하나. 카메라별 밝기와 색감 차이를 색 변환으로 맞춤 |

**움직이는 차는 별도 검출이나 추적 없이 속도로 표현됨**

- 움직임 토큰 비율로 화소를 묶으면 움직이는 물체 구분(motion segmentation)도 같이 얻음
- 화소 하나에 Gaussian 하나라, 사진에 안 찍힌 곳은 비어 있음

### 2.4 학습: 정답 없이 사진으로 채점

| 손실 | 무엇을 맞추나 |
|---|---|
| 색 손실 | 입력에 안 쓴 다른 시각의 사진을 렌더해 실제 사진과 비교 |
| LPIPS | 사람 눈에 비슷하게 보이는지 (질감, 선명도) |
| 깊이 손실 | 렌더 깊이를 LiDAR 깊이와 비교 |
| 하늘 손실 | 하늘 자리에는 Gaussian 이 없도록 |
| 속도 규제 | 근거 없는 큰 속도를 막음 |

**3D 상자나 물체 추적 같은 사람이 만든 정답 없이 학습함**

- 사진과 LiDAR 만 있으면 되므로, 주행 데이터를 늘리는 만큼 학습 데이터도 늘릴 수 있음
- 대신 학습 때 본 카메라 배치와 시점에만 강함. 공개 가중치가 측면과 뒤쪽에 약했던 이유임

## 3. 우리 작업에서의 위치

| 단계 | 내용 | 결과 |
|---|---|---|
| 11/27 | 공개 Waymo 가중치를 알파마요 058 에 그대로 적용 | 2초 구간 160 ms, PSNR 17.8. 깊이가 실제보다 1.4배 멂 |
| 11/28 | 알파마요 50 clip, 카메라 5대로 1차 fine-tune | 뒤쪽 카메라 PSNR 7 dB 오름. 렌즈 밖 검정, 보닛, 하늘 Gaussian 문제 발견 |
| 11/29 | 229 clip, 렌즈 밖과 차체와 하늘 마스크로 2차 fine-tune | 평가 PSNR 23.01. 학습 안 한 알파마요 장면과 ADI 골목에서 1차보다 좋음 |

**공개 가중치로는 맵에 필요한 사방 시점이 부족해서, 우리 데이터로 다시 학습하는 것까지 진행했음**

- 학습 과정과 결과 영상은 [STORM re-fine-tune 결과](tech/%5BDIGLAB%5D%5B26-11-29%5D_STORM_refinetune_%EA%B2%B0%EA%B3%BC.md) 문서에 있음

### 학습에 안 쓴 장면 5개 예시

> 위부터 Ground Truth / Waymo 공개 가중치 / finetuning (ours) / finetuning + Difix3D+. 캡션 옆 빨간 글씨 = 시간 비용 (RTX 4090 실측). FF 는 2초 구간 하나에 STORM 한 번, Difix3D+ 는 화면 한 장당 보정 비용

| 장면 | 특징 | Waymo 공개 가중치 | finetuning (ours) | ours + Difix3D+ |
|---|---|---|---|---|
| 알파마요 33a03a15 | 시내 거리, 흐림 | 17.00 | **21.21** | **21.51** |
| 알파마요 ae590fb9 | 나무 많은 주택가, 역광 | 14.70 | 17.44 | **18.04** |
| 알파마요 058 | 주택가 | 15.10 | **19.27** | **19.78** |
| 알파마요 58034bc0 | 상가 거리, 맑음 | 13.40 | **16.31** | **16.89** |
| ADI 골목 | 다른 데이터셋, 좁은 골목 | 14.81 | **17.13** | **17.18** |

**정면 주행 PSNR. 다섯 장면 모두 ours 가 Waymo 공개 가중치보다 2.3 에서 4.2 높음**

- 시간: FF 구간당 74 ms 로 두 모델이 같음 (ADI 78 ms). Difix3D+ 는 화면 한 장당 292 에서 300 ms 가 더 듦
- 세부 수치와 왼쪽 카메라 결과는 tech 문서 4절, 5절

<table>
<tr><th>알파마요 33a03a15<br/><sub>시내 거리, 흐림</sub></th><th>알파마요 ae590fb9<br/><sub>역광 주택가</sub></th><th>알파마요 058<br/><sub>주택가</sub></th><th>알파마요 58034bc0<br/><sub>상가 거리, 맑음</sub></th><th>ADI 골목<br/><sub>다른 데이터셋</sub></th></tr>
<tr><td><a href="../res_wjdaksry/1130/drive_33a03a15_front_waymo_ours_difixplus_f100.jpg"><img src="../res_wjdaksry/1130/drive_33a03a15_front_waymo_ours_difixplus_f100.jpg" width="170"/></a></td><td><a href="../res_wjdaksry/1130/drive_ae590fb9_front_waymo_ours_difixplus_f100.jpg"><img src="../res_wjdaksry/1130/drive_ae590fb9_front_waymo_ours_difixplus_f100.jpg" width="170"/></a></td><td><a href="../res_wjdaksry/1130/drive_058bf960_front_waymo_ours_difixplus_f100.jpg"><img src="../res_wjdaksry/1130/drive_058bf960_front_waymo_ours_difixplus_f100.jpg" width="170"/></a></td><td><a href="../res_wjdaksry/1130/drive_58034bc0_front_waymo_ours_difixplus_f100.jpg"><img src="../res_wjdaksry/1130/drive_58034bc0_front_waymo_ours_difixplus_f100.jpg" width="170"/></a></td><td><a href="../res_wjdaksry/1130/drive_adi_alley_waymo_ours_difixplus_f099.jpg"><img src="../res_wjdaksry/1130/drive_adi_alley_waymo_ours_difixplus_f099.jpg" width="170"/></a></td></tr>
<tr><td align="center"><a href="https://github.com/user-attachments/assets/8ceb64c7-3aa0-4008-9357-b8cfa31cc8e7">영상</a></td><td align="center"><a href="https://github.com/user-attachments/assets/8d35ef49-1d1f-4ae7-a77d-485e03002e2f">영상</a></td><td align="center"><a href="https://github.com/user-attachments/assets/e41560f7-0c25-4e0b-b8a7-b8fb703e3301">영상</a></td><td align="center"><a href="https://github.com/user-attachments/assets/38d73b27-9458-42fb-aed9-de15f88283e4">영상</a></td><td align="center"><a href="https://github.com/user-attachments/assets/37f1e577-3564-4007-b396-8f7de5c5a416">영상</a></td></tr>
</table>

* 각 열 위부터 Ground Truth / Waymo 공개 가중치 / finetuning (ours) / finetuning + Difix3D+. 알파마요 10초, ADI 6.6초 정지 화면. 사진을 누르면 원본 크기

### 남은 한계

| 한계 | 원인 | 지금 생각하는 대응 |
|---|---|---|
| 안 보인 곳이 비어 있음 | 화소 하나에 Gaussian 하나 | 바닥은 노면 prior 로 채우고, 큰 빈 곳은 장면별 짧은 최적화나 생성 모델로 채움 |
| 구간을 이어 붙이면 두 겹 | 2초 구간마다 추정한 깊이가 조금씩 다름 | LiDAR 깊이로 맞춘 뒤 이어 붙이기 |
| 측면과 뒤쪽 사이 빈 각도 | 입력 사진이 덮지 못하는 방향이 있음 (약 26도) | 입력 화각을 넓히거나 카메라를 추가 |
| 화질 | feed-forward 의 한계 | STORM 결과를 시작점으로 짧게 다듬기 |

## next step
