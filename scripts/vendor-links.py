"""Build the offline QR libraries from pinned npm archives without running hooks."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import sys
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'docs/links/vendor'
PACKAGES = [
    ('qrcode-generator', '2.0.4', 'qrcode.js',
     '02e2e18a99a90b02dad940851f59b7c3c5fd1ab79cbdece8595cb06328878159',
     'https://github.com/kazuhikoarase/qrcode-generator'),
    ('jsqr', '1.4.0', 'jsQR.js',
     'b5299b37917a1fe7a8cab9dd5cc6b8accf82663add80abe5bf7761a921cc6602',
     'https://github.com/cozmo/jsQR'),
]


def clean(s):
    lines = []
    for line in s.splitlines():
        body = line.lstrip(' \t')
        indent = line[:len(line) - len(body)].expandtabs(2)
        lines.append((indent + body).rstrip())
    return '\n'.join(lines).strip() + '\n'


def main():
    outputs = {}
    notices = []
    for name, version, script, digest, source in PACKAGES:
        tgz = f'{name}-{version}.tgz'
        url = f'https://registry.npmjs.org/{name}/-/{tgz}'
        if len(sys.argv) == 2:
            raw = (Path(sys.argv[1]) / tgz).read_bytes()
        else:
            with urllib.request.urlopen(url, timeout=60) as response:
                raw = response.read(2_000_000)
        if sha256(raw).hexdigest() != digest:
            raise ValueError('Unexpected package digest for ' + name)
        with tarfile.open(fileobj=BytesIO(raw), mode='r:gz') as package:
            js = package.extractfile('package/dist/' + script).read().decode('utf-8')
            if name == 'jsqr':
                license_text = package.extractfile('package/LICENSE').read().decode('utf-8')
            else:
                # The distributed JS references MIT and contains the copyright.
                credit = 'Copyright (c) 2009 Kazuhiko Arase'
                license_text = (ROOT / 'LICENSE').read_text(encoding='utf-8').replace(
                    'Copyright (c) 2026 vince0120', credit
                )
                if credit not in js or credit not in license_text:
                    raise ValueError('Check the MIT notice')
        note = clean(f'{name} {version}\n{source}\n{url}\nSHA-256 {digest}\n'
                     'Changes: added this notice and normalized whitespace.\n\n' + license_text)
        if '*/' in note:
            raise ValueError('Unexpected notice terminator')
        outputs[script] = '/*\n' + note + '*/\n' + clean(js)
        notices.append(note)
    outputs['LICENSES.txt'] = '\n'.join(notices)
    DEST.mkdir(exist_ok=True, parents=True)
    for name, content in outputs.items():
        data = content.encode('utf-8')
        (DEST / name).write_bytes(data)
        print(name, sha256(data).hexdigest())


if __name__ == '__main__':
    main()
