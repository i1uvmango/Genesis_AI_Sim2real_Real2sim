# 잘라 붙이지 않고 움직이는 사람과 차량을 그릴 수 있는가?

**전체 연구에서의 위치**

```mermaid
flowchart LR
    A["주행 영상 준비"] --> B["멈춘 배경을<br/>3D로 만들기"]
    B --> C["현재 · LiDAR 없이<br/>사람과 차량 그리기"]
    C --> D["프레임당 1~2초로<br/>끊김 없이 그리기"]
    D --> E["Reality View"]
    style C fill:#FFE3B3,stroke:#B45309,stroke-width:3px,color:#172033
```

**이번 문서의 비교 구조**

```mermaid
flowchart TD
    A["같은 주행의 정면 영상"] --> B["STORM 그대로"]
    A --> C["이전 방법<br/>사람과 차만 잘라 붙임"]
    A --> D["이번 방법<br/>모든 화소를 식 하나로 옮김"]
    A --> E["같은 식을 STORM 안에 넣음<br/>동적 Gaussian"]
    B --> F["같은 순간의 실제 영상과 비교<br/>형태 · 알아볼 수 없는 비율 · 화질"]
    C --> F
    D --> F
    E --> F
    F --> G["STORM을 학습할지 결정"]
```

## 요약

**쉽게 말하면** 사람과 차만 오려 붙이는 대신, 화면의 모든 점을 조금 전 자리에서 지금 자리로 옮기면 사람과 차와 배경이 함께 실제와 비슷해짐. 같은 생각을 3D 모델 안에 넣어도 번지던 사람이 또렷해짐.

**결과** STORM은 사진 몇 장으로 3D 장면을 한 번에 만드는 모델임. 주행 5개의 정면 영상에서 알아볼 수 없는 사람이 STORM의 36.1%에서 5.3%로 줄어듦. 화면 전체 화질(PSNR)은 잘라 붙이던 방법의 23.51 dB에서 30.28 dB로 오름. 처음 보는 주행 17개와 라벨 없이 카메라만 쓴 조건에서도 사람의 결과가 유지됨. STORM 안에 넣은 시험에서는 학습 없이 사람의 형태 일치도가 0.479에서 0.677로 오름.

**미해결** 자차가 지나간 자리에서 본 정면만 확인했고 새로운 시점은 아직 확인하지 않음. 라벨 없이 카메라만 쓰면 시속 40 km 이상에서 알아볼 수 없는 차량이 4.0%에서 9.1%로 늘어남. 가까운 표지판과 기둥은 휘어 보임.

> STORM 학습은 12월 23일에 승인되어 [학습 문서](%5BDIGLAB%5D%5B26-12-23%5D%5B정만교%5D_storm_dynamic_gaussian_finetuning.md)로, 실시간으로 그리는 방법은 [실시간 문서](%5BDIGLAB%5D%5B26-12-23%5D%5B정만교%5D_realtime_storm_dynamic_pipelines.md)로 이어짐.

![실제 영상, 이번 결과, STORM을 이어서 본 비교](../../res_wjdaksry/1222/dynamic_object/front_formula_hero.gif)

위는 신호 대기 중 앞을 건너는 사람들, 아래는 옆 차로의 검은 차와 빨간 차임. 가운데 결과에서는 걷는 다리와 차의 뒷모습이 왼쪽 실제 영상과 같고, 오른쪽 STORM에서는 사람이 투명해지고 차가 번짐.

**영상** [전체 보고 97초](../../res_wjdaksry/1222/dynamic_object/report_front_dynamic_objects.mp4) · 주행별 19초: [횡단보도](../../res_wjdaksry/1222/dynamic_object/front_formula_d102d1a5.mp4), [도심 시속 32 km](../../res_wjdaksry/1222/dynamic_object/front_formula_b0771c7e.mp4), [도로 시속 39 km](../../res_wjdaksry/1222/dynamic_object/front_formula_3f6c11dd.mp4), [트럭 뒤](../../res_wjdaksry/1222/dynamic_object/front_formula_4e8c7918.mp4), [주차장](../../res_wjdaksry/1222/dynamic_object/front_formula_e816da1e.mp4)

