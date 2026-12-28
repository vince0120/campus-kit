"""A differential check with PyMuPDF as an independent coordinate oracle.

Requires PyMuPDF and Node with Playwright. From the project root, run
python scripts/eval-mask.py (set CHANNEL=chrome for a system browser).
Only generated lecture diagrams are processed. No downloads or data sets.
"""
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import pymupdf as pdf


def build(file, alt):
    truth = []
    with pdf.open() as doc:
        for width, height in [(420, 625), (704, 453), (595, 842)]:
            for crop in (False, True):
                for turn in range(0, 360, 90):
                    p = doc.new_page(width=width, height=height)
                    if crop:
                        p.set_cropbox(pdf.Rect(21.7, 33.2, width-47.8, height-26.9))
                    w, h = p.rect.width, p.rect.height
                    p.insert_text((24, 39), 'CampusKit / page '+str(p.number+1), fontsize=15)
                    rectangles = [
                        pdf.Rect(.34*w, .21*h, .81*w, .29*h),
                        pdf.Rect(.18*w, .53*h, .59*w, .59*h),
                        pdf.Rect(.28*w, .69*h, .91*w, .76*h)
                    ]
                    for j, r in enumerate(rectangles):
                        p.insert_text((20, r.y0+11), 'Q1' if j == 0 else 'Q2', fontsize=10)
                        inside = pdf.Rect(r.x0+3, r.y0+3, r.x1-3, r.y1-3)
                        p.draw_rect(inside, color=None, fill=(.07, .27, .8) if alt else (.93, .67, .1))
                        p.insert_text((inside.x0+4, inside.y0+11),
                                      'LATENT-B' if alt else 'LATENT-A', fontsize=9)
                    for k, group in enumerate([rectangles[:1], rectangles[1:]]):
                        mark = p.add_highlight_annot(group)
                        mark.set_info(title='SYNTH-AUTHOR', content='PRIVATE COMMENT')
                        mark.set_colors(stroke=(.2, .88, .54) if k else (1, .85, .25))
                        mark.update()
                    p.add_text_annot((22, 66), 'SYNTH-NOTE')
                    p.add_underline_annot(pdf.Rect(20, 27, 120, 41))
                    p.set_rotation(turn)
                    p = doc.reload_page(p)
                    for group in (rectangles[:1], rectangles[1:]):
                        boxes = []
                        for rect in group:
                            shown = rect * p.rotation_matrix
                            boxes.append([v / (p.rect.width if i % 2 == 0 else p.rect.height)
                                          for i, v in enumerate(shown)])
                        truth.append((p.number+1, boxes))
        doc.save(file, deflate=True)
    return truth


def check_json(folder, prefix, truth):
    raw = (folder / (prefix+'.json')).read_text(encoding='utf-8')
    obj = json.loads(raw)
    assert obj['source'] == hashlib.sha256((folder / (prefix+'.pdf')).read_bytes()).hexdigest()
    assert len(obj['marks']) == len(truth)
    assert all(token not in raw for token in ['SYNTH-', 'LATENT-', 'COMMENT', '.pdf'])
    worst = 0
    for (n, boxes), mark in zip(truth, obj['marks'], strict=True):
        assert mark['page'] == n, (mark['page'], n, [m['page'] for m in obj['marks']])
        for expected, actual in zip(boxes, mark['boxes'], strict=True):
            for wanted, got in zip(expected, actual, strict=True):
                worst = max(worst, abs(wanted-got))
    assert worst < 1e-5, worst
    return worst


def images(filename, total):
    outputs = []
    with pdf.open(filename) as doc:
        assert len(doc) == total and not doc.embfile_names()
        for page in doc:
            assert not list(page.annots()) and not page.get_links()
            assert 'LATENT' not in page.get_text() and 'PRIVATE' not in page.get_text()
            assert str(page.number+1) in page.get_text()
            refs = page.get_images()
            assert len(refs) == 1
            bitmap = pdf.Pixmap(doc, refs[0][0])
            outputs.append(hashlib.sha256(bitmap.samples).digest())
    return outputs


def main():
    with TemporaryDirectory(prefix='recall-sheet-') as tmp:
        folder = Path(tmp)
        truth = build(folder/'amber.pdf', False)
        assert truth == build(folder/'blue.pdf', True)
        subprocess.run(['node', 'scripts/render-mask.cjs', tmp], check=True)
        n = max(i for i, _ in truth)
        boxes = sum(len(b) for _, b in truth)
        worst = max(check_json(folder, prefix, truth) for prefix in ['amber', 'blue'])
        quiz = [images(folder/(prefix+'-sheet.pdf'), n) for prefix in ['amber', 'blue']]
        keys = [images(folder/(prefix+'-key.pdf'), n) for prefix in ['amber', 'blue']]
        same = sum(x == y for x, y in zip(*quiz, strict=True))
        different = sum(x != y for x, y in zip(*keys, strict=True))
        assert same == different == n, (same, different, n)
        print(json.dumps({'pymupdf': pdf.version[0], 'page_pairs': n, 'prompts_per_input': len(truth),
                          'boxes_per_input': boxes, 'max_normalized_error': worst,
                          'identical_masked_pairs': same, 'different_key_pairs': different,
                          'raster_pages_checked': n*4}, indent=2))


if __name__ == '__main__':
    main()
