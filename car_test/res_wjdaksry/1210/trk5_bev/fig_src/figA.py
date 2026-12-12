import math
from svgkit import S
s = S(1660, 840)
s.text(30, 42, '공간 축 × 시간 축 × 객체 축 — tracker 가 무엇을 어떻게 기억하나', 28, 800)
s.text(30, 70, 'Alpamayo 인코더는 고정, 그 뒤에 붙인 새 head 가 세 축을 학습 · 미래 프레임 안 씀', 16, 400, '#666')
def panel(x, w, title):
    s.add(f'<rect x="{x}" y="92" width="{w}" height="650" rx="16" fill="#fff" stroke="#bbb" stroke-width="1.5"/>')
    s.add(f'<rect x="{x}" y="92" width="{w}" height="44" rx="16" fill="#111"/><rect x="{x}" y="120" width="{w}" height="16" fill="#111"/>')
    s.text(x + 18, 122, title, 19, 800, '#fff')
def grid(x, y, n, m, c, stroke='#ccc'):
    for i in range(n + 1): s.add(f'<line x1="{x}" y1="{y+i*c}" x2="{x+m*c}" y2="{y+i*c}" stroke="{stroke}" stroke-width="1"/>')
    for j in range(m + 1): s.add(f'<line x1="{x+j*c}" y1="{y}" x2="{x+j*c}" y2="{y+n*c}" stroke="{stroke}" stroke-width="1"/>')
