"""Collect fixed public GitHub README snapshots for a local comparison.

Use an empty directory OUTSIDE this checkout. Python 3.10+ standard library.
Downloads 3 public responses per repository on the first run. No account
or credential is required. Never execute or display downloaded documents.
"""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import urllib.request

PINS = [
    ("GDG-TUM/AI-ML-Track-GDG-on-Campus-TUM", "45a5d5afcd578826746e5c5c2294df0a55a8864a"),
    ("VoltAgent/awesome-design-md", "990a5dcc995de6690a4af28ad65c2cad0b2eb475"),
    ("vince0120/campus-kit", "8635dcecacca1870731af0ac22023be9d18292d5"),
    ("d2l-ai/d2l-zh", "e6b18ccea71451a55fcd861d7b96fddf2587b09a"),
    ("google-gemini/demolab", "19edd061dae1c4d792928177b7b8a16f0de8e7b6"),
    ("microsoft/ML-For-Beginners", "8bc5d13acf7062099b8fdc9330bbe41253fdf132"),
    ("MMeer/ml_class_stroke", "45fcea89b966256f38cd7109018aab85e475e012"),
    ("infiniflow/ragflow", "c98cedfb4a6c6b026bbd84983b1708ea74566770"),
    # Additional batch, fetched after the first eight were used in development.
    ("microsoft/AI-For-Beginners", "46ee499a1a394a39e0dede586361d477fa982d25"),
    ("datawhalechina/happy-llm", "efdccc9909acedb83467cd3a1b09c72cb6743e2f"),
    ("rasbt/LLMs-from-scratch", "58dea300d2a341f5d4e292a440d60204ada45e83"),
    ("jupyter/notebook", "895e75b9d4cb49537854fe266eeab8662183fdf4"),
]


class GitHub(HTMLParser):
    """Count explicit destinations once, excluding GitHub image wrappers."""
    def __init__(self):
        super().__init__()
        self.ids = []
        self.links = []
        self.wrapper = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "a" and "anchor" in (a.get("class") or "").split():
            if a.get("href", "").startswith("#") and len(a["href"]) > 1:
                self.ids.append(a["href"][1:])
            return
        custom = a.get("id") or ""
        if custom.startswith("user-content-"):
            self.ids.append(custom[13:])
        if tag == "a" and "href" in a:
            self.links.append(["link", a["href"]])
            self.wrapper = a["href"] if a.get("target") == "_blank" and "noopener" in a.get("rel", "") else None
        if tag == "img" and "src" in a:
            if self.wrapper == a["src"] and self.links[-1] == ["link", self.wrapper]:
                self.links.pop()
            self.links.append(["image", a.get("data-canonical-src") or a["src"]])

    def handle_endtag(self, tag):
        if tag == "a":
            self.wrapper = None


def fetch(url, media):
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github." + media,
                                              "User-Agent": "CampusKit-README-comparison"})
    with urllib.request.urlopen(req, timeout=40) as resp:
        return resp.read()


def collect(folder, download=fetch):
    folder = Path(folder).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    result = []
    for repo, sha in PINS:
        api = f"https://api.github.com/repos/{repo}/"
        prefix = repo.split("/")[-1]
        def get(ext, url, quality):
            p = folder / (prefix + ext)
            if not p.exists():
                p.write_bytes(download(api + url, quality))
            return p.read_bytes()
        tree = json.loads(get(".tree.json", "git/trees/" + sha + "?recursive=1", "json"))
        if tree["truncated"]:
            raise ValueError(repo + " truncated tree")
        entries = {item["path"]: item for item in tree["tree"] if item["type"] == "blob"}
        doc = "README.md"
        endpoint = "contents/" + doc + "?ref=" + sha
        md = get(".md", endpoint, "raw+json")
        git = hashlib.sha1(f"blob {len(md)}\0".encode() + md).hexdigest()
        if git != entries[doc]["sha"]:
            raise ValueError(repo + " mismatching README")
        oracle = GitHub()
        html = get(".html.bin", endpoint, "html+json")
        oracle.feed(html.decode("utf-8"))
        oracle.close()
        if not oracle.ids or not oracle.links:
            raise ValueError(repo + " unexpected GitHub HTML")
        result.append({"repo": repo, "sha": sha, "files": list(entries), "file": doc,
                       "digest": hashlib.sha256(html).hexdigest(), "prefix": prefix,
                       "ids": oracle.ids, "links": oracle.links})
    (folder / "sample.json").write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    args = cli.parse_args()
    if Path(__file__).resolve().parents[1] in [args.folder.resolve(), *args.folder.resolve().parents]:
        raise SystemExit("Choose a path outside the repository")
    collect(args.folder)
