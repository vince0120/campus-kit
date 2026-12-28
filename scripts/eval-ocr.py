"""Review Scan Finder against a local research copy of OmniDocBench.

This script does not download or distribute data. Read the dataset's terms
and citation request before use. Supply OmniDocBench.json and images/.
A temporary transcript is deleted after aggregate scores are printed.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
from statistics import median
import subprocess
from tempfile import TemporaryDirectory
import unicodedata

SOURCE = "aa1ee96d106dbe53d0ae59474d75c6e6d9b53fec"
DIGEST = "a45cd84b04ad8b793e775089640e6b681209abea33ead54c1828ddca35fae496"
LANG = ("simplified_chinese", "english")
GROUPS = ("book", "colorful_textbook", "exam_paper", "PPT2PDF")


def normalize(s):
    return "".join(unicodedata.normalize("NFKC", s).split())


def select(data, offset=8):
    chosen = []
    for lang in LANG:
        for group in GROUPS:
            candidates = []
            for row in data:
                page = row["page_info"]
                tag = page["page_attribute"]
                if (tag.get("language"), tag.get("data_source")) != (lang, group):
                    continue
                runs = []
                for block in row["layout_dets"]:
                    if block.get("ignore") or block.get("category_type") != "text_block":
                        continue
                    s = block.get("text", "").strip()
                    if not 40 <= len(s) <= 580 or any(ch in s for ch in ("\\", "$", "<", ">", "{", "}")):
                        continue
                    xs, ys = block["poly"][::2], block["poly"][1::2]
                    w, h = page["width"], page["height"]
                    box = [max(0, min(xs)/w), max(0, min(ys)/h),
                           min(1, max(xs)/w), min(1, max(ys)/h)]
                    if box[2]-box[0] < .13 or box[3]-box[1] < .024:
                        continue
                    runs.append((s, box, block["anno_id"]))
                if not runs:
                    continue
                text, box, label = max(runs, key=lambda v: len(v[0]))
                candidates.append(dict(lang=lang, group=group, image=page["image_path"],
                                       tag=label, box=box, reference=text))
            candidates.sort(key=lambda v: hashlib.sha256(("campus-ocr-v1/"+v["image"]).encode()).digest())
            chosen.extend(candidates[offset:offset+8])
    if len(chosen) != 64 or len({v["image"] for v in chosen}) != 64:
        raise ValueError("Expected 8 different pages per stratum")
    return chosen


def term(s):
    text = normalize(s)
    start = max(0, len(text)//2-4)
    return text[start:start+8]


def edits(a, b):
    d = list(range(len(b)+1))
    for i, x in enumerate(a):
        f = [i+1]
        for j, y in enumerate(b):
            f.append(min(1+f[j], 1+d[j+1], d[j]+int(x != y)))
        d = f
    return d[-1]


def report(samples, results):
    scores, failures = [], Counter()
    for s, r in zip(samples, results, strict=True):
        truth = normalize(s["reference"])
        actual = normalize("".join(r.get("crop", {}).get("lines", [])))
        fail = r.get("open") or r.get("crop", {}).get("error") or r.get("whole", {}).get("error")
        if fail:
            failures[fail] += 1
        scores.append((s["lang"], s["group"], edits(truth, actual), len(truth),
                       int(r["exact"]), int(r["near"]), r.get("whole", {}).get("ms")))
    print("Errors (kept in denominators)", dict(failures))
    # Cross-page hits are a workload check. A phrase can occur on several
    # pages in reality, so these results are not labelled false positives.
    if all("extra" in r for r in results):
        print("Other same-language page/query pairs | exact | relaxed")
        print(*(sum(r["extra"][j] for r in results) for j in range(3)))
    print("Group | N | edits | chars | pooled CER % | median block CER % | exact | relaxed | median page ms")
    for group in ("all", *LANG, *GROUPS):
        rows = [v for v in scores if group == "all" or group in v[:2]]
        dist, count, exact, near = [sum(v[i] for v in rows) for i in range(2, 6)]
        times = [v[-1] for v in rows if v[-1] is not None]
        print(group, len(rows), dist, count, round(dist/count*100, 2),
              round(100*median(v[2]/v[3] for v in rows), 2), exact, near, median(times) if times else "-")


def benchmark(items):
    with TemporaryDirectory(prefix="campus-ocr-") as d:
        folder = Path(d)
        (folder / "blank.html").write_text(
            '<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" '
            'content="connect-src \'none\'; worker-src blob:"><input type=file>', encoding="utf8")
        (folder / "input.json").write_text(json.dumps(items), encoding="utf8")
        subprocess.run(["node", "scripts/eval-ocr-text.cjs", str(folder)],
                       cwd=Path(__file__).resolve().parents[1], check=True)
        return json.loads((folder / "output.json").read_text(encoding="utf8"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path, help="Local OmniDocBench dataset folder")
    parser.add_argument("--development", action="store_true", help="Use pages 1–8 of each stratum")
    parser.add_argument("--single-language", action="store_true",
                        help="Use the labelled page language for both recognition passes")
    args = parser.parse_args()
    raw = (args.root/"OmniDocBench.json").read_bytes()
    if hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError("Use the OmniDocBench revision " + SOURCE)
    images = (args.root/"images").resolve(strict=True)
    samples = select(json.loads(raw), 0 if args.development else 8)
    items = []
    for s in samples:
        file = (images/s["image"]).resolve(strict=True)
        if file.parent != images or not file.is_file():
            raise ValueError("Expected a local image")
        model = "eng" if s["lang"] == "english" else "chi_sim"
        items.append(dict(path=str(file), box=s["box"], term=term(s["reference"]),
                          lang=s["lang"], model=model if args.single_language else "chi_sim+eng"))
    report(samples, benchmark(items))


if __name__ == "__main__":
    main()
