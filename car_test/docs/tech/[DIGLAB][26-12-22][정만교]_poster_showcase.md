# Reality View 결과 영상 모음

## 개요

Tesla의 Reality View처럼 주행 중 카메라 영상만으로 차 주변을 3D로 다시 만들고, 원하는 각도에서 볼 수 있는 실사 화면을 만드는 것이 목표임.

```mermaid
flowchart LR
    A["주행 카메라 영상"] --> B["3D Gaussian Splatting<br/>차 주변 장면 재구성"]
    B --> C["가상 카메라 이동<br/>차 뒤 · 위 · 360도"]
    C --> D["Diffusion 보정<br/>빈 곳과 흐린 곳 다듬기"]
    D --> E["여러 각도의 실사 화면"]
```

1. 주행 카메라 영상으로 차 주변 장면을 Gaussian Splatting(STORM)으로 재구성함
2. 실제 카메라가 없던 위치로 가상 카메라를 옮겨 렌더함
3. 렌더의 빈 곳과 흐린 곳을 diffusion 모델(ArtiFixer, Difix)로 한 번 다듬어 내보냄
4. 최종 목표는 어느 각도에서 봐도 일관된 하나의 world model임

> 현재 화면은 만들어지지만 실시간은 아님. STORM + ArtiFixer는 RTX 4090에서 실시간의 0.62배임.

## 1. 우리 방식 (STORM Gaussian Splatting + ArtiFixer)

**07 · 대표 영상** — 차 뒤 → 차 위 시점.

![차 뒤에서 차 위로 이동하는 대표 영상](../../res_wjdaksry/1222/teaser_player/reality_view_teaser.webp)

전체화면으로 볼 때는 아래 영상을 재생함.

https://github.com/user-attachments/assets/6e48b42c-278d-4abc-a640-cdfe89ada92d

## 2. Diffusion 보정 비교 (Difix vs ArtiFixer)

**08 · 같은 장면 비교** — 실제 사진 | STORM 렌더 / Difix | Difix + 재투영 / Difix 3프레임마다 | ArtiFixer

https://github.com/user-attachments/assets/983e4897-eb62-4507-a07a-eb83fa9ac3d0

**화면 지연 · ArtiFixer** — 지연이 7.7초에서 16.8초로 계속 늘어남

https://github.com/user-attachments/assets/3fddd3b3-c760-4a1f-950a-1c845be571f1

**화면 지연 · Difix** — 지연이 2.1초로 일정함

https://github.com/user-attachments/assets/ae18ecf9-6769-4c50-9408-4d3ad3779811

## 3. 비교 방식 — 공개 Open Reality View 적용

> Gaussian이 아니라 LiDAR 점 지도를 렌더하고 Difix로 다듬는 공개 레포임. 학습 없이 추론만 함.

**10 · CARLA 시뮬레이션** — 위: CARLA가 그린 같은 시점의 정답 화면 | Open Reality View 결과. 아래: 입력 카메라 7대 | LiDAR

https://github.com/user-attachments/assets/d95737aa-490b-4323-9bda-ce33efeff18a

**02 · 주행 058** — 위: 실제 정면 카메라 | 차 뒤 novel view. 아래: 입력 카메라 6대 | LiDAR

https://github.com/user-attachments/assets/e1b357d7-2bb3-40e3-88a0-88f2b7fc14fc

**03 · 주행 058** — 왼쪽 실제 주행 | 오른쪽 novel view, 차 뒤에서 위로 상승

https://github.com/user-attachments/assets/1b01583f-e3bf-41e9-a4e4-3f7091405ae9

**04 · 주행 33a03a15** — 왼쪽 실제 주행 | 오른쪽 novel view, 위로 상승

https://github.com/user-attachments/assets/a319bb77-44bb-4424-a91d-e01ccc9efc17

**05 · 주행 58034bc0** — 왼쪽 실제 주행 | 오른쪽 novel view, 위로 상승

https://github.com/user-attachments/assets/087d13f1-8599-442b-81b2-1fcde1802fb2

**06 · 주행 33a03a15** — 왼쪽 실제 주행 | 오른쪽 novel view, 차 주위 360도 회전

https://github.com/user-attachments/assets/862cabf7-2849-4308-884d-fd1fae733cc9

**11 · 주행 058 · 30 fps 데모** — 차 뒤 novel view, 하늘색 = 주행 경로

https://github.com/user-attachments/assets/203b9374-a440-4386-95a8-c17db19a2a5f
