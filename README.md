# Genesis Real2Sim Driving: Physics-Grounded Vehicle and Reconstructed Driving Worlds

> **Genesis 물리 엔진 위에 "실제처럼 움직이는 차량"과 "실제 주행 기록으로 만든 world"를 함께 만들어, 시뮬레이터에서 배운 주행이 현실로 넘어가게 하는 연구.**

<p align="center">
  <a href="https://i1uvmango.github.io/Genesis_AI_Sim2real_Real2sim/"><img src="./dashboard/media/teaser_anim.webp" width="100%"/></a>
</p>

<p align="center">
  <a href="https://i1uvmango.github.io/Genesis_AI_Sim2real_Real2sim/"><b>연구 현황 대시보드 →</b></a><br/>
  <sub>목표 · 파이프라인 · 로드맵 · 최신 결과 · 날짜별 리포트</sub>
</p>

<p align="center"><b>최신 결과</b> — STORM feed-forward 재구성, 학습에 안 쓴 알파마요 장면</p>

<table>
  <tr>
    <td width="50%" align="center"><img src="./dashboard/media/ft_gt.jpg" width="100%"/><br/><sub>Ground Truth</sub></td>
    <td width="50%" align="center"><img src="./dashboard/media/ft_waymo.jpg" width="100%"/><br/><sub>Waymo 공개 가중치</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="./dashboard/media/ft_ours.jpg" width="100%"/><br/><sub>알파마요 fine-tune (ours)</sub></td>
    <td width="50%" align="center"><img src="./dashboard/media/ft_ours_difix.jpg" width="100%"/><br/><sub>ours + Difix3D+</sub></td>
  </tr>
</table>

**Abstract (EN).** We build two halves of a driving simulator on the Genesis physics engine. *Vehicle*: ray-wheel dynamics with a Pacejka tire model, calibrated against a reference physics simulator, and a driving policy distilled from a 2048-env MPPI controller into a lightweight mapper refined by residual RL. *World*: drivable scenes reconstructed from real driving logs (camera + LiDAR), where a collider mesh carries physics and Gaussian splats carry appearance, moving from hours of per-scene optimization toward seconds-scale feed-forward reconstruction (STORM). Together they form the rehearsal for a Real2Sim → Sim2Real loop.

<table>
  <tr>
    <td align="center"><img src="./car_test/res_wjdaksry/0625/mppi_fan_chicane_LRL_teaser.gif" height="250"/><br/><sub><b>차량</b> — 2048개 후보 미래를 병렬 물리로 굴려 최적 제어를 고르는 MPPI</sub></td>
    <td align="center"><img src="./car_test/res_wjdaksry/1115/final_drive_skyon.gif" height="250"/><br/><sub><b>World</b> — 실제 주행 기록으로 만든 장면을 Genesis 차량이 주행</sub></td>
  </tr>
</table>

---

## 1. 문제 정의

시뮬레이터에서 학습한 주행 정책이 실차에서 통하려면 **두 가지가 동시에 현실과 맞아야** 한다.

| | 차량 (Vehicle) | World |
|---|---|---|
| 질문 | 같은 입력(steer, throttle, brake)에 시뮬 차량이 실제처럼 반응하는가 | 차량이 달리는 장면이 실제 도로와 같은 모양·같은 모습인가 |
| 필요한 것 | 타이어·서스펜션·하중 이동까지 담은 동역학, 그 위에서 동작하는 제어 정책 | 바퀴가 닿는 **형상(collider)** 과 카메라에 보이는 **외관(visual)** |
| 어려운 점 | 이상적 kinematic 궤적으로 학습한 정책은 경사·미끄러짐에서 무너짐 | 실제 주행 기록은 한 번 지나간 차의 시점뿐 — 안 본 곳·움직이는 차·노출 차이 |
| 이 저장소의 접근 | 물리 응답을 담은 MPPI 라벨 → BC mapper → residual RL | 공공 지도 + LiDAR 로 형상, Gaussian splatting 으로 외관, feed-forward 모델로 빠르게 |

