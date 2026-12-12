# 12/12 ArtiFixer stage-3 block as it is trained NOW (s3x x1 with tracker features, r5 bev / r6 bev_a); layout follows 1210 fig_artifixer_obj_xattn
F = '"Noto Sans CJK KR","Noto Sans KR",sans-serif'
E_ = []
def esc(s): return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
C = dict(vt='#dcc6f2', ln='#8eeef0', at='#fcd8bc', lin='#a8c4ea', org='#fbd48c', grn='#c8efb2', yel='#fff2a0', gry='#e6e6e6', blk='#cfe5f8')
def box(x, y, w, h, t, sub=(), fill='#fff', red=False, ts=19, ss=13.5, fw=700):
    E_.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{"#e01010" if red else "#222"}" stroke-width="{3.2 if red else 2}"/>')
    n = len(sub); tot = ts + n * (ss + 5); y0 = y + h / 2 - tot / 2 + ts * 0.82
    txt(x + w / 2, y0, t, ts, fw, 'middle')
    for i, s in enumerate(sub): txt(x + w / 2, y0 + (i + 1) * (ss + 5) + 1, s, ss, 400, 'middle', '#333')
def txt(x, y, t, s=15, w=400, a='start', c='#111'): E_.append(f'<text x="{x}" y="{y}" font-size="{s}" font-weight="{w}" fill="{c}" text-anchor="{a}">{esc(t)}</text>')
def ar(pts, red=False, head=True):
    d = 'M' + ' L'.join(f'{a},{b}' for a, b in pts); c = '#e01010' if red else '#111'
    E_.append(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{2.8 if red else 2.2}"' + (f' marker-end="url(#{"ar" if red else "ak"})"' if head else '') + '/>')
def plus(x, y, red=False):
    E_.append(f'<circle cx="{x}" cy="{y}" r="17" fill="#fff" stroke="{"#e01010" if red else "#111"}" stroke-width="2.2"/>'); txt(x, y + 7, '+', 22, 700, 'middle')

# block
E_.append(f'<rect x="355" y="100" width="520" height="860" rx="40" fill="{C["blk"]}" stroke="#222" stroke-width="2"/>')
box(480, 12, 200, 50, 'V-Tokens', fill=C['vt'], ts=21)
E_.append('<rect x="695" y="18" width="330" height="38" rx="8" fill="#e8e8e8" stroke="#999" stroke-width="1.6"/>'); txt(860, 44, '입력 렌더 latent (상자 자리 = STORM 객체 렌더)', 15, 500, 'middle')
box(1060, 20, 150, 45, 'Timestep', fill=C['yel']); ar([(1135, 65), (1135, 98)]); box(1075, 100, 120, 45, 'MLP', fill=C['lin'])
ar([(580, 62), (580, 116)]); ar([(1075, 138), (695, 138)])
box(487, 118, 206, 40, 'Layer Norm', fill=C['ln']); ar([(590, 158), (590, 186)])
box(475, 188, 230, 42, 'Self-Attention', fill=C['at']); ar([(590, 230), (590, 256)])
box(720, 190, 135, 38, '+ LoRA r16', fill='#fff', red=True, ts=15)
box(487, 258, 206, 40, 'Layer Norm', fill=C['ln']); ar([(590, 298), (590, 323)])
for y, name, red, sub in [(340, 'Camera Rays', False, ()), (405, 'Opacity', False, ()), (470, '상자 · 뼈대 조건 map', True, ('사람·차량 3D 상자 투영 + 걷기 뼈대',))]:
    plus(590, y); box(712, y - 20, 105, 40, 'Linear', fill=C['lin'], red=red, ts=16)
    if red: txt(764, y + 36, 'zero-init', 12.5, 600, 'middle', '#e01010')
    box(920, y - 25 if not red else y - 32, 230 if red else 165, 50 if not red else 64, name, sub, fill=C['org'], red=red, ts=17, ss=12.5)
    ar([(920, y), (819, y)], red); ar([(712, y), (609, y)], red)
ar([(590, 357), (590, 386)]); ar([(590, 422), (590, 451)]); ar([(590, 487), (590, 553)])
txt(605, 540, 'Q (하나)', 15, 700)
# ONE cross-attention with three K,V groups
E_.append(f'<rect x="395" y="555" width="440" height="250" rx="14" fill="{C["at"]}" stroke="#222" stroke-width="2"/>')
txt(615, 582, 'Cross-Attention (Q 하나, 출력 Linear 하나)', 16.5, 800, 'middle')
for i, (nm, red) in enumerate([('글 K, V → softmax', False), ('reference K, V → softmax', False), ('tracker K, V → softmax', True)]):
    y = 598 + i * 52
    E_.append(f'<rect x="415" y="{y}" width="400" height="42" rx="9" fill="#fff" stroke="{"#e01010" if red else "#222"}" stroke-width="{3 if red else 1.6}"/>')
    txt(615, y + 27, nm, 15.5, 700, 'middle', '#e01010' if red else '#111')
txt(615, 770, '세 결과를 더함 → 출력 Linear', 15, 700, 'middle'); txt(615, 793, 'softmax 는 묶음마다 따로', 13, 600, 'middle', '#e01010')
ar([(590, 805), (590, 840)]); box(487, 842, 206, 42, 'Layer Norm', fill=C['ln']); ar([(590, 884), (590, 902)])
box(487, 904, 206, 42, 'FFN', fill=C['ln']); ar([(590, 960), (590, 995)]); txt(860, 940, 'N x (30)', 20, 700, 'end')
# left inputs: ONE Reference Views box, split into branch a (VAE, original) and branch b (tracker, new)
box(10, 594, 120, 50, 'Prompt', fill=C['grn'], ts=17); box(160, 599, 110, 40, 'T-Tokens', fill=C['vt'], ts=15); ar([(130, 619), (158, 619)]); ar([(270, 619), (413, 619)])
box(10, 660, 120, 62, 'Reference', ('Views 12장',), fill=C['grn'], ts=17, ss=15)
box(150, 653, 120, 54, 'VAE encoder', ('→ V-Tokens',), fill=C['vt'], ts=14, ss=13)
box(285, 660, 62, 40, 'PRoPE', fill=C['lin'], ts=12.5); ar([(130, 680), (148, 680)]); ar([(270, 680), (283, 680)]); ar([(347, 680), (372, 680), (372, 671), (413, 671)])
txt(250, 726, 'a: 원래 갈래 (색·무늬)', 12.5, 700, 'middle', '#333')
txt(82, 748, 'b: 새 갈래 (종류·위치·깊이)', 12.5, 700, 'start', '#e01010')
ar([(70, 722), (70, 760)])
box(10, 762, 330, 62, 'BEV tracker (고정)', ('Lift feature 17 x 45 칸 · r5 bev 192 / r6 bev_a 768',), fill='#fff', ts=16, ss=12.5)
box(10, 848, 330, 48, 'LayerNorm + Linear', ('채널 → 128 (공유)',), fill=C['lin'], red=True, ts=15, ss=12.5); ar([(175, 824), (175, 846)], True)
box(10, 918, 160, 55, 'Linear →1536', ('V, zero-init',), fill=C['lin'], red=True, ts=14, ss=12.5)
box(180, 918, 160, 55, 'Linear →1536', ('K + RMSNorm',), fill=C['lin'], red=True, ts=14, ss=12.5)
ar([(175, 896), (175, 906), (90, 906), (90, 916)], True); ar([(175, 906), (260, 906), (260, 916)], True)
box(95, 995, 160, 50, 'PRoPE', ('reference 카메라 pose',), fill=C['lin'], red=True, ts=14, ss=11.5)
ar([(90, 973), (90, 984), (140, 984), (140, 993)], True); ar([(260, 973), (260, 984), (210, 984), (210, 993)], True)
ar([(255, 1020), (388, 1020), (388, 723), (413, 723)], True); txt(320, 1012, 'K, V', 15, 700, 'middle', '#e01010')
# legend
y = 1080
E_.append(f'<rect x="15" y="{y}" width="70" height="30" rx="7" fill="#fff" stroke="#e01010" stroke-width="3"/>'); txt(100, y + 22, '빨강 = 새로 넣고 학습하는 부분 (29.7M) — 상자 조건 · LoRA 는 r0 부터, tracker 묶음은 r5 · r6', 16, 500)
E_.append(f'<rect x="15" y="{y + 42}" width="70" height="30" rx="7" fill="#fff" stroke="#222" stroke-width="2"/>'); txt(100, y + 64, '검정 = 공개 3단계 ArtiFixer (Fig. 3) 그대로, 가중치 고정 (1.3B). BEV tracker 도 고정', 16, 500)
txt(15, y + 106, '코드만 넣으면 효과 없음 — tracker V 가 0 에서 시작해 출력이 공개 모델과 같음 → 새 부분만 500 step 학습 (학습 49장면, 평가 장면은 학습에서 제외)', 15, 400, 'start', '#444')
# video mapping table (12/12): which pipeline parts each panel of 1_compare_5.mp4 uses, PSNR on the same 315 frames (5 scenes x labels 0..62)
y0 = 1250; cols = [(15, '영상 칸 (1_compare_5.mp4)'), (360, '입력 렌더'), (560, '상자 조건 add'), (700, 'LoRA'), (790, 'tracker K, V'), (930, '전체 PSNR'), (1040, '상자 PSNR'), (1150, 'swap 상자')]
txt(15, y0 - 18, '영상 결과 매핑 — 칸마다 위 구조에서 켜진 부분 (STORM 미학습 5장면, 같은 315 프레임, dB)', 17, 800)
E_.append(f'<rect x="10" y="{y0}" width="1225" height="36" fill="#eee" stroke="#999"/>')
for x, t in cols: txt(x + 4, y0 + 24, t, 14.5, 800)
rows = [('실제 사진 (정답)', '—', '—', '—', '—', '—', '—', '—', False),
        ('STORM + ArtiFixer', 'STORM 렌더 (객체 포함)', 'X', 'X', 'X', '16.46', '18.92', '—', False),
        ('+ bounding box', 'STORM 객체 렌더', 'O', 'O', 'X', '21.66', '21.25', '—', False),
        ('+ semantic (알파마요)', 'STORM 객체 렌더', 'O', 'O', 'bev', '21.94', '21.53', '21.43', True),
        ('+ semantic (알파마요+고해상도)', 'STORM 객체 렌더', 'O', 'O', 'bev_a', '21.82', '21.44', '21.35', True)]
for i, r in enumerate(rows):
    y = y0 + 36 + i * 34; E_.append(f'<rect x="10" y="{y}" width="1225" height="34" fill="#fff" stroke="#ccc"/>')
    for (x, _), t in zip(cols, r[:8]): txt(x + 4, y + 23, t, 14.5, 700 if r[8] and t in ('bev', 'bev_a') else 500, 'start', '#e01010' if r[8] and t in ('bev', 'bev_a') else '#111')
txt(15, y0 + 36 + 5 * 34 + 24, 'O = 켜짐, X = 없음. swap = 다른 장면의 tracker 특징을 넣은 결과 → 정상과 0.1 dB 차이 = tracker 내용을 거의 안 씀', 14, 500, 'start', '#444')
W, H = 1240, 1500
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family=\'{F}\'><defs>'
       '<marker id="ak" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker>'
       '<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e01010"/></marker></defs>'
       + '\n'.join(E_) + '</svg>')
open('fig_xattn_now_v3.html', 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>body{{margin:0;background:#fff}}</style></head><body>{svg}</body></html>')
