# 12/12 section-4 hypothesis figure: ArtiFixer block (collapsed) + object token as extra K,V group in cross-attention. gray + navy, no text boxes
F = '"Noto Sans CJK KR","Noto Sans KR",sans-serif'
N = '#1f3a6e'; E_ = []
def esc(s): return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
def txt(x, y, t, s=16, w=700, a='middle', c='#111'): E_.append(f'<text x="{x}" y="{y}" font-size="{s}" font-weight="{w}" fill="{c}" text-anchor="{a}">{esc(t)}</text>')
def box(x, y, w, h, t, sub=(), fill='#e6e6e6', new=False, ts=17, ss=13):
    E_.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{N if new else "#333"}" stroke-width="{3.2 if new else 1.8}"/>')
    tot = ts + len(sub) * (ss + 5); y0 = y + h / 2 - tot / 2 + ts * 0.82
    txt(x + w / 2, y0, t, ts, 700, c=N if new else '#111')
    for i, s in enumerate(sub): txt(x + w / 2, y0 + (i + 1) * (ss + 5), s, ss, 400, c='#333')
def ar(pts, new=False):
    d = 'M' + ' L'.join(f'{a},{b}' for a, b in pts)
    E_.append(f'<path d="{d}" fill="none" stroke="{N if new else "#111"}" stroke-width="{2.8 if new else 2}" marker-end="url(#{"an" if new else "ak"})"/>')
# ArtiFixer block
E_.append('<rect x="430" y="70" width="440" height="560" rx="34" fill="#f6f6f6" stroke="#333" stroke-width="1.8"/>')
txt(850, 612, 'ArtiFixer  N x (30)', 15, 700, 'end')
box(560, 10, 180, 44, 'V-Tokens', ts=18); ar([(650, 54), (650, 98)])
box(540, 100, 220, 44, 'Self-Attention'); ar([(650, 144), (650, 178)])
box(540, 180, 220, 54, '+ 조건 (add)', ('Camera Rays · Opacity · 상자 map',), ts=16, ss=12); ar([(650, 234), (650, 278)])
txt(664, 268, 'Q', 15, 700, 'start')
E_.append('<rect x="465" y="280" width="370" height="200" rx="14" fill="#ececec" stroke="#333" stroke-width="1.8"/>')
txt(650, 306, 'Cross-Attention', 16.5)
for i, (nm, new) in enumerate([('글 K, V', False), ('reference K, V', False), ('객체 token K, V', True)]):
    y = 320 + i * 50
    E_.append(f'<rect x="485" y="{y}" width="330" height="40" rx="9" fill="#fff" stroke="{N if new else "#333"}" stroke-width="{3 if new else 1.5}"/>')
    txt(650, y + 26, nm, 15.5, 700, c=N if new else '#111')
ar([(650, 480), (650, 518)]); box(560, 520, 180, 44, 'FFN'); ar([(650, 630), (650, 668)])
# left inputs
box(10, 324, 120, 34, 'Prompt', ts=15); ar([(130, 341), (483, 341)])
box(10, 374, 120, 34, 'Reference', ts=15); ar([(130, 391), (483, 391)])
box(10, 470, 200, 62, 'tracker', ('3D 상자 · ID 유지',), ts=17, ss=13)
box(240, 470, 170, 62, '객체 token', ('물체마다 1개',), new=True, ts=17, ss=13)
ar([(210, 501), (238, 501)], True); ar([(410, 501), (448, 501), (448, 441), (483, 441)], True)
# legend
E_.append(f'<rect x="10" y="700" width="60" height="26" rx="6" fill="#fff" stroke="{N}" stroke-width="3"/>'); txt(82, 719, '추가할 부분', 15, 500, 'start')
E_.append('<rect x="10" y="736" width="60" height="26" rx="6" fill="#fff" stroke="#333" stroke-width="1.8"/>'); txt(82, 755, '공개 ArtiFixer', 15, 500, 'start')
W, H = 890, 775
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family=\'{F}\'><defs>'
       '<marker id="ak" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker>'
       f'<marker id="an" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{N}"/></marker></defs>'
       + '\n'.join(E_) + '</svg>')
open('fig_hypo_obj_xattn.html', 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>body{{margin:0;background:#fff}}</style></head><body>{svg}</body></html>')