```mermaid
flowchart LR
    subgraph V["차량"]
      V1["Ray-wheel + Pacejka<br/>동역학"] --> V2["MPPI 골든 라벨<br/>2048 env"] --> V3["BC Mapper<br/>+ Residual RL"]
    end
    subgraph W["World"]
      W1["실제 주행 기록<br/>카메라 + LiDAR"] --> W2["Collider mesh<br/>(물리)"]
      W1 --> W3["Gaussian splat<br/>(화면)"]
    end
    V3 --> G["Genesis<br/>closed-loop 주행"]
    W2 --> G
    W3 --> G
    G --> R["Real2Sim → Sim2Real"]
```

## 2. 연구 질문

| # | 질문 | 현재 답 |
|---|---|---|
| RQ1 | 서로 다른 두 물리 엔진의 차량 주행을 정량적으로 맞출 수 있는가 | Blender ↔ Genesis 좌표·시간 스텝·지형·차량 파라미터 정합 완료 |
| RQ2 | 무거운 최적 제어(MPPI)를 실시간 정책으로 증류할 수 있는가 | 2048-env MPPI 라벨 → 단일 신경망 추론으로 경로 추종 |
| RQ3 | 한 번 지나간 주행 기록으로, 차가 달릴 수 있는 장면을 만들 수 있는가 | collider(LiDAR·지도) + visual(2DGS/3DGS) 분리 구조로 Genesis 주행 성공. 궤적 밖 시점 품질이 남은 문제 |
| RQ4 | 장면마다 몇 시간씩 최적화하지 않고 몇 초 만에 world 를 만들 수 있는가 | STORM fine-tune 으로 20초 주행 하나를 약 3초에 복원. 품질은 장면별 최적화보다 낮음 |

---

## 3. 차량 — Physics-Grounded Driving Policy

![](./car_test/res_wjdaksry/1202/vehicle_pipeline.png)

| 단계 | 내용 | 결과 |
|---|---|---|
| Sim2Sim 정합 | Blender 물리 주행을 ground truth 로, Genesis ray-wheel 차량을 정합 | 좌표계·48 Hz 스텝·지형·차량 파라미터 일치 |
| 차량 물리 | Ray-wheel 접지 + Pacejka 타이어, 수치 안정화 | 3D 지형 주행 |
| 골든 라벨 채굴 | MPPI 가 매 스텝 2048개 후보를 실제 물리로 굴려 최적 입력 선택 | 34개 기동 시나리오, 최저 CTE 0.11 m |
| Path→(S,T) Mapper | 라벨을 BC + DAgger 로 학습, 멀티프레임 출력 | 2048-env 최적화 없이 실시간 추종 |
| Residual RL | BC freeze + PPO residual, brake 추가 | (Steer, Throttle, Brake) 완전 제어 |
| 외란 강건화 | 외란 주입 학습, recovery policy, base Stanley 결함 수정 | 무외란 41/42, disturbance 41/42 완주 |

**핵심 아이디어** — 학습 라벨이 이상적 궤적이 아니라 **물리 응답**(경사 등판, 하중 이동, 타이어 미끄러짐)을 담고 있어 험지에서 일반화를 겨냥함.

## 4. World — 실제 주행 기록으로 만드는 주행 장면

> 형상과 외관을 나눔 — **collider mesh = 바퀴가 닿는 물리, Gaussian splat = 카메라에 보이는 화면.** Genesis Nyx 가 splat 을 직접 렌더.

### 4.1 데이터

| 데이터 | 내용 | 용도 |
|---|---|---|
| ADI | 국내 도심 주행. 360° 카메라 + Velodyne LiDAR | 주 대상 장면 (서울 삼성로 일대) |
| 알파마요 (NVIDIA PhysicalAI-AV) | 카메라 7대 + LiDAR, 20초 clip 수만 개 | feed-forward 모델 fine-tune, 학습 안 한 장면 평가 |
| 정밀도로지도 (국토지리정보원) | 차도·보도 경계, 차선, 노면표시, 높이 | 절대 좌표, 바닥 형상 |
| V-World 건물 | 건물 외곽선 + 실제 높이 | 못 본 건물 면·위층 |

### 4.2 접근의 변화

