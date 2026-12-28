"""Run only the repository's exact synthetic teaching example.

Optional dependencies: Python 3.10+, nbformat, nbclient and a python3
Jupyter kernel. This script takes no user-supplied notebook or file path.
"""
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile

import nbformat
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = {
    "data/waits.csv": b"morning,minutes\nMon,4\nTue,12\nWed,7\nThu,8\nFri,9\n",
    "notes/stop.txt": b"North Gate\n",
}
CODE = [
    "import csv\nfrom pathlib import Path\nfrom statistics import mean",
    'with open("data/waits.csv", encoding="utf-8", newline="") as src:\n'
    '    waits = [int(row["minutes"]) for row in csv.DictReader(src)]\n'
    'print(len(waits))',
    'stop = Path("notes/stop.txt").read_text(encoding="utf-8").strip()',
    'print(f"{stop} | {len(waits)} mornings | mean {mean(waits):.1f} min | max {max(waits)} min")',
]
BUILD = """
const S=require('./docs/notebook/demo.js'),D=require('./docs/notebook/document.js'),K=require('./docs/notebook/pack.js');
(async()=>{
 const nb=JSON.parse(await S.original().text());
 if(process.argv[1]==='nested'){
   nb.cells[2].source.unshift('base = "../../data/"\\n');
   nb.cells[2].source[1]=nb.cells[2].source[1].replace('"/home/student/course/waits.csv"','base + "waits.csv"');
   nb.cells[3].source=nb.cells[3].source.replace('notes/stop.txt','../notes/stop.txt');
 }
 const input=D.inspect(JSON.stringify(nb),'shuttle.ipynb');
 const plan=K.plan(input);
 const result=await K.build(input,plan,K.suggest(plan,S.data()).matches,true);
 process.stdout.write(Buffer.from(await result.zip.arrayBuffer()));
})().catch(e=>{console.error(e);process.exitCode=1});
"""


def require(ok, name):
    if not ok:
        raise ValueError("Unexpected fixture " + name)


def check_sample(archive, nested=False):
    expected = EXPECTED.copy()
    code = CODE.copy()
    file = "shuttle.ipynb"
    if nested:
        file = "work/part2/shuttle.ipynb"
        expected["work/notes/stop.txt"] = expected.pop("notes/stop.txt")
        code[1] = 'base = "../../data/"\n' + code[1].replace('"data/waits.csv"', 'base + "waits.csv"')
        code[2] = code[2].replace("notes/stop.txt", "../notes/stop.txt")
    with tempfile.TemporaryDirectory(prefix="campuskit-nb-") as tmp:
        root = Path(tmp)
        with ZipFile(io.BytesIO(archive)) as z:
            require(z.testzip() is None, "CRC")
            require(sorted(z.namelist()) == sorted([file, *expected]), "paths")
            for name, payload in expected.items():
                raw = z.read(name)
                require(raw == payload, name)
                out = root / name
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(raw)
            text = z.read(file).decode("utf-8")
        (root / file).parent.mkdir(parents=True, exist_ok=True)
        (root / file).write_text(text, encoding="utf-8")
        require(json.loads(text)["nbformat"] == 4, "format")
        nb = nbformat.reads(text, as_version=4)
        nbformat.validate(nb)
        cells = [c for c in nb.cells if c.cell_type == "code"]
        require([c.source for c in cells] == code, "code")
        require(all(c.execution_count is None and not c.outputs for c in cells), "fresh cells")
        client = NotebookClient(
            nb, kernel_name="python3", timeout=20, allow_errors=False,
            resources={"metadata": {"path": str((root / file).parent)}},
        )
        client.execute()
        nbformat.validate(nb)
        actual = cells[-1].outputs[0].text.strip()
        require(actual == "North Gate | 5 mornings | mean 8.0 min | max 12 min", "result")
        require([c.execution_count for c in cells] == [1, 2, 3, 4], "order")
        print(file, "ZIP, paths, bytes, nbformat and clean kernel OK")
        print(actual)


if __name__ == "__main__":
    if len(sys.argv) != 1:
        raise SystemExit("No input files accepted")
    for mode in ["plain", "nested"]:
        check_sample(subprocess.check_output(["node", "-e", BUILD, mode], cwd=ROOT), mode == "nested")
