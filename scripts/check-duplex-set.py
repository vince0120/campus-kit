"""Check a local set of ordinary PDFs through the offline Duplex Check UI.

Run node scripts/offline.cjs first. Requires Playwright, a Chromium browser and
PyMuPDF. Working PDFs, CSVs and screenshots are never committed or uploaded.
Only use non-sensitive samples for which you have permission. Rendering a PDF
is not a sanitization step. Exclude forms, markup and protected files.
"""
from argparse import ArgumentParser
from collections import Counter
from contextlib import ExitStack
import csv
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import pymupdf as pdf


def split(src, index, folder):
    with pdf.open(src) as doc:
        size = len(doc)
        if not doc.is_pdf or doc.needs_pass or not 4 <= size <= 120:
            raise ValueError(f"Sample {index + 1} must be a plain PDF with 4 to 120 pages.")
        record = dict(index=index, pages=size, patch=2 * (size // 4) + 2,
                      sha256=hashlib.sha256(src.read_bytes()).hexdigest())
        # Split a physical stack, returning the backs in reverse feed order.
        patch = record["patch"] - 1
        piles = {
            "a": range(0, size, 2),
            "b": [j for j in range(1, size, 2) if j != patch][::-1],
            "r": [patch],
        }
        for mode in ("native", "scan"):
            for label, indices in piles.items():
                with pdf.open() as out:
                    for j in indices:
                        if mode == "native":
                            out.insert_pdf(doc, from_page=j, to_page=j)
                        else:
                            p = doc[j]
                            if p.rect.get_area() * 1.8**2 > 16_000_000:
                                raise ValueError("Sample page too large for the raster test.")
                            pix = p.get_pixmap(matrix=pdf.Matrix(1.8, 1.8))
                            fresh = out.new_page(width=p.rect.width, height=p.rect.height)
                            data = pix.tobytes("jpg", jpg_quality=93)
                            fresh.insert_image(fresh.rect, stream=data)
                    out.save(folder / f"p{index}-{mode}-{label}.pdf", deflate=True)
    return record


def render(page):
    pix = page.get_pixmap(matrix=pdf.Matrix(1.5, 1.5), alpha=False, annots=False)
    return pix.width, pix.height, hashlib.sha256(pix.samples).digest()


def check(src, item, row, folder):
    index, mode = row["index"], row["mode"]
    prefix = f"p{index}-{mode}-"
    n, patch = item["pages"], item["patch"]
    manifest = folder / (prefix + "made.csv")
    with manifest.open(encoding="utf-8-sig", newline="") as f:
        records = list(csv.DictReader(f))
    assert len(records) == 2 * ((n + 1) // 2)
    if n % 2:
        assert records[-1]["action"] == "omit" and not records[-1]["output_page"]
    result = Counter(runs=1, pages=n, hints=row["hints"], flags=row["flags"])
    with ExitStack() as stack:
        def part(key):
            return stack.enter_context(pdf.open(folder / (prefix + key + ".pdf")))
        original = stack.enter_context(pdf.open(src))
        made = part("made")
        sources = {key: part(key.lower()) for key in "ABR"}
        assert len(made) == n == len(original)
        # Independent physical page numbers, not the browser's pairing algorithm.
        backs = [v for v in range(2, n + 1, 2) if v != patch][::-1]
        for i, output in enumerate(made):
            face = i + 1
            line = records[i]
            assert int(line["output_page"]) == int(line["face"]) == face
            assert int(line["sheet"]) == (face + 1) // 2
            assert line["side"] == ("front" if face % 2 else "back")
            if face == patch:
                key, page = "R", 1
            elif face % 2:
                key, page = "A", (face + 1) // 2
            else:
                key, page = "B", backs.index(face) + 1
            assert line["source"] == key + str(page)
            assert line["action"] == ("rescan" if face == patch else "keep")
            assert int(line["page_in_file"]) == page
            before = sources[key][page - 1]
            assert list(output.rect) == list(before.rect)
            pixels = render(output)
            result["input_pixels"] += pixels == render(before)
            result["input_text"] += before.get_text() == output.get_text()
            if mode == "native":
                result["original_pixels"] += pixels == render(original[i])
                result["original_text"] += original[i].get_text() == output.get_text()
            assert not output.get_links()
    print(index + 1, mode, item["sha256"][:12], dict(result), flush=True)
    assert result["input_pixels"] == result["input_text"] == n, (index, mode)
    if mode == "native":
        assert result["original_pixels"] == result["original_text"] == n, index
    return result


def main():
    if not __debug__:
        raise RuntimeError("Python assertions must be enabled.")
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("files", type=Path, nargs="+")
    args = parser.parse_args()
    with TemporaryDirectory(prefix="duplex-test-") as work:
        folder = Path(work)
        items = [split(src, i, folder) for i, src in enumerate(args.files)]
        (folder / "manifest.json").write_text(json.dumps(items), encoding="utf-8")
        script = Path(__file__).resolve().with_name("duplex-roundtrip.cjs")
        subprocess.run(["node", str(script), str(folder)], check=True)
        rows = json.loads((folder / "reports.json").read_text(encoding="utf-8"))
        assert [(r["index"], r["mode"]) for r in rows] == [
            (i, mode) for i in range(len(items)) for mode in ("native", "scan")
        ]
        totals = Counter()
        for row in rows:
            idx = row["index"]
            totals.update(check(args.files[idx], items[idx], row, folder))
        print("Total", dict(totals))


if __name__ == "__main__":
    main()
