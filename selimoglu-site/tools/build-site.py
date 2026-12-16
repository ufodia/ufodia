"""Build crawlable EN/TR pages and discovery files with Python's standard library.

Run: python tools/build-site.py
Edit src/page.html, src/site.js, src/light.js, src/opening.css and src/atelier.css. Regenerate both index pages.
"""
from copy import deepcopy
from dataclasses import dataclass, field
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import json

from december import archive_note, archive_links

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://selimoglu.org/'
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())


@dataclass
class Node:
    tag: str
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)


class Parser(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.root = Node('root')
        self.stack = [self.root]
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, dict(attrs))
        self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index].tag == tag:
                del self.stack[index:]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def nodes(node):
    yield node
    for child in node.children:
        if isinstance(child, Node):
            yield from nodes(child)


def text(node):
    return ''.join(text(child) if isinstance(child, Node) else child for child in node.children)


def render(node):
    if isinstance(node, str):
        return escape(node, quote=False)
    if node.tag == 'root':
        return ''.join(render(child) for child in node.children)
    attrs = ''.join(' ' + key + ('="' + escape(str(value), quote=True) + '"' if value is not None else '')
                    for key, value in node.attrs.items())
    if node.tag == 'svg':
        attrs = attrs.replace(' viewbox=', ' viewBox=')
    opening = '<' + node.tag + attrs + '>'
    if node.tag in VOID:
        return opening
    content = ''.join(node.children) if node.tag in ('style', 'script') else ''.join(render(child) for child in node.children)
    return opening + content + '</' + node.tag + '>'


source = Parser((ROOT / 'src/page.html').read_text(encoding='utf-8')).root
source_nodes = list(nodes(source))
panels = {node.attrs['data-panel']: node for node in source_nodes if 'data-panel' in node.attrs}
for position, option in enumerate((node for node in source_nodes if 'data-select' in node.attrs), 1):
    option.attrs['data-spine'] = f'{position:02d}'
    panel = panels[option.attrs['data-select']]
    panel.attrs['data-spine'] = option.attrs['data-spine']
    copy = next(node for node in nodes(panel) if node.attrs.get('class') == 'panel-copy')
    descriptions = [node for node in copy.children if isinstance(node, Node) and node.tag == 'p' and 'data-en' in node.attrs][:1]
    questions = [node for node in nodes(panel) if node.attrs.get('class') == 'panel-question']
    labels = [node for node in nodes(option) if 'data-en' in node.attrs] + descriptions + questions
    for lang in ('en', 'tr'):
        option.attrs['data-search-' + lang] = ' '.join(node.attrs['data-' + lang] for node in labels)

# Derive the project index and each count from the catalogue used to render both languages.
hosted = [panel for panel in panels.values() if any(
    'demo-link' in node.attrs.get('class', '') and 'data-walkthrough' not in node.attrs
    and not node.attrs.get('href', '').startswith('https://github.com/')
    for node in nodes(panel))]
skills = [option for option in source_nodes if 'data-select' in option.attrs
          and 'skill' in option.attrs['data-group'].split()]
counts = {'{projects}': str(len(panels)), '{demos}': str(len(hosted)), '{skills}': str(len(skills))}


def fill(value):
    for token, number in counts.items():
        value = value.replace(token, number)
    return value


descriptions = {
    'en': 'Try {demos} browser demos and explore {skills} open-source AI skills. Compare formulas, check AI rewrites and repair PDF reading order at Selimoglu Idea Foundry.',
    'tr': 'Selimoglu Idea Foundry’de {demos} tarayıcı demosunu ve {skills} açık kaynaklı yapay zekâ becerisini keşfedin. Formülleri karşılaştırın, PDF’lerde okuma sırasını düzeltin.'
}
descriptions = {lang: fill(description) for lang, description in descriptions.items()}
titles = {'en': 'Selimoglu Idea Foundry | Browser Demos & Open-Source AI Skills', 'tr': 'Selimoglu Idea Foundry | Tarayıcı Demoları ve Yapay Zekâ Becerileri'}
# Both locales share one cacheable stylesheet and a deferred enhancement.
for output, sources in [('atelier-light-v2.css', ['atelier.css', 'december-note.css']), ('studio-light-v2.js', ['light.js', 'site.js', 'story.js'])]:
    bundle = '\n\n'.join((ROOT / 'src' / name).read_text('utf-8').strip() for name in sources)
    (ROOT / 'assets' / output).write_text(bundle + '\n', encoding='utf-8', newline='\n')
