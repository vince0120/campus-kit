"""Rebuild both split-PDF outputs, then render and compare each panel.

Requires Node, Playwright (set CHANNEL=chrome for an existing Chrome),
Python 3.11+, NumPy and PyMuPDF. Uses only synthetic documents.
"""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
import pymupdf as fitz


def draw(page):
    pix = page.get_pixmap(matrix=fitz.Matrix(1, 1), alpha=False)
    return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3).astype(float)


def inspect(directory):
    parts = json.loads((directory/'plan.json').read_text(encoding='utf8'))
    assert len(parts) == 33
    with fitz.open(directory/'orig.pdf') as source:
        for kind in ['vec', 'img']:
            errors = []
            with fitz.open(directory/(kind+'.pdf')) as doc:
                assert len(doc) == len(parts)
                for i, part in enumerate(parts):
                    src = source[part['source']]
                    view = np.rot90(draw(src), k=-part['turn']//90)
                    y, x = round(part['top']), round(part['left'])
                    height, width = round(part['height']), round(part['width'])
                    dest = doc[i]
                    assert abs(dest.rect.width-part['width']) < .01
                    assert abs(dest.rect.height-part['height']) < .01
                    ref = view[y:y+height, x:x+width, :]
                    actual = draw(dest)[:height, :width]
                    diff = float(np.abs(ref-actual).mean())
                    assert diff < 4, (kind, i+1, diff)
                    if kind == 'img':
                        assert not dest.get_text().strip()
                    errors.append(diff)
            print(kind, len(errors), 'maximum page MAE', max(errors), 'average', np.mean(errors))


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    with TemporaryDirectory(prefix='campus-spread-') as work:
        subprocess.run(['node', 'scripts/eval-spread.cjs', work], cwd=root, check=True)
        inspect(Path(work))
