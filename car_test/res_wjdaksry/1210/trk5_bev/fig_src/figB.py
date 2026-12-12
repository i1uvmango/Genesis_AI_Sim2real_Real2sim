from svgkit import S
s = S(1650, 1010)
s.text(30, 42, 'BEV tracker 구조와 ArtiFixer 연결', 28, 800)
s.text(30, 70, '실시간 · 미래 프레임 안 씀 — 공간 축(c × d) × 시간 축(ConvGRU) × 객체 축(track query)', 16, 400, '#666')
# ---------- tracker ----------
s.text(30, 112, '① tracker — 학습 완료 (카메라 5대, 12.2 M)', 15, 800, '#777')
Y, H = 135, 100
s.box(30, Y, 150, H, '카메라 5대', ['프레임 t', '720 × 270'])
s.box(225, Y, 165, H, 'Alpamayo 2', ['비전 인코더', '고정 · 27층'], 'k')
s.box(435, Y, 160, H, 'image token', ['17 × 45 × 5대', '16 px 한 칸'])
s.box(640, Y, 240, H, '공간 축: c × d', ['c 무엇(96) × d 깊이(64칸)', '→ BEV 128 × 80, 1 m 칸'], 'bold')
s.box(925, Y, 230, H, '시간 축: ConvGRU', ['이전 지도를 자차 이동만큼', '옮겨 지금 지도와 섞음'], 'bold')
s.box(1200, Y, 150, H, 'detect query', ['heatmap', '상위 128개'], 'bold')
for a, b in [(180, 225), (390, 435), (595, 640), (880, 925), (1155, 1200)]: s.path([(a, Y + H / 2), (b, Y + H / 2)])
# GRU memory loop
s.path([(1010, Y + H), (1010, Y + H + 28), (960, Y + H + 28), (960, Y + H + 2)])
s.text(985, Y + H + 48, 'h(t) → 다음 프레임', 13.5, 700, '#555', 'middle')
# LiDAR teacher
s.box(650, 310, 220, 84, 'LiDAR 깊이', ['학습 때만 d 의 정답', '실행 땐 안 씀'], 'dash', 17, 13.5)
s.path([(760, 310), (760, Y + H + 2)], dash=True)
# decoder
DX, DY, DW, DH = 1180, 300, 200, 150
s.box(DX, DY, DW, DH, 'decoder × 4층', ['detect · track query', '함께 위치 · 상자 갱신', 'BEV + image token 참조'], 'bold')
s.path([(1275, Y + H), (1275, DY)])
s.path([(1120, Y + H), (1120, 330), (DX, 330)])
s.text(1128, 286, 'BEV 특징', 13.5, 700, '#555')
# image token reference line (top)
s.path([(515, Y), (515, 92), (1395, 92), (1395, 260), (1365, 260), (1365, DY)])
s.text(955, 86, 'decoder 가 image token 을 직접 참조 (cross-attention, 생김새)', 13.5, 700, '#555', 'middle')
# track query
s.box(905, 365, 215, 110, 'track query', ['객체 축: 직전 번호 이어받음', '0.5초 · 자차 2 m 마다 기억 3칸', '기준점 = 자차 이동 보정'], 'bold', 19, 13.5)
s.path([(1120, 420), (DX, 420)])
# output
s.box(1430, 315, 195, 120, '출력 (프레임 t)', ['번호 · 종류', '3D 상자 · 속도', '객체 token 256'])
s.path([(DX + DW, 375), (1430, 375)])
s.path([(1470, 435), (1470, 510), (1012, 510), (1012, 477)])
s.text(1240, 530, '다음 프레임 t+1 의 track query 로 (같은 번호)', 13.5, 700, '#555', 'middle')
# ---------- ArtiFixer ----------
s.text(30, 595, '② ArtiFixer 연결 — 계획 (아직 학습 안 함)', 15, 800, '#777')
s.path([(1585, 435), (1585, 575), (1072, 575), (1072, 618)], dash=True)
s.path([(620, 575), (620, 618)], dash=True)
s.path([(1072, 575), (620, 575)], dash=True, arrow=False)
s.box(430, 620, 380, 92, '상자 지도 — 화소 맞음 → add', ['3D 상자를 목표 카메라에 투영, 칸마다 종류 · 속도 · 번호', '0 에서 시작하는 channel adapter'], 'dashb', 18, 13.5)
s.box(860, 620, 400, 92, '객체 token — 화소 안 맞음 → cross-attn', ['token 256 → Linear 1536 (+ 3D 상자 위치 인코딩)', 'K, V 로 씀 · V 는 0 에서 시작'], 'dashb', 18, 13.5)
# block container
s.add('<rect x="420" y="745" width="860" height="185" rx="18" fill="#f6f6f6" stroke="#999" stroke-width="1.6"/>')
s.text(548, 768, 'ArtiFixer block × 30 (Wan 기반 video DiT, hidden 1536)', 14, 800, '#666')
s.box(440, 785, 170, 125, '정렬 조건 add', ['opacity · camera ray', '+ 상자 지도 (새)'], 'thin', 17, 13.5)
s.box(650, 785, 150, 125, 'self-attention', ['영상 token 끼리'], 'thin', 17, 13.5)
# cross-attn with three branches
s.add('<rect x="840" y="780" width="290" height="135" rx="14" fill="#fff" stroke="#111" stroke-width="1.6"/>')
s.text(985, 802, 'cross-attention', 17, 800, '#111', 'middle')
for i, (t, k) in enumerate([('객체 token (새, 3번째 갈래)', 'dashb'), ('글 T-token ← prompt', 'thin'), ('참조 V-token ← 참조 사진', 'thin')]):
    yy = 814 + i * 33
    da = ' stroke-dasharray="7 5"' if k == 'dashb' else ''
    sw = 2.6 if k == 'dashb' else 1.2
    s.add(f'<rect x="855" y="{yy}" width="260" height="27" rx="8" fill="#fff" stroke="#111" stroke-width="{sw}"{da}/>')
    s.text(985, yy + 19, t, 13.5, 700 if k == 'dashb' else 400, '#111', 'middle')
