"""Regenerate the pinned, self-contained PDF.js resource pack. No npm install hooks."""
from pathlib import Path
import base64
import hashlib
import io
import json
import sys
import tarfile
import urllib.request
import zlib

VERSION = '6.5.438'
INTEGRITY = 'vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=='
URL = f'https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-{VERSION}.tgz'
TARGET = Path(__file__).resolve().parents[1] / 'docs' / 'folio' / 'vendor'

def b64(data):
    return base64.b64encode(data).decode('ascii')

def main():
    if len(sys.argv) > 1:
        raw = Path(sys.argv[1]).read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=90) as response:
            raw = response.read()
    if b64(hashlib.sha512(raw).digest()) != INTEGRITY:
        raise ValueError('The pdfjs-dist archive does not match the pinned npm integrity field.')
    data, notices = {}, []
    with tarfile.open(mode='r:gz', fileobj=io.BytesIO(raw)) as tar:
        for name in sorted(tar.getnames()):
            if not name.startswith('package/'):
                continue
            path = name[8:]
            if path in ('build/pdf.min.mjs', 'build/pdf.worker.min.mjs'):
                data[path] = tar.extractfile(name).read().decode('utf-8')
            elif path == 'LICENSE' or path.startswith(('cmaps/LICENSE','standard_fonts/LICENSE','wasm/LICENSE')):
                if 'QUICKJS' not in path:
                    notices.append(path+'\n\n'+tar.extractfile(name).read().decode('utf-8'))
            elif path.startswith(('cmaps/','standard_fonts/')) or path in ('wasm/jbig2.wasm','wasm/openjpeg.wasm','wasm/qcms_bg.wasm'):
                data[path] = b64(tar.extractfile(name).read())
    pack = json.dumps(data, separators=(',',':'), ensure_ascii=False).encode('utf-8')
    lines = ['// Generated with scripts/vendor-pdfjs.py using pdfjs-dist '+VERSION,
             '// Copyright Mozilla Foundation and contributors. Apache-2.0. See licenses below.',
             'const PdfBundle = "'+b64(zlib.compress(pack,9))+'";',
             'const PdfNotices = '+json.dumps('\n\n'.join(notices), ensure_ascii=False)+';','']
    TARGET.mkdir(exist_ok=True, parents=True)
    (TARGET / 'pdfjs.js').write_bytes('\n'.join(lines).encode('utf-8'))
    plain = '\n'.join(s.rstrip() for s in '\n\n'.join(notices).splitlines()).strip() + '\n'
    (TARGET / 'LICENSES.txt').write_bytes(plain.encode('utf-8'))
    print('Bundled',len(data),'resources and',len(notices),'licenses')

if __name__ == '__main__':
    main()
