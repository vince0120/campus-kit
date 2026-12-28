"""Compare the offline browser reader with python-pptx and test page matching.

Install python-pptx==1.0.2, Playwright, and a Chromium browser. Supply the
parent of the owner/repository directories in research/notes-sources.json.
No external files are opened with desktop Office applications.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from pptx import Presentation

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).resolve()
manifest = json.loads((root / "research/notes-sources.json").read_text(encoding="utf8"))
names = json.loads((source / "names.json").read_text(encoding="utf8")) if (source / "names.json").is_file() else {}
files = []
for repo, info in manifest.items():
    for name, sha in info["files"]:
        path = (source / names.get(sha, repo + "/" + name)).resolve()
        assert path.is_relative_to(source)
        assert hashlib.sha256(path.read_bytes()).hexdigest() == sha
        files.append(dict(local=str(path), sha256=sha, kind=path.suffix[1:].lower(), compare=repo.startswith("microsoft/")))

result = json.loads(subprocess.run(
    ["node", "scripts/eval-notes.cjs"], input=json.dumps(files).encode(),
    cwd=root, stdout=subprocess.PIPE, check=True).stdout)
stats = dict(files=0, empty=0, slides=0, populated=0, same=0, hidden=0, expanded=0, native_diff=0)


def digest(slide):
    frame = slide.notes_slide.notes_text_frame if slide.has_notes_slide else None
    text = re.sub(r"\s+", " ", frame.text.strip()) if frame else ""
    return hashlib.sha256(text.encode()).hexdigest(), bool(text)


for sample in files:
    if sample["kind"] == "pdf":
        continue
    deck = Presentation(sample["local"])
    rows = result["notes"][sample["sha256"]]
    assert len(deck.slides) == len(rows)
    if not rows:
        stats["empty"] += 1
        continue
    stats["files"] += 1
    for slide, row in zip(deck.slides, rows):
        flag = slide._element.get("show", "1") in ("0", "off", "false")
        assert flag == row["hidden"]
        stats["hidden"] += int(flag)
        stats["native_diff"] += int(digest(slide)[0] != row["note"])
        if slide.has_notes_slide:
            # These files have a14 choices around a body placeholder. The
            # stock Python reader sees neither branch. Independently unwrap
            # just the first choice, in memory, before asking it a second time.
            ns = "{http://schemas.openxmlformats.org/markup-compatibility/2006}"
            branches = list(slide.notes_slide._element.iter(ns + "AlternateContent"))
            assert row["compat"] == len(branches)
            for wrapper in reversed(branches):
                choice = wrapper[0]
                assert choice.tag == ns + "Choice" and choice.get("Requires") == "a14"
                parent = wrapper.getparent()
                for child in list(choice):
                    parent.insert(parent.index(wrapper), child)
                parent.remove(wrapper)
            stats["expanded"] += int(bool(branches))
        sha, populated = digest(slide)
        stats["slides"] += 1
        stats["same"] += int(sha == row["note"])
        stats["populated"] += int(populated)
print(json.dumps(stats))
assert stats["same"] == stats["slides"]
for name, row in result["pages"].items():
    print(name, json.dumps(row))
