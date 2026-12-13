"""Draw the project frontispieces. No external dependencies."""
from pathlib import Path
from math import cos, sin, pi

assets = Path(__file__).resolve().parents[1] / 'assets'


def plate(name, strokes):
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 368" fill="none">
<defs>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2=".23">
    <stop stop-color="#8f5f31"/><stop offset=".3" stop-color="#ffd8a1"/><stop offset=".48" stop-color="#ffefca"/>
    <stop offset=".72" stop-color="#af783e"/><stop offset="1" stop-color="#f6d593"/>
  </linearGradient>
  <radialGradient id="glow"><stop stop-color="#ffd98f" stop-opacity=".69"/><stop offset="1" stop-color="#dd842a" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="23" height="23" patternUnits="userSpaceOnUse"><circle r=".82" cx="6" cy="6" fill="#d7b488" opacity=".38"/></pattern>
</defs>
<rect width="520" height="368" fill="url(#dots)"/>
<g stroke="url(#gold)" stroke-width="1" stroke-linejoin="round">'''
    (assets / ('plate-' + name + '.svg')).write_text(
        svg + '\n' + '\n'.join(strokes) + '\n</g></svg>\n', encoding='utf-8',newline='\n')


def star(x,y):
    return f'<g transform="translate({x} {y})" stroke="none"><circle r="43" fill="url(#glow)"/><path d="M-16 0Q-1 -1 0 -19Q1 -1 16 0Q1 1 0 19Q-1 1 -16 0" fill="#ffefc9"/></g>'


grid = []
for z in (28,14,0):
    for i in range(13):
        offset = i*14
        grid.append(f'<path opacity="{1-z*.025:.2f}" d="M{260-offset} {77+offset/2+z}l168 84M{260+offset} {77+offset/2+z}l-168 84"/>')
for k in range(20):
    grid.append(f'<path d="M230 {160-k*3}l28 -14 28 14-28 14Z" opacity="{.24+.035*k:.2f}"/>')
plate('sheet',grid+[star(258,94)])

balance = []
for i in range(45):
    a = i*pi/44
    balance.append(f'<ellipse cx="{218+84*i/44:.1f}" cy="184" rx="{93+14*sin(a):.1f}" ry="{12+102*(1-sin(a)):.1f}" transform="rotate({i*2.12-48:.2f} 260 184)" opacity=".89"/>')
plate('decision',balance+[star(260,184)])

pages = []
for i in range(42):
    y=108+i*2.7
    pages.append(f'<path d="M91 {y:.1f}Q163 {y+102:.1f} 260 {y+20:.1f}T429 {y+4:.1f}L385 {y+38:.1f}Q313 {y-38:.1f} 216 {y+52:.1f}T47 {y+37:.1f}Z" transform="translate(26 0) rotate({i*.46-19:.1f} 260 184)" opacity=".84"/>')
plate('paper',pages+[star(375,80)])
