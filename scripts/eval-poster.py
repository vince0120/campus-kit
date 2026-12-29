"""Cross-check Poster Tiles against independently rendered source rectangles.
Only the first four pages of each input PDF are used. Writes test PDFs to a
temporary directory, then removes the files created in that directory.
"""
from collections import Counter
from pathlib import Path
from statistics import mean, median
import json
import math
import subprocess
import sys
import tempfile
import numpy as np
import pymupdf as fitz

MM = 72 / 25.4
PPM = 3   # 3 pixels / mm


def fixture(folder):
    doc = fitz.open()
    for i, rot in enumerate([0, 90, 180, 270]):
        page = doc.new_page(width=595, height=842)
        page.draw_rect((0, 0, 595, 842), color=None, fill=(0.93, 0.98, 0.95))
        for x in range(45, 585, 41):
            page.draw_line((x, 55), (x, 798), color=(0.1, 0.5, 0.6), width=1)
        for j in range(13):
            page.insert_text((45, 105 + 52 * j), "ABCD %d  %d   /  %d" % (rot, j, 59 - j),
                             fontsize=25, color=(0.7, 0.2, 0.15))
        page.draw_line((54, 74), (520, 781), color=(0, 0.3, 0.75), width=8)
        page.set_cropbox(fitz.Rect(28, 43, 561, 802))
        page.set_rotation(rot)
        if i >= 2:
            doc.xref_set_key(page.xref, "UserUnit", "1.45")
    doc.save(folder / "generated.pdf")
    doc.close()


def render(page, matrix):
    pix = page.get_pixmap(matrix=matrix, alpha=False, annots=False)
    raw = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3)
    return raw, pix.x, pix.y



def check_embedded_images(original, tile, p, place, window):
    # A raster can be resampled differently if the renderer sees a clip.
    # Check the actual image placements as well as the pixels.
    rect = original.rect
    gx, gy = [v / 100 for v in p["cfg"]["calibration"]]
    matrix = fitz.Matrix(p["w"]*MM/gx/rect.width, 0, 0, p["h"]*MM/gy/rect.height,
                         (place["x"]-window["x"]/gx)*MM, (place["y"]-window["y"]/gy)*MM)
    dest = tile.get_image_info()
    largest, hits = 0.0, 0
    area = fitz.Rect(place["x"]*MM, place["y"]*MM,
                     (place["x"]+place["w"])*MM, (place["y"]+place["h"])*MM)
    # get_image_info() also includes rasterized patterns whose pixel
    # dimensions change at each scale. Only test real image resources here.
    resources = {(v[2], v[3]) for v in original.get_images(full=True)}
    for item in original.get_image_info():
        if (item["width"], item["height"]) not in resources:
            continue
        box = fitz.Rect(item["bbox"]) * matrix
        if (box & area).get_area() < 5:
            continue
        matches = [a for a in dest if a["width"] == item["width"] and a["height"] == item["height"]]
        assert matches
        largest = max(largest, min(max(abs(x-y) for x, y in zip(a["bbox"], box)) for a in matches))
        hits += 1
    assert largest < .01
    return hits, largest

