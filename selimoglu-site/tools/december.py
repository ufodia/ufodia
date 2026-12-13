"""Add the approved archive story to the current or the previously published home layout."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def archive_note(html, lang):
    marker = '<section class="approach"'
    if html.count(marker) != 1 or 'id="archive-note"' in html:
        raise ValueError('Expected a single, unmodified approach section')
    css = (ROOT / 'src/december-note.css').read_text('utf-8').strip()
    feature = (ROOT / f'src/december-note-{lang}.html').read_text('utf-8').strip()
    if 'id="nav-links"' in html:
        # The newer layout already provides an Archive destination and a mobile menu.
        css = css.replace('scroll-margin-top:-13px', 'scroll-margin-top:0')
        css = css.split('.main-nav a{', 1)[0] + '}'
    else:
        label = 'Arşiv' if lang == 'tr' else 'Archive'
        html = html.replace('<a href="#about">', f'<a href="#archive-note">{label}</a><a href="#about">', 1)
    return html.replace('</head>', f'<style>{css}</style></head>').replace(marker, feature + '\n' + marker)


def archive_links(overview):
    if overview.count('## Public projects') != 1:
        raise ValueError('Unexpected project overview')
    return overview.replace('## Public projects', '''## Studio archive
- [After the countdown](https://selimoglu.org/archive/7december/): Yusuf Selimoğlu’s account of the 2011–2012 social experiment and its letter puzzle.
- [Bir geri sayımın ardından](https://selimoglu.org/tr/arsiv/7december/): 7december.org sosyal deneyi, harf bulmacası ve dönemin kayıtları.

## Public projects''')
