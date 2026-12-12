from svgkit import S
s = S(1640, 1000)
s.text(30, 42, 'Tesla 대 우리 BEV tracker — 같은 단계끼리 위아래 비교', 28, 800)
s.text(30, 70, 'Tesla 는 AI Day 2021 · 2022 공개 발표 기준 (세부 구현은 미공개) · 우리는 bev5a 실제 구조', 16, 400, '#666')
cols = [(30, 200), (270, 210), (520, 250), (810, 250), (1100, 250), (1390, 230)]
heads = ['입력', 'backbone', '영상 → BEV', '시간 기억', '객체 찾기 · 추적', '출력']
for (x, w), h in zip(cols, heads): s.text(x + w / 2, 108, h, 15, 800, '#777', 'middle')
def row(y, lab, items, kinds):
    s.text(30, y - 12, lab, 18, 800)
    for (x, w), (t, ls), k in zip(cols, items, kinds): s.box(x, y, w, 150, t, ls, k, 18, 13.5)
    for i in range(5): a = cols[i][0] + cols[i][1]; b = cols[i + 1][0]; s.path([(a, y + 75), (b, y + 75)])
row(150, 'Tesla (카메라만, 차량 실행)', [
 ('카메라 8대', ['1280 × 960', '12-bit 원본', '360°']),
 ('RegNet + BiFPN', ['같이 학습', '여러 해상도 특징', '(작은 · 먼 물체용)']),
 ('transformer', ['BEV 칸 query 가', '카메라 8대 특징을', 'attention 으로 읽음']),
 ('queue + spatial RNN', ['feature queue 시간: 27 ms 마다', '공간: 1 m 마다', 'BEV 칸 기억 (보이는 곳만 갱신)']),
 ('BEV dense head', ['칸마다 물체 있음 · 상자', '2022: 후보마다 고해상도', '특징 다시 보는 2단계']),
 ('객체 · 속도 · 차선', ['+ occupancy', '(2022)', '추적 방식은 미공개'])],
 ['thin', 'bold', 'bold', 'bold', 'bold', 'thin'])
row(420, '우리 (카메라 5대, 학습 때만 LiDAR)', [
 ('카메라 5대', ['720 × 270', '360°', '']),
 ('Alpamayo 2 (고정)', ['학습 안 함', 'token 17 × 45', '16 px 한 칸 · 해상도 1개']),
 ('c × d (LSS)', ['token 마다 무엇 c', '× 깊이 확률 d', 'calib 으로 칸에 모음']),
 ('ConvGRU + 객체 queue', ['BEV 기억: 자차 이동만큼 warp', '객체: 0.5초 · 2 m 마다', '3칸씩']),
 ('detect + track query', ['heatmap 상위 128 = 새 후보', '직전 객체 = 같은 번호', 'decoder 4층이 함께 갱신']),
 ('번호 · 3D 상자 · 속도', ['객체 token 256', '(ArtiFixer 로)', ''])],
 ['thin', 'k', 'bold', 'bold', 'bold', 'thin'])
# diff strip
y = 610
s.text(30, y, '차이 (같은 칸끼리)', 18, 800)
diffs = ['해상도 · 대수', '우리는 고정 · 거침 → 먼 물체 · 사람 약함', '학습 attention 대 기하 + LiDAR 깊이', '거의 같은 생각 (기억 = BEV 지도)', '우리는 번호를 query 로 명시적 유지', '우리는 생성 모델용 token 이 목적']
for (x, w), t in zip(cols, diffs):
    s.add(f'<rect x="{x}" y="{y+14}" width="{w}" height="62" rx="10" fill="#f4f4f4"/>')
    words = t.split(' → ') if ' → ' in t else [t]
    for i, ww in enumerate(words): s.text(x + w / 2, y + 40 + i * 20, (('→ ' if i else '') + ww), 13.5, 700 if i == 0 else 400, '#333', 'middle')
# query explainer
y = 730
s.text(30, y, 'detect query 와 track query', 18, 800)
s.box(30, y + 20, 470, 210, 'detect query (새 후보 128개)', ['매 프레임 BEV heatmap 에서 점수 높은 칸 128개', '그 칸 위치 + 특징으로 만든 "여기 뭔가 있나?" 질문', 'decoder 가 확인 → 진짜 새 물체면 새 번호로 태어남', '아니면 버림'], 'bold', 18, 14)
s.box(560, y + 20, 470, 210, 'track query (지금 추적 중인 객체 수만큼)', ['직전 프레임 객체 하나 = query 하나 (번호 고정)', '"번호 7 은 지금 어디 있나?" 질문', '기준점 = 이전 위치 + 속도 × dt (자차 이동 보정)', '가려져도 일정 시간 유지 → 다시 보이면 같은 번호'], 'bold', 18, 14)
s.box(1090, y + 20, 520, 210, 'decoder 4층 (둘을 함께)', ['두 종류 query 가 서로 self-attention', '→ track 이 맡은 물체엔 detect 가 안 나오게 학습 (중복 방지)', 'BEV 지도 + 카메라 token 을 읽어 위치 · 상자 갱신', '출력 query 는 다음 프레임 track query 가 됨'], 'thin', 18, 14)
s.path([(500, y + 125), (560, y + 125)]); s.path([(1030, y + 125), (1090, y + 125)])
s.html('figD.html')
