FONT = '"Noto Sans CJK KR","Noto Sans KR",sans-serif'
def esc(s): return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
class S:
    def __init__(s, W, H): s.W, s.H, s.e = W, H, []
    def add(s, x): s.e.append(x)
    def text(s, x, y, t, size=15, w=400, fill='#111', anchor='start', italic=False):
        st = ' font-style="italic"' if italic else ''
        s.add(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}"{st}>{esc(t)}</text>')
    def box(s, x, y, w, h, title, lines=(), kind='thin', tsize=19, lsize=14.5):
        sw, fill, tf, lf, da = {'thin': (1.6, '#fff', '#111', '#444', ''), 'bold': (3.4, '#fff', '#111', '#444', ''),
                                'k': (2, '#111', '#fff', '#ddd', ''), 'dash': (2, '#fff', '#111', '#444', ' stroke-dasharray="9 6"'),
                                'dashb': (3.0, '#fff', '#111', '#444', ' stroke-dasharray="9 6"')}[kind]
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="#111" stroke-width="{sw}"{da}/>')
        n = len(lines); tot = tsize + n * (lsize + 6); y0 = y + h / 2 - tot / 2 + tsize * 0.85
        s.text(x + w / 2, y0, title, tsize, 800, tf, 'middle')
        for i, l in enumerate(lines): s.text(x + w / 2, y0 + (i + 1) * (lsize + 6) + 2, l, lsize, 400, lf, 'middle')
    def path(s, pts, dash=False, arrow=True, color='#444', sw=2.2):
        d = 'M' + ' L'.join(f'{a},{b}' for a, b in pts); da = ' stroke-dasharray="8 6"' if dash else ''
        mk = ' marker-end="url(#ah)"' if arrow else ''
        s.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}"{da}{mk}/>')
    def svg(s):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.W}" height="{s.H}" viewBox="0 0 {s.W} {s.H}" font-family=\'{FONT}\'>'
                '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
                '<path d="M0,0 L10,5 L0,10 z" fill="#444"/></marker></defs>' + '\n'.join(s.e) + '</svg>')
    def html(s, path):
        open(path, 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>body{{margin:0;background:#fff}}</style></head><body>{s.svg()}</body></html>')
