"""Package referenced public delivery files only. Does not deploy anything."""
from argparse import ArgumentParser
from html.parser import HTMLParser
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()
        self.projects = []
        self.skills = set()
        self.plates = set()
        self.links = set()
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'data-panel' in attrs:
            self.projects.append(attrs['data-panel'])
        if 'data-select' in attrs and 'skill' in attrs.get('data-group', '').split():
            self.skills.add(attrs['data-select'])
        if attrs.get('class') == 'skill-plate':
            self.plates.add(self.projects[-1])
        if 'id' in attrs:
            self.ids.add(attrs['id'])
        if 'href' in attrs:
            self.links.add(attrs['href'])
        values = [attrs.get('src', ''), attrs.get('href', '')]
        values += [item.strip().split()[0] for item in attrs.get('srcset', '').split(',') if item.strip()]
        for value in values:
            if value.startswith('/assets/'):
                self.paths.add(value.lstrip('/'))


parser = ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
assets = Assets()
pages = ['index.html', 'tr/index.html', 'archive/7december/index.html', 'tr/arsiv/7december/index.html']
catalogue = None
for name in pages:
    page = (ROOT / name).read_text(encoding='utf-8')
    document = Assets()
    document.feed(page)
    assets.paths.update(document.paths)
    if name in pages[:2]:
        # Prevent mixed releases from historical homepage overlays.
        story = '/tr/arsiv/7december/' if name.startswith('tr/') else '/archive/7december/'
        if not {'#archive-note', story} <= document.links or not {'archive-note', 'light', 'trace', 'test', 'share'} <= document.ids:
            raise SystemExit(f'{name}: missing archive links or story chapters')
        required = {'formsemble', 'demandweft', 'intent', 'decision', 'venturemorph', 'sealweft'}
        if not required <= document.skills or not required <= document.plates or len(document.projects) < 16:
            raise SystemExit(f'{name}: incomplete project catalogue')
        locale = '?lang=tr' if name.startswith('tr/') else ''
        guides = {f'https://ufodia.github.io/{repo}/{locale}' for repo in
                  ('formsemble', 'demandweft', 'intentweft', 'venturemorph', 'sealweft')}
        if not guides <= document.links or 'https://decision-recheck.vercel.app/#demo' not in document.links:
            raise SystemExit(f'{name}: missing a localized skill walkthrough or Decision Recheck demo')
        if catalogue is not None and document.projects != catalogue:
            raise SystemExit('The two languages contain different projects or project orders')
        catalogue = document.projects
    # Fonts are referenced from the stylesheets rather than from an attribute.
    assets.paths.update(path.lstrip('/') for path in re.findall(r'url\((/assets/[^)\s]+)\)', page))
for path in list(assets.paths):
    if path.endswith('.css'):
        css = (ROOT / path).read_text(encoding='utf-8')
        assets.paths.update(url.lstrip('/') for url in re.findall(r'url\((/assets/[^)\s]+)\)', css))
# Sharing images are referenced by absolute URL. The previous card stays published for links cached with it.
assets.paths.update(('assets/escapement-v1.js', 'assets/fonts/fraunces-v1.woff2', 'assets/december-en.jpg', 'assets/december-tr.jpg', 'assets/light-tr.jpg', 'assets/light-en.jpg', 'assets/orbit-tr.jpg', 'assets/orbit-en.jpg', 'assets/social-share-v2.jpg', 'assets/social-share-v1.png'))
# The Open Font License asks that its text travel with the font files.
assets.paths.update(path.relative_to(ROOT).as_posix() for path in (ROOT / 'assets/fonts').glob('OFL-*.txt'))
verification = ['BingSiteAuth.xml'] if (ROOT / 'BingSiteAuth.xml').is_file() else []
files = sorted(assets.paths) + verification + ['robots.txt', 'llms.txt', 'sitemap.xml'] + pages
for name in files:
    target = (ROOT / name).resolve()
    if not target.is_relative_to(ROOT) or not target.is_file():
        raise SystemExit('Missing or invalid delivery file: ' + name)
with zipfile.ZipFile(args.output, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in files:
        archive.write(ROOT / name, name)
print(f'{args.output}: {len(files)} public files, {args.output.stat().st_size:,} bytes')