s.box(1165, 785, 100, 125, 'FFN', [], 'thin', 17)
for a, b in [(610, 650), (800, 840), (1130, 1165)]: s.path([(a, 847), (b, 847)])
s.path([(525, 712), (525, 785)], dash=True)
s.path([(1072, 712), (1072, 814)], dash=True)
# inputs / outputs
s.box(30, 790, 340, 115, 'STORM 렌더 (프레임 t)', ['동적 Gaussian 지움', '상자 자리 opacity 0 → 여기를 생성'], 'thin', 17, 13.5)
s.path([(370, 847), (440, 847)])
s.box(1330, 790, 295, 115, '생성 영상 (프레임 t)', ['번호가 같으면 같은 token', '→ 프레임 넘어 같은 겉모습'], 'thin', 17, 13.5)
s.path([(1280, 847), (1330, 847)])
s.text(420, 955, 'cross-attention 출력 = attn(Q, K글, V글) + attn(Q′, K참조, V참조) + attn(Q, K객체, V객체)  — 영상 token 은 자기 자리를 덮는 상자의 객체만 읽음 (mask)', 13.5, 400, '#555')
# legend
LY = 985
s.add(f'<rect x="30" y="{LY-15}" width="34" height="20" rx="5" fill="#111"/>'); s.text(72, LY, '고정 (학습 안 함)', 14)
s.add(f'<rect x="210" y="{LY-15}" width="34" height="20" rx="5" fill="#fff" stroke="#111" stroke-width="3.4"/>'); s.text(252, LY, '새로 학습 (tracker)', 14)
s.add(f'<rect x="400" y="{LY-15}" width="34" height="20" rx="5" fill="#fff" stroke="#111" stroke-width="1.6"/>'); s.text(442, LY, '입력 · 출력 · 기존', 14)
s.add(f'<rect x="590" y="{LY-15}" width="34" height="20" rx="5" fill="#fff" stroke="#111" stroke-width="2.6" stroke-dasharray="7 5"/>'); s.text(632, LY, '계획 (아직 없음)', 14)
s.text(1625, LY, 'RTX 4090 실측: 인코더 카메라 1대 8.7 ms, tracker head 10.6 ms', 13.5, 400, '#777', 'end')
s.html('figB.html')
