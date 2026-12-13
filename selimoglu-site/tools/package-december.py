"""Recreate the archive-only release on the verified December 2026 production shell."""
from argparse import ArgumentParser
from datetime import datetime
from pathlib import Path
import subprocess
import zipfile

from december import ROOT, archive_links, archive_note

BASELINE = '1bfabe9085cf4059af5ca882e25ad285070b17f7'
NEW = ('assets/december-plate.svg', 'assets/december.css', 'assets/december-en.jpg',
       'assets/december-tr.jpg', 'archive/7december/index.html', 'tr/arsiv/7december/index.html')


def previous(path):
    return subprocess.check_output(['git', 'show', f'{BASELINE}:selimoglu-site/{path}'],
                                   cwd=ROOT).decode('utf-8').replace('\r\n', '\n')


def crlf(text):
    return text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8')


def archive_release(output):
    files = {}
    for path in NEW:
        data = (ROOT / path).read_bytes()
        if not path.endswith('.jpg'):
            data = data.replace(b'\r\n', b'\n')
        files[path] = data
    for lang, path in [('tr', 'tr/index.html'), ('en', 'index.html')]:
        files[path] = crlf(archive_note(previous(path), lang))
    files['llms.txt'] = crlf(archive_links(previous('llms.txt')))
    files['sitemap.xml'] = crlf((ROOT / 'sitemap.xml').read_text('utf-8'))
    if any(b'noindex' in data.lower() for path, data in files.items() if path.endswith('.html')):
        raise ValueError('Unexpected preview-only directive')
    stamp = datetime.now().timetuple()[:6]
    with zipfile.ZipFile(output, 'x') as archive:
        for path, data in files.items():
            info = zipfile.ZipInfo(path, stamp)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(output) as archive:
        if archive.testzip() or any(archive.read(p) != data for p, data in files.items()):
            raise ValueError('Release integrity check failed')
    print(output.name, len(files), 'public files')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    archive_release(parser.parse_args().output)