project_records = []
for language in ('en', 'tr'):
    document = deepcopy(source)
    all_nodes = list(nodes(document))
    for node in all_nodes:
        if node.tag == 'style' and node.attrs.pop('data-source', None) == 'opening':
            node.children = [(ROOT / 'src/opening.css').read_text('utf-8')]
        if 'data-select' in node.attrs:
            node.attrs.pop('data-search-' + language)
            node.attrs['data-search'] = node.attrs.pop('data-search-' + ('tr' if language == 'en' else 'en'))
        if 'data-en' in node.attrs and 'data-tr' in node.attrs:
            node.children = [fill(node.attrs['data-' + language])]
        for attr in ('alt', 'aria', 'placeholder', 'href'):
            translated = node.attrs.get('data-' + language + '-' + attr)
            if translated is not None:
                node.attrs['aria-label' if attr == 'aria' else attr] = fill(translated)
        node.attrs = {key: value for key, value in node.attrs.items() if not key.startswith(('data-en', 'data-tr'))}
        if node.tag == 'html':
            node.attrs['lang'] = language
        if node.tag == 'title':
            node.children = [titles[language]]
        if 'data-lang' in node.attrs:
            node.attrs.pop('aria-pressed', None)
            if node.attrs['data-lang'] == language:
                node.attrs['aria-current'] = 'page'
            else:
                node.attrs.pop('aria-current', None)
        if node.tag == 'meta':
            key = node.attrs.get('name', node.attrs.get('property'))
            if key in ('description', 'og:description', 'twitter:description'):
                node.attrs['content'] = descriptions[language]
            elif key in ('og:title', 'twitter:title'):
                node.attrs['content'] = titles[language]
            elif key == 'og:url':
                node.attrs['content'] = BASE + ('tr/' if language == 'tr' else '')
            elif key == 'og:locale':
                node.attrs['content'] = 'tr_TR' if language == 'tr' else 'en_US'
            elif key == 'og:locale:alternate':
                node.attrs['content'] = 'en_US' if language == 'tr' else 'tr_TR'
            elif key in ('og:image', 'og:image:secure_url', 'twitter:image'):
                node.attrs['content'] = BASE + f'assets/light-{language}.jpg'
            elif key in ('og:image:alt', 'twitter:image:alt') and language == 'tr':
                node.attrs['content'] = 'Selimoglu Idea Foundry. Her şey bir soruyla başlar. Altın renkli ışık parçacıkları bir sorunun izini sürüyor.'

    picker = next(node for node in all_nodes if node.attrs.get('id') == 'project-picker')
    for option in (node for node in all_nodes if 'data-select' in node.attrs):
        name = text(next(node for node in nodes(option) if node.tag == 'strong'))
        picker.children.append(Node('option', {'value': option.attrs['data-select']}, [name]))

    page_url = BASE + ('tr/' if language == 'tr' else '')
    head = next(node for node in all_nodes if node.tag == 'head')
    head.children += [Node('link', {'rel': 'canonical', 'href': page_url})]
    head.children += [Node('link', {'rel': 'alternate', 'hreflang': lang, 'href': BASE + path})
                      for lang, path in (('en', ''), ('tr', 'tr/'), ('x-default', ''))]
    items = []
    for position, panel in enumerate((node for node in all_nodes if 'data-panel' in node.attrs), 1):
        descendants = list(nodes(panel))
        name = text(next(node for node in descendants if node.tag == 'h3'))
        copy = next(node for node in descendants if node.attrs.get('class') == 'panel-copy')
        description = text(next(node for node in copy.children if isinstance(node, Node) and node.tag == 'p'))
        repository = next(node.attrs['href'] for node in descendants if node.tag == 'a' and 'source-link' in node.attrs.get('class', ''))
        item = {'@type': 'SoftwareSourceCode', 'name': name, 'description': description,
                'url': page_url + '#' + panel.attrs['id'], 'codeRepository': repository}
        preview = next((node for node in descendants if 'data-preview' in node.attrs), None)
        if preview:
            item['image'] = BASE.rstrip('/') + preview.attrs['href']
        items.append({'@type': 'ListItem', 'position': position, 'item': item})
        if language == 'en':
            project_records.append((name, description, repository))
    graph = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Organization', '@id': BASE + '#atelier', 'name': 'Selimoglu Idea Foundry',
         'alternateName': 'Selimoglu', 'url': BASE, 'description': descriptions[language],
         'logo': {'@type': 'ImageObject', 'url': BASE + 'assets/selimoglu-light.svg'}},
        {'@type': 'WebSite', '@id': BASE + '#website', 'url': BASE, 'name': 'Selimoglu Idea Foundry',
         'alternateName': 'Selimoglu', 'inLanguage': ['en', 'tr'], 'publisher': {'@id': BASE + '#atelier'}},
        {'@type': 'CollectionPage', '@id': page_url + '#page', 'url': page_url, 'name': titles[language],
         'description': descriptions[language], 'inLanguage': language, 'isPartOf': {'@id': BASE + '#website'},
         'about': {'@id': BASE + '#atelier'}, 'mainEntity': {'@type': 'ItemList', 'numberOfItems': len(items), 'itemListElement': items}}
    ]}
    head.children.append(Node('script', {'type': 'application/ld+json'}, [json.dumps(graph, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')]))
    destination = ROOT / ('tr/index.html' if language == 'tr' else 'index.html')
    destination.parent.mkdir(exist_ok=True)
    html = '<!doctype html>\n' + render(document).strip() + '\n'
    destination.write_text(archive_note(html, language), encoding='utf-8')
    output = destination.read_text(encoding='utf-8')
    assert not any(token in output for token in counts)
    print(destination.relative_to(ROOT), destination.stat().st_size, 'bytes', counts)

(ROOT / 'sitemap.xml').write_text('''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://selimoglu.org/</loc><lastmod>2026-12-16</lastmod></url>
  <url><loc>https://selimoglu.org/tr/</loc><lastmod>2026-12-16</lastmod></url>
  <url><loc>https://selimoglu.org/archive/7december/</loc><lastmod>2026-12-13</lastmod></url>
  <url><loc>https://selimoglu.org/tr/arsiv/7december/</loc><lastmod>2026-12-13</lastmod></url>
</urlset>
''', encoding='utf-8')
(ROOT / 'robots.txt').write_text('User-agent: *\nDisallow: /nope/\n\nSitemap: https://selimoglu.org/sitemap.xml\n', encoding='utf-8', newline='\n')
overview = '''# Selimoglu Idea Foundry

> Selimoglu Idea Foundry is an independent software and R&D studio in Türkiye. Explore browser demos and open-source AI skills for comparing spreadsheets, checking AI rewrites, repairing PDF reading order and reviewing software changes.

## Website
- [English](https://selimoglu.org/): Project collection, real interface screenshots, public demos and source links.
- [Türkçe](https://selimoglu.org/tr/): Projeler, gerçek ekran görüntüleri, canlı demolar ve kaynak bağlantıları.
- [Project source on GitHub](https://github.com/ufodia): Repositories for the public projects linked from this website.

## Public projects
'''
overview += '\n'.join(f'- [{name}]({url}): {description}' for name, description, url in project_records)
featured = [node for node in source_nodes if 'data-featured-repo' in node.attrs]
overview += '\n\n## GitHub community favourites\n'
for node in featured:
    descendants = list(nodes(node))
    link = next(item for item in descendants if item.tag == 'a')
    description = next(item.attrs['data-en'] for item in descendants if item.tag == 'p')
    overview += f"- [{node.attrs['data-featured-repo']}]({link.attrs['href']}): {description}\n"
overview += '\n\n## Context\nThe website labels conceptual artwork separately from real project screenshots. Hosted demos use examples; Formsemble, Demandweft, IntentWeft, Venturemorph and SealWeft include illustrated walkthroughs and setup links. Decision Recheck includes both an AI skill and a browser demo. Project panels explain limitations. This file is a concise navigation aid, not a guarantee of indexing or AI citation.\n'
(ROOT / 'llms.txt').write_text(archive_links(overview), encoding='utf-8')