def audit(p, original, target):
    rect = original.rect
    assert abs(rect.width / MM - p["src"]["w"]) < .01
    assert abs(rect.height / MM - p["src"]["h"]) < .01
    assert len(target) == len(p["tiles"]) == p["rows"] * p["cols"]
    sheet = p["paper"]
    xgain, ygain = [v / 100 for v in p["cfg"]["calibration"]]
    top, right, bottom, left = p["cfg"]["margins"]
    outer = [left + 6, top + 6, sheet["w"] - right - 6, sheet["h"] - bottom - 6]
    # Independent exhaustive grid check for the maximum scale under the budget.
    cap = p["cfg"]["budget"]
    aspect = rect.width / rect.height
    best_height = 0
    overlap = p["cfg"]["overlap"]
    for w, h in [(210, 297), (297, 210)]:
        for c in range(1, cap+1):
            for r in range(1, cap // c + 1):
                width = c * (w - left - right - 12) * xgain - (c-1) * overlap
                height = r * (h - top - bottom - 12) * ygain - (r-1) * overlap
                best_height = max(best_height, min(width / aspect, height))
    assert abs(p["h"] - best_height) < .01
    assert abs(p["w"] - aspect * p["h"]) < .01
    diffs, hi, images, error_mm = [], [], 0, 0.0
    for t in p["tiles"]:
        page = target[t["index"]]
        shape = page.rect
        assert abs(shape.width/MM - sheet["w"]) < .001
        assert abs(shape.height/MM - sheet["h"]) < .001
        sub = t["window"]
        pos = t["pos"]
        assert abs(pos["w"] * xgain - sub["w"]) < 1e-6
        assert abs(pos["h"] * ygain - sub["h"]) < 1e-6
        assert pos["x"] >= outer[0] - .001 and pos["y"] >= outer[1] - .001
        assert pos["x"] + pos["w"] <= outer[2] + .001 and pos["y"] + pos["h"] <= outer[3] + .001
        for axis, span, index, count in [("x", "w", "c", "cols"), ("y", "h", "r", "rows")]:
            assert abs(sub[axis] - t[index] * (sub[span] - overlap)) < 1e-5
            if t[index] == p[count] - 1:
                assert abs(sub[axis] + sub[span] - p[span]) < 1e-5
        # Translate each uncut source page into tile coordinates, independently
        # of the production PDF matrix code. Ignore 1 mm next to the crop.
        matrix = fitz.Matrix(p["w"] * PPM / xgain / rect.width, 0,
                             0, p["h"] * PPM / ygain / rect.height,
                             (pos["x"] - sub["x"] / xgain) * PPM,
                             (pos["y"] - sub["y"] / ygain) * PPM)
        reference, x, y = render(original, matrix)
        got, x0, y0 = render(page, fitz.Matrix(PPM/MM, PPM/MM))
        l, r = math.ceil((pos["x"]+1)*PPM), math.floor((pos["x"]+pos["w"]-1)*PPM)
        u, b = math.ceil((pos["y"]+1)*PPM), math.floor((pos["y"]+pos["h"]-1)*PPM)
        ref = reference[u-y:b-y, l-x:r-x]
        value = got[u-y0:b-y0, l-x0:r-x0]
        assert ref.size and value.shape == ref.shape
        error = np.abs(ref.astype(np.int16) - value)
        diffs.append(float(error.mean()))
        if error.mean() > 3 or "--fine" in sys.argv:
            n_images, delta = check_embedded_images(original, page, p, pos, sub)
            images += n_images
            error_mm = max(error_mm, delta / MM)
            zoom = fitz.Matrix(4, 4)
            view = matrix * zoom
            target_matrix = fitz.Matrix(4 * PPM/MM, 4 * PPM/MM)
            pixel_box = fitz.Rect(0, 0, got.shape[1]*4, got.shape[0]*4)
            full = original.get_pixmap(matrix=view, clip=pixel_box * ~view, annots=False, alpha=False)
            ref = np.frombuffer(full.samples, np.uint8).reshape(full.height, full.width, 3)
            value, vx, vy = render(page, target_matrix)
            a = ref[4*u-full.y:4*b-full.y, 4*l-full.x:4*r-full.x]
            z = value[4*u-vy:4*b-vy, 4*l-vx:4*r-vx]
            assert a.size and a.shape == z.shape
            fine = float(np.abs(a.astype(np.int16) - z).mean())
            hi.append(fine)
            if error.mean() > 3:
                print("Resampled", t["tag"], float(error.mean()), fine, n_images, delta, flush=True)
            assert fine <= 3
    return diffs, hi, images, error_mm

def run(source, output):
    script = Path(__file__).with_name("eval-poster.cjs")
    subprocess.run(["node", str(script), str(source), str(output)], check=True)
    docs = json.loads((output / "manifest.json").read_text("utf8"))
    errors, fine, hits, placement = [], [], 0, 0.0
    orientations = Counter()
    for d in docs:
        with fitz.open(source / d["file"]) as original, fitz.open(output / d["name"]) as target:
            bad, hi, n, delta = audit(d["p"], original[d["num"]-1], target)
            errors.extend(bad)
            fine.extend(hi)
            hits += n
            placement = max(placement, delta)
            orientations[d["p"]["paper"]["turn"]] += 1
            print(d["file"], d["num"], len(bad), round(mean(bad), 4), round(max(bad), 4), flush=True)
    if errors:
        print(len(docs), "pages", len(errors), "tiles", orientations, "MAE mean/median/max",
              mean(errors), median(errors), max(errors))
        if fine:
            print("Fine", len(fine), mean(fine), median(fine), max(fine), "images", hits, "mm", placement)


def main():
    with tempfile.TemporaryDirectory() as path:
        root = Path(path)
        fixture(root)
        run(root, root)
    folders = [x for x in sys.argv[1:] if x != "--fine"]
    if len(folders) == 1:
        with tempfile.TemporaryDirectory() as path:
            run(Path(folders[0]), Path(path))


if __name__ == "__main__":
    main()