| 시기 | 접근 | 결과 | 남은 문제 |
|---|---|---|---|
| 9월 | NVIDIA Instant NuRec (feed-forward) 로컬 검증 | RTX 4090 에서 추론 성공 | 정적 Gaussian 만, 물리 형상 없음 |
| 10월 | ADI 3DGS + LiDAR 도로 mesh | Genesis 차량 39.2 m 완주 | 3DGS 유래 mesh 는 조각나 collider 로 부적합 |
| 10월 말 | 2DGS mesh + LiDAR mesh 결합 | 바퀴 지지 95%, 사진 덮임 93.9% | 하늘에 뜬 면, 경계 불안정 |
| 11월 초 | 정밀도로지도 + V-World + LiDAR + mesh-bound 2DGS | 긴 경로(374 m)에서도 좌표 오차 안 쌓임, Nyx 주행 | 나무·건물이 틀린 mesh 에 고정돼 퍼짐 |
| 11월 중 | 바닥만 2DGS, 나머지 free 3DGS + LiDAR 깊이 + Difix | 하늘·나무·건물 윤곽 개선 | 궤적 밖 시점, 블록 경계, 차 잔상 |
| 11월 말 | **STORM feed-forward** — 알파마요 456 clip fine-tune | 장면 하나 1.76 h → 약 3 s. 평가 PSNR 17.16(공개 가중치) → 23.21 | 맵 PSNR 이 장면별 최적화보다 낮음, window 간 깊이 불일치 |

**방향** — 장면마다 오래 최적화하던 방식에서, 미리 학습한 신경망이 몇 초 만에 world 를 내고 필요한 곳만 다듬는 방식으로 옮겨 가는 중.

![](./car_test/res_wjdaksry/1027/final_combined_drive.gif)

* 10월 말 — 위부터 실제 전방 사진 / 2DGS·LiDAR 결합 collider 형상 / 사진 색을 입힌 collider

#### STORM feed-forward (11월 말, 학습 안 한 알파마요 장면)

| 공개 가중치 대 fine-tune 비교 | STORM 맵 (.ply) |
|---|---|
| ![](./car_test/res_wjdaksry/1130/storm_compare_33a03a15.gif) | ![](./car_test/res_wjdaksry/1130/storm_map_33a03a15.gif) |

* 왼쪽 — 위부터 Ground Truth / Waymo 공개 가중치 / finetuning (ours) / finetuning + Difix3D+. 빨간 글씨는 구간 하나 FF 시간 (RTX 4090)
* 오른쪽 — 위부터 Ground Truth / 맵 정면 시점 / 맵을 차 뒤 8 m·위 4 m 에서 본 시점 (입력에 없던 시점)

### 4.3 World 의 핵심 난제

| 난제 | 원인 | 현재 대응 |
|---|---|---|
| 궤적 밖 시점이 깨짐 | 주행은 거의 직선 이동이라 같은 물체를 본 시점 간격(baseline)이 좁음 | Difix 로 가상 시점을 고쳐 학습에 추가, 측면·후방 카메라 fine-tune |
| 안 본 영역 | 한 번 지나간 차는 바깥 차로·건물 뒷면을 못 봄 | 정밀도로지도·V-World 로 큰 틀, LiDAR 노면 연장 |
| 움직이는 차 | 지나간 차가 반투명 잔상으로 남음 | 속도 출력·동적 객체 마스크로 제거, 가려진 바닥 채우기 |
| 노출·블록 경계 | 카메라·시간마다 밝기가 달라 합칠 때 얼룩 | 블록 색 맞춤, 노출 보정 시험 중 |
| 형상과 외관의 일치 | collider 와 splat 이 어긋나면 차가 "허공"을 달림 | 같은 LiDAR·지도 좌표에서 둘 다 생성 |

---

## 5. 로드맵

