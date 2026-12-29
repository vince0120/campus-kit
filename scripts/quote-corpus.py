"""Generate a private evaluation set from five papers. Do not commit the output.
Usage: python <repo>/scripts/quote-corpus.py <scratch-directory>
Dependencies: PyMuPDF 1.28.2 and Python 3.11+. Run quote-eval.cjs on that directory.
"""
import hashlib, json, re, sys, urllib.request
from pathlib import Path
import pymupdf as pdf

SOURCES = [
    ("2023.emnlp-main.398", 6465, "ae9868f07f0f7ffaae5346778f79b7827d9ec6b13b1e6aae4dff6b2ffc37a2e1"),
    ("2024.acl-long.585", 10862, "17afb377ca5ea8cf672efa9a95fca5889713e94c6fd0355f89f8e01651ddfd4d"),
    ("2024.findings-acl.920", 15584, "0e232371fcd575705f6bb8f96d5d1785a95e90c931dc4fb5932c9001fee65b99"),
    ("2024.ccl-1.5", 57, "18881d181fd5ec3be9f7141b0f94cf5a4c3aee7ed4c02867b0db93f59662fa28"),
    ("2024.ccl-1.37", 481, "c4369560d044dcf41c3606efc763db3b1c26a3d3047c178b6d611e9866b3627e"),
]


def lines(page):
    for block in page.get_text("dict", flags=pdf.TEXTFLAGS_DICT & ~pdf.TEXT_PRESERVE_IMAGES)["blocks"]:
        group = []
        for line in block.get("lines", []):
            s = "".join(part["text"] for part in line["spans"])
            group.append(" ".join(s.split()))
        yield group


def valid(s):
    return 32 <= len(s) <= 110 and s.isascii() and len(re.findall("[a-zA-Z]", s)) >= 23


def examples(page):
    picks = {"line": [], "wrap": [], "hyphen": [], "gap": [], "digit": []}
    for group in lines(page):
        for i, s in enumerate(group):
            if not valid(s):
                continue
            picks["line"].append(s)
            m = re.search("[0-9]", s[5:-5])
            if m:
                at = m.start() + 5
                picks["digit"].append(s[:at] + str((int(s[at]) + 1) % 10) + s[at + 1:])
            words = s.split()
            if len(words) >= 7:
                j = len(words) // 2
                picks["gap"].append(" ".join(words[:j] + ["[…]"] + words[j+1:]))
            if i + 1 < len(group) and valid(group[i+1]):
                t = group[i+1]
                if re.search("[a-zA-Z]-$", s) and re.match("[a-z]", t):
                    picks["hyphen"].append(s[:-1] + t)
                elif not s.endswith("-"):
                    picks["wrap"].append(s + " " + t)
    for k, values in picks.items():
        for value in list(dict.fromkeys(values))[:(3 if k in ("line", "wrap") else 2)]:
            yield k, value


def zh_examples(page):
    picks = {"line": [], "wrap": [], "gap": [], "digit": []}

    def good(s):
        return 21 <= len(s) <= 88 and len(re.findall(r"[\u4e00-\u9fff]", s)) >= 16

    for group in lines(page):
        for i, s in enumerate(group):
            if not good(s):
                continue
            picks["line"].append(s)
            m = re.search("[0-9]", s[5:-5])
            if m:
                at = m.start() + 5
                picks["digit"].append(s[:at] + str((int(s[at]) + 1) % 10) + s[at + 1:])
            j = len(s) // 2
            picks["gap"].append(s[:j] + "[…]" + s[j + 4:])
            if i + 1 < len(group) and good(group[i+1]):
                picks["wrap"].append(s + group[i+1])
    for k, values in picks.items():
        for value in list(dict.fromkeys(values))[:(3 if k in ("line", "wrap") else 2)]:
            yield k, value


def main():
    root = Path(sys.argv[1]).resolve()
    if root.is_relative_to(Path(__file__).resolve().parents[1]) and Path(__file__).parent.name == "scripts":
        raise ValueError("Choose a scratch folder outside the checkout.")
    root.mkdir(parents=True, exist_ok=True)
    tasks = []
    for index, (ref, first, digest) in enumerate(SOURCES):
        path = root / (ref + ".pdf")
        if not path.exists():
            with urllib.request.urlopen("https://aclanthology.org/" + path.name, timeout=90) as reply:
                body = reply.read(32 * 1024**2)
            if hashlib.sha256(body).hexdigest() != digest:
                raise ValueError("Source changed. Check the version before comparison.")
            path.write_bytes(body)
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError("Unexpected PDF digest.")
        entries = []
        zh = ".ccl-" in ref
        with pdf.open(path) as f:
            for page in f:
                label = first + page.number
                printed = [w[4] for w in page.get_text("words") if w[1] > page.rect.height*.92
                           and (w[0] > page.rect.width*.82 if zh else abs(w[0] - page.rect.width*.5) < 40) and w[4].isdigit()]
                assert printed == [str(label)]
                for kind, value in (zh_examples if zh else examples)(page):
                    entries.append([kind, page.number + 1, label, value])
            print(ref, len(f), "pages", len(entries), "cases")
            tasks.append({"key": "ABCDE"[index], "zh": zh, "file": path.name, "first": first, "pages": len(f), "entries": entries})
    dest = root / "quote-private-cases.json"
    dest.write_text(json.dumps(tasks), encoding="utf-8")


if __name__ == "__main__":
    main()