## 1. 왜 잘라 붙이기를 그만두는가

![실제 영상, 잘라 붙인 결과, 식 하나로 옮긴 결과](../../res_wjdaksry/1222/dynamic_object/cut_vs_formula.png)

가운데 열은 사람과 차만 실제 화소이고 나머지는 거친 3D 화면을 사진처럼 다시 그리는 모델인 ArtiFixer가 새로 그린 것이라 간판, 창문, 도로 표시가 실제와 다름. 오른쪽 열은 배경까지 조금 전 사진의 화소를 옮긴 것이어서 글자와 창문이 그대로 남음. 물체를 오리는 경계가 없어지므로 물체마다 따로 두던 규칙도 줄어듦.

## 2. 모든 화소를 옮기는 식은 무엇인가

**원리** 지금 화면의 점 하나가 조금 전에는 어디에 있었는지 되짚어 그 자리의 색을 가져옴.

$$
I_t(u) = I_s\big(\,\pi_s(\,T_k(s)\,T_k(t)^{-1}\,X(u)\,)\,\big)
$$

$u$는 지금 화면 $t$의 화소, $X(u)$는 그 화소가 가리키는 3D 위치임. $T_k(t)$는 물체 $k$가 그 순간 놓인 자리와 방향이고, $\pi_s$는 조금 전 카메라 $s$에서 그 점이 보이는 자리를 구하는 계산임. 세 부분은 $T_k$와 $X$만 다르고 식은 같음.

![사람과 차량, 배경, 하늘을 같은 식으로 옮기는 원리](../../res_wjdaksry/1222/dynamic_object/one_formula_principle.png)