| 단계 | 상태 | 문서 |
|---|---|---|
| Sim2Sim 정합 | 완료 | [Sim2Sim Calibration](car_test/docs/%5BDIGLAB%5D%5B26-03-15%5D_Sim2Sim_Calibration.md) · [Ray-wheel](car_test/docs/%5BDIGLAB%5D%5B26-05-02%5D_ray_wheel.md) · [Pacejka](car_test/docs/%5BDIGLAB%5D%5B26-05-07%5D_pacejka_model.md) |
| MPPI 골든 라벨 | 완료 | [MPPI](car_test/docs/%5BDIGLAB%5D%5B26-02-22%5D_MPPI.md) · [3D 지형 마이닝](car_test/docs/%5BDIGLAB%5D%5B26-06-01%5D_MPPI_onTerrain.md) · [데이터 스케일링](car_test/docs/%5BDIGLAB%5D%5B26-06-24%5D_data.md) |
| BC Mapper | 완료 | [BC Inverse Mapper](car_test/docs/%5BDIGLAB%5D%5B26-03-05%5D_BC_inverse_mappper.md) · [멀티프레임 MLP](car_test/docs/%5BDIGLAB%5D%5B26-07-07%5D_multi-frame_mlp.md) |
| Residual RL · 외란 강건화 | 완료 | [Residual RL on BC](car_test/docs/%5BDIGLAB%5D%5B26-07-12%5D_ResidualRL_on_BC.md) · [Switch Policy](car_test/docs/%5BDIGLAB%5D%5B26-07-29%5D_disturb_switchpolicy.md) · [Stanley Recovery](car_test/docs/%5BDIGLAB%5D%5B26-08-16%5D%5B정만교%5D_stanelyRecovery.md) · [전체 요약](car_test/docs/%5BDIGLAB%5D%5B26-08-05%5D_summary_report.md) |
| World: 실제 데이터 → collider | 완료 | [ADI 실제 데이터](car_test/docs/%5BDIGLAB%5D%5B26-10-15%5D%5B정만교%5D_realData.md) · [2DGS Mesh 재구성](car_test/docs/%5BDIGLAB%5D%5B26-10-27%5D%5B정만교%5D_Mesh_rebuild_report.md) · [OSM 평탄화](car_test/docs/%5BDIGLAB%5D%5B26-11-04%5D_osmMap.md) |
| World: 지도 + LiDAR + Gaussian visual | 진행 중 | [파이프라인 방향](car_test/docs/tech/%5BDIGLAB%5D%5B26-11-07%5D_방향성.md) · [경로 전체 비교](car_test/docs/tech/%5BDIGLAB%5D%5B26-11-21%5D_progress_summary.md) · [Tesla FSD 참고](car_test/docs/%5BDIGLAB%5D%5B26-11-24%5D_teslaFSDreference.md) |
| World: feed-forward (STORM) | 진행 중 | [STORM 개요](car_test/docs/%5BDIGLAB%5D%5B26-11-29%5D_STORM_overview.md) · [fine-tune 결과](car_test/docs/tech/%5BDIGLAB%5D%5B26-11-29%5D_STORM_refinetune_결과.md) · [맵 생성](car_test/docs/tech/%5BDIGLAB%5D%5B26-11-30%5D_STORM_map.md) |
| Real2Sim | 다음 단계 | 실차 롤아웃에서 제어·동역학 보정 항 복원, 실제 장면에서 정책 재학습 |
| Sim2Real | 최종 목표 | 정합된 차량 + 재구성 world 에서 학습한 정책의 실차 전이 |

전체 연구 기록은 **[문서 인덱스](car_test/docs/README.md)** 와 [tech 노트](car_test/docs/tech/) 에 있음.

## 6. 장기 비전 — Real2Sim ↔ Sim2Real 폐루프

- **차량 쪽** — 지금은 Blender 를 "이상적 현실의 대리자"로 두고 Genesis 를 정합함. 이 파이프라인이 성립하면 Blender 자리에 실차 기록을 그대로 넣을 수 있음
- **World 쪽** — 실제 주행 기록 → 몇 초 만에 world → 그 위에서 정책 학습·평가. 새 도로를 달릴 때마다 world 가 늘어나는 구조를 겨냥함
- **둘이 만나는 곳** — 실제 장면(world) 위에서 실제처럼 움직이는 차량(vehicle)이 closed-loop 로 달리며, 시뮬과 현실의 차이를 양쪽에서 줄임
