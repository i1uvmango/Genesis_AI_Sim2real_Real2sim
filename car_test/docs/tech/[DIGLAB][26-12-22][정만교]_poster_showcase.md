# Reality View 결과 영상 모음

> 같은 Alpamayo 주행으로 만든 3인칭 novel view 결과임. 모든 영상은 RTX 4090에서 만들었음.

## 1. Open Reality View (LiDAR 점 지도 + Difix)

**02 · 주행 058** — 위: 실제 정면 카메라 | 차 뒤 novel view. 아래: 입력 카메라 6대 | LiDAR

https://github.com/user-attachments/assets/e1b357d7-2bb3-40e3-88a0-88f2b7fc14fc

**03 · 주행 058** — 왼쪽 실제 주행 | 오른쪽 novel view, 차 뒤에서 위로 상승

(영상 03)

**04 · 주행 33a03a15** — 왼쪽 실제 주행 | 오른쪽 novel view, 위로 상승

(영상 04)

**05 · 주행 58034bc0** — 왼쪽 실제 주행 | 오른쪽 novel view, 위로 상승

(영상 05)

**06 · 주행 33a03a15** — 왼쪽 실제 주행 | 오른쪽 novel view, 차 주위 360도 회전

(영상 06)

## 2. 우리 파이프라인 (STORM + ArtiFixer)

**07 · 대표 영상** — 차 뒤 → 차 위 시점. 미리 만든 영상임(실시간 아님)

(영상 07)

## 3. Difix vs ArtiFixer

**08 · 같은 장면 비교** — 실제 사진 | STORM 렌더 / Difix | Difix + 재투영 / Difix 3프레임마다 | ArtiFixer

(영상 08)

**화면 지연 · ArtiFixer** — 지연이 7.7초에서 16.8초로 계속 늘어남

https://github.com/user-attachments/assets/3fddd3b3-c760-4a1f-950a-1c845be571f1

**화면 지연 · Difix** — 지연이 2.1초로 일정함

https://github.com/user-attachments/assets/ae18ecf9-6769-4c50-9408-4d3ad3779811

## 4. ArtiFixer + 박스 지도 (움직이는 차와 사람 다시 그리기)

**09 · 빈 박스 vs 박스 색 유지** — 위: 실제 사진 | STORM 렌더 입력. 아래: 박스 비움 | 박스 색 남김

(영상 09)
