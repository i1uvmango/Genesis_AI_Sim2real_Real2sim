from svgkit import S
s = S(1600, 900)
s.text(30, 42, 'tracker → semantic layer → ArtiFixer 조건 입력 흐름 (프레임 t)', 28, 800)
s.text(30, 66, 'tracker 를 먼저 돌리고, 그 출력이 ArtiFixer 에 조건으로 추가됨 · 주 입력(STORM 렌더)은 그대로 · 점선 = 계획 (아직 학습 안 함)', 16, 400, '#666')
# row 1: tracker
s.box(30, 110, 170, 100, '카메라 5대', ['프레임 t'])
s.box(250, 110, 300, 100, 'BEV tracker (고정)', ['c × d → ConvGRU → detect · track query', '학습 완료 (bev5a)'], 'bold', 19, 14)
s.box(600, 95, 380, 130, 'semantic layer (객체마다)', ['객체 token 256  ·  3D 상자', '번호  ·  종류  ·  속도', '실행 땐 tracker 출력만 있음 → 학습도 이것으로'], 'thin', 19, 14)
s.path([(200, 160), (250, 160)]); s.path([(550, 160), (600, 160)])
# two routes
s.box(1040, 95, 250, 130, 'add 갈래', ['3D 상자를 목표 카메라에 투영', '→ 상자 지도 (종류 · 속도 · 번호)', '0 에서 시작하는 adapter'], 'dashb', 19, 13.5)
s.box(1320, 95, 250, 130, 'cross-attn 갈래', ['객체 token → Linear 1536', '+ 3D 상자 위치 인코딩', '→ K, V (V 는 0 에서 시작)'], 'dashb', 19, 13.5)
s.path([(980, 140), (1040, 140)], dash=True)
s.path([(790, 95), (790, 84), (1445, 84), (1445, 95)], dash=True)
s.text(700, 272, '화소가 맞는 정보 → add  /  화소가 안 맞는 정보 → cross-attention', 13.5, 700, '#555', 'middle')
# ArtiFixer block
s.add('<rect x="250" y="320" width="1330" height="420" rx="20" fill="#f6f6f6" stroke="#999" stroke-width="1.6"/>')
s.text(270, 348, 'ArtiFixer block × 30 (Wan 기반 video DiT) — 매 block 마다 같은 구조', 16, 800, '#555')
s.box(30, 470, 190, 120, 'STORM 렌더 latent', ['주 입력 (영상 token)', '동적 물체 자리 비움', '(opacity 0)'], 'thin', 17, 13.5)
s.box(280, 450, 210, 160, '① 정렬 조건 add', ['opacity · camera ray', '(원래 있음)', '+ 상자 지도 (새)'], 'thin', 18, 14)
s.box(540, 450, 200, 160, '② self-attention', ['영상 token 끼리'], 'thin', 18, 14)
# cross attention big
s.add('<rect x="790" y="380" width="560" height="330" rx="16" fill="#fff" stroke="#111" stroke-width="2"/>')
s.text(1070, 410, '③ cross-attention (Q = 영상 token)', 17, 800, '#111', 'middle')
rows = [('객체 갈래 (새)', 'K, V ← 객체 token  ·  mask: 자기 자리를 덮는 상자만', 'dashb'), ('글 갈래', 'K, V ← 글 prompt (T5)', 'thin'), ('참조 갈래', 'K, V ← 참조 사진 (PRoPE)', 'thin')]
for i, (a, b, k) in enumerate(rows):
    y = 432 + i * 72
    da = ' stroke-dasharray="8 5"' if k == 'dashb' else ''; sw = 2.8 if k == 'dashb' else 1.4
    s.add(f'<rect x="810" y="{y}" width="520" height="58" rx="10" fill="#fff" stroke="#111" stroke-width="{sw}"{da}/>')
    s.text(830, y + 25, a, 15, 800); s.text(830, y + 46, b, 13.5, 400, '#444')
s.text(1070, 670, '출력 = 글 갈래 + 참조 갈래 + 객체 갈래 (각자 softmax, 결과를 더함)', 14, 700, '#555', 'middle')
s.text(1070, 693, '→ 화면 각 자리가 "여기 있는 건 번호 몇 객체인가?"를 읽음', 14, 400, '#555', 'middle')
s.box(1390, 450, 170, 160, '④ FFN', [], 'thin', 18)
s.path([(220, 530), (280, 530)]); s.path([(490, 530), (540, 530)]); s.path([(740, 530), (790, 530)]); s.path([(1350, 530), (1390, 530)])
# route arrows into block
s.path([(1165, 225), (1165, 300), (385, 300), (385, 450)], dash=True)
s.path([(1445, 225), (1445, 225)], arrow=False)
s.path([(1570, 160), (1590, 160), (1590, 290), (1300, 290), (1300, 432)], dash=True)
s.box(1300, 780, 270, 90, '생성 영상 (프레임 t)', ['번호가 같으면 같은 token → 같은 겉모습'], 'thin', 18, 13.5)
s.path([(1475, 610), (1475, 780)])
s.text(30, 800, 'tracker 는 처음엔 고정하고, ArtiFixer 쪽 Linear · K · V · adapter 만 학습', 14.5, 700, '#555')
s.text(30, 825, '겉모습은 참조 갈래가, 번호 · 의미는 객체 갈래가 맡는 분담으로 시작 (객체 token 의 겉모습 정보량은 아직 안 잼)', 14.5, 400, '#555')
s.html('figE.html')
