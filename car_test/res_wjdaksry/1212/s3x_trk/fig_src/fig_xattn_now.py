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
E_.append(f'<rect x="355" y="100" width="520" height="800" rx="40" fill="{C["blk"]}" stroke="#222" stroke-width="2"/>')
box(480, 12, 200, 50, 'V-Tokens', fill=C['vt'], ts=21)
E_.append('<rect x="695" y="18" width="330" height="38" rx="8" fill="#e8e8e8" stroke="#999" stroke-width="1.6"/>'); txt(860, 44, '입력 렌더 latent (동적 객체 자리는 비움)', 15, 500, 'middle')
box(1060, 20, 150, 45, 'Timestep', fill=C['yel']); ar([(1135, 65), (1135, 98)]); box(1075, 100, 120, 45, 'MLP', fill=C['lin'])
ar([(580, 62), (580, 116)]); ar([(1075, 138), (695, 138)])
box(487, 118, 206, 40, 'Layer Norm', fill=C['ln']); ar([(590, 158), (590, 186)])
box(475, 188, 230, 42, 'Self-Attention', fill=C['at']); ar([(590, 230), (590, 256)])
box(720, 190, 135, 38, '+ LoRA r16', fill='#fff', red=True, ts=15)
box(487, 258, 206, 40, 'Layer Norm', fill=C['ln']); ar([(590, 298), (590, 323)])
for y, name, red, sub in [(340, 'Camera Rays', False, ()), (405, 'Opacity', False, ()), (470, '상자 · 뼈대 조건 map', True, ('사람·차량 3D 상자 투영 + 걷기 뼈대',))]:
    plus(590, y, red and False); box(712, y - 20, 105, 40, 'Linear', fill=C['lin'], red=red, ts=16)
    if red: txt(764, y + 36, 'zero-init', 12.5, 600, 'middle', '#e01010')
    box(920, y - 25 if not red else y - 32, 230 if red else 165, 50 if not red else 64, name, sub, fill=C['org'], red=red, ts=17, ss=12.5)
    ar([(920, y), (819, y)], red); ar([(712, y), (609, y)], red)
ar([(590, 357), (590, 386)]); ar([(590, 422), (590, 451)]); ar([(590, 487), (590, 530)], head=False)
ar([(590, 530), (500, 530), (500, 590)]); ar([(590, 530), (740, 530), (740, 590)])
txt(486, 555, 'Q', 17, 700, 'end'); txt(756, 555, 'Q (같은 Q)', 15, 700, 'start')
box(400, 592, 205, 80, 'Cross-Attention', ('글 + reference',), fill=C['at'], ts=18)
box(625, 592, 235, 80, 'Tracker', ('Cross-Attention',), fill=C['at'], red=True, ts=18, ss=18)
txt(742, 698, 'softmax 따로', 16, 700, 'middle', '#e01010')
ar([(500, 672), (500, 735), (578, 735)]); ar([(742, 705), (742, 735), (612, 735)], True); plus(595, 735)
ar([(595, 752), (595, 785)]); box(490, 787, 210, 42, 'Layer Norm', fill=C['ln']); ar([(595, 829), (595, 845)])
box(490, 847, 210, 42, 'FFN', fill=C['ln']); ar([(595, 900), (595, 935)]); txt(860, 880, 'N x (30)', 20, 700, 'end')
# left inputs
box(10, 560, 120, 62, 'Reference', ('Views',), fill=C['grn'], ts=17, ss=17); box(152, 572, 100, 40, 'V-Tokens', fill=C['vt'], ts=15)
box(270, 572, 80, 40, 'PRoPE', fill=C['lin'], ts=15); ar([(130, 592), (150, 592)]); ar([(252, 592), (268, 592)])
box(10, 660, 120, 50, 'Prompt', fill=C['grn'], ts=17); box(165, 665, 115, 40, 'T-Tokens', fill=C['vt'], ts=15); ar([(130, 685), (163, 685)])
ar([(350, 592), (375, 592), (375, 632), (398, 632)]); ar([(280, 685), (375, 685), (375, 632)], head=False)
# right: tracker feature branch
box(930, 560, 270, 62, 'Reference Views', ('왼쪽과 같은 실제 사진 12장',), fill=C['grn'], ts=17, ss=12.5)
box(930, 645, 270, 70, 'BEV tracker (고정)', ('Lift feature · 17 x 45 칸', 'r5 bev 192 / r6 bev_a 768'), fill='#fff', ts=16, ss=12.5)
ar([(1065, 622), (1065, 643)])
box(930, 740, 270, 50, 'LayerNorm + Linear', ('채널 → 128 (공유)',), fill=C['lin'], red=True, ts=15, ss=12.5); ar([(1065, 715), (1065, 738)], True)
box(905, 815, 150, 60, 'Linear 128→1536', ('V, zero-init',), fill=C['lin'], red=True, ts=14, ss=12.5)
box(1075, 815, 150, 60, 'Linear 128→1536', ('K + RMSNorm',), fill=C['lin'], red=True, ts=14, ss=12.5)
ar([(1065, 790), (1065, 800), (980, 800), (980, 813)], True); ar([(1065, 800), (1150, 800), (1150, 813)], True)
box(1250, 640, 170, 62, 'PRoPE', ('reference 카메라 pose', 'K·V 에 적용'), fill=C['lin'], red=True, ts=15, ss=12)
ar([(980, 875), (980, 920), (1335, 920), (1335, 702)], True); ar([(1225, 845), (1300, 845), (1300, 704)], True)
ar([(1335, 640), (1335, 540), (895, 540), (895, 625), (862, 625)], True); txt(1110, 532, 'K, V', 16, 700, 'middle', '#e01010')
# legend
y = 975
E_.append(f'<rect x="15" y="{y}" width="70" height="30" rx="7" fill="#fff" stroke="#e01010" stroke-width="3"/>'); txt(100, y + 22, '빨강 = 추가해서 학습하는 부분 (상자 조건 · LoRA 는 r0 부터, Tracker 갈래는 r5 · r6 지금 학습 중)', 16, 500)
E_.append(f'<rect x="15" y="{y + 42}" width="70" height="30" rx="7" fill="#fff" stroke="#222" stroke-width="2"/>'); txt(100, y + 64, '검정 = 공개 3단계 ArtiFixer (Fig. 3) 그대로, 고정', 16, 500)
txt(15, y + 108, '객체 단위 token · 3D 상자 위치 PE 는 아직 없음 → 위치는 PRoPE (reference 카메라 pose) 로만 들어감. r3 = 같은 구조에 Alpamayo token 원본 (1152).', 15, 400, 'start', '#444')
W, H = 1440, 1160
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family=\'{F}\'><defs>'
       '<marker id="ak" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker>'
       '<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e01010"/></marker></defs>'
       + '\n'.join(E_) + '</svg>')
open('fig_xattn_now.html', 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>body{{margin:0;background:#fff}}</style></head><body>{svg}</body></html>')