- **논문에서 가져온 것:** 움직인 만큼 되짚어 이전 사진의 색을 모으는 생각은 [DynIBaR](https://arxiv.org/abs/2211.11082)(CVPR 2023)에서 나옴. [EVolSplat4D](https://arxiv.org/abs/2601.15951)(IJCV 2026)는 이것을 3D 상자와 함께 주행 장면에 썼고, 빼면 PSNR이 27.78에서 26.77 dB로 떨어진다고 보고함.
- **이번에 더한 것:** 움직이는 물체 둘레 1.5 m의 도로는 그림자가 따라가므로 상자와 함께 옮김. 15 m 안의 물체는 배경 재료로 쓰지 않음. 한 프레임만 튀는 상자는 앞뒤 자리로 되돌림.
- **가방과 수레도 같은 식으로 정함:** 사람 윤곽에 들어 있지 않은 화소는, 멈춘 배경과 사람의 움직임 가운데 조금 전 사진들을 더 잘 설명하는 쪽에 넣음. 움직임으로 화면을 층으로 나누는 [Wang과 Adelson](https://doi.org/10.1109/83.334981)(IEEE TIP 1994)의 생각과 같음.
- **ArtiFixer가 맡는 것:** 조금 전 사진 어디에도 없던 곳만 그림. 화면의 약 0.4%임.

## 3. 정면 영상에서 사람과 차량이 얼마나 실제와 같은가

| 주행 5개, 사람 529번과 차량 1,010번 | 알아볼 수 없는 사람 (낮을수록 좋음) | 알아볼 수 없는 차량 (낮을수록 좋음) | 사람 형태 일치도 (높을수록 좋음) | 차량 형태 일치도 (높을수록 좋음) | 화면 전체 PSNR (높을수록 좋음) |
|---|---:|---:|---:|---:|---:|
| STORM 그대로 | 36.1% | 5.9% | 0.538 | 0.733 | 21.08 dB |
| 0.1초 전 사진을 그대로 둠 | 28.4% | 7.5% | 0.658 | 0.863 | 26.54 dB |
| 물체만 잘라 붙임 | 5.9% | 1.1% | 0.798 | 0.931 | 23.51 dB |
| 식 하나로 옮김 | **5.3%** | **0.5%** | **0.809** | **0.945** | **30.28 dB** |

형태 일치도는 실제 윤곽 안의 무늬가 얼마나 겹치는지를 나타내며 1이면 같음. 0.5보다 낮으면 알아볼 수 없다고 셈.

- **가장 크게 좋아진 것은 배경임.** 잘라 붙인 방법과 비교하면 사람과 차량의 차이는 작고, 화면 전체가 23.51에서 30.28 dB로 오름.
- **PSNR만으로 판단하면 안 됨.** 정면은 0.1초 전 사진과 거의 같아 아무것도 하지 않아도 26.54 dB임. 이 식이 고친 것은 움직이는 사람임. 알아볼 수 없는 비율이 28.4%에서 5.3%로 줄어듦.
- **크게 보이는 사람이 더 어려움.** 화면 높이 80 px이 넘는 사람은 9.1%를 아직 알아볼 수 없음. STORM은 53.2%임.

- **빨리 달릴 때의 떨림을 없앰.** 차량이 한 프레임에 1 px 넘게 튀는 비율이 24%에서 3%로 줄어듦. 원인은 이 식이 아니라 3D 상자의 위치를 구하던 계산이었음. [전후 비교 영상](../../res_wjdaksry/1222/dynamic_object/vehicle_shake_before_after.mp4)과 [자세한 설명](%5BDIGLAB%5D%5B26-12-22%5D%5B정만교%5D_temporal_depth_research.md#빨리-달릴-때-차량이-떨리던-이유는-무엇인가)이 있음.

### 처음 보는 주행과 카메라만 쓴 조건에서도 유지되는가

규칙을 정할 때 보지 않은 주행 17개를 더해 22개로 늘리고, 3D 라벨 상자를 카메라 검출로 바꾼 것과도 비교함. 카메라만 쓴 방법은 YOLO로 사람과 차의 윤곽을 찾고, 앞뒤 사진에서 그 윤곽 안이 움직인 만큼을 물체의 이동으로 계산함.

각 칸은 STORM → 0.1초 전 사진 → 라벨 상자 → 카메라만 순서임.

| 주행 묶음 | 알아볼 수 없는 사람 | 알아볼 수 없는 차량 | 화면 전체 PSNR, dB |
|---|---:|---:|---:|
| 시속 10 km 미만, 14개 | 45.9 → 8.0 → 6.3 → 5.7% | 11.1 → 10.1 → 1.0 → 3.0% | 19.8 → 30.9 → 33.5 → 32.9 |
| 시속 10–40 km, 5개 | 21.2 → 38.1 → 7.4 → 12.0% | 8.6 → 20.9 → 0.9 → 2.5% | 18.7 → 23.9 → 27.9 → 27.7 |
| 시속 40 km 이상, 3개 | 사람 없음 | 46.2 → 41.5 → 4.0 → 9.1% | 13.3 → 25.4 → 27.9 → 27.8 |

- **처음 보는 17개만 보면 조금 나빠짐.** 라벨 상자를 쓴 결과에서 알아볼 수 없는 사람은 7.2%, 차량은 1.7%임. 규칙을 정한 5개에서는 5.3%와 0.5%였음.
- **멈춰 있을 때는 이득이 작음.** 0.1초 전 사진을 그대로 두어도 사람 대부분을 알아볼 수 있기 때문임. 차이는 달릴 때 커짐.
- **카메라만 쓰면 옆에서 막 들어오는 차가 약함.** 앞 카메라에 처음 보이는 순간에 빠지거나 잘림. [카메라와 라벨의 비교 영상 24초](../../res_wjdaksry/1223/offline/camera_only_vs_label_boxes.mp4)
- **영상:** [처음 보는 주행, 달릴 때](../../res_wjdaksry/1222/dynamic_object/unseen_drives_moving.mp4) · [처음 보는 주행, 멈췄을 때](../../res_wjdaksry/1222/dynamic_object/unseen_drives_standing.mp4)

### 차 아래와 뒤에서 깜빡이던 조각은 무엇이었는가

![차 아래의 조각이 프레임마다 바뀌던 원인](../../res_wjdaksry/1222/dynamic_object/vehicle_flicker_cause.png)

셋째 줄은 화소마다 어느 사진에서 왔는지를 색으로 나타낸 것임. 차 아래 도로는 0.1초 전에 차에 가려 있었고, 어디서 가져올지를 프레임마다 새로 정해 조각의 경계가 계속 바뀌었음. 차 둘레의 도로를 한 덩어리로 옮기고 바깥은 서서히 섞어 없앰. [전후 영상](../../res_wjdaksry/1222/dynamic_object/vehicle_flicker_before_after.mp4)

차 뒤에 붙어 다니던 조각은 원인이 달랐음. 차 옆에 서 있는 기둥이나 차선이 차의 윤곽에 들어가 차와 함께 끌려간 것임. 이전 사진 세 장에서 제자리에 그대로 보이는 화소를 차에서 빼 해결함. 이렇게 바꾼 규칙으로 주행 22개를 다시 재니 배경은 33.49에서 33.73 dB로, 화면 전체는 31.91에서 32.04 dB로 오르고 사람과 차량의 형태 일치도는 그대로였음(차이 0.001 안쪽). [전후 영상 15초](../../res_wjdaksry/1223/offline/patch_behind_car_before_after.mp4)

**남은 문제**

![아직 실제와 다른 곳](../../res_wjdaksry/1222/dynamic_object/front_formula_remaining.png)

가까운 표지판, 기둥, 나무는 STORM이 준 거리가 맞지 않아 휘거나 갈라짐. 화면 밖에서 갑자기 들어오는 차의 앞부분은 이전 사진에 없어 ArtiFixer가 지어냄.

## 4. STORM이 움직이는 사람까지 한 번에 만들 수 있는가

**방법** STORM은 0.5초 간격의 사진에서 3D 점(Gaussian)을 한 번에 만듦. 여기서 사람과 차량의 점만 새로 만들어, 같은 식으로 3D 상자를 따라 움직이게 함. 새로 넣은 사진은 없고 학습도 하지 않음.

![실제 영상, STORM, STORM 입력만으로 만든 동적 Gaussian](../../res_wjdaksry/1222/dynamic_object/storm_dynamic_from_own_input.png)

**결과** ArtiFixer를 거치지 않은 그림임. 가운데 STORM에서는 노인이 흩어지고 보행자가 거의 보이지 않지만, 오른쪽에서는 옷 색과 자세가 남음.

| 주행 2개, 사람 360번과 차량 546번 | 사람 형태 일치도 | 알아볼 수 없는 사람 | 차량 형태 일치도 | 알아볼 수 없는 차량 |
|---|---:|---:|---:|---:|
| STORM 그대로 | 0.479 | 50.8% | 0.712 | 6.3% |
| STORM 입력으로 만든 동적 Gaussian | **0.677** | **7.5%** | **0.809** | **4.0%** |
| 0.1초 전 사진으로 만든 동적 Gaussian | 0.726 | 5.0% | 0.846 | 2.9% |

- **한 번에 만드는 것은 가능함.** 재료는 STORM이 이미 받는 사진에 들어 있고, 문제는 점을 어디에 두고 어떻게 움직이느냐임.
- **학습은 0.677을 넘어야 의미가 있음.** 상자만 따라가면 0.5초 사이에 바뀌는 팔다리를 표현하지 못함. 학습으로 얻을 수 있는 것은 이 부분임.
- **시간은 조금 늘어남.** 한 장을 그리는 데 5\~6 ms가 더 듦. STORM 계산은 2초 구간마다 212 ms임.

## 5. STORM에 무엇을 넣어 학습할 것인가

> 처음 계획임. 12월 23일에 실제로 돌린 학습은 3D 상자를 입력에서 뺌. 실시간에는 상자가 없기 때문이며, 라벨은 정답으로만 씀. 설계와 결과는 [학습 문서](%5BDIGLAB%5D%5B26-12-23%5D%5B정만교%5D_storm_dynamic_gaussian_finetuning.md)에 있음.

![STORM에 넣을 네 가지](../../res_wjdaksry/1222/dynamic_object/storm_box_motion_principle.png)

| 넣을 것 | 지금 STORM의 문제 | 출처 |
|---|---|---|
| 1. 점이 어느 물체에 속하는지 3D 상자로 정함 | 움직임 16개를 스스로 나눠, 걷는 사람의 8%만 움직인다고 봄 | [UFO](https://arxiv.org/abs/2602.20943) |
| 2. 사람과 차량의 거리를 상자 안으로 묶음 | 사람 점의 81%가 상자 밖에 놓임 | 이번 제안 |
| 3. 상자가 움직인 뒤 팔다리의 움직임을 더함 | 일정한 속도의 직선만 표현함 | UFO의 상자 움직임과 [SLARM](https://arxiv.org/abs/2603.22893)의 3차 움직임을 합침 |
| 4. 점마다 보이는 시간을 따로 둠 | 다른 시각의 점이 겹쳐 사람이 투명해짐 | UFO |

차량은 팔다리가 없으므로 3번에서 상자 움직임만 씀. 하나씩은 이미 있는 생각임. 새로울 수 있는 것은 상자 움직임과 팔다리 움직임을 나눈 것, 거리를 상자로 묶은 것, 그리고 사람만 따로 재는 평가임. 읽은 논문 가운데 보행자 점수를 따로 보고한 것은 없었음.

<details>
<summary><b>네 가지의 식</b> — 펼치기</summary>

화소 $p$, 상자 $k$, 사진을 찍은 시각 $s$, 그리려는 시각 $t$, $\Delta = t - s$임.

$$
A_{pk} = \mathrm{softmax}_k\left(\frac{q_p^\top k(B_k)}{\tau} + \log g_{pk}\right),\qquad
d_p = d_{near} + \sigma(h_p)\,(d_{far} - d_{near})
$$

$g_{pk}$는 화소의 시선이 상자를 지나면 1, 아니면 0임. $d_{near}$와 $d_{far}$는 시선이 상자에 들어가고 나오는 거리임.

$$
x_p(t) = T_k(t)\left[T_k(s)^{-1}x_p + m_0\Delta + \frac{m_1\Delta^2}{2} + \frac{m_2\Delta^3}{6}\right],\qquad
o_p(t) = o_p\,\exp\left(-\frac{(t-s)^2}{2\beta_p^2}\right)
$$

$m_0, m_1, m_2$는 상자 안에서의 속도, 가속도, 가속도의 변화이고 차량은 0으로 둠. $\beta_p$는 점이 보이는 시간의 길이임.

</details>

## 6. 쓸 만한 논문과 공개된 가중치는 무엇인가

**SLARM은 코드만 공개되고 가중치는 없음.** 저장소에 회사 방침으로 공개하기 어렵다고 적혀 있음. Waymo로 학습한 동적 Gaussian 가중치를 지금 바로 받을 수 있는 것은 FreeForward4D와 DGGT임. 아래는 12월 22일에 저장소와 내려받는 주소를 직접 확인한 결과임.

| 논문 | 발표 | 우리가 쓸 생각 | 코드 | 가중치 |
|---|---|---|---|---|
| [UFO](https://arxiv.org/abs/2602.20943) | CVPR 2026 | 3D 상자로 점의 소속과 움직임을 정함 | [GitHub](https://github.com/xiaomi-research/ufo) | 공개로 표시되어 있으나 받는 주소가 없음 |
| [SLARM](https://arxiv.org/abs/2603.22893) | CVPR 2026 highlight | 3차 움직임. 걷는 사람 시험이 있음 | [GitHub](https://github.com/kevinchiu19/SLARM) | 없음 |
| [FreeForward4D](https://arxiv.org/abs/2611.24007) | arXiv 2026 | 상자 없이 물체와 점의 움직임을 나눔. 2초 장면에 0.21초 | [GitHub](https://github.com/Max-luo-song/FreeForward4D) | [Waymo, nuScenes, Argoverse 2](https://huggingface.co/Dwqy/FreeForward4D) |
| [DGGT](https://arxiv.org/abs/2512.03004) | CVPR 2026 | 카메라 위치 없이 동적 장면을 만듦 | [GitHub](https://github.com/xiaomi-research/dggt) | [Waymo, nuScenes, Argoverse](https://huggingface.co/xiaomi-research/dggt) |
| [EVolSplat4D](https://arxiv.org/abs/2601.15951) | IJCV 2026 | 상자로 되짚어 이전 사진의 색을 모음 | [GitHub](https://github.com/Miaosheng1/EVolSplat4D) | [Waymo](https://huggingface.co/cookiemiao/EVolSplat4D) |
| [DynIBaR](https://arxiv.org/abs/2211.11082) | CVPR 2023 | 움직임을 고려해 색을 모으는 식의 출발점 | [GitHub](https://github.com/google/dynibar) | 장면마다 새로 학습함 |
| [Time-to-Move](https://arxiv.org/abs/2511.08633) | ICLR 2026 | 옮긴 화소를 diffusion 중간에 섞음. 학습 없음 | [GitHub](https://github.com/time-to-move/TTM) | 필요 없음 |
| [Instant NuRec](https://arxiv.org/abs/2607.14203) | arXiv 2026 | NVIDIA 주행 데이터로 학습한 동적 장면 모델 | [GitHub](https://github.com/nvidia/instant-nurec) | [공개](https://huggingface.co/nvidia/instant-nurec) |

Waymo에서 움직이는 부분만 잰 PSNR은 STORM 22.10, DGGT 22.80, SLARM 22.95, FreeForward4D 24.36 dB임. 앞으로 나올 [PointForward V2](https://arxiv.org/abs/2610.28120)는 25.81 dB를 보고했고 코드는 아직 없음.

<details>
<summary><b>더 읽어 볼 논문</b> — 펼치기</summary>

| 묶음 | 논문 |
|---|---|
| 한 번에 만드는 동적 Gaussian | [STORM](https://arxiv.org/abs/2501.00602) ICLR 2025, [4DGT](https://arxiv.org/abs/2506.08015) NeurIPS 2025 spotlight, [DGS-LRM](https://arxiv.org/abs/2506.09997) NeurIPS 2025, [Flux4D](https://arxiv.org/abs/2512.03210) NeurIPS 2025(LiDAR 필요), [StreetForward](https://arxiv.org/abs/2603.19552), [PointForward](https://arxiv.org/abs/2605.11594) |
| 사람의 자세 변화 | [OmniRe](https://arxiv.org/abs/2408.16760) ICLR 2025, [LHM](https://arxiv.org/abs/2503.10625) ICCV 2025, [Shape of Motion](https://arxiv.org/abs/2407.13764) ICCV 2025 |
| 옮긴 화소로 diffusion을 이끄는 방법 | [ArtiFixer](https://arxiv.org/abs/2603.00492) SIGGRAPH 2026, [Go-with-the-Flow](https://arxiv.org/abs/2501.08331) CVPR 2025, [How I Warped Your Noise](https://arxiv.org/abs/2504.03072) ICLR 2024 oral, [ConfCtrl](https://arxiv.org/abs/2603.09819) |
| 결과를 보고 다시 고치는 방법 | [G3R](https://arxiv.org/abs/2409.19405) ECCV 2024, [ReSplat](https://arxiv.org/abs/2510.08575) |

</details>

## 다음 검증

| 할 일 | 알 수 있는 것 | 드는 것 |
|---|---|---|
| 1. STORM에 속도와 거리를 가르치는 학습 (12월 23일 시작) | 상자 없이 한 번에 만들 수 있는가 | [학습 문서](%5BDIGLAB%5D%5B26-12-23%5D%5B정만교%5D_storm_dynamic_gaussian_finetuning.md)에서 이어짐 |
| 2. 공개된 가중치를 우리 주행에 적용 | 다시 학습하지 않은 모델이 우리 카메라에서도 사람을 만드는가 | 학습 없음 |
| 3. 같은 식으로 차 뒤에서 보는 시점을 그림 | 이전 사진에 없는 부분이 얼마나 늘어나는가 | 학습 없음 |

SLARM에는 앞 구간의 계산을 다시 쓰는 방법도 있지만 뒤로 미룸. 한 프레임에 드는 시간은 STORM이 약 43 ms, ArtiFixer가 약 900 ms이므로 STORM의 계산을 모두 없애도 전체의 5%만 줄어듦.

**1번 학습의 처음 계획** (실제 학습에서는 가설과 판정 기준을 다시 정함)

- **가설:** 물체의 자리는 상자가 정하고 모델은 팔다리의 움직임만 배우면, 사진 사이의 0.5초 동안에도 사람의 형태가 유지됨.
- **바꾸는 조건:** 5절의 네 가지. UFO의 공개 코드는 우리 STORM과 같은 크기의 모델이어서 참고하기 쉬움.
- **먼저 고칠 것:** 학습 데이터의 카메라 시각이 약 32 ms 늦게 저장되어 있음. 3D 상자를 정답으로 쓰려면 이것부터 바로잡아야 상자와 사진이 맞음.
- **고정 조건:** 지금 쓰는 STORM 가중치에서 시작하고, 입력 사진, 해상도, 평가 주행을 그대로 둠. 같은 데이터로 네 가지를 넣지 않고 이어 학습한 모델과도 비교함.
- **판정 기준:** 4절과 같은 주행 2개에서 사람 형태 일치도가 0.677을 넘고, 걷는 사람을 움직인다고 보는 비율이 8%에서 50%를 넘어야 함. 하나라도 못 넘으면 멈춤.

<details>
<summary><b>측정 조건과 주행별 수치</b> — 펼치기</summary>

- **비교 구간:** 주행 5개의 정면 카메라 720 × 270, 초당 10프레임, 주행마다 189프레임. 다섯 주행 모두 STORM과 ArtiFixer 학습에 쓰지 않음.
- **재료:** 그리려는 순간의 사진은 쓰지 않음. 바로 앞 프레임을 먼저 쓰고, 거기서 가려진 곳만 최대 1.5초 전까지 찾음.
- **3D 상자:** 데이터셋이 준 상자임. 카메라만으로 만든 상자의 위치 오차는 사람 0.86 m, 차량 0.77 m임. 3절의 카메라만 쓴 결과는 상자 대신 윤곽과 이동을 씀.
- **점수를 매긴 물체:** 화면 높이 20 px이 넘는 사람과 넓이 250 px이 넘는 차량을 4프레임마다 셈. 윤곽은 실제 영상에서 YOLO11x-seg로 땀.
- **화면 전체 PSNR:** 주행마다 8프레임 간격으로 재고 다섯 주행을 평균함.
- **4절의 시험:** STORM 입력 시각과 겹치지 않는 프레임만 셈. 주행은 도심과 횡단보도 2개임.
- **위치와 시각:** 카메라가 찍은 시각을 약 32 ms 앞당기고, 라벨 상자는 그 순간의 차체 각도로 옮김. 차가 서 있는 동안에는 기록된 위치의 잡음(0.1초에 3\~5 mm)을 없애려고 위치를 고정함.
- **시간:** 화소를 옮기는 계산은 CPU 한 코어에서 프레임당 6–9초, 15개를 함께 돌리면 0.4–0.6초임. ArtiFixer는 25 step에서 프레임당 약 0.9초임. 같은 생각을 GPU로 옮겨 프레임당 약 85 ms로 줄인 것은 [실시간 문서](%5BDIGLAB%5D%5B26-12-23%5D%5B정만교%5D_realtime_storm_dynamic_pipelines.md)에 있음.
- **시도했으나 쓰지 않은 것:** 시차로 STORM의 거리를 화소마다 고치면 배경 PSNR이 0.1 dB 오르지만 표지판 가장자리가 찢어짐. 옆 카메라로 빈 곳을 채우면 들어오는 차가 두 번 그려짐.

| 화면 전체 PSNR (dB) | STORM | 0.1초 전 사진 | 잘라 붙임 | 식 하나 |
|---|---:|---:|---:|---:|
| 도심, 시속 32 km | 22.44 | 20.19 | 21.64 | 25.41 |
| 횡단보도, 정차 | 20.72 | 30.26 | 23.58 | 32.02 |
| 주차장 | 19.79 | 27.11 | 25.46 | 32.09 |
| 도로, 시속 39 km | 21.48 | 23.50 | 22.87 | 27.22 |
| 트럭 뒤, 거의 정차 | 20.96 | 31.62 | 24.00 | 34.66 |

0.1초 전 사진은 차가 멈춘 장면에서 높음. 차가 달리는 두 주행에서는 이 식이 5.2 dB와 3.7 dB 더 높음.

앞선 정리는 [LiDAR 없이 사람과 차량을 그리는 문서](%5BDIGLAB%5D%5B26-12-22%5D%5B정만교%5D_temporal_depth_research.md)에 있음.

</details>

## next step