def cell(x, y, c, a, col='17,17,17'): s.add(f'<rect x="{x}" y="{y}" width="{c}" height="{c}" fill="rgba({col},{a:.2f})"/>')
# ---------------- panel 1: c x d ----------------
panel(30, 520, '① 공간 축 — c × d (LSS · BEVDepth 방식)')
s.add('<rect x="55" y="160" width="200" height="110" rx="6" fill="#eee" stroke="#888"/>'); grid(55, 160, 5, 10, 20, '#d4d4d4'); cell(155, 200, 20, 0.95)
s.text(155, 292, '카메라 화면 · token 한 칸 = 16 px', 13.5, 700, '#555', 'middle')
s.path([(178, 205), (285, 180)]); s.path([(178, 215), (285, 250)])
hs = [30, 52, 18, 44, 60, 26, 38, 48]
for i, h in enumerate(hs): s.add(f'<rect x="{295+i*15}" y="{205-h}" width="10" height="{h}" fill="#555"/>')
s.text(425, 175, 'c = 무엇인지', 15, 800); s.text(425, 195, '96차원 특징', 13.5, 400, '#555')
ds = [math.exp(-((k - 7) / 2.2) ** 2) for k in range(18)]
for k, v in enumerate(ds): s.add(f'<rect x="{295+k*6.8}" y="{285-50*v-2}" width="5" height="{50*v+2}" fill="#1f5fd0"/>')
s.add('<line x1="293" y1="286" x2="418" y2="286" stroke="#888"/>')
s.text(293, 302, '1.5 m', 12, 400, '#777'); s.text(418, 302, '80 m', 12, 400, '#777', 'end')
s.text(425, 250, 'd = 얼마나 먼지', 15, 800, '#1f5fd0'); s.text(425, 270, '64칸 확률, 합 1', 13.5, 400, '#555')
# BEV grid with ray
GX, GY, C, N, M = 75, 330, 20, 12, 22
grid(GX, GY, N, M, C)
cx, cy = GX + M * C / 2, GY + N * C
ang = math.radians(62); L = 225
for k in range(40):
    r = 12 + k * (L - 12) / 39; px, py = cx + r * math.cos(ang), cy - r * math.sin(ang)
    v = math.exp(-((k - 16) / 6.0) ** 2)
    i, j = int((py - GY) // C), int((px - GX) // C)
    if 0 <= i < N and 0 <= j < M: cell(GX + j * C, GY + i * C, C, 0.08 + 0.75 * v, '31,95,208')
s.add(f'<line x1="{cx}" y1="{cy}" x2="{cx+L*math.cos(ang)}" y2="{cy-L*math.sin(ang)}" stroke="#111" stroke-width="1.6" stroke-dasharray="5 4"/>')
s.add(f'<path d="M{cx-11},{cy+14} L{cx+11},{cy+14} L{cx},{cy-2} z" fill="#111"/>')
s.text(cx, cy + 32, '자차 (위에서 본 지도, 1 m 칸)', 13, 700, '#555', 'middle')
s.text(GX + M * C - 4, GY + 22, 'c 를 광선 위 64점에', 13.5, 700, '#111', 'end'); s.text(GX + M * C - 4, GY + 40, 'd 만큼 나눠 놓음', 13.5, 700, '#111', 'end')
s.text(50, 668, 'BEV[칸] = Σ d_k · c', 17, 800); s.text(50, 691, '그 칸에 떨어진 모든 token · 깊이 칸의 합 (카메라 5대 전부)', 13.5, 400, '#555')
s.text(50, 717, 'd 의 정답 = LiDAR 깊이 (학습 때만, 실행 땐 카메라만)', 13.5, 700, '#1f5fd0')
# ---------------- panel 2: ConvGRU ----------------
panel(570, 520, '② 시간 축 — ConvGRU (spatial RNN)')
def minimap(x, y, title, blobs, sub=None):
    grid(x, y, 7, 7, 18)
    for (i, j, col, a) in blobs: s.add(f'<rect x="{x+j*18+2}" y="{y+i*18+2}" width="{14}" height="{14}" rx="3" fill="rgba({col},{a})"/>')
    s.add(f'<path d="M{x+63-7},{y+7*18-2} L{x+63+7},{y+7*18-2} L{x+63},{y+7*18-14} z" fill="#111"/>')
    s.text(x + 63, y - 10, title, 14, 800, '#111', 'middle')
    if sub: s.text(x + 63, y + 7 * 18 + 20, sub, 12.5, 400, '#555', 'middle')
CAR, TRK = '217,45,32', '120,120,120'
minimap(600, 180, 'h(t−1) 이전 기억', [(2, 4, CAR, 1)], '차 7 을 기억')
s.path([(735, 243), (790, 243)]); s.text(762, 232, 'warp', 13, 700, '#555', 'middle')
minimap(800, 180, '옮긴 기억', [(3, 4, CAR, 1)], '자차가 1칸 전진 → 1칸 뒤로')
minimap(600, 380, 'x(t) 지금 지도', [(3, 3, TRK, 1), (3, 4, TRK, 1), (3, 5, TRK, 1)], '트럭이 가려 차 7 안 보임')
s.add('<rect x="965" y="335" width="100" height="70" rx="12" fill="#fff" stroke="#111" stroke-width="3"/>')
s.text(1015, 365, '게이트 z', 15, 800, '#111', 'middle'); s.text(1015, 387, '칸마다 0~1', 12.5, 400, '#555', 'middle')
s.path([(926, 243), (1015, 243), (1015, 335)]); s.path([(735, 443), (942, 443), (942, 370), (965, 370)])
minimap(952, 505, 'h(t) 새 기억', [(3, 4, CAR, 0.55), (3, 3, TRK, 1), (3, 5, TRK, 1)], '가려진 차 7 도 남음')
s.path([(1015, 405), (1015, 476)])
s.text(590, 693, 'h(t) = (1 − z) ⊙ warp(h(t−1)) + z ⊙ ñ(t)', 17, 800)
s.text(590, 717, '새 증거가 없는 칸은 z 가 작아져 이전 기억을 유지 (z 는 학습으로 정함)', 13.5, 400, '#555')
# ---------------- panel 3: track query ----------------
panel(1110, 520, '③ 객체 축 — track query')
for f, (lab, hidden) in enumerate([('t−2', False), ('t−1', True), ('t', False)]):
    x = 1135 + f * 162; y = 165
    s.add(f'<rect x="{x}" y="{y}" width="140" height="110" rx="8" fill="#eee" stroke="#888"/>')
    s.add(f'<rect x="{x}" y="{y+70}" width="140" height="20" fill="#cfcfcf"/>')
    cxp = x + 25 + f * 30
    if hidden:
        s.add(f'<rect x="{x+30}" y="{y+32}" width="96" height="52" rx="4" fill="#888"/>'); s.text(x + 104, y + 78, '트럭', 12, 700, '#fff', 'middle')
        s.add(f'<rect x="{cxp}" y="{y+45}" width="36" height="30" rx="4" fill="none" stroke="#d92d20" stroke-width="2.4" stroke-dasharray="5 3"/>')
        s.text(cxp + 18, y + 24, '7 (가려짐)', 13.5, 800, '#d92d20', 'middle')
    else:
        s.add(f'<rect x="{cxp}" y="{y+45}" width="36" height="30" rx="4" fill="rgba(217,45,32,0.85)" stroke="#d92d20" stroke-width="2"/>')
        s.text(cxp + 18, y + 40, '7', 15, 800, '#d92d20', 'middle')
    s.text(x + 70, y - 8, '프레임 ' + lab, 14, 800, '#111', 'middle')
    s.add(f'<rect x="{x+30}" y="{y+128}" width="80" height="34" rx="10" fill="#fff" stroke="#111" stroke-width="3"/>')
    s.text(x + 70, y + 151, 'query 7', 14, 800, '#111', 'middle')
    if f < 2: s.path([(x + 110, y + 145), (x + 192, y + 145)])
s.text(1297, 355, '가려진 동안: 상자 유지, 보임 확률 0', 13, 700, '#d92d20', 'middle')
s.text(1135, 400, '객체마다 기억 3칸 × 2', 15, 800)
for r, (lab, cols) in enumerate([('시간 queue · 0.5초마다', ['t−1.5초', 't−1초', 't−0.5초']), ('공간 queue · 자차 2 m마다', ['−6 m', '−4 m', '−2 m'])]):
    y = 418 + r * 62
    s.text(1135, y + 22, lab, 13.5, 700, '#555')
    for k, c in enumerate(cols):
        s.add(f'<rect x="{1330+k*82}" y="{y+2}" width="74" height="32" rx="7" fill="#fff" stroke="#111" stroke-width="1.6"/>')
        s.text(1330 + k * 82 + 37, y + 24, c, 12.5, 400, '#333', 'middle')
s.text(1135, 570, '멈춰 있으면 시간 queue 는 같은 장면만 쌓이고,', 13.5, 400, '#555')
s.text(1135, 590, '공간 queue 는 멈추기 전 다가오며 본 모습을 남김', 13.5, 400, '#555')
s.text(1130, 693, '기준점 = 이전 중심 + 속도 × dt', 17, 800)
s.text(1130, 717, '자차 이동만큼 옮긴 뒤 decoder 가 위치 · 상자를 다시 맞춤', 13.5, 400, '#555')
# ---------------- bottom: Tesla mapping ----------------
s.text(30, 782, 'Tesla AI Day 2021 대응', 15, 800)
s.text(220, 782, '공간: transformer 로 image → BEV  ↔  우리 c × d (+ LiDAR 깊이 선생)    |    시간: spatial RNN  ↔  BEV ConvGRU    |    feature queue (27 ms · 1 m)  ↔  객체 queue (0.5초 · 2 m)', 14, 400, '#444')
s.text(30, 812, '우리 쪽 입력은 고정 Alpamayo token 17 × 45 (16 px 한 칸) — Tesla 는 고해상도 backbone 을 같이 학습함. 먼 물체 · 사람이 약한 이유', 13.5, 400, '#777')
s.html('figA.html')
